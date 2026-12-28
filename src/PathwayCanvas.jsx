import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@devin/ds-kit";
import { ZoomIn, ZoomOut, Maximize2, ArrowRight, X } from "lucide-react";
import { reactions, layout, branchInfo, reactionEndpoints } from "./data/reactions";
import { pathwayEndpoints } from "./data/pathways";
import { sources, referenceRows } from "./data/evidence";
import { number } from "./utils";

const CELL_X = 200, CELL_Y = 118, W = 150, H = 54;
const endpoints = { ...pathwayEndpoints, ...reactionEndpoints };
const centre = (id) => [layout[id][0] * CELL_X, layout[id][1] * CELL_Y];
const xs = Object.values(layout).map((p) => p[0] * CELL_X),
  ys = Object.values(layout).map((p) => p[1] * CELL_Y);
export const bounds = {
  x: Math.min(...xs) - W / 2 - 30,
  y: Math.min(...ys) - H / 2 - 30,
  w: Math.max(...xs) - Math.min(...xs) + W + 60,
  h: Math.max(...ys) - Math.min(...ys) + H + 60,
};

// Clip the centre-to-centre line to the two node boxes.
export function edgePoints(from, to) {
  const [x1, y1] = centre(from), [x2, y2] = centre(to);
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.min((W / 2 + 4) / Math.abs(dx || 1e-9), (H / 2 + 4) / Math.abs(dy || 1e-9));
  // A reaction and its reverse would share one line: shift each to its own side.
  const twoWay = reactions.some((r) => r.from === to && r.to === from), len = Math.hypot(dx, dy) || 1;
  const ox = twoWay ? (-dy / len) * 9 : 0, oy = twoWay ? (dx / len) * 9 : 0;
  return [x1 + dx * t + ox, y1 + dy * t + oy, x2 - dx * t + ox, y2 - dy * t + oy];
}

// Everything reachable downstream of a node.
export function downstream(start, list = reactions) {
  const seen = new Set([start]), edges = new Set();
  const queue = [start];
  while (queue.length) {
    const id = queue.shift();
    for (const r of list)
      if (r.from === id) {
        edges.add(r.id);
        if (!seen.has(r.to)) seen.add(r.to), queue.push(r.to);
      }
  }
  return { nodes: seen, edges };
}

const hasRate = (r) => r.evidence.rate.status !== "Not found";

