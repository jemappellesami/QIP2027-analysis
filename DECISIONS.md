# Decisions

Written as they were made. Newest at the bottom.

1. **QIP 2025 source.** A plain fetch of qip2025.duke.edu returned HTTP 200, but the site's `robots.txt` is `Disallow: /` for all agents. The response was discarded and the copy you saved in `data/raw/` is used instead (copied to `data/raw/qip2025.html`; your original file is left untouched).
2. **Paper counts.** 2027: 224 papers in 185 talks (17 plenary, 207 contributed). 2026: 158 papers in 148 talks, as stated in the brief. 2025: 164 rows in 151 talks. One 2025 row (long plenary "Talk 1 (invited)", Ben Reichardt) has no submission ID; it is kept so the count matches the page, with id `2025-X001` and a note.
3. **Talk type names** are kept as each year names them: 2027 plenary / contributed; 2026 long plenary / short plenary / regular; 2025 long plenary / short plenary / parallel. The global filter groups them as "plenary" (any plenary) versus "contributed" (contributed, regular, parallel).
4. **Awards.** 2025 marks a merged talk of four papers as "merged, best student paper award"; the tag is attached to all four papers because the page does not say which one.
5. **Ids.** 2025 and 2027 use the submission number; 2026 has none on the page, so a sequence number in page order is used.
6. **2027 papers with several arXiv links** (31 of them): the first link is the primary arXiv record (version, date, categories); all linked papers are read for the AI analysis.
7. **QIP 2027 AI policy, as found** (call for papers, saved in `data/raw/qip2027_call_*.html`): authors had to declare generative-AI contributions in a HotCRP field *visible only to conference administrators*; a public statement in the arXiv paper was only "encouraged". So the brief's premise is half right: disclosure was mandatory but private. "No disclosure found in the paper" therefore does not prove no AI use. Level 0 is kept as specified, with `ai_explicit_none` separating the two cases, and the caveat is stated on the site.
8. **Field taxonomy** follows the nine QIP 2027 submission topics almost exactly (they match the brief's starting list), see `pipeline/taxonomy.py`.
