"""Shared helpers: paths, JSONL IO, polite cached HTTP."""
from __future__ import annotations
import json, time, hashlib, re, unicodedata
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CACHE = ROOT / "data" / "cache"
INTERIM = ROOT / "data" / "interim"
OVERRIDES = ROOT / "data" / "overrides"
SITE_DATA = ROOT / "site" / "public" / "data"
REVIEW = ROOT / "review"
for p in (CACHE, INTERIM, OVERRIDES, SITE_DATA, REVIEW):
    p.mkdir(parents=True, exist_ok=True)

UA = "QIP-accepted-papers-analysis/1.0 (academic bibliometrics; cached, 1 req/3s)"
YEARS = [2025, 2026, 2027]


def read_jsonl(path):
    path = Path(path)
    if not path.exists():
        return []
    out = []
    for line in path.read_text(encoding="utf8").splitlines():
        line = line.strip()
        if line:
            out.append(json.loads(line))
    return out


def write_jsonl(path, rows):
    Path(path).write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf8")


def append_jsonl(path, row):
    with open(path, "a", encoding="utf8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def read_json(path, default=None):
    path = Path(path)
    return json.loads(path.read_text(encoding="utf8")) if path.exists() else default


def write_json(path, obj, indent=None):
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, indent=indent), encoding="utf8")


_last: dict = {}


def polite_get(url, host_delay=3.0, retries=5, timeout=60, **kw):
    """GET with per-host spacing and exponential backoff. Returns Response or None."""
    host = url.split("/")[2]
    for attempt in range(retries):
        wait = _last.get(host, 0) + host_delay - time.time()
        if wait > 0:
            time.sleep(wait)
        try:
            r = requests.get(url, headers={"User-Agent": UA}, timeout=timeout, **kw)
            _last[host] = time.time()
            if r.status_code in (200, 403, 404):
                return r
        except requests.RequestException:
            _last[host] = time.time()
        time.sleep(min(60, 5 * 2 ** attempt))
    return None


def norm_text(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9]+", " ", s.lower())
    return s.strip()


def key(s: str) -> str:
    return hashlib.sha1(s.encode("utf8")).hexdigest()[:16]
