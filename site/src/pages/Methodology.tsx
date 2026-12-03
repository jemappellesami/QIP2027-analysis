import { useApp, PageHead } from "../common";
import { AI_COLORS, FIELD_COLORS, YEARS } from "../data";

export function Methodology() {
  const { d, isPublic } = useApp();
  const m = d.meta, dq = m.data_quality, ag = m.agreement;
  const list = (k: string) => dq[k] ?? [];
  return (
    <div className="method">
      <PageHead kicker="Methodology" title="How every number on this site was produced">
        Sources, counting rules, scales, taxonomy, the QIP 2027 AI policy as found, the model used, and what the data cannot tell you.
      </PageHead>

      <h2>Sources and unit of analysis</h2>
      <table className="tbl"><thead><tr><th>Edition</th><th>Source page</th><th className="r">Papers</th><th className="r">Talks</th><th className="r">Matched to arXiv</th><th className="r">With affiliations</th><th className="r">AI-rated</th></tr></thead><tbody>
        {YEARS.map((y) => { const v = m.years[y]; return <tr key={y}><td>QIP {y}, {v.place}</td><td><a href={v.source} target="_blank" rel="noreferrer">{v.source.replace("https://", "")}</a></td><td className="r">{v.papers || "pending source"}</td><td className="r">{v.talks}</td><td className="r">{v.matched}</td><td className="r">{v.with_affiliations}</td><td className="r">{v.ai_rated}</td></tr>; })}
      </tbody></table>
      <ul>
        <li>One record per underlying paper. Submissions merged into one talk stay separate papers and share a talk identifier.</li>
        <li>The listing pages were saved on {m.generated} ({m.raw_files.join(", ")}). The QIP 2025 site disallows automated fetching in its robots rules, so a manually saved copy of that page is used.</li>
        <li>QIP 2027 lists arXiv links, abstracts and affiliations. For 2025 and 2026 only titles and author names are listed; each paper was searched on arXiv by title and authors and accepted only when both agree closely. The latest arXiv version is used.</li>
        <li>Talk types are kept as each year names them. The filter groups plenary, long plenary and short plenary as “plenary”, and contributed, regular and parallel as “contributed”.</li>
      </ul>

      <h2>Geography</h2>
      <ul>
        <li><b>Fractional count.</b> Every paper is worth one point. The point is divided evenly among the paper’s authors, and each author’s share evenly among that author’s affiliations. Points add up by institution, city, US state, country and continent. Authors whose affiliation is unknown are left out of the division, so the points of a year sum to the number of its papers with at least one known affiliation.</li>
        <li><b>Presence count.</b> The alternative toggle counts papers with at least one author from the place. These counts overlap and do not sum to the number of papers.</li>
        <li><b>Affiliations.</b> 2027: as printed on the listing. 2025 and 2026: read from the first page (author block, footnotes) of the arXiv paper, per author; they are never guessed from an author’s current employer.</li>
        <li><b>Institutions.</b> Spelling variants, departments and labs inside a university are mapped to one canonical institution using the Research Organization Registry (ROR), which also gives city, country and coordinates. Companies and multi-site institutes are placed at the site named in the paper when one is named, otherwise at the registry’s main address (IBM without a named site is placed at Yorktown Heights; Google at Mountain View). Academy institutes (for example institutes of the Chinese Academy of Sciences) are counted under the academy.</li>
      </ul>

      <h2>AI usage</h2>
      <dl>{m.ai_scale.map((a) => [<dt key={a.level}><span className="chip" style={{ background: AI_COLORS[a.level], color: a.level >= 2 ? "#fff" : undefined }}>Level {a.level}</span> {a.name}</dt>, <dd key={a.level + "d"}>{a.definition}</dd>])}</dl>
      <ul>
        <li>When several uses are disclosed, the highest level applies. Only statements about how the paper itself was produced count; papers about machine learning, citations of AI papers, and names such as Claude Shannon do not.</li>
        <li><b>2027, full reading.</b> For each linked arXiv document the reader was given the first page, every acknowledgement, contribution, disclosure or AI section, the end of the main text, the end of the document, and the context of every AI-related term. Every rating above 0 stores the exact sentence, its location and a confidence level; each quote was checked by program to occur in the extracted text of the paper.</li>
        <li><b>2025 and 2026, keyword scan.</b> The full text was searched for AI-related terms and each hit was looked at only long enough to discard false positives. The two earlier years are therefore measured less thoroughly than 2027.</li>
        <li>The data keeps “explicitly states no AI” apart from “no statement found”, although both are level 0.</li>
        <li>When a statement left the level unclear, the lower level was chosen.</li>
      </ul>
      <h3>The QIP 2027 policy, as found</h3>
      <p>From the QIP 2027 call for papers (<a href="https://qipconference.org/2027/call/" target="_blank" rel="noreferrer">qipconference.org/2027/call</a>, saved copy in <code>data/raw/</code>):</p>
      <ul>
        <li>“The use of generative AI tools, including large language models, will not in itself be considered either for or against a submission.”</li>
        <li>Authors had to indicate “the extent of any substantive contribution made by generative AI tools in the designated field in HotCRP”. That information is “visible only to authorized conference administrators”. A detailed description was not required for minor copy-editing.</li>
        <li>For the public arXiv paper, authors “are encouraged to include an appropriate statement disclosing substantive use of generative AI”.</li>
        <li>AI tools may not be listed as authors, and authors remain fully responsible for all material.</li>
      </ul>
      <p><b>Consequence.</b> Disclosure to the conference was mandatory but private; disclosure in the paper was voluntary. This site can only see the paper. A level 0 here therefore means “no public statement”, and the share of papers with AI involvement is a lower bound on what was declared to the conference.</p>

      <h2>Fields</h2>
      <p>One fixed list for all three years. It follows the nine submission topics of the QIP 2027 call (cryptography, algorithms, complexity, error correction, foundations, information theory, learning and tomography, many-body theory, other). Each paper gets one primary field and, where it clearly straddles two, a secondary one, from its title, abstract and arXiv categories.</p>
      <dl>{m.fields.map((f) => [<dt key={f.id}><span className="chip"><i style={{ background: FIELD_COLORS[f.id] }} />{f.name}</span></dt>, <dd key={f.id + "d"}>{f.definition}</dd>])}</dl>

      <h2>Nature of the findings</h2>
      <h3>Keyword method</h3>
      <p>Regular expressions applied to the title, and separately to title plus abstract, case-insensitively (class names such as NP or QMA are matched case-sensitively). Shares are relative to each year’s number of papers.</p>
      <table className="tbl"><thead><tr><th>Family</th><th>Pattern</th></tr></thead><tbody>{m.keyword_families.map((k) => <tr key={k.id}><td style={{ whiteSpace: "nowrap" }}>{k.name}</td><td><code>{k.regex}</code></td></tr>)}</tbody></table>
      <h3>Model method</h3>
      <p>Tags were assigned by the language model <code>{m.label_model}</code> (Anthropic), run as independent labelling agents that each received the same written definitions. A paper can carry several tags. Cheaper models were used where the task is extraction rather than judgement:</p>
      <table className="tbl"><thead><tr><th>Task</th><th>Model</th></tr></thead><tbody>{(m.task_models ?? []).map((t: any) => <tr key={t.task}><td>{t.task}</td><td><code>{t.model}</code></td></tr>)}</tbody></table>
      <dl>{m.finding_tags.map((f) => [<dt key={f.id}>{f.name}</dt>, <dd key={f.id + "d"}>{f.definition}</dd>])}</dl>

      <h2>How reliable are the labels</h2>
      {ag ? (
        <table className="tbl"><thead><tr><th>Label</th><th>Sample</th><th className="r">Compared</th><th className="r">Agreement</th><th>Notes</th></tr></thead><tbody>
          {Object.entries(ag).map(([k, v]: any) => <tr key={k}><td>{v.label ?? k}</td><td className="small">{v.sample}</td><td className="r">{v.compared}</td><td className="r">{v.exact_agreement} ({Math.round(v.rate * 100)}%)</td><td className="small muted">{v.notes}</td></tr>)}
        </tbody></table>
      ) : <p className="muted">Agreement statistics are not available yet.</p>}
      <p>A sample of labels was assigned a second time by a separate agent that did not see the first label; the table gives the share of identical labels. Agreement between two runs of the same model measures consistency, not correctness: a systematic bias of the model would not show up.</p>

      <h2>Known limitations</h2>
      <ul>
        <li>AI levels reflect what authors chose to write. Authors differ in how much they disclose and how they phrase it; “AI helped with a proof” covers a wide range.</li>
        <li>The boundary between level 2 and level 3 is a judgement call; borderline cases were put at the lower level.</li>
        <li>2025 and 2026 received only a keyword scan, at a time when disclosure was unusual. A comparison of AI levels across years mixes a change in AI use with a change in disclosure habits.</li>
        <li>Fields and finding tags come from titles and abstracts. Abstracts advertise; a tag records a claim, not a verified result.</li>
        <li>Keyword counts depend on wording habits, which also drift over time.</li>
        <li>arXiv versions are the latest available on {m.generated}; an AI statement may have been added or removed between the submitted and the latest version.</li>
        <li>Accepted papers only: nothing here says anything about submissions that were rejected.</li>
        <li>With 150 to 230 papers per year, differences of a few papers are noise. Intervals are shown wherever shares are compared.</li>
      </ul>

      <h2>Data quality</h2>
      <table className="tbl"><tbody>
        <tr><td>Papers not matched to arXiv</td><td className="r">{list("unmatched").length}</td><td className="small muted">{list("unmatched").join(", ")}</td></tr>
        <tr><td>arXiv matches accepted at medium confidence (title reworded)</td><td className="r">{list("match_medium").length}</td><td className="small muted">{list("match_medium").join(", ")}</td></tr>
        <tr><td>PDFs that could not be read</td><td className="r">{list("pdf_unreadable").length}</td><td className="small muted">{list("pdf_unreadable").join(", ")}</td></tr>
        <tr><td>Matched papers without extracted affiliations</td><td className="r">{list("affiliation_none").length}</td><td className="small muted">{list("affiliation_none").slice(0, 60).join(", ")}</td></tr>
        <tr><td>Papers with low-confidence affiliations</td><td className="r">{list("affiliation_low_confidence").length}</td><td className="small muted">{list("affiliation_low_confidence").join(", ")}</td></tr>
        <tr><td>Authors without a usable affiliation</td><td className="r">{list("affiliation_missing").length + list("affiliation_unclear").length}</td><td className="small muted">{[...list("affiliation_unclear"), ...list("affiliation_missing")].slice(0, 40).join("; ")}{list("affiliation_missing").length + list("affiliation_unclear").length > 40 ? " …" : ""}</td></tr>
        <tr><td>Institution names that could not be normalised</td><td className="r">{list("institution_unresolved").length}</td><td className="small muted">{list("institution_unresolved").slice(0, 40).join("; ")}</td></tr>
      </tbody></table>

      <h2>Corrections</h2>
      <p>
        {isPublic ? "Classifications are automated and may contain errors. " : ""}
        Every label can be corrected by hand in <code>data/overrides/papers.csv</code>; overrides always win over automatic labels and survive re-runs. Institution mappings live in <code>data/overrides/institutions.json</code>, and a community field categorisation can be loaded from <code>data/overrides/fields_community.csv</code>.
        {m.report_url && <> <a href={m.report_url}>Report a correction</a>.</>}
      </p>
      {isPublic && <p className="small muted">Public mode: {m.ai_hidden_in_public} per-paper AI entries without a quoted statement are not shown individually; they are included in the aggregate counts.</p>}
    </div>
  );
}
