"""Run every scripted stage in order. Each stage skips work that is already cached.

The labelling stages (fields, finding tags, affiliations, AI reading) are done by language-model
agents and are NOT re-run here: their outputs live in data/interim/labels/ and are simply reused.
See README.md, "Re-labelling", for how to redo a batch.
"""
import importlib, sys

STAGES = [
    ("01_parse", "main", []),
    ("02_arxiv_match", "main", []),
    ("03_fetch_pdfs", "main", []),
    ("06_institutions", "main", []),
    ("05_ai_scan", "merge", []),
    ("08_build", "main", []),
    ("09_verify", "main", []),
]

if __name__ == "__main__":
    for mod, fn, args in STAGES:
        print(f"\n=== {mod} ===", flush=True)
        getattr(importlib.import_module(f"pipeline.{mod}"), fn)(*args)
