"""Stage 1: parse the three accepted-paper listings into data/interim/01_papers.jsonl."""
import re, sys
from bs4 import BeautifulSoup
from pipeline.common import RAW, INTERIM, write_jsonl


def clean(s):
    return re.sub(r"\s+", " ", (s or "").replace("\xa0", " ")).strip()


def split_authors_plain(s):
    s = clean(s)
    s = re.sub(r"\s+and\s+", ", ", s)
    return [a.strip() for a in s.split(",") if a.strip()]


def split_top(raw):
    """Split the author list on ';' only outside parentheses (affiliation lists may contain ';')."""
    parts, depth, cur = [], 0, ""
    for ch in raw:
        depth += ch == "("
        depth -= ch == ")"
        if ch == ";" and depth <= 0:
            parts.append(cur); cur = ""; depth = 0
        else:
            cur += ch
    parts.append(cur)
    return [p.strip() for p in parts if p.strip()]


def split_name_aff(part):
    """'Name (Nick) Surname (Inst (ABBR) and Other)' -> name, affiliation = last top-level (...) group."""
    part = part.strip()
    if not part.endswith(")"):
        return part, None
    depth = 0
    for i in range(len(part) - 1, -1, -1):
        if part[i] == ")":
            depth += 1
        elif part[i] == "(":
            depth -= 1
            if depth == 0:
                return part[:i].strip(), part[i + 1:-1].strip()
    return part, None


def parse_2027():
    f = sorted(RAW.glob("qip2027_accepted_*.html"))[-1]
    soup = BeautifulSoup(f.read_text(encoding="utf8"), "lxml")
    out = []
    for h2 in soup.select("section.content h2"):
        ttype = {"plenary-talks": "plenary", "contributed-talks": "contributed"}[h2["id"]]
        ul = h2.find_next("ul", class_="paper-list")
        for li in ul.find_all("li", recursive=False):
            singles = li.find_all("div", class_="paper-single")
            nums = [int(d["id"].split("-")[1]) for d in singles]
            talk_id = f"2027-T{nums[0]:04d}"
            for d, n in zip(singles, nums):
                authors = []
                raw = clean(d.find(class_="paper-authors").get_text())
                for part in split_top(raw):
                    nm, aff = split_name_aff(part)
                    if aff is not None:
                        authors.append({"name": nm, "aff_raw": aff})
                    elif part.strip():
                        authors.append({"name": part.strip(), "aff_raw": ""})
                ab = d.find(class_="paper-abstract-full")
                abstract = clean(ab.get_text()) if ab else ""
                abstract = re.sub(r"^Abstract:\s*", "", abstract)
                arx = [re.search(r"abs/([\w.\-/]+)", a["href"]).group(1) for a in d.select(".paper-arxivid a")]
                out.append({
                    "id": f"2027-{n:04d}", "year": 2027, "sub_no": n,
                    "title": clean(d.find(class_="paper-title").get_text()),
                    "authors": authors, "talk_id": talk_id, "talk_type": ttype,
                    "merged_with": [f"2027-{m:04d}" for m in nums if m != n],
                    "award": None, "abstract_page": abstract, "arxiv_links": arx,
                })
    return out


