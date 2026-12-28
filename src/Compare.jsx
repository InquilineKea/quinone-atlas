import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import comparisons from "./data/comparisons.json";
import { elementColors } from "./Viewer";

export const findComparison = (a, b) => {
  const direct = comparisons.find((c) => c.a === a && c.b === b);
  if (direct) return { ...direct, flipped: false };
  const rev = comparisons.find((c) => c.a === b && c.b === a);
  return rev ? { ...rev, flipped: true } : null;
};

// Coordinates and highlight sets for "left" and "right" in one shared frame.
export function frames(left, right) {
  const pos = (m) => m.atoms.map((a) => a.pos);
  const cmp = findComparison(left.id, right.id);
  if (!cmp) return { mapped: false, left: { pos: pos(left), changed: [], only: [] }, right: { pos: pos(right), changed: [], only: [] } };
  const A = { pos: pos(cmp.flipped ? right : left), changed: cmp.changed.map((p) => p[0]), only: cmp.onlyA };
  const B = { pos: cmp.bAligned, changed: cmp.changed.map((p) => p[1]), only: cmp.onlyB };
  return { mapped: true, rmsd: cmp.rmsd, count: cmp.map.length, left: cmp.flipped ? B : A, right: cmp.flipped ? A : B };
}

// Whether two mode sets may be drawn on one axis.
export function spectraComparable(a, b) {
  if (!a || !b) return { ok: false, reason: "Vibrational data is missing for at least one molecule." };
  if (a.method !== b.method) return { ok: false, reason: `Different methods (${a.method} vs ${b.method}). Frequencies from different models are not comparable band-for-band.` };
  return { ok: true };
}

function build(group, m, frame, ghost = false) {
  const centre = new THREE.Vector3();
  m.atoms.forEach((a, i) => {
    if (a.element === "H") return;
    const p = new THREE.Vector3(...frame.pos[i]);
    const mat = new THREE.MeshStandardMaterial({ color: elementColors[a.element] || "#999", transparent: ghost, opacity: ghost ? 0.35 : 1, roughness: 0.45 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), mat);
    mesh.position.copy(p);
    group.add(mesh);
    const mark = frame.changed.includes(i) ? "#f0a030" : frame.only.includes(i) ? "#b06cf0" : null;
    if (mark && !ghost) {
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 16), new THREE.MeshBasicMaterial({ color: mark, transparent: true, opacity: 0.38, depthWrite: false }));
      halo.position.copy(p);
      group.add(halo);
    }
    centre.add(p);
  });
  m.bonds.forEach((b) => {
    if (m.atoms[b.a].element === "H" || m.atoms[b.b].element === "H") return;
    const p = new THREE.Vector3(...frame.pos[b.a]), q = new THREE.Vector3(...frame.pos[b.b]);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, p.distanceTo(q), 10), new THREE.MeshStandardMaterial({ color: ghost ? "#8fa3b8" : "#c9d3de", transparent: ghost, opacity: ghost ? 0.3 : 1 }));
    cyl.position.copy(p).add(q).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
    group.add(cyl);
  });
  return centre;
}

