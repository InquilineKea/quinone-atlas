import React, { useMemo, useState } from "react";
import { Button } from "@devin/ds-kit";
import { Download, Info } from "lucide-react";
import { scaffolds, defaultConditions, simulateConditions, sensitivity, speciesNames } from "./conditions";
import { chartColors } from "./Kinetics";
import { sources, kineticConstants } from "./data/evidence";
import { download, csv, number } from "./utils";

const constant = Object.fromEntries(kineticConstants.map((c) => [c.id, c]));
const sci = (v) => (v === 0 ? "0" : v >= 0.01 && v < 1e4 ? number(v) : v.toExponential(2).replace("e+", " × 10^").replace("e-", " × 10^−"));

function Slider({ label, unit, value, onChange, min, max, step, status, hint }) {
  return (
    <label className="cond-control">
      <span>
        {label} {status && <i className={"badge st-" + status.toLowerCase().replace(/ /g, "-")}>{status}</i>}
      </span>
      <div>
        <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
        <output>{number(value)} {unit}</output>
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );
}

// Log-time chart: the radical steps settle in microseconds, the slow ones in seconds.
function LogChart({ rows, band, show }) {
  const W = 820, H = 330, L = 62, R = 16, T = 16, B = 46;
  const data = rows.slice(1), t0 = data[0].time, t1 = data.at(-1).time;
  const all = [...data, ...(band ? band.hi.slice(1) : [])];
  const top = Math.max(1e-12, ...all.flatMap((r) => show.map((i) => r.values[i]))) * 1.08;
  const x = (t) => L + (Math.log10(t / t0) / Math.log10(t1 / t0)) * (W - L - R), y = (v) => H - B - (v / top) * (H - T - B);
  const path = (rs, i) => rs.map((r, k) => `${k ? "L" : "M"}${x(r.time).toFixed(1)},${y(r.values[i]).toFixed(1)}`).join(" ");
  const decades = [];
  for (let d = Math.ceil(Math.log10(t0)); d <= Math.floor(Math.log10(t1)); d++) decades.push(d);
  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Concentration of each species against time on a logarithmic time axis">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} className="grid-line" />
            <text x={L - 8} y={y(top * f) + 4} textAnchor="end">{sci(top * f)}</text>
          </g>
        ))}
        {decades.map((d) => (
          <g key={d}>
            <line x1={x(10 ** d)} x2={x(10 ** d)} y1={T} y2={H - B} className="grid-line" />
            <text x={x(10 ** d)} y={H - B + 16} textAnchor="middle">{d === 0 ? "1 s" : d > 0 ? `${10 ** d} s` : d >= -3 ? `${10 ** (d + 3)} ms` : `${10 ** (d + 6)} µs`}</text>
          </g>
        ))}
        {band && show.map((i) => (
          <path key={"b" + i} d={`${path(band.hi.slice(1), i)} ${path(band.lo.slice(1).reverse(), i).replace("M", "L")} Z`} fill={chartColors[i % chartColors.length]} opacity="0.16" />
        ))}
        {show.map((i) => (
          <path key={i} d={path(data, i)} fill="none" stroke={chartColors[i % chartColors.length]} strokeWidth="2.4" />
        ))}
        <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle">Time (log scale)</text>
        <text transform={`translate(14 ${(H - B + T) / 2}) rotate(-90)`} textAnchor="middle">Concentration (µM)</text>
      </svg>
    </div>
  );
}

