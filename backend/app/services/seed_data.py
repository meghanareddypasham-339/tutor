from pathlib import Path
from typing import Dict, List

from app.core.config import get_settings
from app.core.database import get_db, utc_now_iso
from app.core.security import hash_password
from app.services.rag_service import rag_service

COURSE_PACKS: List[Dict] = [
    {
        "id": "course-dsa-201",
        "code": "22CS2104",
        "title": "Data Structures & Algorithms",
        "department": "Computer Science & Engineering",
        "semester": "Semester 3",
        "level": "Intermediate",
        "accent": "#E9D5FF",
        "description": "Master trees, graphs, dynamic programming, and asymptotic complexity with visual Mermaid flows and source-grounded problem solving.",
        "instructor_name": "Dr. Rajeshwar Rao",
        "tags": ["Algorithms", "Trees", "Graphs", "DSA"],
        "material_title": "DSA Core Lecture Notes — Unit 1 & 2",
        "material_filename": "dsa_unit1_notes.txt",
        "material_text": """Asymptotic Analysis and Time Complexity
Algorithm efficiency measures how runtime and memory scale as input size n grows. Big-O notation captures the upper bound growth rate, Omega captures the lower bound, and Theta captures a tight bound. Common complexity classes include O(1) constant time, O(log n) logarithmic time as in binary search, O(n) linear time, O(n log n) linearithmic time as in merge sort, and O(n^2) quadratic time as in nested loops.

Stacks and Queues
A stack is a Last-In, First-Out (LIFO) linear data structure supporting push, pop, and peek in O(1) time. Stacks power function call frames, undo history, expression evaluation, and depth-first search (DFS). A queue follows First-In, First-Out (FIFO) ordering with enqueue at the rear and dequeue at the front in O(1) time. Queues power task scheduling, printer buffers, and breadth-first search (BFS).

Binary Search Trees and Traversals
A Binary Search Tree (BST) stores keys so that every key in the left subtree is smaller than the node key and every key in the right subtree is larger. Search, insertion, and deletion run in O(h) time where h is tree height. Balanced BSTs like AVL trees maintain h = O(log n) using single and double rotations. In-order traversal visits left, root, right to yield keys in sorted ascending order. Pre-order visits root first, while post-order visits root last.

Graphs, BFS and DFS
A graph G = (V, E) consists of vertices V and edges E, stored via adjacency lists (O(V + E) space) or adjacency matrices (O(V^2) space). Breadth-First Search explores layer by layer using a queue and finds shortest paths in unweighted graphs in O(V + E) time. Depth-First Search explores branches deeply using a stack or recursion, enabling cycle detection, topological sorting of DAGs, and connected component discovery.

Dynamic Programming
Dynamic Programming solves problems exhibiting optimal substructure and overlapping subproblems by caching intermediate results. Top-down memoization caches recursive results on demand, while bottom-up tabulation fills a table iteratively. Classic applications include Fibonacci numbers, 0/1 Knapsack, Longest Common Subsequence, and shortest paths.""",
        "starter_lesson": {
            "id": "lesson-dsa-bfs-dfs",
            "title": "Stacks, Queues, BFS & DFS Graph Traversal",
            "topic": "Graph Traversal with BFS & DFS",
            "language": "en",
            "slides": [
                {
                    "slide_number": 1,
                    "title": "Why Complexity & Structures Matter",
                    "bullets": [
                        "Big-O gives the upper-bound growth rate of runtime as input size n scales",
                        "Binary search runs in O(log n), merge sort in O(n log n), nested loops in O(n^2)",
                        "Picking the right data structure turns slow scans into O(1) or O(log n) operations",
                    ],
                    "narration": "Welcome to Data Structures and Algorithms! Before diving into graphs, remember that Big-O describes how your algorithm scales with input size n. Choosing the right structure is the superpower behind fast software.",
                    "caption": "Big-O captures upper-bound growth; choosing the right structure makes algorithms fly.",
                    "mermaid": "flowchart LR\n  A[\"O(1) Constant\"] --> B[\"O(log n) Binary Search\"]\n  B --> C[\"O(n) Linear Scan\"]\n  C --> D[\"O(n log n) Merge Sort\"]",
                    "citations": ["DSA Core Lecture Notes — Unit 1 & 2, p.1"],
                },
                {
                    "slide_number": 2,
                    "title": "Stacks (LIFO) vs Queues (FIFO)",
                    "bullets": [
                        "Stack follows Last-In, First-Out — push, pop, and peek all run in O(1)",
                        "Used in call frames, undo history, expression evaluation, and DFS",
                        "Queue follows First-In, First-Out — enqueue at rear, dequeue at front in O(1)",
                        "Used in task scheduling, buffers, and BFS level-order exploration",
                    ],
                    "narration": "A stack works like a neat stack of pancakes: last in, first out. A queue works like a campus canteen line: first in, first out. Notice how stacks naturally drive DFS while queues power BFS!",
                    "caption": "Stacks (LIFO) power DFS and call frames; Queues (FIFO) power BFS and scheduling.",
                    "mermaid": "flowchart TD\n  S[\"Stack (LIFO)\"] --> DFS[\"Depth-First Search\"]\n  Q[\"Queue (FIFO)\"] --> BFS[\"Breadth-First Search\"]",
                    "citations": ["DSA Core Lecture Notes — Unit 1 & 2, p.1"],
                },
                {
                    "slide_number": 3,
                    "title": "Breadth-First Search (BFS) & Shortest Paths",
                    "bullets": [
                        "Represents graph G=(V,E) with adjacency lists using O(V + E) memory",
                        "BFS explores neighbors level by level using a FIFO queue",
                        "Time complexity is O(V + E) across all reachable vertices and edges",
                        "Guarantees shortest path length in unweighted graphs",
                    ],
                    "narration": "BFS radiates outward like ripples in a pond. Because it visits vertices layer by layer using a queue, the very first time it reaches a node in an unweighted graph is guaranteed to be a shortest path.",
                    "caption": "BFS explores layer by layer with a queue and guarantees unweighted shortest paths.",
                    "mermaid": "flowchart LR\n  Start[\"Start Vertex\"] --> L1[\"Layer 1 Neighbors\"]\n  L1 --> L2[\"Layer 2 Neighbors\"]\n  L2 --> Goal[\"Shortest Path Found\"]",
                    "citations": ["DSA Core Lecture Notes — Unit 1 & 2, p.1"],
                },
                {
                    "slide_number": 4,
                    "title": "Depth-First Search (DFS) & Applications",
                    "bullets": [
                        "Explores one branch as deeply as possible before backtracking",
                        "Implemented via recursion or an explicit LIFO stack in O(V + E) time",
                        "Essential for cycle detection, topological sorting of DAGs, and components",
                        "Combine with BST traversals: in-order produces sorted ascending keys",
                    ],
                    "narration": "DFS dives deep into a path before backtracking, making it perfect for detecting cycles and topologically sorting directed acyclic graphs.",
                    "caption": "DFS dives deep via recursion or a stack — ideal for cycle detection and topological sort.",
                    "mermaid": "",
                    "citations": ["DSA Core Lecture Notes — Unit 1 & 2, p.1"],
                },
                {
                    "slide_number": 5,
                    "title": "Quick Recap & Dynamic Programming Bridge",
                    "bullets": [
                        "Stack = LIFO -> DFS; Queue = FIFO -> BFS; both run in O(V + E)",
                        "Balanced BSTs keep height O(log n) for fast search, insert, and delete",
                        "Next up: Dynamic Programming caches overlapping subproblems via memoization",
                    ],
                    "narration": "Awesome job! You have mastered linear structures and core graph traversals. Ready to celebrate and try the quick Knowledge Check?",
                    "caption": "Awesome job! Let's jump into your Knowledge Check to earn XP.",
                    "mermaid": "",
                    "citations": ["DSA Core Lecture Notes — Unit 1 & 2, p.1"],
                },
            ],
        },
        "quiz": {
            "id": "quiz-dsa-1",
            "title": "Graph Traversal & Complexity Quiz",
            "topic": "Graph Traversal",
            "questions": [
                {
                    "id": "q1",
                    "question": "Which data structure guarantees that BFS explores a graph level by level?",
                    "options": ["Stack (LIFO)", "Queue (FIFO)", "Binary Heap", "Hash Set only"],
                    "answer_index": 1,
                    "explanation": "BFS uses a FIFO queue so vertices discovered earlier are expanded first, layer by layer.",
                },
                {
                    "id": "q2",
                    "question": "What is the time complexity of BFS using an adjacency list on G = (V, E)?",
                    "options": ["O(1)", "O(log V)", "O(V + E)", "O(V^2 log E)"],
                    "answer_index": 2,
                    "explanation": "Each vertex is enqueued once and each edge is inspected at most twice, giving O(V + E).",
                },
                {
                    "id": "q3",
                    "question": "Which BST traversal produces keys in sorted ascending order?",
                    "options": ["Pre-order", "Post-order", "Level-order", "In-order"],
                    "answer_index": 3,
                    "explanation": "In-order visits Left -> Root -> Right, yielding sorted keys in any Binary Search Tree.",
                },
                {
                    "id": "q4",
                    "question": "Which approach solves overlapping subproblems by filling a table iteratively?",
                    "options": ["Bottom-up tabulation", "Greedy swapping", "Linear probing", "Randomized pivot"],
                    "answer_index": 0,
                    "explanation": "Bottom-up DP tabulation iteratively computes smaller subproblems first and stores them in a table.",
                },
            ],
        },
    },
    {
        "id": "course-redis-301",
        "code": "22CS3208",
        "title": "Distributed Caching & Redis",
        "department": "Computer Science & Engineering",
        "semester": "Semester 5",
        "level": "Intermediate",
        "accent": "#D1FAE5",
        "description": "Hands-on exploration of in-memory data stores, Redis structures, persistence, caching strategies, and low-latency backends.",
        "instructor_name": "Dr. Rajeshwar Rao",
        "tags": ["Redis", "Caching", "Databases", "Systems"],
        "material_title": "Redis Fundamentals Material",
        "material_filename": "redis_fundamentals.txt",
        "use_file": "redis_fundamentals.txt",
        "starter_lesson": {
            "id": "lesson-redis-intro",
            "title": "In-Memory Caching with Redis",
            "topic": "Redis Architecture & Core Structures",
            "language": "en",
            "slides": [
                {
                    "slide_number": 1,
                    "title": "Why Redis for High-Speed Applications?",
                    "bullets": [
                        "Redis is an in-memory key-value data store delivering sub-millisecond reads",
                        "Supports rich structures: Strings, Hashes, Lists, Sets, and Sorted Sets",
                        "Widely used for caching, session storage, rate limiting, and leaderboards",
                    ],
                    "narration": "Welcome to Distributed Caching and Redis! By serving data straight from RAM instead of spinning disks, Redis keeps modern university portals and APIs blazingly fast.",
                    "caption": "Redis serves rich data structures directly from RAM for sub-millisecond latency.",
                    "mermaid": "flowchart LR\n  App[\"FastAPI App\"] --> Check{\"Cache Hit?\"}\n  Check -- \"Yes\" --> Redis[\"Redis (RAM)\"]\n  Check -- \"No\" --> DB[\"MongoDB Atlas\"]\n  DB --> Redis",
                    "citations": ["Redis Fundamentals Material, p.1"],
                },
                {
                    "slide_number": 2,
                    "title": "Core Patterns & Persistence Options",
                    "bullets": [
                        "Cache-aside pattern checks Redis first, then populates on a database miss",
                        "TTL (Time-To-Live) expires stale keys automatically to bound memory usage",
                        "Persistence options like RDB snapshots and AOF logs protect against restarts",
                    ],
                    "narration": "Think of TTL as a gentle expiry sticker on cached data so your memory stays tidy and fresh. Persistence snapshots ensure you don't lose critical state on restart.",
                    "caption": "Combine Cache-Aside, TTL expiry, and RDB/AOF persistence for reliable speed.",
                    "mermaid": "flowchart TD\n  Write[\"Write Operation\"] --> RDB[\"RDB Snapshot\"]\n  Write --> AOF[\"Append-Only File\"]",
                    "citations": ["Redis Fundamentals Material, p.1"],
                },
                {
                    "slide_number": 3,
                    "title": "Lesson Summary & Next Steps",
                    "bullets": [
                        "In-memory structures unlock instant caching, sessions, and queues",
                        "Always set sensible TTLs and monitor cache hit ratio",
                        "Download the KLH PowerPoint deck or ask MO-Bot about specific commands",
                    ],
                    "narration": "Fantastic! You now know why Redis is a superstar in distributed backend design. Let's take the Redis quiz to lock in your XP!",
                    "caption": "Great work! Try the Redis quiz in Quiz Arena next.",
                    "mermaid": "",
                    "citations": ["Redis Fundamentals Material, p.1"],
                },
            ],
        },
        "quiz": {
            "id": "quiz-redis-1",
            "title": "Redis & Caching Essentials",
            "topic": "Distributed Caching",
            "questions": [
                {
                    "id": "rq1",
                    "question": "Why does Redis deliver significantly lower read latency than typical disk databases?",
                    "options": ["It skips TCP networking", "It stores primary datasets in RAM", "It disables keys", "It compresses everything into PDF"],
                    "answer_index": 1,
                    "explanation": "Redis keeps its working dataset in main memory (RAM), avoiding slow disk seeks.",
                },
                {
                    "id": "rq2",
                    "question": "What does TTL (Time-To-Live) accomplish for a cached Redis key?",
                    "options": ["Encrypts the key", "Automatically expires the key after a set duration", "Replicates to MongoDB", "Converts it to a table"],
                    "answer_index": 1,
                    "explanation": "TTL sets an expiration timer so stale entries are purged automatically.",
                },
                {
                    "id": "rq3",
                    "question": "In the cache-aside pattern, what happens on a cache miss?",
                    "options": ["Return 404 immediately", "Read from primary DB and populate Redis", "Shut down the cache", "Ignore the request"],
                    "answer_index": 1,
                    "explanation": "On a miss, the app queries the primary DB, returns the data, and caches it in Redis for future hits.",
                },
            ],
        },
    },
    {
        "id": "course-ai-401",
        "code": "22AI3102",
        "title": "Applied Machine Learning & RAG",
        "department": "AI & Data Science",
        "semester": "Semester 5",
        "level": "Advanced",
        "accent": "#FCE7F3",
        "description": "Learn embeddings, vector databases like ChromaDB, Retrieval-Augmented Generation, grounding, citations, and local LLM serving via Ollama.",
        "instructor_name": "Dr. Kavitha Reddy",
        "tags": ["RAG", "LLMs", "ChromaDB", "Embeddings"],
        "material_title": "RAG & Grounded AI Systems Guide",
        "material_filename": "rag_systems_guide.txt",
        "material_text": """Retrieval-Augmented Generation (RAG) Overview
RAG combines information retrieval with generative language models so answers stay grounded in verified external documents instead of relying purely on parametric memory. The workflow has two phases: indexing (parse documents, split into overlapping chunks, compute dense embeddings, store in a vector database such as ChromaDB) and querying (embed the user question, retrieve top-k similar chunks via cosine similarity, inject retrieved chunks into the prompt, and generate a cited response).

Chunking and Citations
Chunk size balances context completeness and retrieval precision. Typical lecture-note chunks range between 400 and 800 characters with 80 to 150 characters of overlap so definitions are not sliced mid-sentence. Storing metadata—filename, document title, page number, and section heading—with each chunk enables accurate inline citations that students and faculty can audit.

Embeddings and Vector Similarity
Sentence Transformers map text into dense numerical vectors where semantically similar sentences lie close together. Cosine similarity measures the angle between two vectors: score = (A · B) / (||A|| ||B||). Values close to 1.0 indicate strong semantic alignment.

Online vs Offline AI Serving
Hosted cloud models such as Gemini Flash provide rapid multilingual reasoning and synthesis with minimal local GPU requirements. For disconnected classrooms, local runtimes like Ollama serving Gemma models combined with local Sentence Transformer embeddings, ChromaDB, Piper TTS, and Faster Whisper enable genuine offline teaching with full privacy.""",
        "starter_lesson": {
            "id": "lesson-rag-pipeline",
            "title": "Building Source-Grounded RAG Tutors",
            "topic": "RAG Pipeline & Citations",
            "language": "en",
            "slides": [
                {
                    "slide_number": 1,
                    "title": "What Is Retrieval-Augmented Generation?",
                    "bullets": [
                        "RAG pairs vector retrieval with LLMs to reduce hallucinations",
                        "Answers are grounded in verified course notes instead of guesswork",
                        "Every factual claim carries an auditable source citation",
                    ],
                    "narration": "Welcome to Applied Machine Learning and RAG! RAG is the very architecture powering MO-Bot right now, keeping every answer anchored to your real KLH course notes.",
                    "caption": "RAG grounds AI answers in verified source documents with auditable citations.",
                    "mermaid": "flowchart LR\n  Q[\"Student Question\"] --> R[\"Vector Retriever\"]\n  R --> C[\"Top-k Chunks\"]\n  C --> LLM[\"Gemini / Ollama Gemma\"]\n  LLM --> A[\"Cited Answer\"]",
                    "citations": ["RAG & Grounded AI Systems Guide, p.1"],
                },
                {
                    "slide_number": 2,
                    "title": "Chunking, Embeddings & Cosine Similarity",
                    "bullets": [
                        "Overlapping chunks (400-800 chars) avoid splitting definitions mid-sentence",
                        "Metadata records filename, page number, and heading for citation cards",
                        "Cosine similarity measures semantic closeness between query and chunk vectors",
                    ],
                    "narration": "Good chunking is like slicing a textbook carefully so each card keeps full meaning. Cosine similarity then spots the closest cards mathematically.",
                    "caption": "Overlapping chunks + cosine similarity retrieve the most relevant passages.",
                    "mermaid": "flowchart TD\n  PDF[\"Course PDF\"] --> Split[\"Chunking + Overlap\"]\n  Split --> Embed[\"Sentence Transformers\"]\n  Embed --> Chroma[\"ChromaDB Store\"]",
                    "citations": ["RAG & Grounded AI Systems Guide, p.1"],
                },
                {
                    "slide_number": 3,
                    "title": "Online Gemini vs Local Offline Ollama",
                    "bullets": [
                        "Hosted mode uses Gemini Flash for fast multilingual (EN/TE/HI) tutoring",
                        "Local offline mode uses Ollama + Gemma + ChromaDB + Piper + Whisper",
                        "Dual-mode architecture guarantees privacy and uninterrupted campus demos",
                    ],
                    "narration": "Whether you're on cloud Wi-Fi or completely offline in a lecture hall, MO-Bot's dual-mode architecture keeps teaching smoothly.",
                    "caption": "Hosted Gemini Flash + Local Offline Ollama Gemma keep learning unstoppable.",
                    "mermaid": "",
                    "citations": ["RAG & Grounded AI Systems Guide, p.1"],
                },
            ],
        },
        "quiz": {
            "id": "quiz-rag-1",
            "title": "RAG & Embeddings Mastery Check",
            "topic": "RAG & Embeddings",
            "questions": [
                {
                    "id": "ragq1",
                    "question": "Why do RAG pipelines include character overlap between adjacent text chunks?",
                    "options": ["To inflate storage size", "To prevent definitions from being cut off mid-sentence", "To disable metadata", "To skip embeddings"],
                    "answer_index": 1,
                    "explanation": "Overlap preserves context across chunk boundaries so sentences and definitions stay intact.",
                },
                {
                    "id": "ragq2",
                    "question": "Which similarity metric compares the angle between two embedding vectors?",
                    "options": ["Cosine similarity", "Bubble sort", "Hash modulo", "CRC32 checksum"],
                    "answer_index": 0,
                    "explanation": "Cosine similarity computes (A · B) / (||A|| ||B||), measuring directional alignment.",
                },
                {
                    "id": "ragq3",
                    "question": "Which local stack enables offline teaching without internet after setup?",
                    "options": ["Cloud-only API", "Ollama + Gemma + ChromaDB + Piper + Faster Whisper", "Static HTML only", "Remote FTP"],
                    "answer_index": 1,
                    "explanation": "Running Ollama, ChromaDB, local embeddings, Piper TTS, and Faster Whisper locally works fully offline.",
                },
            ],
        },
    },
    {
        "id": "course-os-202",
        "code": "22CS2205",
        "title": "Operating Systems & Concurrency",
        "department": "Computer Science & Engineering",
        "semester": "Semester 4",
        "level": "Beginner",
        "accent": "#FFDDD2",
        "description": "Explore CPU scheduling, processes vs threads, deadlocks, semaphores, and virtual memory with animated classroom walkthroughs.",
        "instructor_name": "Dr. Kavitha Reddy",
        "tags": ["OS", "Scheduling", "Deadlocks", "Memory"],
        "material_title": "Operating Systems Essentials",
        "material_filename": "os_essentials.txt",
        "material_text": """Processes, Threads and CPU Scheduling
A process is an executing program with its own isolated address space, while threads share code, data, and heap memory within a process for lightweight concurrency. CPU scheduling selects which ready process runs next. First-Come First-Served (FCFS) is simple but can cause the convoy effect. Shortest Job First (SJF) minimizes average waiting time. Round Robin assigns a fixed time quantum to guarantee fair responsiveness in time-sharing systems.

Synchronization and Deadlocks
Race conditions occur when concurrent threads access shared mutable state without synchronization. Mutex locks and counting semaphores enforce mutual exclusion on critical sections. A deadlock arises only when all four Coffman conditions hold simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Breaking any single condition prevents deadlock.

Virtual Memory and Paging
Paging divides logical memory into fixed-size pages and physical memory into frames, mapped via a page table. When a referenced page is not in RAM, a page fault triggers disk loading. LRU (Least Recently Used) page replacement evicts the page unused for the longest time to minimize page faults.""",
        "starter_lesson": {
            "id": "lesson-os-deadlocks",
            "title": "Scheduling, Synchronization & Deadlocks",
            "topic": "Deadlocks & Coffman Conditions",
            "language": "en",
            "slides": [
                {
                    "slide_number": 1,
                    "title": "Processes vs Threads & Scheduling",
                    "bullets": [
                        "Processes have isolated address spaces; threads share memory inside a process",
                        "SJF minimizes average waiting time; Round Robin maximizes fair responsiveness",
                        "Choosing a time quantum balances context-switch overhead against latency",
                    ],
                    "narration": "Welcome to Operating Systems! Let's look at how the OS juggles dozens of apps fairly using scheduling algorithms like Round Robin and Shortest Job First.",
                    "caption": "Round Robin brings fairness with a time quantum; SJF minimizes waiting time.",
                    "mermaid": "flowchart LR\n  Ready[\"Ready Queue\"] --> Sched[\"CPU Scheduler\"]\n  Sched --> Run[\"Running Process\"]\n  Run -- \"Quantum Expired\" --> Ready",
                    "citations": ["Operating Systems Essentials, p.1"],
                },
                {
                    "slide_number": 2,
                    "title": "The Four Coffman Conditions for Deadlock",
                    "bullets": [
                        "Mutual Exclusion: at least one resource is non-shareable",
                        "Hold and Wait: a process holds one resource while waiting for another",
                        "No Preemption: resources cannot be forcibly taken away",
                        "Circular Wait: a closed cycle of processes waiting on each other",
                    ],
                    "narration": "A deadlock needs all four Coffman conditions at the exact same time. Break just one link in the chain, and deadlock cannot occur!",
                    "caption": "Break any ONE of the four Coffman conditions to prevent deadlocks.",
                    "mermaid": "flowchart TD\n  A[\"Mutual Exclusion\"] --> B[\"Hold and Wait\"]\n  B --> C[\"No Preemption\"]\n  C --> D[\"Circular Wait\"]\n  D --> A",
                    "citations": ["Operating Systems Essentials, p.1"],
                },
            ],
        },
        "quiz": {
            "id": "quiz-os-1",
            "title": "OS Scheduling & Deadlocks Check",
            "topic": "Operating Systems",
            "questions": [
                {
                    "id": "osq1",
                    "question": "Which scheduling algorithm gives every ready process a fixed time quantum?",
                    "options": ["Round Robin", "FCFS", "Batch FIFO", "Static Priority"],
                    "answer_index": 0,
                    "explanation": "Round Robin preempts running processes after one time quantum to maintain responsiveness.",
                },
                {
                    "id": "osq2",
                    "question": "How many Coffman conditions must hold simultaneously for a deadlock to occur?",
                    "options": ["Two", "Three", "All four", "One"],
                    "answer_index": 2,
                    "explanation": "Deadlock requires Mutual Exclusion, Hold and Wait, No Preemption, AND Circular Wait.",
                },
            ],
        },
    },
]


