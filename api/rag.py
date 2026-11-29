from __future__ import annotations

import io
import re
from dataclasses import dataclass
from typing import List, Sequence

from pypdf import PdfReader


ARABIC_DIACRITICS_RE = re.compile(r"[\u0617-\u061A\u064B-\u0652\u0670\u0640]")
NON_WORD_RE = re.compile(r"[^\w\u0600-\u06FF]+", re.UNICODE)

STOP_WORDS = {
    "في", "من", "على", "إلى", "عن", "مع", "هذا", "هذه", "ذلك", "التي", "الذي",
    "ما", "هو", "هي", "أن", "إن", "لا", "نعم", "أو", "و", "ثم", "بين", "كل",
    "the", "and", "of", "in", "to", "a", "an", "is", "are", "was", "for", "on", "with", "what", "how", "why",
}


def normalize_text(text: str) -> str:
    """Normalize Arabic and English text for accurate bilingual keyword indexing and RAG lookup."""
    if not text:
        return ""
    cleaned = ARABIC_DIACRITICS_RE.sub("", text)
    cleaned = (
        cleaned.replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
        .replace("ؤ", "و")
        .replace("ئ", "ي")
    )
    return cleaned.lower().strip()


def tokenize(text: str) -> List[str]:
    norm = normalize_text(text)
    tokens = [t for t in NON_WORD_RE.split(norm) if len(t) >= 2 and t not in STOP_WORDS]
    return tokens


@dataclass
class ExtractedPage:
    page_number: int
    text: str


@dataclass
class RagChunk:
    document_id: str
    document_title: str
    page_number: int
    chunk_index: int
    content: str
    normalized_content: str


@dataclass
class RetrievedCitation:
    document_id: str
    title: str
    page_number: int
    excerpt: str
    score: float


def extract_pdf_pages(pdf_bytes: bytes) -> List[ExtractedPage]:
    """Extract readable text page by page from an uploaded PDF file."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages: List[ExtractedPage] = []
    for idx, page in enumerate(reader.pages, start=1):
        raw = page.extract_text() or ""
        cleaned = re.sub(r"\s+", " ", raw).strip()
        if cleaned:
            pages.append(ExtractedPage(page_number=idx, text=cleaned))
    return pages


def chunk_pages(
    document_id: str,
    document_title: str,
    pages: Sequence[ExtractedPage],
    chunk_size: int = 850,
    overlap: int = 120,
) -> List[RagChunk]:
    """Split extracted pages into overlapping chunks while preserving exact page numbers."""
    chunks: List[RagChunk] = []
    chunk_idx = 0
    for page in pages:
        text = page.text.strip()
        if not text:
            continue
        start = 0
        while start < len(text):
            end = min(len(text), start + chunk_size)
            slice_text = text[start:end].strip()
            if slice_text:
                chunks.append(
                    RagChunk(
                        document_id=document_id,
                        document_title=document_title,
                        page_number=page.page_number,
                        chunk_index=chunk_idx,
                        content=slice_text,
                        normalized_content=normalize_text(slice_text),
                    )
                )
                chunk_idx += 1
            if end >= len(text):
                break
            start = max(start + 1, end - overlap)
    return chunks


def chunk_plain_text(
    document_id: str,
    document_title: str,
    full_text: str,
    chunk_size: int = 850,
) -> List[RagChunk]:
    """Index published article/research/lecture text as page 1 chunks if no PDF pages exist."""
    cleaned = re.sub(r"\s+", " ", (full_text or "")).strip()
    if not cleaned:
        return []
    return chunk_pages(
        document_id=document_id,
        document_title=document_title,
        pages=[ExtractedPage(page_number=1, text=cleaned)],
        chunk_size=chunk_size,
    )


def retrieve_relevant_chunks(
    query: str,
    stored_chunks: Sequence[dict],
    top_k: int = 4,
) -> List[RetrievedCitation]:
    """Retrieve the highest-scoring library chunks relevant to a user query."""
    if not query.strip() or not stored_chunks:
        return []

    q_norm = normalize_text(query)
    q_tokens = set(tokenize(query))
    if not q_tokens:
        return []

    scored: List[RetrievedCitation] = []
    for row in stored_chunks:
        title = str(row.get("document_title", ""))
        content = str(row.get("content", ""))
        norm_content = str(row.get("normalized_content") or normalize_text(content))
        norm_title = normalize_text(title)
        combined = f"{norm_title} {norm_content}"

        overlap_hits = sum(1 for tok in q_tokens if tok in combined)
        if overlap_hits == 0:
            continue

        title_hits = sum(1 for tok in q_tokens if tok in norm_title)
        phrase_bonus = 2.0 if len(q_norm) >= 6 and q_norm in norm_content else 0.0
        score = overlap_hits / max(len(q_tokens), 1) + (title_hits * 0.35) + phrase_bonus

        excerpt = content[:360].strip()
        if len(content) > 360:
            excerpt += "..."

        scored.append(
            RetrievedCitation(
                document_id=str(row.get("document_id", "")),
                title=title,
                page_number=int(row.get("page_number", 1)),
                excerpt=excerpt,
                score=round(score, 4),
            )
        )

    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:top_k]
