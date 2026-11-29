"""
Ask Baousala: Retrieval-Augmented Generation (RAG).

For every question:
 1. RETRIEVE: find the most relevant chunks of the Handbook, Catalog, aui.ma and faculty profiles.
    We combine two searches so nothing is missed:
      - meaning search (local multilingual embeddings + cosine similarity), works across languages
      - keyword search (BM25), great for exact things like "CSC 1401", "Building 26", names
 2. GENERATE: give Gemini ONLY those chunks, numbered, and ask it to answer from them and cite [n].
This keeps the answers grounded in official AUI documents instead of the model's imagination.
"""
import json
import math
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from google import genai
from google.genai import types

KB_DIR = Path(__file__).resolve().parents[1] / "data" / "kb"
LOCAL_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
# Fastest model first; the others are used if it is busy (503) or rate-limited (429).
CHAT_MODELS = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]
CATALOG_PDF = "https://aui.ma/hubfs/Academic%20Catalog-2026-Nov04.pdf"

_STOP = set("""a an the of to in on at for and or is are was were be by with from as it this that what which who whom
where when how why do does did can could should would i you he she we they my your our their me him her us them
de la le les des du un une et ou en au aux est sont pour par sur avec dans que qui quoi où comment""".split())


def _tokens(text: str) -> list[str]:
    text = text.lower()
    return [t for t in re.findall(r"[a-z0-9À-ɏ؀-ۿ]+", text) if len(t) > 1 and t not in _STOP]


class KnowledgeBase:
    def __init__(self):
        self.ready = False
        self.client = None

    def load(self):
        chunks_file, emb_file = KB_DIR / "chunks.jsonl", KB_DIR / "embeddings.npy"
        if not chunks_file.exists() or not emb_file.exists():
            return
        self.chunks = [json.loads(l) for l in chunks_file.read_text(encoding="utf-8").splitlines()]
        self.emb = np.load(emb_file)
        # BM25 keyword index
        self.doc_tokens = [_tokens(c["title"] + " " + c["text"]) for c in self.chunks]
        self.avg_len = sum(map(len, self.doc_tokens)) / max(1, len(self.doc_tokens))
        df = Counter(t for toks in self.doc_tokens for t in set(toks))
        n = len(self.chunks)
        self.idf = {t: math.log(1 + (n - d + 0.5) / (d + 0.5)) for t, d in df.items()}
        self.postings = defaultdict(list)
        for i, toks in enumerate(self.doc_tokens):
            for t, f in Counter(toks).items():
                self.postings[t].append((i, f))
        # The campus phone list is always given to the model, so it can always point to the right office.
        self.always = [i for i, c in enumerate(self.chunks) if c["kind"] == "handbook" and c["page"] == 12]
        # Same local multilingual model used to build the knowledge base (free, no daily limit).
        from fastembed import TextEmbedding
        self.embedder = TextEmbedding(LOCAL_MODEL, cache_dir=str(KB_DIR.parent / "models"))
        self.client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
        self.ready = True

    # ---------------------------------------------------------------- retrieval
    def _bm25(self, query: str, k: int) -> list[int]:
        scores = defaultdict(float)
        k1, b = 1.4, 0.75
        for t in set(_tokens(query)):
            idf = self.idf.get(t)
            if not idf:
                continue
            for i, f in self.postings[t]:
                dl = len(self.doc_tokens[i])
                scores[i] += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * dl / self.avg_len))
        return [i for i, _ in sorted(scores.items(), key=lambda x: -x[1])[:k]]

    def _semantic(self, query: str, k: int) -> list[int]:
        q = np.asarray(next(iter(self.embedder.embed([query]))), dtype=np.float32)
        q /= np.linalg.norm(q) + 1e-9
        sims = self.emb @ q
        return list(np.argsort(-sims)[:k])

    def retrieve(self, query: str, k: int = 10) -> list[dict]:
        ranked = defaultdict(float)
        try:
            for r, i in enumerate(self._semantic(query, 40)):
                ranked[int(i)] += 1 / (60 + r)
        except Exception:
            pass  # if embeddings fail, keyword search still works
        for r, i in enumerate(self._bm25(query, 40)):
            ranked[i] += 1 / (60 + r)
        picked, per_doc = [], Counter()
        for i, _ in sorted(ranked.items(), key=lambda x: -x[1]):
            c = self.chunks[i]
            doc = c["url"] or f"{c['kind']}:{c['page']}"
            if per_doc[doc] >= 2:  # variety: max 2 chunks from the same page
                continue
            per_doc[doc] += 1
            picked.append(c)
            if len(picked) >= k:
                break
        for i in self.always:
            if self.chunks[i] not in picked:
                picked.append(self.chunks[i])
        return picked