function ReactionPanel({ reaction: r, name, onNode }) {
  const ev = r.evidence, src = sources[ev.source];
  const constants = referenceRows.filter((c) => ev.rate.constants.includes(c.id));
  return (
    <div className="path-panel-body">
      <p className="eyebrow">Reaction · {branchInfo[r.branch].title}</p>
      <h3>{r.label}</h3>
      <div className="path-equation">
        <button onClick={() => onNode(r.from)}>{name(r.from)}</button>
        <ArrowRight size={14} />
        <button onClick={() => onNode(r.to)}>{name(r.to)}</button>
      </div>
      <dl className="path-facts">
        <dt>Formal change</dt>
        <dd>{r.change}</dd>
        {r.enzyme && (<><dt>Enzyme</dt><dd>{r.enzyme}</dd></>)}
        {r.cofactors && (<><dt>Cofactors</dt><dd>{r.cofactors}</dd></>)}
        <dt>Evidence type</dt>
        <dd><span className={"badge ev-" + ev.type.split(" ")[0].toLowerCase()}>{ev.type}</span></dd>
        <dt>What it rests on</dt>
        <dd>{ev.basis}</dd>
        <dt>Temperature</dt>
        <dd>{ev.conditions.temperature}</dd>
        <dt>pH</dt>
        <dd>{ev.conditions.pH}</dd>
        <dt>Oxygen</dt>
        <dd>{ev.conditions.oxygen}</dd>
      </dl>
      <h4>Rate constant</h4>
      {constants.length ? (
        <ul className="path-rates">
          {constants.map((c) => (
            <li key={c.id}>
              <strong>{number(c.value)} {c.unit}</strong>
              <span className="badge">{c.status}</span>
              <small>{c.parameter} · {c.conditions}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="path-gap"><strong>No value assigned.</strong> {ev.rate.note}</p>
      )}
      <h4>Limits of interpretation</h4>
      <p>{ev.limits}</p>
      <h4>Source</h4>
      <p>
        <a href={src.url} target="_blank" rel="noreferrer">{src.author} ({src.year}). {src.title} ↗</a>
        <br /><small>{src.kind}</small>
      </p>
    </div>
  );
}

function NodePanel({ id, byId, name, onOpen, onReaction }) {
  const m = byId[id], end = endpoints[id];
  const into = reactions.filter((r) => r.to === id), out = reactions.filter((r) => r.from === id);
  const list = (title, rs, other) =>
    rs.length > 0 && (
      <>
        <h4>{title}</h4>
        <ul className="path-links">
          {rs.map((r) => (
            <li key={r.id}>
              <button onClick={() => onReaction(r.id)}>
                {r.label} <span>{other === "from" ? "from" : "to"} {name(r[other])}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <div className="path-panel-body">
      <p className="eyebrow">{m ? m.subclass : "No single structure"}</p>
      <h3>{m ? m.name : end.name}</h3>
      {m ? (
        <>
          <img className="path-thumb" src={`structures/${m.id}.svg`} alt={`2D structure of ${m.name}`} />
          <p>{m.feature}.</p>
          <Button size="sm" variant="primary-accent" onClick={() => onOpen(id)}>
            Open 3D structure <ArrowRight size={14} />
          </Button>
        </>
      ) : (
        <p>{end.note}</p>
      )}
      {list("Formed by", into, "from")}
      {list("Reacts onward by", out, "to")}
    </div>
  );
}

export default function PathwayCanvas({ molecules, selection, setSelection, onOpen }) {
  const byId = useMemo(() => Object.fromEntries(molecules.map((m) => [m.id, m])), [molecules]);
  const name = (id) => byId[id]?.short || endpoints[id]?.name || id;
  const [view, setView] = useState({ x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h });
  const [hidden, setHidden] = useState([]);
  const [trace, setTrace] = useState(false);
  const svg = useRef(null), drag = useRef(null);
  const shown = reactions.filter((r) => !hidden.includes(r.branch));
  const nodes = [...new Set(shown.flatMap((r) => [r.from, r.to]))];
  const traced = trace ? downstream("dopamine", shown) : null;
  const selReaction = selection?.type === "reaction" ? reactions.find((r) => r.id === selection.id) : null;
  const selNode = selection?.type === "node" ? selection.id : null;

  const zoom = (factor, cx = view.x + view.w / 2, cy = view.y + view.h / 2) =>
    setView((v) => {
      const w = Math.min(bounds.w * 1.5, Math.max(bounds.w / 6, v.w * factor)), k = w / v.w;
      return { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w, h: v.h * k };
    });
  const toSvg = (e) => {
    const box = svg.current.getBoundingClientRect();
    // preserveAspectRatio="xMidYMid meet": one uniform scale, centred.
    const s = Math.max(view.w / box.width, view.h / box.height);
    return [view.x + view.w / 2 + (e.clientX - box.left - box.width / 2) * s, view.y + view.h / 2 + (e.clientY - box.top - box.height / 2) * s, s];
  };
  useEffect(() => {
    const el = svg.current;
    const wheel = (e) => {
      e.preventDefault();
      const [x, y] = toSvg(e);
      zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, x, y);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const pointers = useRef(new Map());
  const down = (e) => {
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    drag.current = { x: e.clientX, y: e.clientY, moved: false, pinch: null };
  };
  const move = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const pts = [...pointers.current.values()];
    const d = drag.current;
    if (pts.length === 2) {
      const dist = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
      if (d.pinch) zoom(d.pinch / dist);
      d.pinch = dist;
      d.moved = true;
      return;
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) svg.current.setPointerCapture?.(e.pointerId);
    d.moved = true;
    const s = toSvg(e)[2];
    d.x = e.clientX;
    d.y = e.clientY;
    setView((v) => ({ ...v, x: v.x - dx * s, y: v.y - dy * s }));
  };
  const up = (e) => {
    pointers.current.delete(e.pointerId);
    if (drag.current) {
      drag.current.pinch = null;
      // After a pinch, pan from where the remaining finger is now.
      const rest = [...pointers.current.values()][0];
      if (rest) [drag.current.x, drag.current.y] = rest;
    }
  };
  // A drag must not count as a click on whatever is under the pointer.
  const click = (sel) => (e) => {
    e.stopPropagation();
    if (drag.current?.moved) return;
    setSelection(sel);
  };
  const key = (sel) => (e) => {
    if (e.key === "Enter" || e.key === " ") e.preventDefault(), setSelection(sel);
  };
  const dim = (kind, id) => traced && !traced[kind].has(id);

  return (
    <div className="path-workspace">
      <div className="path-toolbar">
        <div className="path-branches" role="group" aria-label="Pathway branches">
          {Object.entries(branchInfo).map(([id, b]) => (
            <label key={id} className={"branch-toggle c-" + b.color}>
              <input
                type="checkbox"
                checked={!hidden.includes(id)}
                onChange={() => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]))}
              />
              <i />
              {b.title}
            </label>
          ))}
        </div>
        <div className="button-row">
          <Button size="sm" variant={trace ? "primary-accent" : "secondary"} aria-pressed={trace} onClick={() => setTrace(!trace)}>
            {trace ? "Showing fates of dopamine" : "Trace dopamine"}
          </Button>
          <Button size="sm" variant="secondary" aria-label="Zoom in" onClick={() => zoom(1 / 1.3)}><ZoomIn size={15} /></Button>
          <Button size="sm" variant="secondary" aria-label="Zoom out" onClick={() => zoom(1.3)}><ZoomOut size={15} /></Button>
          <Button size="sm" variant="secondary" aria-label="Fit pathway to view" onClick={() => setView({ ...bounds })}><Maximize2 size={15} /></Button>
        </div>
      </div>
      <div className="path-main">
        <svg
          ref={svg}
          className="path-canvas"
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={() => !drag.current?.moved && setSelection(null)}
          role="group"
          aria-label="Dopamine and quinone pathway map. Drag to pan, scroll or pinch to zoom."
        >
          <defs>
            {Object.values(branchInfo).map((b) => (
              <marker key={b.color} id={"arrow-" + b.color} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 10 5 0 10z" className={"fill-" + b.color} />
              </marker>
            ))}
          </defs>
          {shown.map((r) => {
            const [x1, y1, x2, y2] = edgePoints(r.from, r.to);
            const color = branchInfo[r.branch].color, on = selReaction?.id === r.id;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            return (
              <g
                key={r.id}
                className={"path-edge c-" + color + (on ? " selected" : "") + (dim("edges", r.id) ? " dim" : "")}
                tabIndex={0}
                role="button"
                aria-label={`Reaction: ${name(r.from)} to ${name(r.to)}, ${r.label}. ${hasRate(r) ? "Rate constant available" : "No rate constant found"}`}
                aria-pressed={on}
                onClick={click({ type: "reaction", id: r.id })}
                onKeyDown={key({ type: "reaction", id: r.id })}
              >
                <line x1={x1} y1={y1} x2={x2} y2={y2} className="hit" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} className={"stroke" + (r.kind === "heterogeneous" ? " dashed" : "")} markerEnd={`url(#arrow-${color})`} />
                <circle cx={mx} cy={my} r={hasRate(r) ? 9 : 7} className={hasRate(r) ? "rate-dot" : "rate-dot missing"} />
                {hasRate(r) && <text x={mx} y={my + 4} textAnchor="middle" className="rate-k">k</text>}
                {r.enzyme && <text x={mx} y={my - 13} textAnchor="middle" className="enzyme">{r.enzyme.split(/[ (,]/)[0]}</text>}
              </g>
            );
          })}
          {nodes.map((id) => {
            const [x, y] = centre(id), m = byId[id], on = selNode === id;
            return (
              <g
                key={id}
                className={"path-node" + (m ? (m.radicalElectrons ? " radical" : m.family === "Reduced precursors" ? " reduced" : " quinone") : " endpoint") + (on ? " selected" : "") + (dim("nodes", id) ? " dim" : "")}
                transform={`translate(${x - W / 2} ${y - H / 2})`}
                tabIndex={0}
                role="button"
                aria-label={(m ? m.name : endpoints[id].name + " (no single structure)")}
                aria-pressed={on}
                onClick={click({ type: "node", id })}
                onKeyDown={key({ type: "node", id })}
              >
                <rect width={W} height={H} rx="6" />
                <text x={W / 2} y={22} textAnchor="middle" className="title">{m ? m.short : endpoints[id].name.split(" / ")[0].slice(0, 22)}</text>
                <text x={W / 2} y={40} textAnchor="middle" className="sub">{m ? m.subclass.slice(0, 26) : "no single structure"}</text>
              </g>
            );
          })}
        </svg>
        <aside className="path-panel" aria-live="polite">
          {selection && (
            <button className="path-close" aria-label="Close details" onClick={() => setSelection(null)}><X size={16} /></button>
          )}
          {selReaction ? (
            <ReactionPanel reaction={selReaction} name={name} onNode={(id) => setSelection({ type: "node", id })} />
          ) : selNode ? (
            <NodePanel id={selNode} byId={byId} name={name} onOpen={onOpen} onReaction={(id) => setSelection({ type: "reaction", id })} />
          ) : (
            <div className="path-panel-body">
              <p className="eyebrow">How to read this map</p>
              <h3>Select a molecule or an arrow</h3>
              <p>Each arrow opens its own evidence: source, conditions, enzyme and rate constant, or a statement that none was found.</p>
              <ul className="path-legend">
                <li><i className="lg rate" /> arrow with a sourced rate constant</li>
                <li><i className="lg norate" /> arrow with no rate constant found</li>
                <li><i className="lg dash" /> heterogeneous product, not balanced</li>
                <li><i className="lg radical" /> semiquinone radical</li>
                <li><i className="lg endpoint" /> product without a single structure</li>
              </ul>
              <p><small>{reactions.filter(hasRate).length} of {reactions.length} arrows carry a sourced constant. Arrows are formal chemistry, not measured flux.</small></p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
