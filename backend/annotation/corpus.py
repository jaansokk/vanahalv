"""Load tale texts and metadata from the local, uncommitted corpus."""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass
from functools import cache
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CORPUS_DIR = REPO_ROOT / "dataset" / "MjPseto_ime_puhas"
METADATA_CSV = CORPUS_DIR / "MjPsisestekstid_Seto_ime_puhas.csv"
# Outputs quote the tales, so they live under dataset/, which git ignores: the pilot's in
# dataset/en-annotation-pilot/, and the full corpus's in dataset/en-annotation/.
OUTPUT_DIR = REPO_ROOT / "dataset" / "en-annotation-pilot"
ANNOTATION_DIR = REPO_ROOT / "dataset" / "en-annotation"

# A page marker marks where a manuscript page begins. Texts write it as "pag. 18222." or
# as "[77522]". Both numbers are archive page numbers, as in the metadata's viideLK.
PAGE_MARKER = re.compile(r"pag\.\s*(\d+)\.?|\[(\d+)\]")

PILOT_TALES: tuple[str, ...] = (
    "mjp02327",
    "mjp02303",
    "mjp02720",
    "mjp01613",
    "mjp01650",
    "mjp01639",
    "mjp04383",
    "mjp05039",
    "mjp02773",
    "mjp01579",
)


@dataclass(frozen=True)
class Tale:
    record_id: str
    text: str
    first_page: int | None

    def page_at(self, offset: int) -> int | None:
        """Return the manuscript page that the character at ``offset`` lies on."""
        page = self.first_page
        for match in PAGE_MARKER.finditer(self.text):
            if match.start() > offset:
                break
            page = int(match.group(1) or match.group(2))
        return page


def read_text(path: Path) -> str:
    """Read a tale file. Offsets elsewhere count code points after the byte-order mark, with the
    files' CRLF line endings turned into LF, as text mode does."""
    return path.read_text(encoding="utf-8-sig")


@cache
def metadata() -> dict[str, dict[str, str]]:
    with METADATA_CSV.open(encoding="utf-8-sig", newline="") as handle:
        return {row["ID"]: row for row in csv.DictReader(handle, delimiter=";")}


def load_tale(record_id: str, corpus_dir: Path = CORPUS_DIR) -> Tale:
    text = read_text(corpus_dir / f"{record_id}.txt")
    row = metadata().get(record_id, {}) if corpus_dir == CORPUS_DIR else {}
    first_page = row.get("viideLK", "")
    return Tale(record_id, text, int(first_page) if first_page.isdigit() else None)


def all_tales(corpus_dir: Path = CORPUS_DIR) -> list[str]:
    """Return every tale's record ID in the corpus, in order."""
    return sorted(path.stem for path in corpus_dir.glob("mjp*.txt"))


def strip_page_markers(text: str) -> str:
    """Remove page markers, for text sent to a translator."""
    return re.sub(r"[ \t]{2,}", " ", PAGE_MARKER.sub(" ", text))
