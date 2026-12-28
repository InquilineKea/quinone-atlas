import React from "react";
import { BookOpen, Info } from "lucide-react";
import { Button } from "@devin/ds-kit";
import { sources } from "./data/evidence";
import { SourceLink } from "./Kinetics";
export default function Evidence({ onSelect }) {
  return (
    <div className="content-page evidence-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Sources, methods and interpretation</p>
          <h1>Evidence & methods</h1>
          <p>
            What each number means, where it comes from, and what this atlas
            does not claim.
          </p>
        </div>
        <BookOpen className="muted" size={32} />
      </div>
      <section className="paper-hero">
        <small>CASE STUDY · NATURE METABOLISM · 2021</small>
        <h2>
          Mitohormesis reprogrammes macrophage metabolism to enforce tolerance
        </h2>
        <p>
          Greg A. Timblin and colleagues linked hydroxyestrogen
          redox/electrophile stress to mitochondrial adaptation and inflammatory
          tolerance in macrophages. It motivates the estrogen quinones in this
          atlas; it is not evidence that every quinone has the same biological
          effect.
        </p>
        <SourceLink id="timblin" />
        <div className="button-row">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onSelect("4oh-e1")}
          >
            Open 4-hydroxyestrone
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onSelect("e1q34")}
          >
            Open its quinone
          </Button>
        </div>
      </section>
      <div className="callout warning">
        <Info size={19} />
        <p>
          <strong>Disappearance is not detoxification.</strong> A short quinone
          lifetime, glutathione trapping, NQO1 activity or a natural origin does
          not establish safety. The same electrophilic chemistry forms protein
          and DNA adducts.
        </p>
      </div>
      <section className="panel">
        <h2>How to read the evidence labels</h2>
        <div className="scope-grid">
          <div>
            <h3>Measured</h3>
            <p>
              Reported by a primary study for that compound under the listed
              conditions, with the reported error where given.
            </p>
          </div>
          <div>
            <h3>Derived</h3>
            <p>
              Calculated here from a reported value, for example k = ln(2) / t½,
              assuming apparent first-order behavior.
            </p>
          </div>
          <div>
            <h3>Review value</h3>
            <p>
              Quoted from a review or compilation rather than re-extracted from
              the original measurement.
            </p>
          </div>
          <div>
            <h3>Approximate / estimated</h3>
            <p>
              Order-of-magnitude summaries or pH-scaling estimates. They are not
              fitted constants.
            </p>
          </div>
          <div>
            <h3>Assumed</h3>
            <p>
              Every adjustable competing rate in the kinetics sandbox. These are
              inputs you choose, not data.
            </p>
          </div>
          <div>
            <h3>Not inferred</h3>
            <p>
              Safe doses, disease risk, cellular ROS output, rates for compounds
              without their own measurement, binding poses and quantum-chemical
              energies.
            </p>
          </div>
        </div>
      </section>
      <section className="panel">
        <h2>Structure boundaries</h2>
        <p>
          One computed RDKit ETKDG/MMFF94s conformer per molecule, not an
          experimental geometry or conformational ensemble. Quinones without
          their own database record are graph transformations of the identified
          catechol precursor. Coenzyme Q10 and the vitamin K side chains are
          flexible; the displayed shape is one of many. Eight semiquinone
          radical anions are shown as one formal resonance form on the parent
          quinone's coordinates: not an optimized radical geometry, not a spin
          density, and without normal modes. Dopamine-family molecules are
          drawn neutral; protonation states and tautomers are not enumerated. The library is
          curated and non-exhaustive.
        </p>
      </section>
      <section>
        <h2 className="sources-title">Source library</h2>
        <div className="source-grid">
          {Object.entries(sources).map(([id, s]) => (
            <article key={id} className="source-card">
              <small>{s.kind}</small>
              <h3>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title} ↗
                </a>
              </h3>
              <span>
                {s.author} · {s.year}
              </span>
              <p>{s.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
