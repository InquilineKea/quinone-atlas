import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import React from "react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";

test("all app sections and all 57 molecule detail views render without exceptions", async () => {
  const server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
  });
  try {
    const { default: App } = await server.ssrLoadModule("/src/App.jsx");
    const { default: molecules } = await server.ssrLoadModule(
      "/src/data/catalog.js",
    );
    for (const tab of ["molecules", "chemistry", "kinetics", "evidence"]) {
      global.window = { location: { search: `?tab=${tab}&molecule=bq14` } };
      const html = renderToString(React.createElement(App));
      assert.ok(html.includes("Quinone atlas"));
      assert.ok(!html.includes("undefined"));
      if (tab === "kinetics")
        assert.ok(html.includes("Kinetics &amp; redox workbench"));
    }
    const { default: ConditionLab } = await server.ssrLoadModule("/src/ConditionLab.jsx");
    const lab = renderToString(React.createElement(ConditionLab));
    assert.ok(lab.includes("Condition explorer") && !lab.includes("NaN") && !lab.includes("undefined"));
    assert.match(readFileSync(new URL("../src/Kinetics.jsx", import.meta.url), "utf8"), /import ConditionLab from/);
    for (const m of molecules) {
      global.window = {
        location: { search: `?tab=molecules&molecule=${m.id}` },
      };
      const html = renderToString(React.createElement(App));
      assert.ok(html.includes(`${m.quantum ? "radicals" : "structures"}/${m.id}.sdf`));
      assert.ok(html.includes(m.quantum ? "OPEN-SHELL DFT GEOMETRY" : m.radicalElectrons ? "FORMAL RADICAL" : "COMPUTED CONFORMER"));
      assert.equal(html.includes("Normal modes and sound are not available"), !!m.radicalElectrons && !m.quantum, m.id);
      assert.equal(html.includes("Open-shell calculation"), !!m.quantum, m.id);
    }
  } finally {
    delete global.window;
    await server.close();
  }
});

test("sound mapping transposes every mode by one common factor", async () => {
  const server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
  });
  try {
    const { audibleHz, octavesDown } =
      await server.ssrLoadModule("/src/Viewer.jsx");
    assert.equal(audibleHz(3000) / audibleHz(1500), 2);
    assert.equal(audibleHz(880), 440);
    assert.ok(Math.abs(octavesDown - 35.8) < 0.1);
  } finally {
    await server.close();
  }
});
