import React from "react";
import { ArrowRight, Info, GitBranch } from "lucide-react";
import { SourceLink } from "./Kinetics";
import { pairs } from "./data/evidence";
import { semiquinoneTriads, dopamineBranches, pathwayEndpoints } from "./data/pathways";
const reactions = [
  [
    "Two-electron oxidation",
    "QH₂ ⇌ Q + 2 H⁺ + 2 e⁻",
    "Formal conversion of a catechol or hydroquinone to its quinone. Enzymatic, metal-catalyzed and autoxidation routes differ strongly with medium and pH.",
    "song",
  ],
  [
    "One-electron reduction",
    "Q + e⁻ ⇌ SQ•⁻",
    "Forms the semiquinone radical anion. The Q/SQ•⁻ potential is a thermodynamic quantity; protonation of the semiquinone depends on pH.",
    "song",
  ],
  [
    "Comproportionation",
    "Q + QH₂ ⇌ 2 SQ•⁻ + 2 H⁺",
    "Links the three oxidation states. The equilibrium position depends on pH and substituents.",
    "song",
  ],
  [
    "Oxygen reduction by semiquinone",
    "SQ•⁻ + O₂ ⇌ Q + O₂•⁻",
    "Reversible electron transfer. Sustained redox cycling needs a continuing electron donor and oxygen; a single potential does not give a cellular ROS output.",
    "song",
  ],
  [
    "Thiol (Michael) addition",
    "Q + GSH → GS–QH₂",
    "Adds to an unsubstituted ring position, giving a thioether hydroquinone that can be reoxidized. Rates span orders of magnitude with substitution; fully substituted quinones such as duroquinone cannot add this way.",
    "butler",
  ],
  [
    "Hydration / solvent addition",
    "Q + H₂O → hydrated products",
    "Dominant fate of the genistein catechol quinone. Disappearance of the quinone is not proof that products are inert.",
    "zhang",
  ],
  [
    "Intramolecular cyclization",
    "Dopamine o-quinone → leucoaminochrome → aminochrome",
    "The side-chain amine adds to the ring. The cyclization constant is not the rate of dopamine oxidation.",
    "dopamine",
  ],
  [
    "Isomerization",
    "Estrogen o-quinone ⇌ quinone methide",
    "Estrogen ortho-quinones can tautomerize to quinone methides, a different electrophile with different adduct chemistry.",
    "bolton",
  ],
  [
    "Protein and DNA addition",
    "Q + Nu–(protein / DNA) → covalent adduct",
    "Cysteine addition can change protein function; DNA adducts can be stable or depurinating. Adduct yields are not inferred here.",
    "bolton",
  ],
  [
    "Two-electron enzymatic reduction",
    "Q + NAD(P)H + H⁺ → QH₂ + NAD(P)⁺",
    "NQO1 catalysis bypasses the free semiquinone, but the hydroquinone can reoxidize and nonenzymatic NAD(P)H reduction competes.",
    "nqo",
  ],
];
export default function Chemistry({ molecules, onSelect }) {
  const byId = Object.fromEntries(molecules.map((m) => [m.id, m]));
  const Node = ({ id }) => (
    <button
      className={
        "map-node family-" +
        (byId[id].family === "Reduced precursors" ? "catechols" : "quinones")
      }
      onClick={() => onSelect(id)}
    >
      <small>{byId[id].subclass}</small>
      <strong>{byId[id].short}</strong>
      <span>{byId[id].name}</span>
    </button>
  );
  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Three oxidation states, several exits</p>
          <h1>Reaction maps</h1>
          <p>
            Select a molecule to open its 3D structure. Arrows show formal
            relationships, not measured fluxes.
          </p>
        </div>
        <GitBranch size={32} className="muted" />
      </div>
      <section className="panel">
        <h2>The quinone triad</h2>
        <div className="mechanism-strip">
          {[
            "Hydroquinone / catechol (QH₂)",
            "Semiquinone radical (SQ•⁻)",
            "Quinone (Q)",
            "Adducts, hydration or rearrangement",
          ].map((x, i) => (
            <React.Fragment key={x}>
              <div>
                <small>
                  {["2 e⁻ reduced", "1 e⁻", "Oxidized", "Exits"][i]}
                </small>
                <span>{x}</span>
              </div>
              {i < 3 && <ArrowRight size={18} />}
            </React.Fragment>
          ))}
        </div>
        <p className="map-footnote">
          The first three states interconvert by electron and proton transfer.
          Eight semiquinone radical anions are drawn below as formal structures.
        </p>
      </section>
      <section className="panel">
        <h2>Semiquinone radicals</h2>
        <p>
          Each radical is its parent quinone plus one electron: same atoms,
          charge −1, one unpaired electron. The drawing marks one resonance
          form; charge and spin are delocalized over both oxygens and the ring.
          Coordinates are borrowed from the parent quinone, and normal modes
          and sound are disabled for these open-shell species.
        </p>
        <div className="pair-grid">
          {semiquinoneTriads.map((t) => (
            <div className="triad" key={t.radical}>
              <div className="triad-row">
                {t.reduced ? <Node id={t.reduced} /> : <div className="map-node endpoint"><small>Reduced form</small><strong>not in library</strong></div>}
                <span className="arrow-label">− e⁻, − 2 H⁺ <ArrowRight size={14} /></span>
                <Node id={t.radical} />
                <span className="arrow-label">− e⁻ <ArrowRight size={14} /></span>
                <Node id={t.quinone} />
              </div>
              <p className="map-footnote">
                {t.note} <SourceLink id={t.source} />
              </p>
            </div>
          ))}
        </div>
        <div className="callout">
          <Info size={19} />
          <p>
            SQ•⁻ + O₂ ⇌ Q + O₂•⁻ runs in both directions. Reported forward
            constants: 5 × 10⁴ M⁻¹ s⁻¹ for 1,4-benzosemiquinone and 2.2 × 10⁸
            for durosemiquinone; the reverse constants are 1 × 10⁹ and 1 × 10⁷.
            No such constant is assigned to the dopamine-family radicals, and
            none of these is a cellular superoxide yield.
          </p>
        </div>
      </section>
      <section className="panel">
        <h2>Dopamine metabolism and quinone pathways</h2>
        <p>
          Enzymatic catabolism, catechol oxidation, cyclization toward
          neuromelanin, thiol capture and the DOPAL branch. Dashed boxes are
          heterogeneous or unenumerated products without a 3D structure.
        </p>
        {dopamineBranches.map((b) => (
          <div className="branch" key={b.id}>
            <h3>{b.title}</h3>
            <p>
              {b.description} <SourceLink id={b.source} />
            </p>
            <div className="pair-grid">
              {b.steps.map(([from, to, label]) => (
                <div className="pair-row step-row" key={from + to}>
                  {[from, to].map((id, i) => (
                    <React.Fragment key={id}>
                      {pathwayEndpoints[id] ? (
                        <div className="map-node endpoint" title={pathwayEndpoints[id].note}>
                          <small>No single structure</small>
                          <strong>{pathwayEndpoints[id].name}</strong>
                          <span>{pathwayEndpoints[id].note}</span>
                        </div>
                      ) : (
                        <Node id={id} />
                      )}
                      {i === 0 && (
                        <span className="arrow-label">
                          {label} <ArrowRight size={14} />
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="callout warning">
          <Info size={19} />
          <p>
            A pathway on this map is not evidence of flux, toxicity or disease
            causation in any cell. The 0.15 s⁻¹ cyclization and 0.06 min⁻¹
            aminochrome values are review values for those steps only, not the
            rate of dopamine oxidation.
          </p>
        </div>
      </section>
      <section className="panel">
        <h2>Reduced precursor → quinone</h2>
        <p>
          Each pair differs by a formal two-electron, two-proton oxidation.
          Quinones without a PubChem record are graph transformations of the
          identified precursor.
        </p>
        <div className="pair-grid">
          {pairs.map(([from, to]) => (
            <div className="pair-row" key={to}>
              <Node id={from} />
              <span className="arrow-label">
                − 2 H⁺, − 2 e⁻ <ArrowRight size={14} />
              </span>
              <Node id={to} />
            </div>
          ))}
        </div>
        <div className="callout">
          <Info size={19} />
          <p>
            Pairing two structures does not imply the oxidation is fast,
            enzymatic or biologically important for that compound.
          </p>
        </div>
      </section>
      <section className="panel chemistry-table">
        <h2>Reaction ledger</h2>
        <p>
          Equations are formal or schematic where products are heterogeneous.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Transformation</th>
                <th>Chemistry</th>
                <th>Mechanistic limits / source</th>
              </tr>
            </thead>
            <tbody>
              {reactions.map(([title, equation, note, source]) => (
                <tr key={title}>
                  <th>{title}</th>
                  <td className="equation">{equation}</td>
                  <td>
                    <p>{note}</p>
                    <SourceLink id={source} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h3>The NQO1 nuance</h3>
        <p>
          Induction of NQO1 is an oxidative-stress response marker, not a direct
          measurement of quinone detoxification. Catalysis has been demonstrated
          for estrogen quinones, but spontaneous NAD(P)H reduction, substrate
          concentration and competing nucleophiles change its net contribution.
        </p>
        <p>
          <SourceLink id="nqo" /> · <SourceLink id="nqoLimit" />
        </p>
      </section>
    </div>
  );
}