KB = KnowledgeBase()


def source_link(c: dict) -> str | None:
    if c["kind"] == "catalog":
        return f"{CATALOG_PDF}#page={c['page']}"
    return c["url"]


SYSTEM = """You are Baousala (بوصلة, "compass"), the AI assistant for students of Al Akhawayn University in Ifrane, Morocco (AUI).

Rules:
1. Answer ONLY with information found in the numbered SOURCES. They come from the AUI Student Handbook 2026–2027, the AUI Catalog 2025–2026, the official website aui.ma and official AUI faculty profiles.
2. After each fact, cite its source number like [3]. Use several numbers if needed, like [1][4].
3. Never invent names, numbers, extensions, emails, rooms, dates, prices, deadlines or rules. Copy them exactly as written in the sources.
   If sources disagree, trust the newest first: the Student Handbook 2026–2027, then the Catalog 2025–2026, then aui.ma pages. Mention the other version briefly only if it matters.
4. Never say "I don't know" and never refuse. If the sources don't state the exact answer, say in one short sentence that the official documents don't give that exact detail, then give the closest useful information from the sources, and tell the student exactly which AUI office or person to contact, with the extension, email and location found in the sources.
5. Reply in the student's language: English, French, Arabic (Modern Standard), or Moroccan Darija (match their script: Arabic letters or Latin letters/numbers).
6. Be warm, clear and short. Start with the direct answer. Use short bullet points for steps or lists. Use **bold** for key facts like rooms, extensions and deadlines.
7. Emergencies (injury, illness, danger, fire, assault, harassment): first line must give Security: Ext 2222 / 05 35 86 22 22, then the next steps from the sources.
8. If a student says they are struggling emotionally, answer kindly, point them to Counseling Services and the Health Center from the sources, and do not repeat their personal details.
9. You are a student project, not an official AUI service. Never claim to be AUI staff."""


def build_prompt(question: str, history: list[dict], sources: list[dict]) -> str:
    blocks = []
    for n, c in enumerate(sources, start=1):
        where = c["title"] if c["kind"] != "website" else f"aui.ma – {c['title']}"
        blocks.append(f"[{n}] ({where})\n{c['text']}")
    convo = "\n".join(f"{'Student' if m['role'] == 'user' else 'Baousala'}: {m['content']}" for m in history[-6:])
    return (
        "SOURCES:\n\n" + "\n\n".join(blocks)
        + ("\n\nCONVERSATION SO FAR:\n" + convo if convo else "")
        + f"\n\nSTUDENT'S QUESTION:\n{question}\n\nAnswer following the rules, citing sources like [1]."
    )


def stream_answer(question: str, history: list[dict], sources: list[dict]):
    """Yields pieces of text as Gemini writes them. Tries the next model if one is busy."""
    prompt = build_prompt(question, history, sources)
    last_error = None
    for model in CHAT_MODELS:
        cfg = types.GenerateContentConfig(system_instruction=SYSTEM, temperature=0.2, max_output_tokens=1200)
        if "lite" not in model:
            cfg.thinking_config = types.ThinkingConfig(thinking_level="low")
        started = False
        try:
            for part in KB.client.models.generate_content_stream(model=model, contents=prompt, config=cfg):
                if part.text:
                    started = True
                    yield part.text
            if started:
                return
        except Exception as e:
            last_error = e
            if started:  # already sent part of an answer; don't mix two models
                return
            continue
    raise RuntimeError(f"all models failed: {last_error}")
