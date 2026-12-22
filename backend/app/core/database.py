import copy
import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import BASE_DIR, get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _matches(doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
    for key, val in query.items():
        if isinstance(val, dict):
            doc_val = doc.get(key)
            if "$in" in val and doc_val not in val["$in"]:
                return False
            if "$ne" in val and doc_val == val["$ne"]:
                return False
            if "$gte" in val and (doc_val is None or doc_val < val["$gte"]):
                return False
            if "$lte" in val and (doc_val is None or doc_val > val["$lte"]):
                return False
        else:
            if doc.get(key) != val:
                return False
    return True


def _apply_update(doc: Dict[str, Any], update: Dict[str, Any]) -> Dict[str, Any]:
    updated = copy.deepcopy(doc)
    if "$set" in update:
        for k, v in update["$set"].items():
            updated[k] = copy.deepcopy(v)
    if "$addToSet" in update:
        for k, v in update["$addToSet"].items():
            arr = list(updated.get(k, []))
            if v not in arr:
                arr.append(copy.deepcopy(v))
            updated[k] = arr
    if "$push" in update:
        for k, v in update["$push"].items():
            arr = list(updated.get(k, []))
            arr.append(copy.deepcopy(v))
            updated[k] = arr
    if "$inc" in update:
        for k, v in update["$inc"].items():
            updated[k] = updated.get(k, 0) + v
    if "$pull" in update:
        for k, v in update["$pull"].items():
            arr = list(updated.get(k, []))
            updated[k] = [x for x in arr if x != v]
    if not any(k.startswith("$") for k in update):
        for k, v in update.items():
            updated[k] = copy.deepcopy(v)
    return updated


class LocalJSONDatabase:
    """Thread-safe local JSON document store used when MONGODB_URI is absent in dev."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._data: Dict[str, List[Dict[str, Any]]] = {}
        self._load()

    def _load(self) -> None:
        with self._lock:
            if self.path.exists():
                try:
                    self._data = json.loads(self.path.read_text(encoding="utf-8"))
                except Exception:
                    self._data = {}
            else:
                self._data = {}

    def _save(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._data, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(self.path)

    def _col(self, name: str) -> List[Dict[str, Any]]:
        if name not in self._data:
            self._data[name] = []
        return self._data[name]

    def find_one(self, collection: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            for doc in self._col(collection):
                if _matches(doc, query):
                    return copy.deepcopy(doc)
            return None

    def find(
        self,
        collection: str,
        query: Optional[Dict[str, Any]] = None,
        sort_by: Optional[str] = None,
        descending: bool = False,
        limit: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        q = query or {}
        with self._lock:
            results = [copy.deepcopy(d) for d in self._col(collection) if _matches(d, q)]
        if sort_by:
            results.sort(key=lambda d: str(d.get(sort_by) or ""), reverse=descending)
        if limit is not None:
            results = results[:limit]
        return results

    def insert_one(self, collection: str, doc: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            record = copy.deepcopy(doc)
            if "id" not in record:
                record["id"] = str(uuid.uuid4())
            if "created_at" not in record:
                record["created_at"] = utc_now_iso()
            self._col(collection).append(record)
            self._save()
            return copy.deepcopy(record)

    def update_one(
        self,
        collection: str,
        query: Dict[str, Any],
        update: Dict[str, Any],
        upsert: bool = False,
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            col = self._col(collection)
            for i, doc in enumerate(col):
                if _matches(doc, query):
                    col[i] = _apply_update(doc, update)
                    col[i]["updated_at"] = utc_now_iso()
                    self._save()
                    return copy.deepcopy(col[i])
            if upsert:
                base = copy.deepcopy(query)
                if "id" not in base:
                    base["id"] = str(uuid.uuid4())
                base["created_at"] = utc_now_iso()
                new_doc = _apply_update(base, update)
                col.append(new_doc)
                self._save()
                return copy.deepcopy(new_doc)
            return None

    def delete_one(self, collection: str, query: Dict[str, Any]) -> bool:
        with self._lock:
            col = self._col(collection)
            for i, doc in enumerate(col):
                if _matches(doc, query):
                    col.pop(i)
                    self._save()
                    return True
            return False

    def delete_many(self, collection: str, query: Dict[str, Any]) -> int:
        with self._lock:
            col = self._col(collection)
            kept = [d for d in col if not _matches(d, query)]
            removed = len(col) - len(kept)
            if removed:
                self._data[collection] = kept
                self._save()
            return removed

    def count_documents(self, collection: str, query: Optional[Dict[str, Any]] = None) -> int:
        return len(self.find(collection, query or {}))

    @property
    def mode(self) -> str:
        return "local_json_fallback"


class MongoDatabaseAdapter:
    """Real MongoDB adapter using PyMongo with automatic indexes."""

    def __init__(self, uri: str, db_name: str) -> None:
        from pymongo import ASCENDING, DESCENDING, MongoClient

        self.client = MongoClient(uri, serverSelectionTimeoutMS=4000)
        # Verify connectivity immediately
        self.client.admin.command("ping")
        self.db = self.client[db_name]
        # Indexes for performance
        self.db["users"].create_index([("email", ASCENDING)], unique=True)
        self.db["users"].create_index([("id", ASCENDING)], unique=True)
        self.db["courses"].create_index([("id", ASCENDING)], unique=True)
        self.db["courses"].create_index([("code", ASCENDING)])
        self.db["documents"].create_index([("course_id", ASCENDING)])
        self.db["chunks"].create_index([("course_id", ASCENDING)])
        self.db["lessons"].create_index([("course_id", ASCENDING)])
        self.db["lessons"].create_index([("id", ASCENDING)], unique=True)
        self.db["progress"].create_index(
            [("user_id", ASCENDING), ("lesson_id", ASCENDING)], unique=True
        )
        self.db["quiz_attempts"].create_index([("user_id", ASCENDING)])
        self.db["viva_sessions"].create_index([("user_id", ASCENDING)])
        self.db["audit_logs"].create_index([("created_at", DESCENDING)])
        self.db["generation_jobs"].create_index([("id", ASCENDING)], unique=True)

    @staticmethod
    def _clean(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if doc is None:
            return None
        d = dict(doc)
        d.pop("_id", None)
        return d

    def find_one(self, collection: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        return self._clean(self.db[collection].find_one(query))

    def find(
        self,
        collection: str,
        query: Optional[Dict[str, Any]] = None,
        sort_by: Optional[str] = None,
        descending: bool = False,
        limit: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        cursor = self.db[collection].find(query or {})
        if sort_by:
            cursor = cursor.sort(sort_by, -1 if descending else 1)
        if limit is not None:
            cursor = cursor.limit(limit)
        return [self._clean(d) for d in cursor]  # type: ignore[misc]

    def insert_one(self, collection: str, doc: Dict[str, Any]) -> Dict[str, Any]:
        record = copy.deepcopy(doc)
        if "id" not in record:
            record["id"] = str(uuid.uuid4())
        if "created_at" not in record:
            record["created_at"] = utc_now_iso()
        self.db[collection].insert_one(copy.deepcopy(record))
        return record

    def update_one(
        self,
        collection: str,
        query: Dict[str, Any],
        update: Dict[str, Any],
        upsert: bool = False,
    ) -> Optional[Dict[str, Any]]:
        mongo_update = copy.deepcopy(update)
        if not any(k.startswith("$") for k in mongo_update):
            mongo_update = {"$set": mongo_update}
        mongo_update.setdefault("$set", {})["updated_at"] = utc_now_iso()
        if upsert:
            mongo_update.setdefault("$setOnInsert", {})
            if "id" not in query:
                mongo_update["$setOnInsert"]["id"] = str(uuid.uuid4())
            mongo_update["$setOnInsert"]["created_at"] = utc_now_iso()
        self.db[collection].update_one(query, mongo_update, upsert=upsert)
        return self.find_one(collection, query)

    def delete_one(self, collection: str, query: Dict[str, Any]) -> bool:
        res = self.db[collection].delete_one(query)
        return res.deleted_count > 0

    def delete_many(self, collection: str, query: Dict[str, Any]) -> int:
        res = self.db[collection].delete_many(query)
        return res.deleted_count

    def count_documents(self, collection: str, query: Optional[Dict[str, Any]] = None) -> int:
        return self.db[collection].count_documents(query or {})

    @property
    def mode(self) -> str:
        return "mongodb"


_db_instance: Any = None
_db_lock = threading.Lock()


def get_db() -> Any:
    global _db_instance
    if _db_instance is not None:
        return _db_instance
    with _db_lock:
        if _db_instance is not None:
            return _db_instance
        settings = get_settings()
        if settings.MONGODB_URI.strip():
            try:
                _db_instance = MongoDatabaseAdapter(
                    settings.MONGODB_URI.strip(), settings.MONGODB_DATABASE
                )
                return _db_instance
            except Exception as exc:
                if not settings.ALLOW_LOCAL_FALLBACK:
                    raise RuntimeError(
                        f"Failed to connect to MongoDB and ALLOW_LOCAL_FALLBACK is false: {exc}"
                    ) from exc
        if not settings.ALLOW_LOCAL_FALLBACK:
            raise RuntimeError(
                "MONGODB_URI is required in production when ALLOW_LOCAL_FALLBACK=false."
            )
        fallback_path = BASE_DIR / "data" / "local_store.json"
        _db_instance = LocalJSONDatabase(fallback_path)
        return _db_instance


def reset_db_for_tests(path: Path) -> LocalJSONDatabase:
    global _db_instance
    _db_instance = LocalJSONDatabase(path)
    return _db_instance


def log_audit(actor_id: str, actor_email: str, action: str, detail: str = "") -> None:
    try:
        get_db().insert_one(
            "audit_logs",
            {
                "actor_id": actor_id,
                "actor_email": actor_email,
                "action": action,
                "detail": detail,
                "created_at": utc_now_iso(),
            },
        )
    except Exception:
        pass
