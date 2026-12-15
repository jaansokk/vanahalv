"""A cached client for TartuNLP's Neurotõlge translation API.

Neurotõlge supports Võro, not Seto. We translate Seto as if it were Võro, the closest
supported language, and use the result only as a hint or a cross-check.

Texts are sent paragraph by paragraph, in requests under the API's 10,000-character
limit, without page markers. Each paragraph's translation is cached on disk under
``dataset/en-annotation-pilot/cache/``, which git ignores. The public API needs no key. Email TartuNLP before
bulk use, such as the whole corpus.

Run ``python -m annotation.neurotolge --tgt est`` to fetch and cache the pilot glosses.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import time
import urllib.request
from collections.abc import Callable
from pathlib import Path

from annotation.corpus import OUTPUT_DIR, PILOT_TALES, REPO_ROOT, load_tale, strip_page_markers

API_URL = "https://api.tartunlp.ai/translation/v2"
REQUEST_LIMIT = 10_000
CHUNK_LIMIT = 9_000
CACHE_DIR = OUTPUT_DIR / "cache" / "neurotolge"
GLOSS_DIR = OUTPUT_DIR / "glosses"
USER_AGENT = "crash-annotation-pilot/0.1"

Post = Callable[[list[str], str, str, str], list[str]]

_PARAGRAPH = re.compile(r"\n\s*\n")
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")


def _post(segments: list[str], src: str, tgt: str, domain: str) -> list[str]:
    body = json.dumps({"text": segments, "src": src, "tgt": tgt, "domain": domain}).encode()
    request = urllib.request.Request(
        API_URL,
        data=body,
        headers={"Content-Type": "application/json", "User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        result = json.load(response)["result"]
    if not isinstance(result, list) or len(result) != len(segments):
        raise ValueError(f"expected {len(segments)} translations, got {result!r:.200}")
    return result


def _split_long(text: str, limit: int) -> list[str]:
    """Split a paragraph longer than ``limit`` at sentence ends, then at spaces."""
    pieces: list[str] = []
    current = ""
    for sentence in _SENTENCE_END.split(text):
        while len(sentence) > limit:
            cut = sentence.rfind(" ", 0, limit)
            cut = cut if cut > 0 else limit
            pieces.append(sentence[:cut])
            sentence = sentence[cut:].lstrip()
        if current and len(current) + 1 + len(sentence) > limit:
            pieces.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}" if current else sentence
    if current:
        pieces.append(current)
    return pieces


def segments(text: str, limit: int = CHUNK_LIMIT) -> list[list[str]]:
    """Return the text's paragraphs, each as one or more pieces under ``limit``."""
    clean = strip_page_markers(text)
    paragraphs = [" ".join(p.split()) for p in _PARAGRAPH.split(clean)]
    return [_split_long(p, limit) for p in paragraphs if p]


def _batches(pieces: list[str], limit: int) -> list[list[str]]:
    batches: list[list[str]] = []
    size = 0
    for piece in pieces:
        if batches and size + len(piece) <= limit:
            batches[-1].append(piece)
            size += len(piece)
        else:
            batches.append([piece])
            size = len(piece)
    return batches


def _cache_path(cache_dir: Path, piece: str, src: str, tgt: str, domain: str) -> Path:
    digest = hashlib.sha256(f"{domain}\0{src}\0{tgt}\0{piece}".encode()).hexdigest()
    return cache_dir / f"{src}-{tgt}" / domain / f"{digest[:2]}" / f"{digest}.json"


def translate(
    text: str,
    tgt: str = "est",
    src: str = "vro",
    domain: str = "general",
    cache_dir: Path = CACHE_DIR,
    post: Post = _post,
    pause: float = 0.5,
    retries: int = 3,
) -> str:
    """Translate a tale paragraph by paragraph, using and filling the cache."""
    paragraphs = segments(text)
    pieces = [piece for paragraph in paragraphs for piece in paragraph]
    translated: dict[str, str] = {}
    missing: list[str] = []
    for piece in dict.fromkeys(pieces):
        path = _cache_path(cache_dir, piece, src, tgt, domain)
        if path.exists():
            translated[piece] = json.loads(path.read_text(encoding="utf-8"))["translation"]
        else:
            missing.append(piece)

    for batch in _batches(missing, REQUEST_LIMIT):
        for attempt in range(retries):
            try:
                results = post(batch, src, tgt, domain)
                break
            except Exception:
                if attempt == retries - 1:
                    raise
                time.sleep(pause * 4 ** (attempt + 1))
        for piece, result in zip(batch, results):
            translated[piece] = result
            path = _cache_path(cache_dir, piece, src, tgt, domain)
            path.parent.mkdir(parents=True, exist_ok=True)
            entry = {"src": src, "tgt": tgt, "domain": domain, "text": piece, "translation": result}
            path.write_text(json.dumps(entry, ensure_ascii=False), encoding="utf-8")
        time.sleep(pause)

    return "\n\n".join(" ".join(translated[p] for p in paragraph) for paragraph in paragraphs)


def gloss_path(record_id: str, tgt: str, domain: str = "general") -> Path:
    return GLOSS_DIR / f"{record_id}.{domain}.{tgt}.txt"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--tgt", default="est", help="target language code, such as est or eng")
    parser.add_argument("--domain", default="general")
    parser.add_argument("--tales", default=",".join(PILOT_TALES), help="comma-separated record IDs")
    args = parser.parse_args()
    for record_id in args.tales.split(","):
        gloss = translate(load_tale(record_id).text, tgt=args.tgt, domain=args.domain)
        path = gloss_path(record_id, args.tgt, args.domain)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(gloss + "\n", encoding="utf-8")
        print(f"{record_id}: {len(gloss)} characters -> {path.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
