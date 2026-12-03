"""Multi-site organisations: when a paper names a site in another city than the organisation's
registry address, the affiliation is placed at that site ("IBM (San Jose)", "CNRS (Grenoble)").

Hand-written table; idempotent. Called at the end of stage 6. It moves the alias "<name>|<site>"
from the parent institution to a site entry in data/overrides/institutions.json.
"""
from pipeline.common import OVERRIDES, read_json, write_json

NA, EU, AS = "North America", "Europe", "Asia"
# site key (as it appears after "|" in the alias) -> city, state, country, code, continent, lat, lon
SITES = {
    "pasadena usa": ("Pasadena", "California", "United States", "US", NA, 34.14, -118.13),
    "santa barbara usa": ("Santa Barbara", "California", "United States", "US", NA, 34.41, -119.85),
    "venice usa": ("Los Angeles", "California", "United States", "US", NA, 33.99, -118.47),
    "cambridge usa": ("Cambridge", "Massachusetts", "United States", "US", NA, 42.365, -71.085),
    "san jose usa": ("San Jose", "California", "United States", "US", NA, 37.21, -121.81),
    "college park usa": ("College Park", "Maryland", "United States", "US", NA, 38.99, -76.94),
    "copenhagen denmark": ("Copenhagen", None, "Denmark", "DK", EU, 55.70, 12.59),
    "dublin ireland": ("Dublin", None, "Ireland", "IE", EU, 53.35, -6.26),
    "warrington united kingdom": ("Warrington", None, "United Kingdom", "GB", EU, 53.34, -2.64),
    "lyon france": ("Lyon", None, "France", "FR", EU, 45.73, 4.83),
    "gif sur yvette france": ("Gif-sur-Yvette", None, "France", "FR", EU, 48.71, 2.17),
    "grenoble france": ("Grenoble", None, "France", "FR", EU, 45.19, 5.77),
    "saint martin d heres france": ("Grenoble", None, "France", "FR", EU, 45.19, 5.77),
    "nancy france": ("Nancy", None, "France", "FR", EU, 48.67, 6.16),
    "palaiseau france": ("Palaiseau", None, "France", "FR", EU, 48.71, 2.21),
    "saclay france": ("Palaiseau", None, "France", "FR", EU, 48.71, 2.21),
    "paris saclay france": ("Palaiseau", None, "France", "FR", EU, 48.71, 2.21),
    "paris france": ("Paris", None, "France", "FR", EU, 48.85, 2.35),
    "trieste italy": ("Trieste", None, "Italy", "IT", EU, 45.65, 13.78),
    "pisa italy": ("Pisa", None, "Italy", "IT", EU, 43.72, 10.40),
    "toyonaka japan": ("Osaka", None, "Japan", "JP", AS, 34.80, 135.45),
    "waterloo canada": ("Waterloo", "Ontario", "Canada", "CA", NA, 43.47, -80.54),
    "toronto canada": ("Toronto", "Ontario", "Canada", "CA", NA, 43.66, -79.39),
}
# parent institution id -> short name used in "<short> (<city>)"
PARENTS = {"04mv4n011": "Amazon", "02feahw73": "CNRS", "038e2g226": "Fujitsu", "00njsd438": "Google", "m-ibm": "IBM",
           "02kvxyf05": "Inria", "005ta0471": "INFN", "05xpvk416": "NIST", "04zaypm56": "CNR",
           "04mte1k06": "National Research Council Canada", "03jdj4y14": "Nvidia"}
# aliases that simply belong to another existing institution
MOVES = {"ntt|sunnyvale usa": "m-ntt-research", "iqm|germany": None}   # None: resolved below by canonical name


def main():
    f = OVERRIDES / "institutions.json"
    insts = read_json(f, [])
    by_id = {i["id"]: i for i in insts}
    n = 0
    for pid, short in PARENTS.items():
        par = by_id.get(pid)
        if not par:
            continue
        for a in list(par["aliases"]):
            site = a.split("|", 1)[1] if "|" in a else ""
            if site not in SITES:
                continue
            city, state, country, cc, cont, lat, lon = SITES[site]
            if city == par["city"]:
                continue
            sid = f"{pid}@{city.lower().replace(' ', '-')}"
            if sid not in by_id:
                by_id[sid] = {"id": sid, "canonical_name": f"{short} ({city})", "aliases": [], "ror_id": par.get("ror_id"),
                              "city": city, "state": state, "country": country, "country_code": cc, "continent": cont,
                              "lat": lat, "lon": lon, "types": par.get("types", []), "source": "site of " + pid}
                insts.append(by_id[sid])
            par["aliases"].remove(a); by_id[sid]["aliases"].append(a); n += 1
    for a, target in MOVES.items():
        tgt = by_id.get(target) if target else next((i for i in insts if i["canonical_name"] == "IQM"), None)
        for i in insts:
            if a in i["aliases"] and tgt and i is not tgt:
                i["aliases"].remove(a); tgt["aliases"].append(a); n += 1
    insts = [i for i in insts if i["aliases"]]   # drop entries left without any alias
    write_json(f, insts, indent=1)
    print("site split: aliases moved", n)


if __name__ == "__main__":
    main()
