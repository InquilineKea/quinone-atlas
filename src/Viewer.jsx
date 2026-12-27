import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Button, Switch } from "@devin/ds-kit";
import { RotateCcw, Plus, Minus, Maximize, Pause, Play } from "lucide-react";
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
      color = isActive ? "#ffd174" : elementColors[a.element] || "#c993eb";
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
    group.add(mesh);
    if (settings.labels && a.element !== "H") {
      const label = atomLabel(a.element + (i + 1) + (a.cip ? " " + a.cip : ""));
      label.position.copy(pos(i)).add(new THREE.Vector3(0, 0.48, 0));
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
        ].forEach(([p1, p2, index]) => {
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
          group.add(mesh);
        });
      }
    }
  onPick([]);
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
    [picked, setPicked] = useState([]),
    [mode, setMode] = useState("3d");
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
        { style, hydrogens, labels, highlight },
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
      const animate = () => {
        raf = requestAnimationFrame(animate);
        controls.update();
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
      renderer?.domElement.remove();
      engine.current = null;
    };
  }, [molecule.id, mode]);
  useEffect(() => {
    if (engine.current)
      buildMolecule(
        molecule,
        engine.current.group,
        { style, hydrogens, labels, highlight },
        setPicked,
      );
  }, [style, hydrogens, labels, highlight]);
  useEffect(() => {
    if (engine.current) engine.current.controls.autoRotate = spin;
  }, [spin, molecule.id, mode]);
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
              <span>COMPUTED CONFORMER</span>
              <span>ETKDG / MMFF94s · Å</span>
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
