from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from app.services.rag_service import rag_service

app = FastAPI(title="MO-Bot RAG Microservice", version="1.0.0")


class QueryBody(BaseModel):
    query: str
    course_id: str | None = None
    top_k: int = 4


@app.get("/health")
async def health():
    return {"service": "rag-service", "vector_backend": rag_service.vector_backend, "status": "ok"}


@app.post("/retrieve")
async def retrieve(body: QueryBody):
    if not body.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    return {"results": rag_service.retrieve(body.query, course_id=body.course_id, top_k=body.top_k)}
