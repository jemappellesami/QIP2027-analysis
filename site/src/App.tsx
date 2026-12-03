import { useEffect, useMemo, useState } from "react";
import { DataSet, loadData, TalkFilterValue, YEARS } from "./data";
import { AppCtx, TalkFilter, YearSwitch } from "./common";
import { TipProvider } from "./charts";
import { Overview } from "./pages/Overview";
import { Geography } from "./pages/Geography";
import { AiUsage } from "./pages/AiUsage";
import { Fields } from "./pages/Fields";
import { Findings } from "./pages/Findings";
import { Cross } from "./pages/Cross";
import { Compare } from "./pages/Compare";
import { Papers } from "./pages/Papers";
import { Methodology } from "./pages/Methodology";
import { Download } from "./pages/Download";
import { Welcome } from "./pages/Welcome";

const PAGES: [string, string, () => React.JSX.Element][] = [
  ["", "Welcome", Welcome], ["overview", "Overview", Overview], ["geography", "Geography", Geography], ["ai", "AI usage", AiUsage], ["fields", "Fields", Fields],
  ["findings", "Findings", Findings], ["cross", "Cross-analysis", Cross], ["compare", "Compare years", Compare],
  ["papers", "All papers", Papers], ["data", "Data", Download], ["methodology", "Methodology", Methodology],
];
const useHash = () => {
  const [h, setH] = useState(() => location.hash.replace(/^#\/?/, "").split("?")[0]);
  useEffect(() => { const f = () => { setH(location.hash.replace(/^#\/?/, "").split("?")[0]); window.scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return h;
};

export default function App() {
  const [d, setD] = useState<DataSet | null>(null);
  const [err, setErr] = useState("");
  const [year, setYear] = useState(2027);
  const [talk, setTalk] = useState<TalkFilterValue>("all");
  const route = useHash();
  useEffect(() => { loadData().then(setD).catch((e) => setErr(String(e))); }, []);
  const ctx = useMemo(() => d && { d, year, setYear, talk, setTalk, isPublic: d.meta.mode === "public" }, [d, year, talk]);
  if (err) return <main><p>Could not load data: {err}. Run the pipeline first (<code>make all</code>).</p></main>;
  if (!d || !ctx) return <main><p className="muted">Loading…</p></main>;
  const Page = (PAGES.find((p) => p[0] === route) ?? PAGES[0])[2];
  const pending = YEARS.filter((y) => !d.meta.years[y]?.papers);
  const yearless = route === "" || route === "compare" || route === "methodology" || route === "data";
  return (
    <AppCtx.Provider value={ctx}>
      <TipProvider>
        <header className="top">
          <div className="top-in">
            <a className="brand" href="#/">
              <span className="brand-mark">Q</span>
              <span><div className="brand-t">QIP accepted papers</div><div className="brand-s">2025 · 2026 · 2027 — an analysis</div></span>
            </a>
            <div className="controls">
              {!yearless && <YearSwitch value={year} onChange={setYear} pending={pending} />}
              {/* Talk-type filter: remove the next line to drop the filter from the whole site. */}
              {route !== "methodology" && route !== "" && route !== "data" && <TalkFilter value={talk} onChange={setTalk} />}
              <span className={`modepill ${d.meta.mode}`} title="Set in config.json, then re-run the build">{d.meta.mode} mode</span>
            </div>
          </div>
          <nav className="nav"><div className="nav-in">{PAGES.map(([r, l]) => <a key={r} href={`#/${r}`} className={r === route ? "on" : ""}>{l}</a>)}</div></nav>
        </header>
        <main>
          {ctx.isPublic && (
            <div className="notice" role="note">
              Fields, finding types and AI levels on this site were assigned automatically and may contain errors. Per-paper AI levels are shown only where they rest on a statement quoted from the paper.{" "}
              {d.meta.report_url && <a href={d.meta.report_url}>Report a correction</a>}
            </div>
          )}
          <Page />
        </main>
        <footer className="foot">
          Data generated {d.meta.generated} from the public accepted-paper listings of QIP 2025, 2026 and 2027 and from arXiv. Labels by {d.meta.label_model}; see <a href="#/methodology">methodology</a>.
          This is an independent analysis, not affiliated with the QIP organisers.
          {d.meta.repo_url && <> Code under the MIT licence, derived data under CC BY 4.0; titles, abstracts and quotations belong to their authors (<a href={`${d.meta.repo_url}/blob/main/LICENSE`} target="_blank" rel="noreferrer">licence</a> · <a href={d.meta.repo_url} target="_blank" rel="noreferrer">source</a>).</>}
        </footer>
      </TipProvider>
    </AppCtx.Provider>
  );
}
