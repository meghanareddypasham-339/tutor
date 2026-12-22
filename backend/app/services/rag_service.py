import hashlib
import math
import re
import uuid
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import get_settings
from app.core.database import get_db, utc_now_iso

STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being", "in",
    "on", "at", "to", "for", "of", "with", "by", "from", "as", "and", "or",
    "but", "if", "then", "than", "that", "this", "these", "those", "it", "its",
    "into", "about", "which", "what", "who", "whom", "how", "why", "when",
    "where", "can", "could", "should", "would", "will", "shall", "may", "might",
    "do", "does", "did", "has", "have", "had", "not", "no", "so", "also", "very",
    "such", "more", "most", "some", "any", "each", "all", "both", "one", "two",
    "explain", "tell", "define", "describe", "mean", "meaning", "difference",
    "between", "give", "example", "examples", "please", "help", "know",
}


def _light_stem(word: str) -> str:
    """Lightweight English suffix stripper so 'processes' matches 'process', 'deadlocks' matches 'deadlock'."""
    if len(word) <= 3 or not word.isascii():
        return word
    for suffix in ("ation", "ition", "ments", "ment", "ness", "ings", "ing", "sses", "ies", "ied", "ers", "es", "ed", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            base = word[: -len(suffix)]
            if suffix == "ies" or suffix == "ied":
                return base + "y"
            if suffix == "sses":
                return base + "ss"
            return base
    return word


def tokenize(text: str, stem: bool = True) -> List[str]:
    raw = re.findall(r"[a-zA-Z0-9\u0900-\u097F\u0C00-\u0C7F]{2,}", text.lower())
    out = []
    for t in raw:
        if t in STOPWORDS:
            continue
        out.append(_light_stem(t) if stem else t)
    return out


def extract_text_pages(file_path: Path, filename: str) -> List[Tuple[int, str]]:
    """Extracts text per page using PyMuPDF for PDFs, or plain text chunked for TXT/MD/CSV."""
    suffix = Path(filename).suffix.lower()
    if suffix == ".pdf":
        try:
            import fitz  # PyMuPDF

            pages: List[Tuple[int, str]] = []
            with fitz.open(str(file_path)) as doc:
                for idx, page in enumerate(doc, start=1):
                    txt = (page.get_text("text") or "").strip()
                    if txt:
                        pages.append((idx, txt))
            if pages:
                return pages
        except Exception:
            pass
    raw = file_path.read_text(encoding="utf-8", errors="ignore").strip()
    if not raw:
        return []
    blocks = [b.strip() for b in re.split(r"\n{2,}", raw) if b.strip()]
    pages = []
    buf: List[str] = []
    buf_len = 0
    page_num = 1
    for blk in blocks:
        if buf_len + len(blk) > 1800 and buf:
            pages.append((page_num, "\n\n".join(buf)))
            page_num += 1
            buf = []
            buf_len = 0
        buf.append(blk)
        buf_len += len(blk)
    if buf:
        pages.append((page_num, "\n\n".join(buf)))
    return pages


def _split_long_block_on_sentences(text: str, max_chars: int = 750) -> List[str]:
    """Splits a long block ONLY on sentence boundaries so chunks never start mid-word."""
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    parts: List[str] = []
    cur: List[str] = []
    cur_len = 0
    for s in sentences:
        s = s.strip()
        if not s:
            continue
        if cur and cur_len + len(s) + 1 > max_chars:
            parts.append(" ".join(cur))
            # Include last complete sentence for gentle overlap only if small enough
            if len(cur[-1]) < 180 and len(cur[-1]) + len(s) + 1 <= max_chars:
                cur = [cur[-1], s]
                cur_len = len(cur[0]) + len(s) + 1
            else:
                cur = [s]
                cur_len = len(s)
        else:
            cur.append(s)
            cur_len += len(s) + 1
    if cur:
        parts.append(" ".join(cur))
    return parts


def _looks_like_heading(line: str) -> bool:
    s = line.strip()
    if not (3 <= len(s) <= 85):
        return False
    if s.endswith((".", "!", "?", ";", ",")):
        return False
    words = s.split()
    return 1 <= len(words) <= 10


def chunk_pages(pages: List[Tuple[int, str]], max_chars: int = 750, overlap: int = 0) -> List[Dict[str, Any]]:
    """Section- and sentence-aware chunker. Never cuts mid-word!"""
    chunks: List[Dict[str, Any]] = []
    for page_num, text in pages:
        # First split by blank lines (sections/paragraphs)
        blocks = [b.strip() for b in re.split(r"\n{2,}", text) if b.strip()]
        current_heading = f"Page {page_num}"
        for block in blocks:
            lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
            if not lines:
                continue
            # Check if first line is a clean section heading
            heading = current_heading
            body_lines = lines
            if len(lines) >= 2 and _looks_like_heading(lines[0]):
                heading = lines[0][:90]
                current_heading = heading
                body_lines = lines[1:]
            elif len(lines) == 1 and _looks_like_heading(lines[0]):
                current_heading = lines[0][:90]
                continue

            body = re.sub(r"[ \t]+", " ", " ".join(body_lines)).strip()
            if not body:
                continue
            for part in _split_long_block_on_sentences(body, max_chars=max_chars):
                cleaned = part.strip()
                if cleaned:
                    chunks.append({
                        "page": page_num,
                        "section": heading,
                        "text": cleaned,
                        "hash": hashlib.sha256(cleaned.encode("utf-8")).hexdigest()[:16],
                    })
    return chunks


def extract_best_sentences(
    query: str,
    chunks: List[Dict[str, Any]],
    max_per_chunk: int = 3,
) -> List[Dict[str, Any]]:
    """Scores individual sentences against the user's question so answers directly address what was asked."""
    q_stems = set(tokenize(query, stem=True))
    q_lower = query.lower().strip()
    results: List[Dict[str, Any]] = []

    for cit in chunks:
        raw_text = cit.get("text", "").strip()
        # Split cleanly into sentences
        sentences = [
            s.strip()
            for s in re.split(r"(?<=[.!?])\s+", raw_text)
            if len(s.strip()) > 12
        ]
        if not sentences:
            continue

        scored_sents: List[Tuple[float, int, str]] = []
        for idx, sent in enumerate(sentences):
            s_stems = set(tokenize(sent, stem=True))
            overlap = q_stems & s_stems
            score = float(len(overlap))
            # Bonus for exact raw substring match
            if len(q_lower) >= 3 and q_lower in sent.lower():
                score += 2.5
            # Slight bonus for definitional phrasing when query asks "what is ..."
            if re.search(r"\b(what|define|explain)\b", q_lower) and re.search(r"\b(is a|is an|refers to|consists of|measures|solves|combines|divides|maps|stores)\b", sent.lower()):
                score += 0.6
            # Small tie-breaker favoring earlier sentences inside the section
            score += max(0.0, 0.15 - idx * 0.02)
            scored_sents.append((score, idx, sent))

        scored_sents.sort(key=lambda x: x[0], reverse=True)
        # Keep top matching sentences in their original reading order
        chosen = sorted(scored_sents[:max_per_chunk], key=lambda x: x[1])
        # Only keep strictly relevant sentences if at least one strongly matches
        best_score = scored_sents[0][0] if scored_sents else 0.0
        if best_score >= 1.0:
            filtered = [x for x in chosen if x[0] >= 0.9]
            if filtered:
                chosen = filtered

        results.append({
            "document_title": cit.get("document_title", "Course Material"),
            "page": cit.get("page", 1),
            "section": cit.get("section", "Section"),
            "course_title": cit.get("course_title", ""),
            "score": cit.get("score", 0.0),
            "excerpt": " ".join(s for _, _, s in chosen),
        })

    return results


class RAGService:
    """Real source-grounded RAG engine supporting ChromaDB when installed + TF-IDF cosine vector fallback."""

    def __init__(self) -> None:
        self._chroma_client: Any = None
        self._chroma_checked = False
        self._chroma_available = False

    def _init_chroma(self) -> bool:
        if self._chroma_checked:
            return self._chroma_available
        self._chroma_checked = True
        settings = get_settings()
        try:
            import chromadb

            if settings.CHROMA_HOST.strip():
                self._chroma_client = chromadb.HttpClient(
                    host=settings.CHROMA_HOST.strip(),
                    port=settings.CHROMA_PORT,
                )
            else:
                self._chroma_client = chromadb.PersistentClient(
                    path=str(settings.chroma_path)
                )
            self._chroma_available = True
        except Exception:
            self._chroma_client = None
            self._chroma_available = False
        return self._chroma_available

    @property
    def vector_backend(self) -> str:
        return "chromadb" if self._init_chroma() else "tfidf_cosine_local"

    def ingest_text(
        self,
        course_id: str,
        filename: str,
        text: str,
        uploaded_by: str = "system",
        title: Optional[str] = None,
    ) -> Dict[str, Any]:
        settings = get_settings()
        docs_dir = settings.media_path / "documents" / course_id
        docs_dir.mkdir(parents=True, exist_ok=True)
        safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        target = docs_dir / f"{uuid.uuid4().hex[:8]}_{safe_name}"
        target.write_text(text, encoding="utf-8")
        return self.ingest_file(course_id, target, filename, uploaded_by=uploaded_by, title=title)

    def _store_chunks(
        self,
        course_id: str,
        doc_id: str,
        doc_title: str,
        filename: str,
        chunks: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        db = get_db()
        stored_chunks: List[Dict[str, Any]] = []
        for idx, ch in enumerate(chunks):
            chunk_id = f"{doc_id}_{idx}"
            tokens = tokenize(ch["text"])
            chunk_doc = {
                "id": chunk_id,
                "course_id": course_id,
                "document_id": doc_id,
                "document_title": doc_title,
                "filename": filename,
                "page": ch["page"],
                "section": ch["section"],
                "text": ch["text"],
                "hash": ch["hash"],
                "token_count": len(tokens),
                "created_at": utc_now_iso(),
            }
            db.insert_one("chunks", chunk_doc)
            stored_chunks.append(chunk_doc)

        if self._init_chroma() and stored_chunks:
            try:
                col_name = re.sub(r"[^a-zA-Z0-9_-]", "_", f"course_{course_id}")[:60]
                col = self._chroma_client.get_or_create_collection(name=col_name)
                col.upsert(
                    ids=[c["id"] for c in stored_chunks],
                    documents=[c["text"] for c in stored_chunks],
                    metadatas=[
                        {
                            "course_id": course_id,
                            "document_id": doc_id,
                            "document_title": c["document_title"],
                            "filename": filename,
                            "page": c["page"],
                            "section": c["section"],
                        }
                        for c in stored_chunks
                    ],
                )
            except Exception:
                pass
        return stored_chunks

    def ingest_file(
        self,
        course_id: str,
        file_path: Path,
        filename: str,
        uploaded_by: str = "system",
        title: Optional[str] = None,
    ) -> Dict[str, Any]:
        db = get_db()
        pages = extract_text_pages(file_path, filename)
        chunks = chunk_pages(pages)
        doc_id = str(uuid.uuid4())
        doc_record = {
            "id": doc_id,
            "course_id": course_id,
            "title": title or Path(filename).stem.replace("_", " ").replace("-", " ").title(),
            "filename": filename,
            "storage_path": str(file_path),
            "page_count": len(pages),
            "chunk_count": len(chunks),
            "uploaded_by": uploaded_by,
            "indexed_with": self.vector_backend,
            "created_at": utc_now_iso(),
        }
        db.insert_one("documents", doc_record)
        self._store_chunks(course_id, doc_id, doc_record["title"], filename, chunks)
        return doc_record

    def reindex_document(self, doc_record: Dict[str, Any], raw_text: Optional[str] = None) -> int:
        """Re-chunks an existing document cleanly without touching users, progress, or quizzes."""
        db = get_db()
        doc_id = doc_record["id"]
        course_id = doc_record["course_id"]
        filename = doc_record.get("filename", "notes.txt")
        doc_title = doc_record.get("title", "Course Material")
        pages: List[Tuple[int, str]] = []

        if raw_text and raw_text.strip():
            # Save clean text back to storage path if present
            sp = Path(doc_record.get("storage_path", ""))
            if sp.parent.exists():
                sp.write_text(raw_text, encoding="utf-8")
            blocks = [b.strip() for b in re.split(r"\n{2,}", raw_text) if b.strip()]
            pages = [(i + 1, b) for i, b in enumerate(blocks)]
        else:
            sp = Path(doc_record.get("storage_path", ""))
            if sp.exists():
                pages = extract_text_pages(sp, filename)

        if not pages:
            return 0

        # Re-combine per section smoothly using pseudo-pages
        combined = "\n\n".join(txt for _, txt in pages)
        blocks = [b.strip() for b in re.split(r"\n{2,}", combined) if b.strip()]
        structured_pages: List[Tuple[int, str]] = []
        buf: List[str] = []
        blen = 0
        pnum = 1
        for blk in blocks:
            if blen + len(blk) > 1800 and buf:
                structured_pages.append((pnum, "\n\n".join(buf)))
                pnum += 1
                buf = []
                blen = 0
            buf.append(blk)
            blen += len(blk)
        if buf:
            structured_pages.append((pnum, "\n\n".join(buf)))

        new_chunks = chunk_pages(structured_pages)
        db.delete_many("chunks", {"document_id": doc_id})
        self._store_chunks(course_id, doc_id, doc_title, filename, new_chunks)
        db.update_one("documents", {"id": doc_id}, {"$set": {"chunk_count": len(new_chunks), "page_count": len(structured_pages)}})
        return len(new_chunks)

    def retrieve(
        self,
        query: str,
        course_id: Optional[str] = None,
        top_k: int = 4,
        min_score: float = 0.04,
    ) -> List[Dict[str, Any]]:
        db = get_db()
        courses_map = {c["id"]: c.get("title", "") for c in db.find("courses")}

        # Try ChromaDB first if connected
        if self._init_chroma() and course_id:
            try:
                col_name = re.sub(r"[^a-zA-Z0-9_-]", "_", f"course_{course_id}")[:60]
                col = self._chroma_client.get_or_create_collection(name=col_name)
                if col.count() > 0:
                    res = col.query(query_texts=[query], n_results=min(top_k, col.count()))
                    ids = res.get("ids", [[]])[0]
                    docs = res.get("documents", [[]])[0]
                    metas = res.get("metadatas", [[]])[0]
                    dists = res.get("distances", [[]])[0]
                    results = []
                    for i, cid in enumerate(ids):
                        meta = metas[i] if i < len(metas) else {}
                        dist = dists[i] if i < len(dists) else 1.0
                        score = max(0.0, round(1.0 / (1.0 + float(dist)), 3))
                        if score < 0.25:
                            continue
                        mcid = meta.get("course_id", course_id)
                        results.append({
                            "chunk_id": cid,
                            "course_id": mcid,
                            "course_title": courses_map.get(mcid, ""),
                            "document_id": meta.get("document_id", ""),
                            "document_title": meta.get("document_title", "Course Material"),
                            "filename": meta.get("filename", ""),
                            "page": int(meta.get("page", 1)),
                            "section": meta.get("section", "Section"),
                            "snippet": (docs[i] if i < len(docs) else "")[:420],
                            "text": docs[i] if i < len(docs) else "",
                            "score": score,
                            "retriever": "chromadb",
                        })
                    if results:
                        return results
            except Exception:
                pass

        # Real stemmed TF-IDF cosine similarity retrieval over indexed chunks
        filter_q = {"course_id": course_id} if course_id else {}
        chunks = db.find("chunks", filter_q)
        if not chunks:
            return []

        q_tokens = tokenize(query, stem=True)
        if not q_tokens:
            return []

        # Weight section title & document title higher so asking "Processes" hits Processes section cleanly
        doc_tokens_list = [
            tokenize(c.get("text", ""), stem=True)
            + tokenize(c.get("section", ""), stem=True) * 2
            + tokenize(c.get("document_title", ""), stem=True)
            for c in chunks
        ]
        n_docs = len(chunks)
        df: Counter = Counter()
        for toks in doc_tokens_list:
            for t in set(toks):
                df[t] += 1

        # Require at least one real query term to appear in the chunk corpus
        if not any(t in df for t in q_tokens):
            return []

        def tfidf_vec(toks: List[str]) -> Dict[str, float]:
            tf = Counter(toks)
            total = max(1, len(toks))
            return {
                t: (cnt / total) * (math.log((n_docs + 1) / (df[t] + 1)) + 1.0)
                for t, cnt in tf.items()
                if t in df
            }

        q_vec = tfidf_vec(q_tokens)
        if not q_vec:
            return []
        q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1e-9

        q_set = set(q_tokens)
        scored: List[Tuple[float, Dict[str, Any]]] = []
        for ch, toks in zip(chunks, doc_tokens_list):
            d_vec = tfidf_vec(toks)
            dot = sum(q_vec[t] * d_vec.get(t, 0.0) for t in q_vec)
            d_norm = math.sqrt(sum(v * v for v in d_vec.values())) or 1e-9
            sim = dot / (q_norm * d_norm)

            # Section-heading boost when query mentions the section name
            sec_stems = set(tokenize(ch.get("section", ""), stem=True))
            if sec_stems & q_set:
                sim += 0.22 * (len(sec_stems & q_set) / max(1, len(q_set)))

            # Require actual lexical overlap AND minimum similarity — NO fake 5% fallback dumps!
            if sim >= min_score and (q_set & set(toks)):
                scored.append((sim, ch))

        scored.sort(key=lambda x: x[0], reverse=True)
        if not scored:
            return []

        # Drop weak noise citations that fall far below the top match (e.g., 6% Redis alongside 55% OS)
        top_score = scored[0][0]
        filtered = [
            (score, ch)
            for score, ch in scored
            if score >= max(min_score, top_score * 0.28)
        ]

        return [
            {
                "chunk_id": ch["id"],
                "course_id": ch.get("course_id", ""),
                "course_title": courses_map.get(ch.get("course_id", ""), ""),
                "document_id": ch.get("document_id", ""),
                "document_title": ch.get("document_title", "Course Material"),
                "filename": ch.get("filename", ""),
                "page": int(ch.get("page", 1)),
                "section": ch.get("section", "Section"),
                "snippet": ch.get("text", "")[:420],
                "text": ch.get("text", ""),
                "score": round(min(0.99, float(score)), 3),
                "retriever": "tfidf_cosine_local",
            }
            for score, ch in filtered[:top_k]
        ]


rag_service = RAGService()
