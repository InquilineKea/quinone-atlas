import React, { useMemo, useState } from "react";
import { Button, Input, Switch } from "@devin/ds-kit";
import { Download, Info, RotateCcw } from "lucide-react";
import {
  sources,
  referenceRows,
  decayRows,
  redoxPotentials,
} from "./data/evidence";
import { simulate, defaultParams, poolNames } from "./kinetics";
import { download, number, csv } from "./utils";
import molecules from "./data/catalog";
import ConditionLab from "./ConditionLab";
const label = (id) => molecules.find((m) => m.id === id)?.name || id;
export const chartColors = [
  "#2674b9",
  "#bd7650",
  "#7761b4",
  "#2e9177",
  "#c34e62",
  "#778697",
];
export function SourceLink({ id }) {
  return (
    <a href={sources[id].url} target="_blank" rel="noreferrer">
      {sources[id].author}, {sources[id].year} ↗
    </a>
  );
}
export function RateTable({ molecule = null }) {
  const rows = molecule
    ? referenceRows.filter((r) => r.molecules.includes(molecule.id))
    : referenceRows;
  return (
    <div className="rate-table">
      <div className="section-heading">
        <div>
          <h3>
            {molecule ? "Curated reference values" : "Source-qualified values"}
          </h3>
          <p>
            Conditions are part of the value. Half-lives, rate constants and
            reduction potentials are not interchangeable.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            download(
              "quinone-reference-values.csv",
              csv([
                [
                  "parameter",
                  "value",
                  "reported_error",
                  "unit",
                  "status",
                  "molecules",
                  "conditions",
                  "source",
                  "notes",
                ],
                ...rows.map((r) => [
                  r.parameter,
                  r.value,
                  r.uncertainty ?? "",
                  r.unit,
                  r.status,
                  r.molecules.join(";"),
                  r.conditions,
                  sources[r.source].url,
                  r.note,
                ]),
              ]),
              "text/csv",
            )
          }
        >
          <Download size={14} />
          CSV
        </Button>
      </div>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Substrate / parameter</th>
                <th>Value</th>
                <th>Evidence</th>
                <th>Assay & interpretation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <small>{r.molecules.map(label).join(", ")}</small>
                    <strong>{r.parameter}</strong>
                  </td>
                  <td className="numeric">
                    {number(r.value)}
                    {r.uncertainty != null && <> ± {number(r.uncertainty)}</>}
                    <span>{r.unit}</span>
                  </td>
                  <td>
                    <span
                      className={
                        "status " + r.status.toLowerCase().split(" ")[0]
                      }
                    >
                      {r.status}
                    </span>
                    <SourceLink id={r.source} />
                  </td>
                  <td>
                    <strong>{r.conditions}</strong>
                    <p>{r.note}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-inline">
          <Info size={19} />
          <div>
            <strong>No molecule-specific value curated.</strong>
            <p>
              This is a data gap, not evidence of zero reactivity. No value is
              transferred from another quinone.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
export function LineChart({
  rows,
  names = poolNames,
  yMax = 1,
  xLabel = "Time (s)",
  yLabel = "Concentration (µM)",
  band = null,
  point = null,
}) {
  const W = 820,
    H = 320,
    L = 65,
    R = 24,
    T = 22,
    B = 52;
  const xMax = rows.at(-1)?.time || 1,
    yTop = yMax || 1;
  const x = (t) => L + (t / xMax) * (W - L - R),
    y = (v) => H - B - (v / yTop) * (H - T - B);
  const line = (rs, index) =>
    rs
      .map(
        (r, i) =>
          `${i ? "L" : "M"}${x(r.time).toFixed(2)},${y(r.values[index]).toFixed(2)}`,
      )
      .join(" ");
  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={names.join(", ") + " plotted against " + xLabel}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line
              x1={L}
              x2={W - R}
              y1={y(f * yTop)}
              y2={y(f * yTop)}
              className="grid-line"
            />
            <text x={L - 10} y={y(f * yTop) + 4} textAnchor="end">
              {number(f * yTop)}
            </text>
            <text x={x(f * xMax)} y={H - B + 22} textAnchor="middle">
              {number(f * xMax)}
            </text>
          </g>
        ))}
        <text x={W / 2} y={H - 8} textAnchor="middle">
          {xLabel}
        </text>
        <text
          transform={`translate(16,${H / 2}) rotate(-90)`}
          textAnchor="middle"
        >
          {yLabel}
        </text>
        {band && (
          <path
            d={
              band[0]
                .map((r, i) => `${i ? "L" : "M"}${x(r.time)},${y(r.values[0])}`)
                .join(" ") +
              band[1]
                .slice()
                .reverse()
                .map((r) => ` L${x(r.time)},${y(r.values[0])}`)
                .join("") +
              " Z"
            }
            fill={chartColors[0]}
            opacity=".12"
          />
        )}
        {names.map((n, i) => (
          <path
            key={n}
            d={line(rows, i)}
            fill="none"
            stroke={chartColors[i]}
            strokeWidth="2.5"
          />
        ))}
        {point && (
          <circle
            cx={x(point.x)}
            cy={y(point.y)}
            r="5"
            fill={chartColors[point.index || 0]}
            stroke="white"
            strokeWidth="2"
          />
        )}
      </svg>
      <div className="chart-legend">
        {names.map((n, i) => (
          <span key={n}>
            <i style={{ background: chartColors[i] }} />
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}
function NumericControl({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit,
  hint,
}) {
  return (
    <label className="numeric-control">
      <span>
        {label}
        <small>{unit}</small>
      </span>
      <input
        type="range"
        aria-label={label + " slider"}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
      <Input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          if (e.target.value !== "" && Number.isFinite(+e.target.value))
            onChange(Math.min(max, Math.max(min, +e.target.value)));
        }}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export default function Kinetics({ onSelect }) {
  const [mode, setMode] = useState("fate"),
    [compound, setCompound] = useState("e1q34"),
    [params, setParams] = useState(defaultParams),
    [uncertainty, setUncertainty] = useState(true);
  const d = decayRows.find((x) => x.id === compound),
    p = { ...params, halfLife: d.halfLife };
  const result = useMemo(() => simulate(p), [compound, params]);
  const band = useMemo(
    () =>
      uncertainty && d.error > 0
        ? [
            simulate({ ...p, halfLife: d.halfLife - d.error }).rows,
            simulate({ ...p, halfLife: d.halfLife + d.error }).rows,
          ]
        : null,
    [compound, params, uncertainty],
  );
  const set = (k, v) => setParams((old) => ({ ...old, [k]: v }));
  const preset = (extra) =>
    setParams({
      ...defaultParams,
      initial: params.initial,
      time: params.time,
      ...extra,
    });
  const competing = ["kRed", "kOx", "kBlock", "kGSH", "kAdduct"].some(
    (k) => params[k] > 0,
  );
  const eMin = -300,
    eMax = 700;
  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Measured values first, assumptions labeled</p>
          <h1>Kinetics & redox workbench</h1>
          <p>
            Reproduce reported quinone lifetimes, add clearly labeled what-if
            pathways, and compare one-electron reduction potentials.
          </p>
        </div>
        {mode !== "conditions" && (
        <Button
          variant="secondary"
          onClick={() =>
            download(
              "quinone-kinetics-session.json",
              JSON.stringify(
                {
                  schemaVersion: 1,
                  compound,
                  parameters: p,
                  assumptions:
                    "All optional competing rates are illustrative, not measured.",
                  halfLifeSource: sources[d.source],
                },
                null,
                2,
              ),
              "application/json",
            )
          }
        >
          <Download size={16} />
          Save parameters
        </Button>
        )}
      </div>
      <div className="tab-strip">
        <button
          onClick={() => setMode("fate")}
          className={mode === "fate" ? "active" : ""}
        >
          Quinone fate
        </button>
        <button
          onClick={() => setMode("redox")}
          className={mode === "redox" ? "active" : ""}
        >
          Reduction potentials
        </button>
        <button
          onClick={() => setMode("conditions")}
          className={mode === "conditions" ? "active" : ""}
        >
          Conditions: O₂, pH, thiol, enzymes
        </button>
      </div>
      {mode === "conditions" ? (
        <ConditionLab />
      ) : mode === "fate" ? (
        <>
          <div className="callout">
            <Info size={19} />
            <p>
              <strong>Mechanistic sandbox, not a calibrated cell model.</strong>{" "}
              Only the disappearance rate comes from the cited source. Every
              competing rate is an assumption you set.
            </p>
          </div>
          <div className="kinetics-grid">
            <aside className="parameter-panel">
              <h3>Anchor to a reported value</h3>
              <label className="field">
                Quinone
                <select
                  aria-label="Quinone"
                  value={compound}
                  onChange={(e) => setCompound(e.target.value)}
                >
                  {decayRows.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="measured-box">
                <span
                  className={"status " + d.status.toLowerCase().split(" ")[0]}
                >
                  {d.status}
                </span>
                <strong>{d.reported}</strong>
                <p>{d.conditions}</p>
                <SourceLink id={d.source} />
              </div>
              <NumericControl
                label="Initial quinone"
                unit="µM"
                value={params.initial}
                max={100}
                step={0.1}
                onChange={(v) => set("initial", v)}
              />
              <NumericControl
                label="Duration"
                unit="s"
                value={params.time}
                min={1}
                max={7200}
                onChange={(v) => set("time", v)}
              />
              <label className="switch-label">
                <Switch
                  checked={uncertainty}
                  onCheckedChange={setUncertainty}
                />
                Show reported half-life error
              </label>
              <h3 className="subheading">Optional competition</h3>
              <p className="muted">
                All rates below are assumed. Zero disables a pathway.
              </p>
              <NumericControl
                label="Reduction"
                unit="s⁻¹"
                value={params.kRed}
                max={1}
                step={0.001}
                hint="Quinone → reduced form; lumped enzymatic + chemical"
                onChange={(v) => set("kRed", v)}
              />
              <NumericControl
                label="Reoxidation"
                unit="s⁻¹"
                value={params.kOx}
                max={1}
                step={0.001}
                hint="Reduced form → quinone"
                onChange={(v) => set("kOx", v)}
              />
              <NumericControl
                label="Removal of reduced form"
                unit="s⁻¹"
                value={params.kBlock}
                max={1}
                step={0.001}
                hint="Illustrative sink such as conjugation or methylation"
                onChange={(v) => set("kBlock", v)}
              />
              <NumericControl
                label="GSH addition k₂"
                unit="M⁻¹ s⁻¹"
                value={params.kGSH}
                max={10000}
                step={1}
                onChange={(v) => set("kGSH", v)}
              />
              <NumericControl
                label="GSH"
                unit="mM"
                value={params.gsh}
                max={10}
                step={0.1}
                onChange={(v) => set("gsh", v)}
              />
              <NumericControl
                label="Other nucleophile k₂"
                unit="M⁻¹ s⁻¹"
                value={params.kAdduct}
                max={10000}
                step={1}
                onChange={(v) => set("kAdduct", v)}
              />
              <NumericControl
                label="Other nucleophile"
                unit="µM"
                value={params.nucleophile}
                max={1000}
                step={1}
                onChange={(v) => set("nucleophile", v)}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setParams(defaultParams)}
              >
                <RotateCcw size={14} />
                Reset
              </Button>
            </aside>
            <div className="kinetics-output">
              <section className="panel">
                <div className="section-heading">
                  <div>
                    <h2>Where does the scaffold go?</h2>
                    <p>
                      {d.name} ·{" "}
                      {competing
                        ? "Illustrative competing pathways"
                        : "Reported disappearance only"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      download(
                        "quinone-trajectories.csv",
                        csv([
                          [
                            "time_s",
                            ...poolNames.map(
                              (n) => n.replaceAll(" ", "_") + "_uM",
                            ),
                          ],
                          ...result.rows.map((r) => [r.time, ...r.values]),
                        ]),
                        "text/csv",
                      )
                    }
                  >
                    <Download size={14} />
                    CSV
                  </Button>
                </div>
                <LineChart
                  rows={result.rows}
                  yMax={params.initial || 1}
                  band={band}
                />
                <p className="chart-note">
                  {d.error > 0
                    ? "Shading varies the reported half-life by ± its reported error only; it is not a confidence interval for the model."
                    : "No uncertainty was reported with this value, so no band is drawn."}{" "}
                  {d.meaning}
                </p>
                <div className="metric-row">
                  <div>
                    <small>Disappearance k</small>
                    <strong>
                      {number(result.rates.loss)} <span>s⁻¹</span>
                    </strong>
                  </div>
                  <div>
                    <small>Quinone remaining at {params.time} s</small>
                    <strong>
                      {number(result.rows.at(-1).values[0])} <span>µM</span>
                    </strong>
                  </div>
                  <div>
                    <small>Scaffold mass error</small>
                    <strong>
                      {result.massError.toExponential(1)} <span>µM</span>
                    </strong>
                  </div>
                </div>
              </section>
              <section className="panel">
                <h3>Try a controlled comparison</h3>
                <p>
                  Hold the quinone constant, then add competing sinks. These are
                  illustrative parameters, not measured physiological rates.
                </p>
                <div className="button-row">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => preset({})}
                  >
                    Decay alone
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => preset({ kGSH: 100, gsh: 1 })}
                  >
                    Assumed GSH capture
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      preset({ kRed: 0.01, kOx: 0.005, kBlock: 0.003 })
                    }
                  >
                    Assumed redox cycling
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onSelect(compound)}
                  >
                    Open structure
                  </Button>
                </div>
              </section>
              <section className="panel equations">
                <h3>Equations & boundaries</h3>
                <pre>{`dQ/dt = kox R − (kloss + kred + kGSH[GSH] + kNu[Nu]) Q\ndR/dt = kred Q − (kox + kremoval) R\ndX/dt = kremoval R\ndG/dt = kGSH[GSH] Q\ndA/dt = kNu[Nu] Q\ndL/dt = kloss Q\nQ + R + X + G + A + L = Q₀`}</pre>
                <p>
                  Q: quinone; R: reduced form; X: removed reduced form; G: GSH
                  adduct; A: other nucleophile adduct; L: other products.
                  Concentrations are µM; time is seconds. GSH and nucleophile
                  inputs are converted to molar concentrations.
                </p>
                <p>
                  One homogeneous compartment with fixed GSH and nucleophile
                  reservoirs. No explicit semiquinone, oxygen, superoxide,
                  cofactor depletion, transport or enzyme saturation. Adduct
                  pools are bookkeeping, not chemically unique products, and an
                  adduct or a vanished quinone is not necessarily detoxified.
                </p>
              </section>
            </div>
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>One-electron reduction potentials</h2>
              <p>
                Q / SQ•⁻ couple, review values on one aqueous neutral-pH scale.
                Only compounds with a curated value are shown.
              </p>
            </div>
          </div>
          <div className="potential-chart">
            {[...redoxPotentials]
              .sort((a, b) => a.value - b.value)
              .map((r) => (
                <button
                  key={r.id}
                  className="potential-row"
                  onClick={() => onSelect(r.molecules[0])}
                >
                  <span>{label(r.molecules[0])}</span>
                  <span className="potential-track">
                    <i
                      style={{ left: ((0 - eMin) / (eMax - eMin)) * 100 + "%" }}
                    />
                    <b
                      style={{
                        left: ((r.value - eMin) / (eMax - eMin)) * 100 + "%",
                      }}
                    />
                  </span>
                  <strong>
                    {r.value > 0 ? "+" : ""}
                    {r.value} mV
                  </strong>
                </button>
              ))}
            <p className="chart-note">
              Scale {eMin} to +{eMax} mV; the thin line marks 0 mV. A more
              positive potential means the quinone is more easily reduced by one
              electron; the semiquinone of a lower-potential quinone is the
              stronger reductant. Whether it reduces oxygen also depends on
              concentrations and competing reactions.
            </p>
          </div>
          <div className="callout warning">
            <Info size={19} />
            <p>
              <strong>A potential is not a rate or a hazard ranking.</strong>{" "}
              These are thermodynamic one-electron values, not two-electron
              potentials, electrode peak potentials, or measures of cellular ROS
              output. Estrogen and dopamine quinone potentials are not curated
              here and are not inferred from benzoquinones.
            </p>
          </div>
        </section>
      )}
      <section className="panel">
        <RateTable />
      </section>
    </div>
  );
}
