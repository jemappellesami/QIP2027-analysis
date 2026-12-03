# Instructions: extracting author affiliations from the first page of a paper

For each paper you get: `listing_authors` (names as listed by the conference), `arxiv_authors`, `first_page_text` (text extracted from page 1 of the arXiv PDF: title, author block, footnotes, abstract) and sometimes `affiliation_block_elsewhere`.

For EVERY name in `listing_authors`, report the institutions that the PAPER gives for that author.

Rules
- Use only what is printed in the text you are given. Never use your own knowledge of where a person works. If the text gives no affiliation for an author, return an empty list for that author.
- Match superscript numbers/symbols (1, 2, †, ∗, a, b) between names and the affiliation list. PDF extraction often puts markers on separate lines or drops them; reason carefully about the layout. If all authors share one affiliation line, assign it to all.
- If the page lists affiliations but you cannot tell which author has which (markers lost), set `confidence` to "low" and assign only what is certain (e.g. when there is a single affiliation, or the order of authors and affiliations clearly corresponds one to one).
- An email domain alone is NOT an affiliation, but it may be used to disambiguate the mapping when affiliations are printed; if you rely on it, use "medium".
- "Present address"/"current address" footnotes: use the affiliation under which the work is presented (the main one), not the present address.
- One entry per institution, normalised exactly as below:
  - Departments, schools, groups and labs INSIDE a university map to the university ("QuICS", "JQI" → University of Maryland, College Park; "Simons Institute" → University of California, Berkeley; "IQC" → University of Waterloo; "CSAIL" → Massachusetts Institute of Technology; "Dahlem Center" → Freie Universität Berlin; "QMATH" → University of Copenhagen; "IQIM" → California Institute of Technology).
  - Joint centres: list each parent body that is printed (JQI/QuICS, "NIST/University of Maryland" → NIST and University of Maryland, College Park).
  - Independent institutes and national labs stay themselves (Perimeter Institute, CWI, RIKEN, Max Planck Institute of Quantum Optics, CNRS, Inria, Sandia, Los Alamos). "QuSoft" → CWI unless only a university is printed with it. For French labs printed with their supervising bodies ("IRIF, CNRS, Université Paris Cité"), list the bodies, not the lab.
  - Companies: the company ("Google Quantum AI" → Google; "AWS Center for Quantum Computing" → Amazon; "IBM Quantum" → IBM; "Microsoft Quantum"/"Station Q" → Microsoft).
  - `name`: full official name, abbreviations expanded (MIT → Massachusetts Institute of Technology; UC Berkeley → University of California, Berkeley; EPFL → École Polytechnique Fédérale de Lausanne; ETH → ETH Zurich; Caltech → California Institute of Technology).
  - `site`: city and country when printed in the affiliation (e.g. "Yorktown Heights, USA", "Santa Barbara, USA"); else "".
- `confidence` per paper: "high" (clear author block), "medium" (some inference from layout or emails), "low" (uncertain mapping or partly missing).

Output: JSONL, one line per paper, same order as the batch:
`{"id": "2026-0001", "authors": [{"name": "<name exactly as in listing_authors>", "institutions": [{"name": "University of Tokyo", "site": "Tokyo, Japan"}]}], "confidence": "high", "note": ""}`
Every listing author must appear once, in order, with the name copied exactly. After writing, verify the file is valid JSONL with one line per paper, and reply with only the line count and the ids you marked "low".
