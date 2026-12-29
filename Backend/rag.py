from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, Query
from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain_community.embeddings.fastembed import FastEmbedEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_text_splitters import RecursiveCharacterTextSplitter

FOLDER = Path(__file__).parent / "knowledge"
MAX_DISTANCE = 0.9  # lower is stricter; tune with test questions
router = APIRouter()


@lru_cache
def get_index():
    """Load, chunk and embed the documents once."""
    docs = []
    for path in FOLDER.iterdir():
        if path.suffix == ".pdf":
            docs += PyPDFLoader(str(path)).load()
        elif path.suffix in (".txt", ".md"):
            docs += TextLoader(str(path), encoding="utf-8").load()
    splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=100)
    return FAISS.from_documents(splitter.split_documents(docs), FastEmbedEmbeddings(batch_size=4, threads=1))


@router.get("/api/ask")
def ask(question: str = Query(..., min_length=3, max_length=300)):
    found = get_index().similarity_search_with_score(question, k=3)
    passages = [
        {"text": d.page_content,
         "source": Path(d.metadata["source"]).name,
         "page": d.metadata["page"] + 1 if "page" in d.metadata else None}
        for d, score in found if score <= MAX_DISTANCE
    ]
    return {"enough": bool(passages), "passages": passages}