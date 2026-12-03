"""Stage 6: map institution names to canonical institutions using ROR.

The editable mapping is data/overrides/institutions.json (a list of institutions with aliases).
This stage only ADDS: an alias already present in that file is never looked up again or changed,
so manual edits always survive. Names ROR cannot resolve go to data/interim/06_unresolved.json.
"""
import re, urllib.parse
from pathlib import Path
from rapidfuzz import fuzz
from pipeline.common import CACHE, INTERIM, OVERRIDES, read_jsonl, read_json, write_json, polite_get, key, norm_text

RC = CACHE / "ror"; RC.mkdir(exist_ok=True)
MAP = OVERRIDES / "institutions.json"
CONT = {"NA": "North America", "SA": "South America", "EU": "Europe", "AS": "Asia", "AF": "Africa", "OC": "Oceania", "AN": "Antarctica"}


def alias_key(name, site=""):
    return norm_text(name) + ("|" + norm_text(site) if site else "")


def _get(url, q):
    f = RC / (key(url.split("?")[1].split("=")[0] + q) + ".json")
    d = read_json(f)
    if d is None:
        r = polite_get(url + urllib.parse.quote(q), host_delay=0.6)
        if r is None or r.status_code != 200:
            return None
        d = r.json()
        write_json(f, d)
    return d


def org_names(org):
    return [n["value"] for n in org["names"]]


def similar(name, org):
    """Guard against ROR 'chosen' mistakes: the query name must resemble one of the organisation's names."""
    n = norm_text(re.sub(r"\(.*?\)", "", name))
    best = 0
    for v in org_names(org):
        v2 = norm_text(re.sub(r"\((United States|United Kingdom|[A-Z][a-z]+)\)$", "", v))
        best = max(best, fuzz.token_sort_ratio(n, v2), 100 if n and n == v2 else 0)
    return best


def ror_lookup(name, site=""):
    """Returns (organisation or None, top guess text). Two strategies: affiliation matcher, then name search."""
    top = None
    for q in ([f"{name}, {site}"] if site else []) + [name]:
        d = _get("https://api.ror.org/v2/organizations?affiliation=", q)
        items = (d or {}).get("items", [])
        if items and top is None:
            top = items[0]["organization"]
        for it in items:
            if it.get("chosen") and similar(name, it["organization"]) >= 90:
                return it["organization"], None
    d = _get("https://api.ror.org/v2/organizations?query=", re.sub(r"\(.*?\)", "", name).strip())
    cands = [o for o in (d or {}).get("items", [])[:10] if similar(name, o) >= 95 and o.get("status") == "active"]
    if site:
        st = norm_text(site)
        loc = [o for o in cands if norm_text(o["locations"][0]["geonames_details"].get("name") or "") in st]
        cands = loc or cands
    if len(cands) >= 1:
        # several exact-name hits: prefer the one with most relationships (the parent body)
        cands.sort(key=lambda o: -len(o.get("relationships", [])))
        return cands[0], None
    return None, (top["id"] + " " + org_names(top)[0]) if top else None


def to_inst(org):
    loc = org["locations"][0]["geonames_details"]
    disp = next((n["value"] for n in org["names"] if "ror_display" in n["types"]), org["names"][0]["value"])
    disp = re.sub(r" \((United States|United Kingdom|Japan|China|Canada|Germany|France|Switzerland|Netherlands|Israel|Australia|Singapore|South Korea|India)\)$", "", disp)
    return {
        "id": org["id"].rsplit("/", 1)[-1], "canonical_name": disp, "aliases": [], "ror_id": org["id"],
        "city": loc.get("name"), "state": loc.get("country_subdivision_name") if loc.get("country_code") == "US" else None,
        "country": loc.get("country_name"), "country_code": loc.get("country_code"),
        "continent": CONT.get(loc.get("continent_code"), loc.get("continent_name")),
        "lat": loc.get("lat"), "lon": loc.get("lng"), "types": org.get("types", []), "source": "ror",
    }


def collect_names():
    """All (name, site) pairs used anywhere in the labels."""
    names = {}
    for f in sorted((INTERIM / "labels").glob("affsplit_*.jsonl")):
        for r in read_jsonl(f):
            for i in r.get("institutions", []):
                names.setdefault((i["name"].strip(), (i.get("site") or "").strip()), 0)
                names[(i["name"].strip(), (i.get("site") or "").strip())] += 1
    for f in sorted((INTERIM / "labels").glob("affil_*.jsonl")):
        for r in read_jsonl(f):
            for a in r.get("authors", []):
                for i in a.get("institutions", []):
                    k = (i["name"].strip(), (i.get("site") or "").strip())
                    names[k] = names.get(k, 0) + 1
    return names


def main():
    insts = read_json(MAP, []) or []
    by_id = {i["id"]: i for i in insts}
    alias = {}
    for i in insts:
        for a in i["aliases"]:
            alias[a] = i["id"]
    unresolved = []
    names = collect_names()
    new = 0
    # hand-checked seeds for names ROR's matcher gets wrong or does not know (pipeline/institution_seeds.json)
    seeds = {}
    for sd in read_json(Path(__file__).with_name("institution_seeds.json"), []):
        for nm in sd["names"]:
            seeds[norm_text(nm)] = sd
    for (name, site), n in sorted(names.items()):
        ak = alias_key(name, site)
        if ak in alias:
            continue
        if alias_key(name) in alias and not site:
            continue
        sd = seeds.get(norm_text(name))
        if sd:
            if "manual" in sd:
                inst = {**sd["manual"], "aliases": [], "ror_id": None, "types": [], "source": "manual"}
            else:
                d = _get("https://api.ror.org/v2/organizations?query=", sd["ror"])
                inst = to_inst(next(o for o in d["items"] if o["id"].endswith(sd["ror"])))
            if inst["id"] not in by_id:
                by_id[inst["id"]] = inst; insts.append(inst)
            by_id[inst["id"]]["aliases"].append(ak); alias[ak] = inst["id"]; new += 1
            continue
        org, guess = ror_lookup(name, site)
        if not org:
            unresolved.append({"name": name, "site": site, "uses": n, "ror_top_guess": guess})
            continue
        inst = to_inst(org)
        if inst["id"] not in by_id:
            by_id[inst["id"]] = inst; insts.append(inst)
        by_id[inst["id"]]["aliases"].append(ak)
        alias[ak] = inst["id"]
        new += 1
    for i in insts:
        i["aliases"] = sorted(set(i["aliases"]))
    insts.sort(key=lambda i: i["canonical_name"])
    write_json(MAP, insts, indent=1)
    write_json(INTERIM / "06_unresolved.json", unresolved, indent=1)
    print("institutions", len(insts), "new aliases", new, "unresolved", len(unresolved))
    from pipeline import site_split
    site_split.main()


if __name__ == "__main__":
    main()