def ensure_seed_data() -> None:
    settings = get_settings()
    if not settings.ENABLE_SEED_DEMO:
        return
    db = get_db()

    # Seed users (idempotent)
    demo_users = [
        {
            "id": "user-student-ananya",
            "name": "Ananya Sharma",
            "email": "ananya@klh.edu.in",
            "password_hash": hash_password("Student@123"),
            "role": "student",
            "department": "Computer Science & Engineering",
            "preferred_language": "en",
            "daily_goal_minutes": 30,
            "avatar_color": "#FCE7F3",
            "enrolled_courses": ["course-dsa-201", "course-ai-401", "course-redis-301"],
        },
        {
            "id": "user-faculty-rajesh",
            "name": "Dr. Rajeshwar Rao",
            "email": "dr.rajesh@klh.edu.in",
            "password_hash": hash_password("Faculty@123"),
            "role": "faculty",
            "department": "Computer Science & Engineering",
            "preferred_language": "en",
            "daily_goal_minutes": 45,
            "avatar_color": "#E9D5FF",
            "enrolled_courses": ["course-dsa-201", "course-redis-301"],
        },
        {
            "id": "user-admin-klh",
            "name": "KLH Platform Admin",
            "email": "admin@klh.edu.in",
            "password_hash": hash_password("Admin@123"),
            "role": "admin",
            "department": "Academic Technology",
            "preferred_language": "en",
            "daily_goal_minutes": 30,
            "avatar_color": "#D1FAE5",
            "enrolled_courses": [],
        },
    ]

    for u in demo_users:
        if not db.find_one("users", {"email": u["email"]}):
            db.insert_one("users", {**u, "created_at": utc_now_iso()})

    # Seed courses, real indexed RAG documents, starter lessons, and quizzes
    sample_dir = Path(settings.SAMPLE_COURSES_DIR)
    for pack in COURSE_PACKS:
        if not db.find_one("courses", {"id": pack["id"]}):
            db.insert_one(
                "courses",
                {
                    "id": pack["id"],
                    "code": pack["code"],
                    "title": pack["title"],
                    "department": pack["department"],
                    "semester": pack["semester"],
                    "level": pack["level"],
                    "accent": pack["accent"],
                    "description": pack["description"],
                    "instructor_name": pack["instructor_name"],
                    "instructor_id": "user-faculty-rajesh",
                    "tags": pack["tags"],
                    "published": True,
                    "created_at": utc_now_iso(),
                },
            )
            # Index actual course material into RAG
            if "use_file" in pack and (sample_dir / pack["use_file"]).exists():
                text = (sample_dir / pack["use_file"]).read_text(encoding="utf-8", errors="ignore")
            else:
                text = pack.get("material_text", "")
            if text.strip():
                rag_service.ingest_text(
                    course_id=pack["id"],
                    filename=pack["material_filename"],
                    text=text,
                    uploaded_by="user-faculty-rajesh",
                    title=pack["material_title"],
                )

        # Starter lesson
        sl = pack["starter_lesson"]
        if not db.find_one("lessons", {"id": sl["id"]}):
            db.insert_one(
                "lessons",
                {
                    **sl,
                    "course_id": pack["id"],
                    "course_title": pack["title"],
                    "course_code": pack["code"],
                    "published": True,
                    "ai_provider": "seeded_klh_pack",
                    "created_by": "user-faculty-rajesh",
                    "created_at": utc_now_iso(),
                },
            )

        # Starter quiz
        qz = pack["quiz"]
        if not db.find_one("quizzes", {"id": qz["id"]}):
            db.insert_one(
                "quizzes",
                {
                    **qz,
                    "course_id": pack["id"],
                    "course_title": pack["title"],
                    "created_by": "user-faculty-rajesh",
                    "created_at": utc_now_iso(),
                },
            )

    # Re-chunk existing seeded course packs cleanly if older mid-word chunks exist
    # (preserves ALL user accounts, progress, quiz attempts, viva sessions & audit logs!)
    for pack in COURSE_PACKS:
        existing_chunks = db.find("chunks", {"course_id": pack["id"]})
        has_broken_chunk = any(
            (ch.get("text", "").startswith(("utable ", "ing ", "tion ")) or len(existing_chunks) <= 2)
            for ch in existing_chunks
        )
        if existing_chunks and has_broken_chunk:
            if "use_file" in pack and (sample_dir / pack["use_file"]).exists():
                raw_text = (sample_dir / pack["use_file"]).read_text(encoding="utf-8", errors="ignore")
            else:
                raw_text = pack.get("material_text", "")
            for doc in db.find("documents", {"course_id": pack["id"], "filename": pack["material_filename"]}):
                rag_service.reindex_document(doc, raw_text=raw_text)

    # Note: We intentionally DO NOT fabricate fake quiz attempts, fake streaks, or fake progress stats!
    # Student stats start clean and grow strictly from real actions in the database.