def parse_2026():
    f = sorted(RAW.glob("qip2026_accepted_*.html"))[-1]
    soup = BeautifulSoup(f.read_text(encoding="utf8"), "lxml")
    out, seq, talk = [], 0, 0
    names = {"long plenaries": "long plenary", "(short) plenaries": "short plenary", "regular talks": "regular"}
    for strong in soup.find_all("strong"):
        label = clean(strong.get_text()).rstrip(":").lower()
        label = re.sub(r"^pc.s ", "", label)
        if label not in names:
            continue
        ol = strong.find_parent("p").find_next_sibling("ol")
        for li in ol.find_all("li", recursive=False):
            talk += 1
            inner = li.find("ol")
            items = inner.find_all("li", recursive=False) if inner else [li]
            group = []
            for it in items:
                seq += 1
                u = it.find("u")
                title = clean(u.get_text()).rstrip(":").strip()
                full = clean(it.get_text())
                rest = full[len(clean(u.get_text())):].lstrip(": ").strip()
                award = None
                m = re.search(r"\[(.*?)\]", rest)
                if m:
                    award = m.group(1).strip()
                    rest = rest.replace(m.group(0), "").strip()
                if ": " in rest:  # a subtitle after the underlined part: "<u>Title</u>: subtitle: authors"
                    sub, rest = rest.rsplit(": ", 1)
                    title = f"{title}: {sub.strip()}"
                group.append({
                    "id": f"2026-{seq:04d}", "year": 2026, "sub_no": seq, "title": title,
                    "authors": [{"name": a, "aff_raw": ""} for a in split_authors_plain(rest)],
                    "talk_id": f"2026-T{talk:04d}", "talk_type": names[label], "award": award,
                    "abstract_page": "", "arxiv_links": [],
                })
            for g in group:
                g["merged_with"] = [x["id"] for x in group if x is not g]
            out += group
    return out


def parse_2025():
    f = RAW / "qip2025.html"
    if not f.exists():
        return []
    soup = BeautifulSoup(f.read_text(encoding="utf8"), "lxml")
    out = []
    section, sec_key, group, talk_no, award, noid = None, "", [], 0, None, 0
    names = {"long plenary talks": "long plenary", "short plenary talks": "short plenary"}

    def flush():
        for g in group:
            g["award"] = group[0]["award"]
            g["merged_with"] = [x["id"] for x in group if x is not g]
        out.extend(group)

    for tr in soup.select("table tr"):
        tds = tr.find_all("td")
        if not tds:
            continue
        texts = [clean(t.get_text(" ")) for t in tds]
        if "rowhead" in (tr.get("class") or []) or (len(tds) >= 3 and not texts[1] and not texts[-1] and texts[2]):
            label = next((t for t in texts if t), "").lower()
            section = names.get(label) or ("parallel" if "parallel" in label else label)
            sec_key = {"long plenary": "L", "short plenary": "S"}.get(section, "R")
            continue
        if len(tds) == 4:  # first row of a talk
            flush(); group = []
            talk_no += 1
            head = texts[0].lower()
            award = "Best Student Paper" if "best student" in head else None
            sub, title, auth = texts[1], texts[2], texts[3]
        elif len(tds) == 3:
            sub, title, auth = texts
        else:
            continue
        if not title or not auth:
            continue
        if sub.isdigit():
            n, pid = int(sub), f"2025-{int(sub):04d}"
        else:  # listed on the page without a submission ID
            noid += 1
            n, pid = None, f"2025-X{noid:03d}"
        group.append({
            "id": pid, "year": 2025, "sub_no": n, "title": title,
            "authors": [{"name": a, "aff_raw": ""} for a in split_authors_plain(auth)],
            "talk_id": f"2025-T{sec_key}{talk_no:04d}", "talk_type": section, "award": award,
            "abstract_page": "", "arxiv_links": [],
            "notes": "" if n else "Listed on the source page without a submission ID (invited long plenary).",
        })
    flush()
    return out


def main():
    rows = parse_2025() + parse_2026() + parse_2027()
    ids = [r["id"] for r in rows]
    assert len(ids) == len(set(ids)), "duplicate ids"
    write_jsonl(INTERIM / "01_papers.jsonl", rows)
    from collections import Counter
    for y in (2025, 2026, 2027):
        yr = [r for r in rows if r["year"] == y]
        print(y, "papers", len(yr), "talks", len({r["talk_id"] for r in yr}), dict(Counter(r["talk_type"] for r in yr)),
              "awards", [r["award"] for r in yr if r["award"]])


if __name__ == "__main__":
    main()
