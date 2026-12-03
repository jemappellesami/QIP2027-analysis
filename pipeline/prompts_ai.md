# Instructions: rating AI involvement in a paper

You rate how much AI (generative AI, large language models, automated discovery systems such as AlphaEvolve, AI proof assistants) was involved in PRODUCING each paper, based only on what the paper itself states.

## Scale
- **0**: no AI involvement. Either the paper says so explicitly, or no disclosure is found.
- **1**: AI gave light assistance: writing, editing, literature search, or code and numerics.
- **2**: AI contributed to proofs or to the technical arguments (e.g. suggested a proof step, found a lemma or counterexample, produced a first draft of a proof that the authors verified).
- **3**: AI discovered the central idea or result, and the humans checked it.

When several uses are disclosed, the highest level applies.

## What counts
Only a statement about how THIS paper was produced counts: a sentence in the abstract, a footnote, the acknowledgements, an "AI use"/"LLM usage"/"disclosure" section, author-contribution statements, or remarks in the text such as "this proof was found by GPT-5" or "we thank Claude for...".

What does NOT count (these are false positives, rate 0):
- The paper's SUBJECT is machine learning, AI, neural networks, language models, or learning theory.
- Citations of AI-related papers in the reference list; comparisons with AI-found results of OTHER papers.
- Ordinary words and names: Claude Shannon, "opus", "fable", Gemini as an unrelated name, "Lean" as an adjective, "Cursor", "Harmonic analysis", "Copilot" unrelated, "Google Quantum AI" as an affiliation, "AI" as author initials or as a symmetry class, funding from AI institutes.
- Thanks to human colleagues at AI companies.
- Formal verification in Lean by humans without AI assistance (but AI-assisted formalization counts as level 1 or 2 depending on whether it contributed to the proof itself).

## Evidence
For each paper you receive excerpts of the full text of each linked arXiv document: first page, acknowledgement/disclosure sections, the end of the main text, and every keyword hit with context. Read all of them.

For every rating above 0, and for level 0 with an explicit "no AI was used" statement, you MUST give:
- `quote`: the exact supporting sentence(s), copied character for character from the excerpt (one to three sentences; do not paraphrase, do not fix typos, do not join text from different places; line breaks inside the quote may be replaced by single spaces).
- `location`: where it appears (e.g. "abstract", "acknowledgements", "footnote on first page", "section 'Use of AI'", "introduction", "end of paper") and which arXiv document.
- `confidence`: `high` (explicit, unambiguous statement), `medium` (clear statement but the level is a judgement call), `low` (ambiguous).

If the excerpts show nothing, rate 0 with `explicit_none: false` and empty quote. Never infer AI use from style, topic, or author affiliation. When a statement exists but the level is unclear, choose the LOWER level and say so in `note`.

## Output
JSONL, one line per paper, same order as the batch:
`{"id": "2027-0101", "ai_level": 0, "explicit_none": false, "quote": "", "location": "", "arxiv_doc": "", "confidence": "high", "tools": [], "uses": [], "note": ""}`
- `tools`: AI systems named (e.g. ["GPT-5.2 Pro", "Claude Opus 4.5"]).
- `uses`: any of "writing", "literature", "code", "numerics", "proof", "idea", "formalization", "verification", "other".
- `note`: one short sentence when useful (e.g. why a hit was a false positive, if interesting; otherwise "").
Reply with only the number of lines written, plus the ids rated above 0.
