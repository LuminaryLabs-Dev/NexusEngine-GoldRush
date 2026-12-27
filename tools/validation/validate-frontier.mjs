import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createFrontier,
  buildFrontier,
} from "../../src/kits/frontier/foundry.js";
const read = (p) => readFileSync(p, "utf8");
const sha = "ca2a2584b3d173b245a11101ecf7abd0c8fd968b";
assert(
  JSON.parse(read("package-lock.json")).packages[
    "node_modules/nexusengine"
  ].resolved.endsWith("#" + sha),
);
const engine = createFrontier(),
  doc = (name) => read("src/kits/frontier/" + name + ".nexus");
const source = doc("Frontier"),
  model = doc("Model");
const { models, valley } = await buildFrontier(engine, source, model);
const shapes = new Set(),
  families = new Set();
let parts = 0,
  lod = 0;
for (let m of models.values()) {
  assert(m.parts.length && m.lod.length);
  for (let [type, color, ...dims] of m.parts) {
    assert(
      dims.every(Number.isFinite) && dims.slice(3, 6).every((x) => x > 0),
      m.id + " " + type,
    );
  }
  parts += m.parts.length;
  lod += m.lod.length;
  families.add(m.family);
  const geo = JSON.stringify(
    m.parts.map(([type, color, ...dims]) => [type, ...dims.slice(0, 9)]),
  );
  assert(!shapes.has(geo), "duplicate " + m.id);
  shapes.add(geo);
}
for (let p of valley.props) assert(models.has(p.id), p.id);
assert(shapes.size >= 500);
const rec = await engine.n.sequence.run(
  JSON.parse(model),
  { recipe: models.get("Saloon-1") },
  { record: true },
);
assert.deepEqual(
  (await engine.n.sequence.reproduce(rec.receipt)).outputs,
  rec.outputs,
);
console.log({
  sha,
  models: models.size,
  families: families.size,
  parts,
  lod,
  placements: valley.props.length,
});
