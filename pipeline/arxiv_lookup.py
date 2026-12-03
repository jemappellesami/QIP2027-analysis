"""Small command-line helper for resolving hard arXiv matches by hand (or by an agent).

  python -m pipeline.arxiv_lookup 'ti:"reliability function" AND au:renes'     # arXiv API query syntax
  python -m pipeline.arxiv_lookup --id 2402.16353

Prints id, version, dates, title, authors and the start of the abstract. Requests are cached and
rate-limited to one every 3 seconds across ALL processes (file lock), per arXiv's terms.
"""
import sys, time, fcntl, urllib.parse, importlib
from pipeline.common import CACHE

m = importlib.import_module("pipeline.02_arxiv_match")
LOCK = CACHE / "arxiv.lock"


def lookup(params):
    f = m.AC / (m.key(params) + ".xml")
    if not f.exists():
        with open(LOCK, "a+") as lk:
            fcntl.flock(lk, fcntl.LOCK_EX)
            lk.seek(0)
            try:
                last = float(lk.read().strip() or 0)
            except ValueError:
                last = 0
            wait = last + 3.2 - time.time()
            if wait > 0:
                time.sleep(wait)
            res = m.api(params)
            lk.seek(0); lk.truncate(); lk.write(str(time.time())); lk.flush()
            return res
    return m.api(params)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--id":
        res = lookup("id_list=" + ",".join(a[1:]))
    else:
        res = lookup("search_query=" + urllib.parse.quote(" ".join(a)) + "&max_results=12")
    if not res:
        print("no results")
    for r in res:
        print(f"{r['arxiv_id']}v{r['arxiv_version']}  first {r['arxiv_first_date']}  updated {r['arxiv_date']}  [{', '.join(r['arxiv_categories'][:3])}]")
        print("   ", r["arxiv_title"])
        print("   ", ", ".join(r["arxiv_authors"][:12]))
        print("   ", r["arxiv_abstract"][:330].replace("\n", " "))
