"""
Build Ask Baousala's knowledge base (the "R" in RAG = Retrieval).

1. Read the sources:
   - AUI Student Handbook 2026-2027 (one line per page)
   - AUI Catalog 2025-2026 (pages separated by form-feed characters)
   - every page of aui.ma (from crawl_aui.py)
   - the 189 faculty profiles (office, office hours, extension, courses)
2. Cut them into small overlapping chunks (about 1,200 characters).
3. Turn each chunk into a vector (a list of 384 numbers) with a local multilingual model,
   so we can later find the chunks whose meaning is closest to a question.

Output (backend/data/kb/): chunks.jsonl + embeddings.npy
Run from the backend folder:  .venv\\Scripts\\python.exe scripts\\build_kb.py
It takes a few minutes on a normal laptop.
"""
import json
import re
import time
from pathlib import Path

import numpy as np

BACKEND = Path(__file__).resolve().parents[1]
SRC = BACKEND.parent / "research" / "sources"
OUT = BACKEND / "data" / "kb"
# Multilingual (English, French, Arabic...) model that runs locally. Same name in app/rag.py.
LOCAL_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
CHUNK, OVERLAP = 1200, 200

HANDBOOK = "AUI Student Handbook 2026–2027"
CATALOG = "AUI Catalog 2025–2026"


def clean(text: str) -> str:
    text = text.replace(" ", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" ?\n ?", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split(text: str) -> list[str]:
    """Cut text into ~CHUNK-character pieces, preferring to cut at line or sentence ends."""
    text = clean(text)
    if len(text) <= CHUNK:
        return [text] if len(text) > 40 else []
    pieces, start = [], 0
    while start < len(text):
        end = min(len(text), start + CHUNK)
        if end < len(text):
            cut = max(text.rfind("\n", start + CHUNK // 2, end), text.rfind(". ", start + CHUNK // 2, end))
            if cut > start:
                end = cut + 1
        piece = text[start:end].strip()
        if len(piece) > 40:
            pieces.append(piece)
        if end >= len(text):
            break
        start = max(end - OVERLAP, start + 1)
    return pieces


def load_chunks() -> list[dict]:
    chunks = []

    # 1) Student Handbook: each line is "<page>  <text>"
    for line in (SRC / "aui_student_handbook_2026_2027.txt").read_text(encoding="utf-8").splitlines():
        m = re.match(r'^\s*"?(\d+)\s+(.*)$', line)
        if not m:
            continue
        page, text = int(m.group(1)), re.sub(r"\s{2,}", " ", m.group(2))
        for piece in split(text):
            chunks.append({"source": HANDBOOK, "kind": "handbook", "page": page, "url": None, "title": f"{HANDBOOK}, p. {page}", "text": piece})

    # 2) Catalog: pages separated by \f
    pages = (SRC / "aui_catalog_2025_2026_raw.txt").read_text(encoding="utf-8").split("\f")
    for i, text in enumerate(pages, start=1):
        text = re.sub(r"Al Akhawayn University\s*\d*\s*2025-2026\s*w w w\. a u i \. m a", " ", text)
        for piece in split(text):
            chunks.append({"source": CATALOG, "kind": "catalog", "page": i, "url": None, "title": f"{CATALOG}, p. {i}", "text": piece})

    # 3) aui.ma pages (faculty profiles come from the structured file instead)
    for line in (SRC / "aui_site_pages.jsonl").read_text(encoding="utf-8").splitlines():
        p = json.loads(line)
        if "/teacher-bio/" in p["url"]:
            continue
        title = re.sub(r"\s*\|\s*Al Akhawayn University.*$", "", p["title"] or "").strip() or p["url"]
        for piece in split(p["text"]):
            chunks.append({"source": "aui.ma", "kind": "website", "page": None, "url": p["url"], "title": title, "text": piece})

    # 4) Faculty profiles, one chunk per professor
    for f in json.loads((SRC / "aui_faculty_profiles.json").read_text(encoding="utf-8")):
        if not f.get("name"):
            continue
        parts = [f"{f['name']} — {f.get('title') or 'Faculty member'} at Al Akhawayn University."]
        if f.get("school"): parts.append(f"School: {f['school']}.")
        parts.append(f"Office: {f.get('office') or 'not listed'}.")
        parts.append(f"Office hours: {f.get('officeHours') or 'not listed'}.")
        if f.get("extension"): parts.append(f"Phone / extension: {f['extension']}.")
        if f.get("courses"): parts.append("Courses taught: " + "; ".join(f["courses"]) + ".")
        chunks.append({"source": "aui.ma", "kind": "faculty", "page": None, "url": f["url"], "title": f"Faculty profile: {f['name']}", "text": " ".join(parts)})

    for i, c in enumerate(chunks):
        c["id"] = i
    return chunks


def windows(text: str, size: int = 450, step: int = 350) -> list[str]:
    """The local model reads ~128 words at a time, so we read a chunk in small overlapping windows."""
    if len(text) <= size:
        return [text]
    return [text[i:i + size] for i in range(0, max(1, len(text) - size + step), step)]


def embed_all(chunks: list[dict]) -> np.ndarray:
    # Runs on this laptop: free, no daily limit, and the documents never leave the computer.
    from fastembed import TextEmbedding
    model = TextEmbedding(LOCAL_MODEL, cache_dir=str(BACKEND / "data" / "models"))
    owners, texts = [], []
    for i, c in enumerate(chunks):
        for w in windows(f"{c['title']}. {c['text']}"):
            owners.append(i)
            texts.append(w)
    print(f"chunks: {len(chunks)}  windows to embed: {len(texts)}")
    t0 = time.time()
    vecs = np.asarray(list(model.embed(texts, batch_size=64)), dtype=np.float32)
    print(f"embedded in {time.time() - t0:.0f}s")
    # average the windows of each chunk -> one vector per chunk
    mat = np.zeros((len(chunks), vecs.shape[1]), dtype=np.float32)
    counts = np.zeros(len(chunks), dtype=np.float32)
    np.add.at(mat, owners, vecs)
    np.add.at(counts, owners, 1)
    mat /= counts[:, None]
    mat /= np.linalg.norm(mat, axis=1, keepdims=True) + 1e-9  # normalise so dot product = cosine similarity
    return mat


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    chunks = load_chunks()
    counts = {}
    for c in chunks:
        counts[c["kind"]] = counts.get(c["kind"], 0) + 1
    print("chunks per source:", counts)
    mat = embed_all(chunks)
    with (OUT / "chunks.jsonl").open("w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    np.save(OUT / "embeddings.npy", mat)
    print("saved", len(chunks), "chunks ->", OUT)


if __name__ == "__main__":
    main()
