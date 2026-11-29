"""
Download every page listed in https://aui.ma/sitemap.xml and keep only the readable text.
Output: research/sources/aui_site_pages.jsonl  (one JSON object per page: url, title, text)

Run from the backend folder:
    .venv\\Scripts\\python.exe scripts\\crawl_aui.py
"""
import asyncio
import json
import re
from collections import Counter
from pathlib import Path

import httpx
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research" / "sources" / "aui_site_pages.jsonl"
HEADERS = {"User-Agent": "Mozilla/5.0 (Baousala student project; respectful crawler)"}
SKIP_EXT = re.compile(r"\.(png|jpe?g|gif|svg|webp|pdf|mp4|zip)$", re.I)


async def get_urls(client: httpx.AsyncClient) -> list[str]:
    xml = (await client.get("https://aui.ma/sitemap.xml")).text
    urls = re.findall(r"<loc>([^<]+)</loc>", xml)
    return sorted({u.strip() for u in urls if u.startswith("https://aui.ma") and not SKIP_EXT.search(u)})


def extract(html: str) -> tuple[str, list[str]]:
    soup = BeautifulSoup(html, "html.parser")
    title = (soup.title.string or "").strip() if soup.title else ""
    for tag in soup(["script", "style", "noscript", "svg", "form", "iframe", "header", "footer", "nav"]):
        tag.decompose()
    for sel in ["[class*=header]", "[class*=footer]", "[class*=menu]", "[class*=cookie]", "[id*=hs-eu]"]:
        for tag in soup.select(sel):
            tag.decompose()
    main = soup.find("main") or soup.body or soup
    lines = []
    for line in main.get_text("\n").split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            lines.append(line)
    return title, lines


async def fetch(client, url, sem, results):
    async with sem:
        for attempt in range(3):
            try:
                r = await client.get(url)
                if r.status_code == 200 and "text/html" in r.headers.get("content-type", ""):
                    title, lines = extract(r.text)
                    results.append({"url": url, "title": title, "lines": lines})
                return
            except Exception:
                await asyncio.sleep(1 + attempt)
        print("failed:", url)


async def main():
    async with httpx.AsyncClient(headers=HEADERS, timeout=30, follow_redirects=True) as client:
        urls = await get_urls(client)
        print("pages in sitemap:", len(urls))
        sem = asyncio.Semaphore(6)
        results: list[dict] = []
        await asyncio.gather(*(fetch(client, u, sem, results) for u in urls))

    # Remove lines that repeat on many pages (menus, footers, "Apply now"...)
    freq = Counter(line for page in results for line in set(page["lines"]))
    limit = max(8, int(len(results) * 0.04))
    boiler = {line for line, n in freq.items() if n >= limit}
    print("boilerplate lines removed:", len(boiler))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    kept = 0
    with OUT.open("w", encoding="utf-8") as f:
        for page in sorted(results, key=lambda p: p["url"]):
            text = "\n".join(l for l in page["lines"] if l not in boiler)
            if len(text) < 80:
                continue
            f.write(json.dumps({"url": page["url"], "title": page["title"], "text": text}, ensure_ascii=False) + "\n")
            kept += 1
    print("pages saved:", kept, "->", OUT)


if __name__ == "__main__":
    asyncio.run(main())
