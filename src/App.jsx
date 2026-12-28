import React, { useState, useMemo, useEffect } from "react";
import { Button, Input, TooltipProvider } from "@devin/ds-kit";
import {
  Atom,
  Search,
  ArrowRight,
  Download,
  ExternalLink,
  GitBranch,
  ChartNoAxesCombined,
  BookOpen,
  Layers,
  Info,
  X,
} from "lucide-react";
import molecules from "./data/catalog";
import { sources, kineticConstants, redoxPotentials, referenceRows, pairs } from "./data/evidence";
import Viewer from "./Viewer";
import Kinetics, { RateTable, SourceLink } from "./Kinetics";
import Chemistry from "./Chemistry";
import Compare from "./Compare";
import Evidence from "./Evidence";
import { download } from "./utils";
const tabs = [
  ["molecules", "Molecule library", Atom],
  ["chemistry", "Reaction maps", GitBranch],
  ["kinetics", "Kinetics", ChartNoAxesCombined],
  ["evidence", "Evidence & methods", BookOpen],
];
const families = ['All molecules',...new Set(molecules.map(m=>m.family))];
import { filterMolecules } from "./library";
import { scaffoldLinks } from "./data/pathways";

function Formula({ text }) {
  return (
    <span className="formula">
      {text
        .split(/(\d+)/)
        .map((s, i) => (/^\d+$/.test(s) ? <sub key={i}>{s}</sub> : s))}
    </span>
  );
}
function Related({ molecule, onSelect }) {
  const related = [...new Set([...pairs,...scaffoldLinks].filter(p=>p.includes(molecule.id)).flat().filter(id=>id!==molecule.id))];
  return related.length ? (
    <section className="related">
      <h3>Follow this scaffold</h3>
      <div>
        {related.map((id) => (
          <Button
            key={id}
            size="sm"
            variant="secondary"
            onClick={() => onSelect(id)}
          >
            {molecules.find((m) => m.id === id)?.short}
            <ArrowRight size={12} />
          </Button>
        ))}
      </div>
    </section>
  ) : null;
}
function Properties({ molecule: m }) {
  return (
    <div className="properties-grid">
      {[
        ["Molar mass", m.mw + " g/mol"],
        ["Computed logP", m.logP ?? "not computed"],
        ...(m.radicalElectrons ? [["Formal charge / unpaired e⁻", "−1 / 1"]] : []),
        ["Polar surface", m.tpsa + " Å²"],
        ["H-bond donors / acceptors", m.hbd + " / " + m.hba],
        ["Ring count", m.rings],
        ["Atoms (including H)", m.atoms.length],
      ].map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
function Provenance({ molecule: m }) {
  return (
    <section className="panel provenance">
      <h3>Structure identity and provenance</h3>
      <dl>
        <dt>Identity</dt>
        <dd>{m.provenance.kind}</dd>
        <dt>Structure source</dt>
        <dd>
          <a href={m.provenance.url} target="_blank" rel="noreferrer">
            PubChem CID {m.provenance.cid || m.provenance.parentCid}{" "}
            {m.provenance.parent ? (m.radicalElectrons ? "(parent quinone)" : "(catechol precursor)") : ""} ↗
          </a>
        </dd>
        {m.provenance.transformation && (
          <>
            <dt>Graph transformation</dt>
            <dd>{m.provenance.transformation}</dd>
          </>
        )}
        <dt>Conformer generation</dt>
        <dd>{m.provenance.geometry}</dd>
        <dt>Stereochemistry</dt>
        <dd>{m.provenance.stereochemistry}</dd>
        <dt>Retrieved</dt>
        <dd>{m.provenance.retrieved}</dd>
        <dt>Isomeric SMILES</dt>
        <dd>
          <code>{m.smiles}</code>
        </dd>
        <dt>InChIKey</dt>
        <dd>
          <code>{m.inchiKey}</code>
        </dd>
      </dl>
      <p>
        Formula, average molar mass, H-bond counts, ring count, Crippen logP and
        topological polar surface area are calculated with RDKit from this
        graph. LogP is an estimate, not measured logD at physiological pH.
      </p>
    </section>
  );
}
function MoleculeDetails({ molecule: m, onSelect, setTab }) {
  const [section, setSection] = useState("overview");
  return (
    <div className="details-area">
      <div className="tab-strip">
        <button
          className={section === "overview" ? "active" : ""}
          onClick={() => setSection("overview")}
        >
          Chemistry & properties
        </button>
        <button
          className={section === "rates" ? "active" : ""}
          onClick={() => setSection("rates")}
        >
          Reference values
        </button>
        <button
          className={section === "source" ? "active" : ""}
          onClick={() => setSection("source")}
        >
          Structure provenance
        </button>
      </div>
      {section === "overview" ? (
        <>
          <Properties molecule={m} />
          <Related molecule={m} onSelect={onSelect} />
          <div className="detail-actions">
            <Button variant="ghost" onClick={() => setTab("chemistry")}>
              Open reaction maps <ArrowRight size={14} />
            </Button>
            <Button variant="ghost" onClick={() => setTab("kinetics")}>
              Open kinetics workbench <ArrowRight size={14} />
            </Button>
          </div>
        </>
      ) : section === "rates" ? (
        <RateTable molecule={m} />
      ) : (
        <Provenance molecule={m} />
      )}
    </div>
  );
}
function CompareTable({ a, b }) {
  return (
    <section className="panel">
      <h3>Side-by-side chemistry</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Property</th>
              <th>{a.short}</th>
              <th>{b.short}</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Formula", a.formula, b.formula],
              ["Molar mass (g/mol)", a.mw, b.mw],
              ["Computed logP", a.logP ?? "—", b.logP ?? "—"],
              ["TPSA (Å²)", a.tpsa, b.tpsa],
              [
                "H-bond donors / acceptors",
                a.hbd + " / " + a.hba,
                b.hbd + " / " + b.hba,
              ],
              ["Structural feature", a.feature, b.feature],
              ["Biological context", a.context, b.context],
            ].map(([k, v, w]) => (
              <tr key={k}>
                <th>{k}</th>
                <td>{v}</td>
                <td>{w}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Computed descriptors do not determine reactivity, potency or safety.</p>
    </section>
  );
}
export default function App() {
  const query = new URLSearchParams(window.location.search);
  const [tab, setTab] = useState(
      tabs.some(([id]) => id === query.get("tab"))
        ? query.get("tab")
        : "molecules",
    ),
    [selected, setSelected] = useState(
      molecules.some((m) => m.id === query.get("molecule"))
        ? query.get("molecule")
        : "bq14",
    ),
    [search, setSearch] = useState(""),
    [family, setFamily] = useState("All molecules"),
    [compare, setCompare] = useState(false),
    [compareId, setCompareId] = useState("duro"),
    [pathSel, setPathSel] = useState(null),
    [fromMap, setFromMap] = useState(false);
  const m = molecules.find((x) => x.id === selected),
    comparison = molecules.find((x) => x.id === compareId),
    filtered = useMemo(
      () => filterMolecules(molecules, search, family),
      [search, family],
    );
  useEffect(() => {
    if (selected === compareId)
      setCompareId(selected === "bq14" ? "duro" : "bq14");
  }, [selected, compareId]);
  const onSelect = (id, viaMap = false) => {
    const target = molecules.find((m) => m.id === id);
    if (target) {
      if (family !== "All molecules" && target.family !== family)
        setFamily("All molecules");
      if (!filterMolecules([target], search, "All molecules").length)
        setSearch("");
      if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
      setSelected(id);
      setFromMap(viaMap === true);
      setTab("molecules");
    }
  };
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    url.searchParams.set("molecule", selected);
    window.history.replaceState({}, "", url);
    document.title =
      (tab === "molecules" ? m.name : tabs.find(([id]) => id === tab)[1]) +
      " · Quinone atlas";
  }, [tab, selected]);
  return (
    <TooltipProvider>
      <header className="app-header">
        <a href="?tab=molecules&molecule=bq14" className="brand">
          <span className="brand-icon">
            <Atom size={25} />
          </span>
          <div>
            <strong>Quinone atlas</strong>
            <span>Redox · electrophiles · biological context</span>
          </div>
        </a>
        <div className="header-meta">
          <span>{molecules.length} structures</span>
          <span>{referenceRows.length} reference values</span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            download(
              "quinone-atlas-data.json",
              JSON.stringify(
                { version: 1, molecules, kineticConstants, redoxPotentials, sources },
                null,
                2,
              ),
              "application/json",
            )
          }
        >
          <Download size={15} />
          <span>Export data</span>
        </Button>
      </header>
      <nav className="main-nav" aria-label="Explorer sections">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={tab === id ? "active" : ""}
            aria-current={tab === id ? "page" : undefined}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
        <span>STRUCTURE → REACTIVITY → BIOLOGY</span>
      </nav>
      {tab === "molecules" ? (
        <main className="molecule-workspace">
          <aside className="library">
            <div className="library-heading">
              <h2>Compound library</h2>
              <span>{molecules.length}</span>
            </div>
            <div className="search-field">
              <Search size={16} />
              <Input
                placeholder="Search name, formula, CID…"
                aria-label="Search compounds"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")} aria-label="Clear search">
                  <X size={15} />
                </button>
              )}
            </div>
            <label className="field library-filter">
              Chemical family
              <select
                aria-label="Chemical family"
                value={family}
                onChange={(e) => setFamily(e.target.value)}
              >
                {families.map((f) => (
                  <option key={f} value={f}>
                    {f}
                    {f !== "All molecules"
                      ? " (" +
                        molecules.filter((m) => m.family === f).length +
                        ")"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="results-count">
              {filtered.length} compounds <span>local structures</span>
            </div>
            <div className="compound-list">
              {filtered.map((x) => (
                <button
                  key={x.id}
                  onClick={() => setSelected(x.id)}
                  className={
                    "compound " + (selected === x.id ? "selected" : "")
                  }
                  aria-pressed={selected === x.id}
                >
                  <img src={`structures/${x.id}.svg`} alt="" loading="lazy" />
                  <span>
                    <strong>{x.name}</strong>
                    <small>
                      {x.short} · {x.subclass}
                    </small>
                  </span>
                  {selected === x.id && <span className="selected-dot" />}
                </button>
              ))}
              {!filtered.length && (
                <div className="no-results">
                  <Search size={22} />
                  <h3>No matching compounds</h3>
                  <p>Try a name, molecular formula or another family.</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setFamily("All molecules");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )}
            </div>
            <div className="library-bottom">
              <BookOpen size={15} />
              <span>Curated evidence, not a safety ranking.</span>
            </div>
          </aside>
          <div className="molecule-content">
            {fromMap && (
              <Button className="back-to-map" size="sm" variant="secondary" onClick={() => {
                setTab("chemistry");
                setTimeout(() => document.querySelector(".path-workspace")?.scrollIntoView?.({ block: "start" }), 0);
              }}>
                ← Back to pathway map
              </Button>
            )}
            <div className="molecule-heading">
              <div>
                <p className="eyebrow">
                  {m.family} / {m.subclass}
                </p>
                <h1>{m.name}</h1>
                <div className="molecule-subtitle">
                  <Formula text={m.formula} />
                  <span>{m.mw} g/mol</span>
                  <span>{m.short}</span>
                </div>
              </div>
              <div className="button-row">
                <Button
                  variant={compare ? "primary-accent" : "secondary"}
                  size="sm"
                  onClick={() => setCompare(!compare)}
                >
                  <Layers size={15} />
                  {compare ? "Exit comparison" : "Compare"}
                </Button>
                <a
                  className="button-link"
                  href={`${m.quantum ? "radicals" : "structures"}/${m.id}.sdf`}
                  download
                >
                  <Download size={15} />
                  SDF
                </a>
              </div>
            </div>
            {compare ? (
              <>
                <div className="compare-heading">
                  <span>
                    Linked viewers · matched scaffolds are superimposed where a
                    mapping exists
                  </span>
                  <label>
                    Compare with
                    <select
                      aria-label="Comparison compound"
                      value={compareId}
                      onChange={(e) => setCompareId(e.target.value)}
                    >
                      {molecules
                        .filter((x) => x.id !== selected)
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                <Compare key={m.id + comparison.id} left={m} right={comparison} />
                <CompareTable a={m} b={comparison} />
              </>
            ) : (
              <div className="structure-layout">
                <Viewer key={m.id} molecule={m} />
                <aside className="chemistry-card">
                  <p className="eyebrow">Molecular context</p>
                  <h2>What changes the chemistry?</h2>
                  <p className="feature-text">{m.feature}.</p>
                  <div className="rule" />
                  <h3>Biological context</h3>
                  <p>{m.context}</p>
                  {m.sources.length > 0 && (
                    <div className="inline-sources">
                      {m.sources.map((id) => (
                        <SourceLink key={id} id={id} />
                      ))}
                    </div>
                  )}
                  <div className="rule" />
                  <h3>
                    {Boolean(m.provenance.parent)
                      ? "Reactive intermediate"
                      : "Identity, not a binding pose"}
                  </h3>
                  <p>
                    {Boolean(m.provenance.parent)
                      ? m.radicalElectrons ? "This radical graph is derived from its parent quinone by adding one electron. The displayed geometry does not establish its lifetime in a cell." : "This quinone graph is derived from its identified catechol precursor. The displayed conformer does not establish its lifetime in a cell."
                      : "Coordinates are computed from a stereochemically specified molecular graph. No receptor, membrane or solvent is modeled."}
                  </p>
                  <a
                    href={m.provenance.url}
                    target="_blank"
                    rel="noreferrer"
                    className="external-identity"
                  >
                    {m.provenance.cid
                      ? "PubChem record"
                      : "Catechol precursor record"}
                    <ExternalLink size={13} />
                  </a>
                </aside>
              </div>
            )}
            <MoleculeDetails molecule={m} onSelect={onSelect} setTab={setTab} />
            <section className="guided-entry">
              <div>
                <p className="eyebrow">A small change can shift redox chemistry</p>
                <h3>Compare substitution without assuming biological equivalence.</h3>
                <p>
                  Compare benzoquinone with its fully methylated analogue, then inspect
                  the one-electron potentials and reaction pathways.
                </p>
              </div>
              <div className="button-row">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelected("bq14");
                    setCompareId("duro");
                    setCompare(true);
                  }}
                >
                  Benzoquinone vs duroquinone
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setTab("evidence")}
                >
                  Read the evidence <ArrowRight size={14} />
                </Button>
              </div>
            </section>
          </div>
        </main>
      ) : (
        <main>
          {tab === "kinetics" ? (
            <Kinetics onSelect={onSelect} />
          ) : tab === "chemistry" ? (
            <Chemistry molecules={molecules} onSelect={onSelect} selection={pathSel} setSelection={setPathSel} />
          ) : (
            <Evidence onSelect={onSelect} />
          )}
        </main>
      )}
      <footer><a href="https://biomolecule-atlas--y7w46mew.preview.devinapps.com" target="_blank" rel="noreferrer">Open Biomolecule atlas ↗</a>
        <span>
          Research & education · not medical advice · curated, non-exhaustive
          chemistry
        </span>
        <a
          href="https://app.devin.ai/sessions/66860dd592d6434f8a30edc07fa3612b"
          target="_blank"
          rel="noreferrer"
        >
          Request changes ↗
        </a>
      </footer>
    </TooltipProvider>
  );
}
