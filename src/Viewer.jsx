import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Button, Switch } from "@devin/ds-kit";
import {
  RotateCcw,
  Plus,
  Minus,
  Maximize,
  Pause,
  Play,
  Activity,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  ListMusic,
  Music,
} from "lucide-react";
export const elementColors = {
  C: "#a6bed5",
  O: "#ff736e",
  H: "#edf2f8",
  N: "#639cff",
  S: "#eed166",
  F: "#7ee2b2",
  Cl: "#7ee2b2",
};
const radii = { C: 1.7, O: 1.52, H: 1.2, N: 1.55, S: 1.8, F: 1.47, Cl: 1.75 };
function disposeObject(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    }
  });
  group.clear();
}
function atomLabel(text) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.font = "bold 26px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = "#edf2f8";
  ctx.strokeStyle = "#15212e";
  ctx.lineWidth = 5;
  ctx.strokeText(text, 64, 41);
  ctx.fillText(text, 64, 41);
  const texture = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, depthTest: false }),
  );
  sprite.scale.set(0.9, 0.45, 1);
  return sprite;
}
// Unpaired-spin population per atom: grey at zero, deepening orange for α excess, blue for β.
export function spinColor(p) {
  const t = Math.min(1, Math.abs(p) / 0.3), from = [0x9a, 0xa5, 0xb1], to = p >= 0 ? [0xff, 0x7a, 0x1a] : [0x3d, 0x8b, 0xff];
  return "#" + from.map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, "0")).join("");
}
function buildMolecule(m, group, settings, onPick) {
  disposeObject(group);
  const active = new Set(m.highlights[settings.highlight] || []);
  const show = (i) => settings.hydrogens || m.atoms[i].element !== "H";
  const center = new THREE.Vector3();
  m.atoms.forEach((a) => center.add(new THREE.Vector3(...a.pos)));
  center.divideScalar(m.atoms.length);
  const pos = (i) => new THREE.Vector3(...m.atoms[i].pos).sub(center);
  for (let i = 0; i < m.atoms.length; i++) {
    const a = m.atoms[i];
    if (!show(i)) continue;
    const isActive = active.has(i),
      color = settings.spinColor && m.quantum ? spinColor(m.quantum.spinPopulation[i]) : isActive ? "#ffd174" : elementColors[a.element] || "#c993eb";
    const r =
      settings.style === "spacefill"
        ? radii[a.element] || 1.6
        : settings.style === "sticks"
          ? 0.15
          : a.element === "H"
            ? 0.18
            : 0.32;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 18),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.3,
        metalness: 0.08,
        emissive: isActive ? "#4a3010" : "#000000",
        emissiveIntensity: 0.2,
      }),
    );
    mesh.position.copy(pos(i));
    mesh.userData.atom = i;
    mesh.userData.base = pos(i);
    group.add(mesh);
    if (settings.labels && a.element !== "H") {
      const label = atomLabel(a.element + (i + 1) + (a.charge < 0 ? "⁻" : "") + (a.radicals ? "•" : "") + (a.cip ? " " + a.cip : ""));
      label.position.copy(pos(i)).add(new THREE.Vector3(0, 0.48, 0));
      label.userData.follow = i;
      group.add(label);
    }
  }
  if (settings.style !== "spacefill")
    for (const b of m.bonds) {
      if (!show(b.a) || !show(b.b)) continue;
      const start = pos(b.a),
        end = pos(b.b),
        direction = end.clone().sub(start),
        unit = direction.clone().normalize();
      let normal = new THREE.Vector3(0, 0, 1).cross(unit);
      if (normal.length() < 0.1)
        normal = new THREE.Vector3(0, 1, 0).cross(unit);
      normal.normalize();
      const count = b.order >= 2 ? Math.min(3, b.order) : 1;
      for (let n = 0; n < count; n++) {
        const offset = normal
            .clone()
            .multiplyScalar((n - (count - 1) / 2) * 0.16),
          a = start.clone().add(offset),
          z = end.clone().add(offset),
          mid = a.clone().add(z).multiplyScalar(0.5);
        [
          [a, mid, b.a],
          [mid, z, b.b],
        ].forEach(([p1, p2, index], half) => {
          const length = p1.distanceTo(p2);
          const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.075, length, 12),
            new THREE.MeshStandardMaterial({
              color: active.has(index)
                ? "#ffd174"
                : elementColors[m.atoms[index].element] || "#c993eb",
              roughness: 0.45,
            }),
          );
          mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
          mesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            p2.clone().sub(p1).normalize(),
          );
          mesh.userData.seg = { a: b.a, b: b.b, offset, half, length };
          group.add(mesh);
        });
      }
    }
  onPick([]);
}
const UP = new THREE.Vector3(0, 1, 0);
// Move atoms, labels and bond halves to base + scale * displacement.
export function displace(group, d, scale) {
  const at = {};
  for (const o of group.children)
    if (o.userData.base) {
      const i = o.userData.atom,
        p = o.userData.base.clone();
      if (d && scale)
        p.add(
          new THREE.Vector3(
            d[3 * i],
            d[3 * i + 1],
            d[3 * i + 2],
          ).multiplyScalar(scale),
        );
      at[i] = p;
      o.position.copy(p);
    }
  for (const o of group.children) {
    if (o.userData.follow !== undefined && at[o.userData.follow])
      o.position.copy(at[o.userData.follow]).add(new THREE.Vector3(0, 0.48, 0));
    const g = o.userData.seg;
    if (!g || !at[g.a] || !at[g.b]) continue;
    const a = at[g.a].clone().add(g.offset),
      z = at[g.b].clone().add(g.offset),
      mid = a.clone().add(z).multiplyScalar(0.5),
      p1 = g.half ? mid : a,
      p2 = g.half ? z : mid,
      length = p1.distanceTo(p2);
    o.position.copy(p1).add(p2).multiplyScalar(0.5);
    o.scale.y = length / g.length;
    if (length > 1e-6)
      o.quaternion.setFromUnitVectors(UP, p2.clone().sub(p1).normalize());
  }
}
const THZ_PER_CM_VALUE = 0.0299792458;
const THZ_PER_CM = THZ_PER_CM_VALUE;
// Sound: every wavenumber is multiplied by the same factor, so the intervals
// between modes are the molecule's own. 1 cm^-1 -> 0.5 Hz is about 36 octaves down.
export const AUDIO_HZ_PER_CM = 0.5;
export const audibleHz = (cm) => cm * AUDIO_HZ_PER_CM;
export const octavesDown = Math.log2(
  (THZ_PER_CM_VALUE * 1e12) / AUDIO_HZ_PER_CM,
);
export const modeFacts = (cm) => ({
  thz: cm * THZ_PER_CM,
  fs: 1e3 / (cm * THZ_PER_CM),
  um: 1e4 / cm,
  // On-screen oscillation rate; real periods are femtoseconds.
  hz: 0.5 + 2.5 * Math.min(1, cm / 4000),
});
export function leadingAtoms(molecule, d, n = 3) {
  return molecule.atoms
    .map((a, i) => ({
      label: a.element + (i + 1),
      size: Math.hypot(d[3 * i], d[3 * i + 1], d[3 * i + 2]),
    }))
    .sort((x, y) => y.size - x.size)
    .slice(0, n)
    .map((x) => x.label);
}
export default function Viewer({ molecule, compact = false }) {
  const host = useRef(null),
    engine = useRef(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [style, setStyle] = useState("ballstick"),
    [hydrogens, setHydrogens] = useState(false),
    [labels, setLabels] = useState(false),
    [highlight, setHighlight] = useState("none"),
    [spin, setSpin] = useState(false),
    [spinColorOn, setSpinColorOn] = useState(false),
    [picked, setPicked] = useState([]),
    [mode, setMode] = useState("3d"),
    [vibOpen, setVibOpen] = useState(false),
    [vibData, setVibData] = useState(null),
    [vibError, setVibError] = useState(""),
    [vibIndex, setVibIndex] = useState(0),
    [vibPlay, setVibPlay] = useState(true),
    [vibAmp, setVibAmp] = useState(0.35),
    [sound, setSound] = useState(false),
    [sequence, setSequence] = useState(false),
    [audioError, setAudioError] = useState(""),
    audio = useRef(null),
    vib = useRef(null);
  useEffect(() => {
    if (mode !== "3d") return;
    let renderer, raf, controls, observer, scene;
    const element = host.current;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor("#121e2b");
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      element.appendChild(renderer.domElement);
      renderer.domElement.setAttribute(
        "aria-label",
        molecule.name + " interactive 3D conformer",
      );
      scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 250);
      camera.position.set(0, 0, 24);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 2;
      controls.maxDistance = 100;
      controls.enablePan = true;
      controls.autoRotateSpeed = 0.7;
      scene.add(new THREE.AmbientLight("#d8e6fa", 1.7));
      const key = new THREE.DirectionalLight("#ffffff", 3);
      key.position.set(-6, 10, 15);
      scene.add(key);
      const fill = new THREE.DirectionalLight("#659bca", 2);
      fill.position.set(10, -5, -10);
      scene.add(fill);
      const group = new THREE.Group();
      scene.add(group);
      const fit = () => {
        const w = element.clientWidth,
          h = element.clientHeight;
        if (w && h) {
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        }
      };
      observer = new ResizeObserver(fit);
      observer.observe(element);
      fit();
      const reset = () => {
        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3());
        const distance =
          ((Math.max(size.y, size.x / camera.aspect) * 0.5) /
            Math.tan(THREE.MathUtils.degToRad(17.5))) *
            1.4 +
          size.z * 0.5;
        camera.position.set(0, 0, Math.max(12, distance));
        controls.target.set(0, 0, 0);
        controls.update();
      };
      const zoom = (factor) => {
        const offset = camera.position.clone().sub(controls.target);
        offset.setLength(
          Math.min(
            controls.maxDistance,
            Math.max(controls.minDistance, offset.length() * factor),
          ),
        );
        camera.position.copy(controls.target).add(offset);
        controls.update();
      };
      engine.current = { renderer, camera, controls, group, reset, zoom };
      buildMolecule(
        molecule,
        group,
        { style, hydrogens, labels, highlight, spinColor: spinColorOn },
        setPicked,
      );
      reset();
      const ray = new THREE.Raycaster(),
        pointer = new THREE.Vector2();
      let down = null;
      const onDown = (e) => {
        down = [e.clientX, e.clientY];
      };
      const onClick = (e) => {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
          return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          (-(e.clientY - rect.top) / rect.height) * 2 + 1,
        );
        ray.setFromCamera(pointer, camera);
        const hit = ray
          .intersectObjects(group.children)
          .find((h) => Number.isInteger(h.object.userData.atom));
        if (hit)
          setPicked((prev) =>
            prev.length === 1
              ? [prev[0], hit.object.userData.atom]
              : [hit.object.userData.atom],
          );
      };
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onClick);
      let displaced = false;
      const animate = () => {
        raf = requestAnimationFrame(animate);
        controls.update();
        const v = vib.current;
        if (v) {
          const now = performance.now() / 1000;
          if (v.play) v.phase += 2 * Math.PI * v.hz * (now - (v.last ?? now));
          v.last = now;
          displace(group, v.d, v.amp * Math.sin(v.phase));
          displaced = true;
        } else if (displaced) {
          displace(group, null, 0);
          displaced = false;
        }
        renderer.render(scene, camera);
      };
      animate();
      setError("");
    } catch (e) {
      setError(
        "3D rendering is unavailable in this browser. Use the 2D structure or download the SDF.",
      );
    }
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      controls?.dispose();
      if (scene) disposeObject(scene);
      renderer?.dispose();
      renderer?.forceContextLoss?.();
      renderer?.domElement.remove();
      engine.current = null;
    };
  }, [molecule.id, mode]);
  useEffect(() => {
    if (engine.current)
      buildMolecule(
        molecule,
        engine.current.group,
        { style, hydrogens, labels, highlight, spinColor: spinColorOn },
        setPicked,
      );
  }, [style, hydrogens, labels, highlight, spinColorOn]);
  useEffect(() => {
    if (engine.current) engine.current.controls.autoRotate = spin;
  }, [spin, molecule.id, mode]);
  useEffect(() => {
    if (!vibOpen || vibData) return;
    let live = true;
    fetch(`${import.meta.env.BASE_URL}${molecule.modesPath || "modes"}/${molecule.id}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((j) => live && setVibData(j))
      .catch(() => live && setVibError("Mode data could not be loaded."));
    return () => {
      live = false;
    };
  }, [vibOpen, molecule.id]);
  const current = vibData?.modes[vibIndex];
  useEffect(() => {
    vib.current =
      vibOpen && current && mode === "3d"
        ? {
            d: current.d,
            hz: modeFacts(current.cm).hz,
            amp: vibAmp,
            play: vibPlay,
            phase: vibPlay ? (vib.current?.phase ?? 0) : Math.PI / 2,
          }
        : null;
  }, [vibOpen, current, vibAmp, vibPlay, mode]);
  const audioContext = () => {
    if (!audio.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error("no audio");
      const ctx = new Ctx(),
        master = ctx.createGain();
      master.gain.value = 0.6;
      // Limiter: many summed modes can briefly exceed full scale.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      master.connect(limiter).connect(ctx.destination);
      audio.current = { ctx, master, osc: null, gain: null };
    }
    audio.current.ctx.resume();
    return audio.current;
  };
  // Sustained tone for the selected mode.
  useEffect(() => {
    const on = sound && vibOpen && current;
    if (!on && !audio.current?.osc) return;
    try {
      const a = audioContext(),
        t = a.ctx.currentTime;
      if (!a.osc) {
        a.osc = a.ctx.createOscillator();
        a.gain = a.ctx.createGain();
        a.gain.gain.value = 0;
        a.osc.type = "triangle";
        a.osc.connect(a.gain).connect(a.master);
        a.osc.start();
      }
      if (on) a.osc.frequency.setTargetAtTime(audibleHz(current.cm), t, 0.01);
      a.gain.gain.setTargetAtTime(on ? 0.3 : 0, t, 0.03);
    } catch {
      setAudioError("Audio is unavailable in this browser.");
      setSound(false);
    }
  }, [sound, vibOpen, current]);
  // Step through the modes from the selected one upward, one note each.
  useEffect(() => {
    if (!sequence || !vibData) return;
    const last = vibData.modes.length - 1,
      timer = setInterval(
        () =>
          setVibIndex((i) => {
            if (i >= last) {
              setSequence(false);
              setSound(false);
            }
            return Math.min(last, i + 1);
          }),
        Math.max(60, Math.min(220, 12000 / vibData.modes.length)),
      );
    return () => clearInterval(timer);
  }, [sequence, vibData]);
  useEffect(
    () => () => {
      audio.current?.ctx.close();
      audio.current = null;
    },
    [],
  );
  const playSequence = () => {
    if (sequence) {
      setSound(false);
      return setSequence(false);
    }
    if (vibIndex >= vibData.modes.length - 1) setVibIndex(0);
    setSound(true);
    setVibPlay(true);
    setSequence(true);
  };
  // All modes at once: the molecule's whole computed spectrum as one decaying chord.
  const playChord = () => {
    try {
      const a = audioContext(),
        t = a.ctx.currentTime,
        heard = vibData.modes.filter(
          (x) => audibleHz(x.cm) >= 30 && audibleHz(x.cm) <= 8000,
        ),
        bus = a.ctx.createGain();
      bus.gain.setValueAtTime(0, t);
      bus.gain.linearRampToValueAtTime(0.5 / Math.sqrt(heard.length), t + 0.02);
      bus.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      bus.connect(a.master);
      for (const x of heard) {
        const o = a.ctx.createOscillator();
        o.frequency.value = audibleHz(x.cm);
        o.connect(bus);
        o.start(t);
        o.stop(t + 3.6);
      }
    } catch {
      setAudioError("Audio is unavailable in this browser.");
    }
  };
  const openVibrations = () => {
    if (vibOpen) {
      setSound(false);
      setSequence(false);
    }
    if (!vibOpen) setHydrogens(true);
    setVibOpen(!vibOpen);
  };
  const distance =
    picked.length === 2
      ? Math.hypot(
          ...molecule.atoms[picked[0]].pos.map(
            (x, i) => x - molecule.atoms[picked[1]].pos[i],
          ),
        ).toFixed(2)
      : null;
  return (
    <section
      className={"viewer " + (compact ? "compact" : "")}
      aria-label={"Structure viewer: " + molecule.name}
    >
      <div className="viewer-tools">
        <div className="segmented">
          <button
            className={mode === "3d" ? "selected" : ""}
            onClick={() => setMode("3d")}
          >
            3D structure
          </button>
          <button
            className={mode === "2d" ? "selected" : ""}
            onClick={() => setMode("2d")}
          >
            2D formula
          </button>
        </div>
        <span className="viewer-id">{molecule.short}</span>
      </div>
      <div className="viewer-stage">
        {mode === "3d" ? (
          <div className="three-host" ref={host} />
        ) : (
          <img
            className="structure-2d"
            src={`structures/${molecule.id}.svg`}
            alt={molecule.name + " skeletal formula"}
          />
        )}
        {error && mode === "3d" && (
          <div className="viewer-error" role="alert">
            {error}
            <Button onClick={() => setMode("2d")}>Show 2D structure</Button>
          </div>
        )}
        {mode === "3d" && (
          <>
            <div className="viewer-top-label">
              <span>{molecule.quantum ? "OPEN-SHELL DFT GEOMETRY" : molecule.radicalElectrons ? "FORMAL RADICAL · PARENT GEOMETRY" : "COMPUTED CONFORMER"}</span>
              <span>{molecule.quantum ? "UKS PBE0/def2-SVPD · gas phase · charge −1 · doublet" : molecule.radicalElectrons ? "charge −1 · 1 unpaired e⁻ · not optimized" : "ETKDG / MMFF94s · Å"}</span>
            </div>
            <div className="zoom-controls">
              <button
                onClick={() => {
                  engine.current?.zoom(0.8);
                }}
                aria-label="Zoom in"
              >
                <Plus size={17} />
              </button>
              <button
                onClick={() => {
                  engine.current?.zoom(1.25);
                }}
                aria-label="Zoom out"
              >
                <Minus size={17} />
              </button>
              <button
                onClick={() => engine.current?.reset()}
                aria-label="Reset camera"
              >
                <RotateCcw size={16} />
              </button>
              <button
                onClick={() => setSpin(!spin)}
                aria-label={spin ? "Stop rotation" : "Auto rotate"}
              >
                {spin ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button
                onClick={() => {
                  host.current?.parentElement
                    .requestFullscreen?.()
                    .catch(() => setNotice("Fullscreen is unavailable here."));
                }}
                aria-label="Fullscreen viewer"
              >
                <Maximize size={16} />
              </button>
            </div>
            <div className="atom-info" aria-live="polite">
              {picked.length
                ? picked
                    .map(
                      (i) =>
                        `${molecule.atoms[i].element}${i + 1}${molecule.atoms[i].cip ? " · " + molecule.atoms[i].cip : ""}`,
                    )
                    .join(" → ") +
                  (distance
                    ? " · " + distance + " Å"
                    : " · select another atom to measure")
                : notice ||
                  "Drag to rotate · scroll / pinch to zoom · click atoms to measure"}
            </div>
          </>
        )}
      </div>
      <div className="viewer-options">
        <label>
          Representation
          <select
            aria-label="Molecule representation"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          >
            <option value="ballstick">Ball & stick</option>
            <option value="sticks">Sticks</option>
            <option value="spacefill">Space filling</option>
          </select>
        </label>
        <label>
          Highlight
          <select
            aria-label="Functional group highlight"
            value={highlight}
            onChange={(e) => setHighlight(e.target.value)}
          >
            <option value="none">None</option>
            {Object.entries(molecule.highlights)
              .filter(([, indices]) => indices.length)
              .map(([key]) => (
                <option key={key} value={key}>
                  {key[0].toUpperCase() + key.slice(1)}
                </option>
              ))}
          </select>
        </label>
        <label className="switch-label">
          <Switch
            size="sm"
            checked={hydrogens}
            onCheckedChange={setHydrogens}
          />
          H atoms
        </label>
        <label className="switch-label">
          <Switch size="sm" checked={labels} onCheckedChange={setLabels} />
          Atom labels
        </label>
      </div>
      {!compact && molecule.quantum && (
        <div className="vib quantum">
          <div className="vib-head">
            <strong>Open-shell calculation</strong>
            <label className="switch-label">
              <Switch size="sm" checked={spinColorOn} onCheckedChange={setSpinColorOn} />
              Color atoms by spin population
            </label>
          </div>
          <dl className="quantum-facts">
            <div><dt>Method</dt><dd>{molecule.quantum.method}</dd></div>
            <div><dt>Charge / multiplicity</dt><dd>{molecule.quantum.charge} / {molecule.quantum.multiplicity}</dd></div>
            <div><dt>SCF</dt><dd>{molecule.quantum.scfConverged ? "converged" : "not converged"} · wavefunction {molecule.quantum.wavefunctionStable ? "stable" : "unstable"}</dd></div>
            <div><dt>⟨S²⟩</dt><dd>{molecule.quantum.spinSquare.toFixed(3)} (pure doublet 0.750)</dd></div>
            <div><dt>Imaginary modes</dt><dd>{molecule.quantum.imaginaryModes} of {molecule.quantum.modeCount}</dd></div>
            <div><dt>Shift from parent quinone</dt><dd>{molecule.quantum.shiftFromParentRmsd.toFixed(3)} Å RMS</dd></div>
          </dl>
          <div className="spin-list" aria-label="Spin population by heavy atom">
            {molecule.atoms.map((a, i) => a.element === "H" ? null : (
              <span key={i}><i style={{ background: spinColor(molecule.quantum.spinPopulation[i]) }} />{a.element}{i + 1} {molecule.quantum.spinPopulation[i].toFixed(2)}</span>
            ))}
          </div>
          <p>
            Per-atom numbers are Mulliken spin populations: a basis-set-dependent way of dividing one unpaired electron
            among atoms, not a measured or continuous spin density. Isolated anion with no solvent or counter-ion, so
            geometry and frequencies will differ from the radical in water.
          </p>
        </div>
      )}
      {!compact && molecule.normalModesAvailable === false && (
        <div className="vib">
          <p>
            <strong>Normal modes and sound are not available.</strong>{" "}
            {molecule.normalModesReason}
          </p>
        </div>
      )}
      {!compact && molecule.normalModesAvailable !== false && (
        <div className="vib">
          <div className="vib-head">
            <button
              className={"vib-toggle " + (vibOpen ? "active" : "")}
              onClick={openVibrations}
              aria-expanded={vibOpen}
            >
              <Activity size={14} /> Normal modes
            </button>
            <span>
              {molecule.atoms.length * 3 - 6} vibrations · harmonic {molecule.quantum ? "open-shell DFT" : "force-field"}{" "}
              estimate, not a measured spectrum
            </span>
          </div>
          {vibOpen && vibError && <p role="alert">{vibError}</p>}
          {vibOpen && !vibData && !vibError && <p>Loading modes…</p>}
          {vibOpen && vibData && current && (
            <>
              <div
                className="vib-spectrum"
                role="group"
                aria-label="Computed mode positions, 0 to 4000 per centimetre"
              >
                {vibData.modes.map((x, i) => (
                  <button
                    key={i}
                    className={i === vibIndex ? "active" : ""}
                    style={{ left: (x.cm / 4000) * 100 + "%" }}
                    onClick={(e) => {
                      // Markers overlap when modes are close: a pointer click picks the nearest mode.
                      const hit = e.currentTarget.getBoundingClientRect();
                      // Only the active marker reaches the top 40% of the strip.
                      if (!e.detail || (i === vibIndex && e.clientY < hit.top + hit.height * 0.4))
                        return setVibIndex(i);
                      const box = e.currentTarget.parentElement.getBoundingClientRect(),
                        cm = ((e.clientX - box.left) / box.width) * 4000;
                      let best = i;
                      vibData.modes.forEach((y, j) => {
                        if (Math.abs(y.cm - cm) < Math.abs(vibData.modes[best].cm - cm)) best = j;
                      });
                      setVibIndex(best);
                    }}
                    aria-label={`Mode ${i + 1}, ${x.cm.toFixed(0)} per centimetre`}
                    aria-pressed={i === vibIndex}
                  />
                ))}
              </div>
              <div className="vib-axis">
                {[0, 1000, 2000, 3000, 4000].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <div className="vib-readout">
                <div>
                  <small>
                    Mode {vibIndex + 1} of {vibData.modes.length}
                  </small>
                  <strong>{current.cm.toFixed(0)} cm⁻¹</strong>
                </div>
                <div>
                  <small>Frequency</small>
                  <strong>{modeFacts(current.cm).thz.toFixed(1)} THz</strong>
                </div>
                <div>
                  <small>Period</small>
                  <strong>{modeFacts(current.cm).fs.toFixed(0)} fs</strong>
                </div>
                <div>
                  <small>Largest motion</small>
                  <strong>
                    {leadingAtoms(molecule, current.d).join(", ")}
                  </strong>
                </div>
              </div>
              <div className="vib-controls">
                <button
                  onClick={() => setVibIndex(Math.max(0, vibIndex - 1))}
                  disabled={vibIndex === 0}
                  aria-label="Previous mode"
                >
                  <ChevronLeft size={15} />
                </button>
                <input
                  type="range"
                  min="0"
                  max={vibData.modes.length - 1}
                  value={vibIndex}
                  onChange={(e) => setVibIndex(+e.target.value)}
                  aria-label="Mode number"
                />
                <button
                  onClick={() =>
                    setVibIndex(
                      Math.min(vibData.modes.length - 1, vibIndex + 1),
                    )
                  }
                  disabled={vibIndex === vibData.modes.length - 1}
                  aria-label="Next mode"
                >
                  <ChevronRight size={15} />
                </button>
                <button
                  onClick={() => setVibPlay(!vibPlay)}
                  aria-label={vibPlay ? "Pause vibration" : "Play vibration"}
                >
                  {vibPlay ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <label>
                  Amplitude
                  <input
                    type="range"
                    min="0.05"
                    max="0.8"
                    step="0.05"
                    value={vibAmp}
                    onChange={(e) => setVibAmp(+e.target.value)}
                    aria-label="Displayed amplitude"
                  />
                </label>
              </div>
              <div className="vib-controls vib-sound">
                <button
                  className={sound ? "active" : ""}
                  onClick={() => {
                    setSequence(false);
                    setSound(!sound);
                  }}
                  aria-pressed={sound}
                >
                  {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  {sound ? "Tone on" : "Hear this mode"}
                </button>
                <button
                  className={sequence ? "active" : ""}
                  onClick={playSequence}
                  aria-pressed={sequence}
                >
                  <ListMusic size={15} />
                  {sequence ? "Stop sequence" : "Play modes in sequence"}
                </button>
                <button onClick={playChord}>
                  <Music size={15} /> Whole-molecule chord
                </button>
                <span>
                  {audibleHz(current.cm) < 30
                    ? `${audibleHz(current.cm).toFixed(1)} Hz · below hearing`
                    : `${audibleHz(current.cm).toFixed(0)} Hz tone`}
                </span>
              </div>
              {audioError && <p role="alert">{audioError}</p>}
              <p>
                {vibData.method} on the displayed {molecule.quantum ? "optimized geometry" : "conformer"}, isolated molecule.{" "}
                {vibData.unresolved
                  ? ` ${vibData.unresolved} very soft torsion(s) fall below the numerical resolution and are omitted.`
                  : ""}
                Sound is each mode transposed down {octavesDown.toFixed(0)}{" "}
                octaves by one common factor, so pitch intervals between modes
                are preserved; loudness is uniform, not an intensity. Motion is
                slowed about 10¹³-fold and exaggerated; faster modes are drawn
                faster. Wavenumbers can differ from experiment by tens to
                hundreds of cm⁻¹, and no IR or Raman intensities are computed.
              </p>
            </>
          )}
        </div>
      )}
      <div className="viewer-caption">
        <span>
          {Object.entries(elementColors)
            .filter(([el]) => molecule.atoms.some((a) => a.element === el))
            .map(([el, color]) => (
              <span className="element-key" key={el}>
                <i style={{ background: color }} />
                {el}
              </span>
            ))}
        </span>
        <span>
          Aromatic bonds shown as single sticks; bond order is explicit in 2D /
          SDF.
        </span>
      </div>
    </section>
  );
}
