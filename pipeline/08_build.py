"""Stage 8: merge every stage + overrides into the site data and the review spreadsheet.

Outputs: site/public/data/{papers,institutions,meta,agg}.json, review/papers.csv, review/papers.xlsx
Mode (private|public) comes from config.json at the repository root, or QIP_MODE in the environment.
"""
import csv, json, os, re, datetime
from collections import Counter, defaultdict
from pipeline.common import ROOT, RAW, INTERIM, OVERRIDES, SITE_DATA, REVIEW, read_jsonl, read_json, write_json, norm_text
from pipeline import taxonomy as T

LAB = INTERIM / "labels"


def glob_labels(prefix):
    out = {}
    for f in sorted(LAB.glob(prefix + "*.jsonl")):
        for r in read_jsonl(f):
            out[r["id"]] = r
    return out


def alias_key(name, site=""):
    return norm_text(name) + ("|" + norm_text(site) if site else "")


def talk_group(tt):
    return "plenary" if "plenary" in tt else "contributed"


def keyword_hits(title, abstract):
    kw_title, kw_abs = [], []
    for kid, _, rx in T.KEYWORD_FAMILIES:
        if re.search(rx, title, re.I if kid not in ("complexity",) else 0) or (kid == "complexity" and re.search(r"\b(hardness|\w+-hard|\w+-complete(ness)?|separations?)\b", title, re.I)):
            kw_title.append(kid)
        both = title + ". " + abstract
        if re.search(rx, both, re.I if kid not in ("complexity",) else 0) or (kid == "complexity" and re.search(r"\b(hardness|\w+-hard|\w+-complete(ness)?|separations?)\b", both, re.I)):
            kw_abs.append(kid)
    return kw_title, kw_abs


def load_overrides():
    ov = defaultdict(dict)
    f = OVERRIDES / "papers.csv"
    if f.exists():
        for r in csv.DictReader(f.open(encoding="utf8")):
            if r.get("id") and r.get("column"):
                ov[r["id"].strip()][r["column"].strip()] = (r.get("value") or "").strip()
    com = {}
    f = OVERRIDES / "fields_community.csv"
    if f.exists():
        for r in csv.DictReader(f.open(encoding="utf8")):
            if r.get("id") and r.get("field_primary"):
                com[r["id"].strip()] = r
    return ov, com