function Spectrum({ a, b, left, right }) {
  const verdict = spectraComparable(a, b);
  if (!verdict.ok) return <p className="path-gap"><strong>Spectra not overlaid.</strong> {verdict.reason}</p>;
  const W = 820, H = 190, L = 14, max = Math.max(a.modes.at(-1).cm, b.modes.at(-1).cm) * 1.02, x = (cm) => L + (cm / max) * (W - 2 * L), mid = 86;
  return (
    <svg className="compare-spectrum" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Computed mode frequencies of ${left.name} above and ${right.name} below on one wavenumber axis`}>
      {a.modes.map((m, i) => (<line key={"a" + i} x1={x(m.cm)} x2={x(m.cm)} y1={mid - 4} y2={mid - 58} className="sa" />))}
      {b.modes.map((m, i) => (<line key={"b" + i} x1={x(m.cm)} x2={x(m.cm)} y1={mid + 4} y2={mid + 58} className="sb" />))}
      <line x1={L} x2={W - L} y1={mid} y2={mid} className="axis" />
      {[0, 500, 1000, 1500, 2000, 2500, 3000, 3500].filter((v) => v < max).map((v) => (<text key={v} x={x(v)} y={H - 8} textAnchor="middle">{v}</text>))}
      <text x={L} y={14}>{left.short} · {a.modes.length} modes</text>
      <text x={L} y={H - 26}>{right.short} · {b.modes.length} modes</text>
      <text x={W - L} y={H - 8} textAnchor="end">cm⁻¹</text>
    </svg>
  );
}

export default function Compare({ left, right }) {
  const hosts = [useRef(null), useRef(null)];
  const [overlay, setOverlay] = useState(false);
  const [linked, setLinked] = useState(true);
  const [data, setData] = useState({});
  const linkedRef = useRef(true);
  linkedRef.current = linked;
  useEffect(() => {
    let live = true;
    const get = (m) =>
      m.normalModesAvailable === false ? Promise.resolve(null) :
      fetch(`${import.meta.env.BASE_URL}${m.modesPath || "modes"}/${m.id}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j && j.modes && j.accepted !== false ? j : null))
        .catch(() => null);
    setData({});
    Promise.all([get(left), get(right)]).then(([a, b]) => live && setData({ [left.id]: a, [right.id]: b, ready: true }));
    return () => { live = false; };
  }, [left.id, right.id]);
  const f = useMemo(() => frames(left, right), [left.id, right.id]);
  useEffect(() => {
    const views = [];
    let syncing = false, raf;
    try {
      [[left, f.left, right, f.right], [right, f.right, left, f.left]].forEach(([m, frame, other, otherFrame], i) => {
        const el = hosts[i].current, w = el.clientWidth || 400, h = el.clientHeight || 320;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(w, h);
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 500), group = new THREE.Group();
        scene.add(new THREE.AmbientLight(0xffffff, 1.5));
        const light = new THREE.DirectionalLight(0xffffff, 2);
        light.position.set(4, 6, 8);
        camera.add(light);
        scene.add(camera, group);
        build(group, m, frame);
        if (overlay && i === 0 && f.mapped) build(group, other, otherFrame, true);
        const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3());
        views.push({ el, renderer, scene, camera, group, c, size: box.getSize(new THREE.Vector3()).length() });
      });
      // One shared pivot and distance so both panes show the same frame.
      const pivot = f.mapped ? views[0].c : null, dist = Math.max(views[0].size, views[1].size) * 1.25 + 4;
      views.forEach((v, i) => {
        const target = pivot || v.c;
        v.camera.position.copy(target).add(new THREE.Vector3(0, 0, dist));
        v.controls = new OrbitControls(v.camera, v.renderer.domElement);
        v.controls.target.copy(target);
        v.controls.enableDamping = false;
        v.controls.update();
        v.controls.addEventListener("change", () => {
          if (syncing || !linkedRef.current) return;
          syncing = true;
          const o = views[1 - i], off = v.camera.position.clone().sub(v.controls.target);
          o.camera.position.copy(o.controls.target).add(off);
          o.camera.quaternion.copy(v.camera.quaternion);
          o.camera.up.copy(v.camera.up);
          o.controls.update();
          syncing = false;
        });
      });
      const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => views.forEach((v) => {
        const w = v.el.clientWidth, h = v.el.clientHeight;
        if (!w || !h) return;
        v.renderer.setSize(w, h);
        v.camera.aspect = w / h;
        v.camera.updateProjectionMatrix();
      })) : null;
      views.forEach((v) => ro?.observe(v.el));
      views.ro = ro;
      const loop = () => {
        views.forEach((v) => v.renderer.render(v.scene, v.camera));
        raf = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) {
      hosts.forEach((h) => h.current && (h.current.textContent = "3D rendering is unavailable in this browser."));
    }
    return () => {
      cancelAnimationFrame(raf);
      views.ro?.disconnect();
      views.forEach((v) => {
        v.controls?.dispose();
        v.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
        v.renderer.dispose();
        v.renderer.forceContextLoss();
        v.renderer.domElement.remove();
      });
    };
  }, [left.id, right.id, f, overlay]);
  const tag = (m) => (m.radicalElectrons ? (m.quantum ? "Open-shell DFT geometry (gas phase)" : "Formal radical · parent geometry") : "MMFF94s conformer");
  return (
    <section className="compare-linked">
      <div className="compare-status">
        {f.mapped ? (
          <span><strong>{f.count} scaffold atoms matched</strong> and superimposed (fit {f.rmsd} Å). <i className="dot changed" /> bonding, charge or attached atoms differ <i className="dot only" /> present in one molecule only</span>
        ) : (
          <span><strong>No atom mapping for this pair.</strong> Views rotate together but the molecules are not superimposed and no differences are highlighted.</span>
        )}
        <span className="button-row">
          <label><input type="checkbox" checked={linked} onChange={(e) => setLinked(e.target.checked)} /> Link rotation and zoom</label>
          {f.mapped && <label><input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> Ghost overlay on left</label>}
        </span>
      </div>
      <div className="compare-panes">
        {[left, right].map((m, i) => (
          <figure key={m.id}>
            <div className="compare-host" ref={hosts[i]} aria-label={`3D view of ${m.name}; drag to rotate, scroll to zoom`} />
            <figcaption><strong>{m.name}</strong><small>{tag(m)} · hydrogens hidden</small></figcaption>
          </figure>
        ))}
      </div>
      <h3>Computed vibrational modes</h3>
      {data.ready ? <Spectrum a={data[left.id]} b={data[right.id]} left={left} right={right} /> : <p>Loading mode data…</p>}
      <p className="compare-note">
        Superposition is a rigid fit over matched heavy atoms: a visual aid, not a claim about binding or shared conformation.
        Mode frequencies are harmonic estimates, not measured IR or Raman bands.
      </p>
    </section>
  );
}