export default function ConditionLab() {
  const [c, setC] = useState({ ...defaultConditions, kRed1: 1, sod: 1 });
  const [factor, setFactor] = useState(2);
  const [bandOn, setBandOn] = useState(true);
  const set = (k) => (v) => setC((old) => ({ ...old, [k]: v }));
  const s = scaffolds[c.scaffold];
  const result = useMemo(() => simulateConditions(c), [c]);
  const band = useMemo(() => (bandOn ? sensitivity(c, factor) : null), [c, factor, bandOn]);
  const [show, setShow] = useState([0, 1, 5, 6]);
  const total = c.q0, end = result.end;
  const sinks = result.superoxideSinks;
  const exportCsv = () =>
    download(
      `condition-run-${c.scaffold}.csv`,
      csv([
        ["# Quinone atlas condition explorer. Sandbox model: sourced constants plus labeled assumptions. Not a cellular prediction."],
        ["# scaffold", s.name], ["# O2 (µM, held constant)", c.o2], ["# pH", c.pH], ["# GSH (mM, held constant)", c.gsh], ["# SOD (µM, assumed)", c.sod],
        ["# one-electron reductase k (s^-1, assumed)", c.kRed1], ["# two-electron reductase k (s^-1, assumed)", c.kRed2],
        ...Object.values(result.rates).map((r) => ["# rate", r.label, r.k, r.unit, r.status, r.id ? sources[constant[r.id].source].author + " " + sources[constant[r.id].source].year : ""]),
        ...s.gaps.map((g) => ["# data gap", g]),
        ["time_s", ...speciesNames.map((n) => n + "_uM")],
        ...result.rows.map((r) => [r.time, ...r.values]),
      ]),
      "text/csv",
    );
  return (
    <section className="panel cond-lab">
      <div className="section-heading">
        <div>
          <h2>Condition explorer</h2>
          <p>
            Change oxygen, pH, thiol and enzyme activity and see which sourced constants respond. Reductase and SOD
            levels are your assumptions; where the sources give no constant the step is switched off and listed.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={exportCsv}><Download size={15} /> Export run (CSV)</Button>
      </div>
      <div className="cond-grid">
        <div className="cond-controls">
          <label className="cond-control">
            <span>Quinone scaffold</span>
            <select aria-label="Quinone scaffold" value={c.scaffold} onChange={(e) => setC((o) => ({ ...o, scaffold: e.target.value }))}>
              {Object.entries(scaffolds).map(([id, x]) => (<option key={id} value={id}>{x.name}</option>))}
            </select>
          </label>
          <Slider label="Oxygen" unit="µM" value={c.o2} onChange={set("o2")} min={0} max={250} step={5} hint="Held constant. Air-saturated water is roughly 200–250 µM; tissue is far lower." />
          <Slider label="pH" unit="" value={c.pH} onChange={set("pH")} min={6} max={7.4} step={0.1} hint="Changes thiol addition (benzoquinone) and uncatalyzed superoxide dismutation." />
          <Slider label="Glutathione" unit="mM" value={c.gsh} onChange={set("gsh")} min={0} max={10} step={0.1} hint="Held constant." />
          {c.scaffold === "daq" && (
            <Slider label="Thiol addition k" unit="M⁻¹ s⁻¹" status="Assumed" value={c.kThiolAssumed} onChange={set("kThiolAssumed")} min={0} max={5000} step={50} hint="No sourced constant for dopamine quinone. 0 leaves the step off." />
          )}
          <Slider label="One-electron reductase" unit="s⁻¹" status="Assumed" value={c.kRed1} onChange={set("kRed1")} min={0} max={10} step={0.1} hint="First-order Q → SQ•⁻. Stands in for flavoenzyme activity." />
          <Slider label="Two-electron reductase" unit="s⁻¹" status="Assumed" value={c.kRed2} onChange={set("kRed2")} min={0} max={10} step={0.1} hint="First-order Q → QH₂. Stands in for NQO1 activity; no kcat/Km is sourced." />
          <Slider label="Superoxide dismutase" unit="µM" status="Assumed" value={c.sod} onChange={set("sod")} min={0} max={20} step={0.5} hint="Concentration is assumed; the rate constant is a review value." />
          <Slider label="Starting quinone" unit="µM" value={c.q0} onChange={set("q0")} min={0.1} max={100} step={0.1} />
          <Slider label="Run time" unit="s" value={c.time} onChange={set("time")} min={0.1} max={600} step={0.1} />
          <label className="cond-check">
            <input type="checkbox" checked={bandOn} onChange={(e) => setBandOn(e.target.checked)} /> Show sensitivity range
          </label>
          {bandOn && <Slider label="Scale each sourced constant by" unit="× and ÷" value={factor} onChange={setFactor} min={1.1} max={10} step={0.1} hint="The sources report no uncertainties. This shaded range is a what-if, not a confidence interval." />}
        </div>
        <div className="cond-output">
          <div className="cond-legend" role="group" aria-label="Species shown">
            {speciesNames.map((n, i) => (
              <label key={n}>
                <input type="checkbox" checked={show.includes(i)} onChange={() => setShow((x) => (x.includes(i) ? x.filter((k) => k !== i) : [...x, i].sort()))} />
                <i style={{ background: chartColors[i % chartColors.length] }} /> {n}
              </label>
            ))}
          </div>
          {show.length ? <LogChart rows={result.rows} band={band} show={show} /> : <p className="path-gap">Select at least one species.</p>}
          <div className="cond-summary">
            {speciesNames.map((n, i) => (
              <div key={n}>
                <small>{n} at {number(c.time)} s</small>
                <strong>{sci(end[i])} µM</strong>
                {i < 5 && <span>{number((100 * end[i]) / total)}% of quinone</span>}
              </div>
            ))}
          </div>
          <p className="cond-check-line">
            Mass balance: quinone-derived species sum to {number(result.quinoneTotal)} µM of {number(total)} µM.
            {sinks.quinone + sinks.sod > 0 && (
              <> Superoxide sinks at the start: quinone {sci(sinks.quinone)} s⁻¹, SOD {sci(sinks.sod)} s⁻¹.</>
            )}
          </p>
          <div className="table-scroll">
            <table className="cond-rates">
              <thead><tr><th>Step</th><th>Rate constant used</th><th>Status</th><th>Source</th></tr></thead>
              <tbody>
                {Object.entries(result.rates).map(([key, r]) => (
                  <tr key={key} className={r.status === "Not found" ? "gap" : ""}>
                    <th>{r.label}</th>
                    <td>{r.status === "Not found" ? "switched off" : r.status === "Not applicable" ? "—" : `${sci(r.k)} ${r.unit}`}</td>
                    <td><i className={"badge st-" + r.status.toLowerCase().replace(/ /g, "-")}>{r.status}</i>{r.note && <small> {r.note}</small>}</td>
                    <td>
                      {r.id ? (<a href={sources[constant[r.id].source].url} target="_blank" rel="noreferrer">{sources[constant[r.id].source].author}, {sources[constant[r.id].source].year} ↗</a>)
                        : key === "dismutation" ? (<a href={sources.bielski.url} target="_blank" rel="noreferrer">Bielski et al., 1985 ↗</a>)
                        : r.status === "Assumed" ? "your setting" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="callout warning">
            <Info size={19} />
            <div>
              <p><strong>Not in this model for {s.name}</strong></p>
              <ul>{s.gaps.map((g) => (<li key={g}>{g}</li>))}</ul>
              <p>
                Oxygen, glutathione and SOD are fixed pools in a well-mixed solution. Hydrogen peroxide accumulates because
                nothing removes it here. This is a chemistry sandbox, not a prediction of cellular oxidative stress, toxicity or dose.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