def main():
    cfg = read_json(ROOT / "config.json", {}) or {}
    mode = os.environ.get("QIP_MODE") or cfg.get("mode", "private")
    assert mode in ("private", "public")
    papers = read_jsonl(INTERIM / "01_papers.jsonl")
    arx = {r["id"]: r for r in read_jsonl(INTERIM / "02_arxiv.jsonl")}
    txt = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    cls = glob_labels("classify_")
    affsplit = {}
    for f in sorted(LAB.glob("affsplit_*.jsonl")):
        for r in read_jsonl(f):
            affsplit[r["raw"]] = r
    affil = glob_labels("affil_")
    ai = {r["id"]: r for r in read_jsonl(INTERIM / "05_ai.jsonl")}
    insts = read_json(OVERRIDES / "institutions.json", []) or []
    alias = {a: i["id"] for i in insts for a in i["aliases"]}
    by_name = {norm_text(i["canonical_name"]): i["id"] for i in insts}
    ov, community = load_overrides()
    dq = defaultdict(list)

    def resolve(name, site=""):
        return alias.get(alias_key(name, site)) or alias.get(alias_key(name)) or by_name.get(norm_text(name))

    out = []
    for p in papers:
        pid, a = p["id"], arx.get(p["id"], {})
        rec = {
            "id": pid, "year": p["year"], "title": p["title"], "talk_id": p["talk_id"], "talk_type": p["talk_type"],
            "talk_group": talk_group(p["talk_type"]), "merged_with": p.get("merged_with", []), "award": p.get("award"),
            "arxiv_id": a.get("arxiv_id"), "arxiv_version": a.get("arxiv_version"), "arxiv_date": a.get("arxiv_date"),
            "arxiv_first_date": a.get("arxiv_first_date"), "arxiv_categories": a.get("arxiv_categories", []),
            "arxiv_extra": [e["arxiv_id"] for e in a.get("arxiv_extra", [])],
            "match_confidence": a.get("match_confidence", "pending"),
            "abstract": p.get("abstract_page") or a.get("arxiv_abstract") or "",
            "notes": p.get("notes", ""),
        }
        if rec["match_confidence"] == "unmatched":
            dq["unmatched"].append(pid)
        elif rec["match_confidence"] in ("medium", "manual-medium"):
            dq["match_medium"].append(pid)
        for t in txt.get(pid, {}).get("texts", []):
            if t["status"] != "ok":
                dq["pdf_unreadable"].append(f"{pid} ({t['arxiv_id']}: {t['status']})")
        # ---- authors and affiliations
        authors = []
        if p["year"] == 2027:
            rec["affiliation_source"], rec["affiliation_confidence"] = "listing", "high"
            for au in p["authors"]:
                ids = []
                for raw in [x.strip() for x in au["aff_raw"].split(";") if x.strip()]:
                    sp = affsplit.get(raw)
                    if not sp or not sp["institutions"]:
                        dq["affiliation_unclear"].append(f"{pid}: {au['name']} ({raw})")
                        continue
                    for i in sp["institutions"]:
                        iid = resolve(i["name"], i.get("site") or "")
                        if iid:
                            ids.append(iid)
                        else:
                            dq["institution_unresolved"].append(f"{pid}: {i['name']}")
                if not au["aff_raw"]:
                    dq["affiliation_missing"].append(f"{pid}: {au['name']}")
                authors.append({"name": au["name"], "affiliations": list(dict.fromkeys(ids)), "aff_raw": au["aff_raw"]})
        else:
            lab = affil.get(pid)
            rec["affiliation_source"] = "paper" if lab else None
            rec["affiliation_confidence"] = (lab or {}).get("confidence") if lab else None
            lab_auth = {norm_text(x["name"]): x for x in (lab or {}).get("authors", [])}
            lab_last = {norm_text(x["name"]).split()[-1]: x for x in (lab or {}).get("authors", []) if norm_text(x["name"])}
            for au in p["authors"]:
                n = norm_text(au["name"])
                x = lab_auth.get(n) or (lab_last.get(n.split()[-1]) if n else None)
                ids, raws = [], []
                for i in (x or {}).get("institutions", []):
                    iid = resolve(i["name"], i.get("site") or "")
                    raws.append(i["name"])
                    if iid:
                        ids.append(iid)
                    else:
                        dq["institution_unresolved"].append(f"{pid}: {i['name']}")
                if lab and not ids:
                    dq["affiliation_missing"].append(f"{pid}: {au['name']}")
                authors.append({"name": au["name"], "affiliations": list(dict.fromkeys(ids)), "aff_raw": "; ".join(raws)})
            if not lab:
                dq["affiliation_none"].append(pid)
            elif rec["affiliation_confidence"] == "low":
                dq["affiliation_low_confidence"].append(pid)
        rec["authors"] = authors
        # ---- field + finding (model)
        c = cls.get(pid, {})
        rec.update({"field_primary": c.get("field_primary"), "field_secondary": c.get("field_secondary"),
                    "field_confidence": c.get("field_confidence"), "field_source": "model" if c else None,
                    "finding_tags": [t for t in c.get("finding_tags", []) if t in T.TAG_IDS],
                    "finding_model": T.LABEL_MODEL if c else None})
        if pid in community:
            rec["field_primary"] = community[pid]["field_primary"]
            rec["field_secondary"] = community[pid].get("field_secondary") or None
            rec["field_source"] = "community"
        kt, ka = keyword_hits(rec["title"], rec["abstract"])
        rec["finding_keywords_title"], rec["finding_keywords"] = kt, ka
        # ---- AI
        x = ai.get(pid, {})
        rec.update({"ai_level": x.get("ai_level", 0) if x else None, "ai_explicit_none": bool(x.get("explicit_none")),
                    "ai_evidence_quote": x.get("quote", ""), "ai_evidence_location": x.get("location", ""),
                    "ai_confidence": x.get("confidence"), "ai_scan_depth": x.get("scan_depth"),
                    "ai_tools": x.get("tools", []), "ai_uses": x.get("uses", []), "ai_quote_verified": x.get("quote_verified"),
                    "ai_note": x.get("note", "")})
        # ---- manual overrides always win
        for col, val in ov.get(pid, {}).items():
            if col == "finding_tags":
                rec[col] = [v.strip() for v in val.split(";") if v.strip()]
            elif col == "ai_level":
                rec[col] = int(val)
            elif col == "ai_explicit_none":
                rec[col] = val.lower() in ("1", "true", "yes")
            elif col == "affiliations":  # "Author=Inst A|Inst B; Author 2=Inst C"
                m = {}
                for part in val.split(";"):
                    if "=" in part:
                        k, v = part.split("=", 1)
                        m[norm_text(k)] = [resolve(n.strip()) for n in v.split("|") if resolve(n.strip())]
                for au in rec["authors"]:
                    if norm_text(au["name"]) in m:
                        au["affiliations"] = m[norm_text(au["name"])]
                rec["affiliation_source"] = "override"
            else:
                rec[col] = val or None
            if col in ("field_primary", "field_secondary"):
                rec["field_source"] = "override"
            rec.setdefault("overridden", []).append(col)
        out.append(rec)

    # ---------- aggregates for AI (used by the site in both modes)
    agg = {}
    for y in sorted({r["year"] for r in out}):
        for g in ("all", "plenary", "contributed"):
            rs = [r for r in out if r["year"] == y and (g == "all" or r["talk_group"] == g) and r["ai_level"] is not None]
            a = {"n": len(rs), "levels": [sum(1 for r in rs if r["ai_level"] == l) for l in range(4)],
                 "explicit_none": sum(1 for r in rs if r["ai_level"] == 0 and r["ai_explicit_none"]),
                 "by_field": {}, "by_tag": {}, "by_kw": {}, "uses": dict(Counter(u for r in rs for u in r["ai_uses"] if r["ai_level"])),
                 "tools": dict(Counter(t for r in rs for t in set(r["ai_tools"]) if r["ai_level"]))}
            for f in T.FIELD_IDS:
                a["by_field"][f] = [sum(1 for r in rs if r["field_primary"] == f and r["ai_level"] == l) for l in range(4)]
            for t in T.TAG_IDS:
                a["by_tag"][t] = [sum(1 for r in rs if t in r["finding_tags"] and r["ai_level"] == l) for l in range(4)]
            for k, _, _ in T.KEYWORD_FAMILIES:
                a["by_kw"][k] = [sum(1 for r in rs if k in r["finding_keywords"] and r["ai_level"] == l) for l in range(4)]
            # AI level by institution / country: papers with at least one author there (presence count).
            # Only groups with >= 3 rated papers are published, so one paper's level cannot be read off a tiny group.
            inst_of = {i["id"]: i for i in insts}
            bi, bc = defaultdict(lambda: [0, 0, 0, 0]), defaultdict(lambda: [0, 0, 0, 0])
            for r in rs:
                ids = {i for au in r["authors"] for i in au["affiliations"]}
                for i in ids:
                    bi[i][r["ai_level"]] += 1
                for c in {inst_of[i]["country"] for i in ids if i in inst_of}:
                    bc[c][r["ai_level"]] += 1
            a["by_inst"] = {k: v for k, v in bi.items() if sum(v) >= 3}
            a["by_country"] = {k: v for k, v in bc.items() if sum(v) >= 3}
            agg[f"{y}|{g}"] = a

    # ---------- review export (always complete, private)
    inst_by_id = {i["id"]: i for i in insts}
    rows = []
    for r in out:
        iids = list(dict.fromkeys(i for a in r["authors"] for i in a["affiliations"]))
        rows.append({
            "id": r["id"], "year": r["year"], "title": r["title"], "authors": "; ".join(a["name"] for a in r["authors"]),
            "arxiv_id": r["arxiv_id"] or "", "arxiv_version": r["arxiv_version"] or "", "match_confidence": r["match_confidence"],
            "talk_type": r["talk_type"], "award": r["award"] or "",
            "institutions": "; ".join(inst_by_id[i]["canonical_name"] for i in iids),
            "countries": "; ".join(dict.fromkeys(inst_by_id[i]["country"] for i in iids)),
            "affiliation_source": r["affiliation_source"] or "", "affiliation_confidence": r["affiliation_confidence"] or "",
            "field_primary": r["field_primary"] or "", "field_secondary": r["field_secondary"] or "", "field_source": r["field_source"] or "",
            "ai_level": "" if r["ai_level"] is None else r["ai_level"], "ai_explicit_none": r["ai_explicit_none"],
            "ai_evidence_quote": r["ai_evidence_quote"], "ai_evidence_location": r["ai_evidence_location"],
            "ai_confidence": r["ai_confidence"] or "", "ai_scan_depth": r["ai_scan_depth"] or "",
            "finding_tags_model": "; ".join(r["finding_tags"]), "finding_keywords_title": "; ".join(r["finding_keywords_title"]),
            "finding_keywords_title_abstract": "; ".join(r["finding_keywords"]), "finding_model": r["finding_model"] or "", "notes": r["notes"],
        })
    with (REVIEW / "papers.csv").open("w", encoding="utf8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    try:
        import pandas as pd
        pd.DataFrame(rows).to_excel(REVIEW / "papers.xlsx", index=False, freeze_panes=(1, 3))
    except Exception as e:
        print("xlsx export failed:", e)

    # ---------- public mode: hide per-paper AI ratings that do not rest on a verified quote
    hidden = 0
    for r in out:
        backed = bool(r["ai_evidence_quote"]) and r["ai_quote_verified"] and r["ai_confidence"] in ("high", "medium")
        r["ai_public"] = backed
        if mode == "public" and not backed:
            hidden += 1
            for k in ("ai_level", "ai_confidence", "ai_note"):
                r[k] = None
            r["ai_explicit_none"] = False; r["ai_tools"] = []; r["ai_uses"] = []; r["ai_evidence_quote"] = ""; r["ai_evidence_location"] = ""
        if mode == "public":
            r["notes"] = r["notes"] if r["notes"].startswith("Listed on") else ""
        r.pop("ai_quote_verified", None)

    used = {i for r in out for a in r["authors"] for i in a["affiliations"]}
    site_insts = [{k: i.get(k) for k in ("id", "canonical_name", "ror_id", "city", "state", "country", "country_code", "continent", "lat", "lon")} for i in insts if i["id"] in used]

    years = {}
    src = {2025: "https://qip2025.duke.edu/accepted-talks/", 2026: "https://qip2026.lu.lv/programme/accepted-papers/", 2027: "https://qipconference.org/2027/accepted-papers/"}
    place = {2025: "Raleigh (Duke University), USA", 2026: "Riga, Latvia", 2027: "Singapore"}
    for y in (2025, 2026, 2027):
        rs = [r for r in out if r["year"] == y]
        years[y] = {"papers": len(rs), "talks": len({r["talk_id"] for r in rs}), "source": src[y], "place": place[y],
                    "talk_types": dict(Counter(r["talk_type"] for r in rs)),
                    "matched": sum(1 for r in rs if r["arxiv_id"]), "with_affiliations": sum(1 for r in rs if any(a["affiliations"] for a in r["authors"])),
                    "classified": sum(1 for r in rs if r["field_primary"]), "ai_rated": sum(1 for r in rs if r["ai_scan_depth"]),
                    "status": "ok" if rs else "pending source"}
    raw_files = sorted(f.name for f in RAW.glob("qip*.html"))
    meta = {
        "generated": datetime.date.today().isoformat(), "mode": mode, "report_url": cfg.get("report_url", ""), "repo_url": cfg.get("repo_url", ""),
        "label_model": T.LABEL_MODEL, "task_models": [{"task": t, "model": m} for t, m in T.TASK_MODELS], "years": years, "raw_files": raw_files,
        "fields": [{"id": a, "name": b, "definition": c} for a, b, c in T.FIELDS],
        "finding_tags": [{"id": a, "name": b, "definition": c} for a, b, c in T.FINDING_TAGS],
        "ai_scale": [{"level": a, "name": b, "definition": c} for a, b, c in T.AI_SCALE],
        "keyword_families": [{"id": a, "name": b, "regex": c} for a, b, c in T.KEYWORD_FAMILIES],
        "ai_terms": T.AI_TERMS,
        "agreement": read_json(INTERIM / "agreement.json", None),
        "data_quality": {k: sorted(set(v)) for k, v in dq.items()},
        "ai_hidden_in_public": hidden,
    }
    write_json(SITE_DATA / "papers.json", out)
    write_json(SITE_DATA / "institutions.json", site_insts)
    write_json(SITE_DATA / "meta.json", meta, indent=1)
    write_json(SITE_DATA / "agg.json", agg)
    print("mode", mode, "| papers", len(out), "| institutions used", len(site_insts))
    for y, v in years.items():
        print(y, v)
    print({k: len(v) for k, v in meta["data_quality"].items()})


if __name__ == "__main__":
    main()
