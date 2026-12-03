// Data types, loading and every aggregation the pages use. The site reads generated JSON only.
export type Author = { name: string; affiliations: string[]; aff_raw?: string };
export type Paper = {
  id: string; year: number; title: string; authors: Author[];
  talk_id: string; talk_type: string; talk_group: "plenary" | "contributed"; merged_with: string[]; award: string | null;
  arxiv_id: string | null; arxiv_version: number | null; arxiv_date: string | null; arxiv_first_date: string | null;
  arxiv_categories: string[]; arxiv_extra: string[]; match_confidence: string; abstract: string;
  field_primary: string | null; field_secondary: string | null; field_source: string | null; field_confidence: string | null;
  ai_level: number | null; ai_explicit_none: boolean; ai_evidence_quote: string; ai_evidence_location: string;
  ai_confidence: string | null; ai_scan_depth: string | null; ai_tools: string[]; ai_uses: string[]; ai_public: boolean; ai_note: string | null;
  finding_keywords: string[]; finding_keywords_title: string[]; finding_tags: string[]; finding_model: string | null;
  affiliation_source: string | null; affiliation_confidence: string | null; notes: string;
};
export type Institution = {
  id: string; canonical_name: string; ror_id: string | null; city: string; state: string | null;
  country: string; country_code: string; continent: string; lat: number; lon: number;
};
export type Meta = {
  generated: string; mode: "private" | "public"; report_url: string; repo_url?: string; label_model: string; task_models?: { task: string; model: string }[];
  years: Record<string, { papers: number; talks: number; source: string; place: string; talk_types: Record<string, number>; matched: number; with_affiliations: number; classified: number; ai_rated: number; status: string }>;
  fields: { id: string; name: string; definition: string }[];
  finding_tags: { id: string; name: string; definition: string }[];
  ai_scale: { level: number; name: string; definition: string }[];
  keyword_families: { id: string; name: string; regex: string }[];
  ai_terms: string; raw_files: string[];
  agreement: any; data_quality: Record<string, string[]>; ai_hidden_in_public: number;
};
export type AiAgg = { n: number; levels: number[]; explicit_none: number; by_field: Record<string, number[]>; by_tag: Record<string, number[]>; by_kw: Record<string, number[]>; uses: Record<string, number>; tools: Record<string, number>; by_inst: Record<string, number[]>; by_country: Record<string, number[]> };
export type DataSet = { papers: Paper[]; institutions: Institution[]; inst: Map<string, Institution>; meta: Meta; agg: Record<string, AiAgg> };
export type TalkFilterValue = "all" | "plenary" | "contributed";

const base = import.meta.env.BASE_URL;
export async function loadData(): Promise<DataSet> {
  const [papers, institutions, meta, agg] = await Promise.all(
    ["papers", "institutions", "meta", "agg"].map((n) => fetch(`${base}data/${n}.json`).then((r) => r.json())),
  );
  return { papers, institutions, meta, agg, inst: new Map(institutions.map((i: Institution) => [i.id, i])) };
}

export const YEARS = [2025, 2026, 2027];

// ---- palette (validated with the dataviz palette checker; see methodology) ----
export const FIELD_COLORS: Record<string, string> = {
  crypto: "#257de0", qec: "#f47230", learning: "#00b894", manybody: "#f2a600", algorithms: "#ee7fac",
  complexity: "#008a17", foundations: "#6a4ce2", shannon: "#ec4647", misc: "#8a9399",
};
export const AI_COLORS = ["#d3dde1", "#8fd3e3", "#1e94b8", "#0a4a66"];
export const YEAR_COLORS: Record<number, string> = { 2025: "#a9b8be", 2026: "#2aa7c9", 2027: "#0a4a66" };
export const SEQ = ["#e3f5f4", "#b5e4e3", "#7fcfd2", "#45b3bd", "#1f93a3", "#0f7183", "#0a5263", "#073a48"];

export function filterPapers(d: DataSet, year: number | null, talk: TalkFilterValue) {
  return d.papers.filter((p) => (year == null || p.year === year) && (talk === "all" || p.talk_group === talk));
}

// ---- geography ----
export type GeoMode = "fractional" | "presence";
export type GeoEntry = { key: string; name: string; score: number; papers: Set<string>; sub?: string };
export type Geo = {
  inst: Map<string, GeoEntry>; city: Map<string, GeoEntry & { lat: number; lon: number; insts: string[]; country: string }>;
  state: Map<string, GeoEntry>; country: Map<string, GeoEntry>; continent: Map<string, GeoEntry>;
  nPapers: number; nKnown: number;
};
export const cityKey = (i: Institution) => `${i.city}|${i.country_code}`;

export function computeGeo(papers: Paper[], inst: Map<string, Institution>, mode: GeoMode): Geo {
  const mk = () => new Map<string, any>();
  const g: Geo = { inst: mk(), city: mk(), state: mk(), country: mk(), continent: mk(), nPapers: papers.length, nKnown: 0 };
  const add = (m: Map<string, any>, key: string, name: string, w: number, pid: string, extra: any = {}) => {
    let e = m.get(key);
    if (!e) { e = { key, name, score: 0, papers: new Set<string>(), ...extra }; m.set(key, e); }
    e.score += w; e.papers.add(pid);
  };
  for (const p of papers) {
    // an author's share is split evenly over that author's affiliations; authors without a known affiliation are left out
    const known = p.authors.filter((a) => a.affiliations.some((x) => inst.has(x)));
    if (!known.length) continue;
    g.nKnown++;
    for (const a of known) {
      const affs = a.affiliations.filter((x) => inst.has(x));
      for (const id of affs) {
        const i = inst.get(id)!;
        const w = 1 / known.length / affs.length;
        add(g.inst, id, i.canonical_name, w, p.id, { sub: `${i.city}, ${i.country}` });
        const ck = cityKey(i);
        add(g.city, ck, i.city, w, p.id, { lat: i.lat, lon: i.lon, insts: [], country: i.country, sub: i.country });
        const c = g.city.get(ck)!; if (!c.insts.includes(id)) c.insts.push(id);
        if (i.state) add(g.state, i.state, i.state, w, p.id, { sub: "United States" });
        add(g.country, i.country, i.country, w, p.id, { sub: i.continent });
        add(g.continent, i.continent, i.continent, w, p.id);
      }
    }
  }
  if (mode === "presence") for (const m of [g.inst, g.city, g.state, g.country, g.continent]) for (const e of m.values()) e.score = e.papers.size;
  return g;
}
export const ranked = (m: Map<string, GeoEntry>) => [...m.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

// ---- small helpers ----
export const fmt = (x: number, mode: GeoMode = "fractional") => (mode === "presence" || Number.isInteger(x) ? String(Math.round(x)) : x.toFixed(x < 10 ? 2 : 1));
export const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(n / d < 0.1 ? 1 : 0)}%` : "–");
export function count<T>(xs: T[], f: (x: T) => string | null | undefined | (string | null)[]) {
  const m = new Map<string, number>();
  for (const x of xs) { const k = f(x); for (const kk of Array.isArray(k) ? k : [k]) if (kk) m.set(kk, (m.get(kk) || 0) + 1); }
  return m;
}
/** Wilson 95% interval for a share k/n, as fractions. */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n), h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)];
}
export const arxivUrl = (p: Paper) => (p.arxiv_id ? `https://arxiv.org/abs/${p.arxiv_id}${p.arxiv_version ? "v" + p.arxiv_version : ""}` : null);
