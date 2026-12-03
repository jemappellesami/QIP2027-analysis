# Instructions: turning affiliation strings into institutions

You receive affiliation strings exactly as printed by authors. Convert each into the list of distinct institutions it names.

Rules
- One entry per institution. A string can name several ("MIT, IBM" → two; "University of Tokyo, RIKEN" → two). Commas can also be part of ONE name ("University of California, Berkeley"; "University of Maryland, College Park") or separate a department/centre from its host ("QMATH, University of Copenhagen" → one: University of Copenhagen).
- Departments, schools, faculties, groups and labs INSIDE a university map to the university ("Department of Physics, University of Toronto" → University of Toronto; "QuICS", "JQI" → University of Maryland, College Park; "Simons Institute" → University of California, Berkeley; "IQC" → University of Waterloo; "Dahlem Center" → Freie Universität Berlin; "CSAIL" → MIT).
- Joint centres hosted by two bodies named in the string: list each body that is named (e.g. "JQI, NIST/University of Maryland" → NIST and University of Maryland, College Park).
- Independent research institutes and national labs stay themselves (Perimeter Institute, CWI, RIKEN, Max Planck Institute of Quantum Optics, CNRS, Inria, Sandia National Laboratories). "QuSoft" alone → CWI (Centrum Wiskunde & Informatica). When a string names a French lab with its supervising bodies (e.g. "CNRS, Université Paris Cité, IRIF"), list the named bodies (CNRS, Université Paris Cité), not the lab.
- Companies: use the company name ("Google Quantum AI" → Google; "AWS Center for Quantum Computing" → Amazon; "IBM Quantum", "IBM T.J. Watson Research Center" → IBM). If the string names a specific site or lab location, put it in `site`.
- `name`: the full official English (or official native) name, expanded from abbreviations (MIT → Massachusetts Institute of Technology, EPFL → École Polytechnique Fédérale de Lausanne, UT Austin → The University of Texas at Austin).
- `site`: city and/or country ONLY if printed in the string or implied by the campus name (e.g. "IBM T.J. Watson Research Center" → "Yorktown Heights, USA"; "Chinese University of Hong Kong, Shenzhen" → "Shenzhen, China"); else "".
- `kind`: one of university, institute, company, government, other.
- If a string is not an institution at all or you cannot tell what it is, return an empty list and set "unclear": true. Never guess.

Output: JSONL, one line per input string, same order:
`{"raw": "<input string exactly>", "institutions": [{"name": "...", "site": "", "kind": "university"}], "unclear": false}`
After writing, verify the file is valid JSONL with one line per input string, and reply with only the line count.
