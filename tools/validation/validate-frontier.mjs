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

import { mountMatch } from "../../src/kits/frontier/match.js";
const game = mountMatch(engine, valley);
function advance(ticks, action) {
  for (let i = 0; i < ticks; i++) {
    action?.(i);
    engine.tick(1 / 30);
  }
}
for (const count of [1, 2, 12, 50, 100]) {
  const match = game.reset(40 + count),
    s = match.state;
  for (let i = 0; i < count; i++) assert(match.add("p" + i));
  if (count === 100) assert(!match.add("overflow"));
  assert(match.start());
  assert(!match.add("late"));
  const players = s.players;
  advance(240, () => {
    if (s.phase !== "yard") return;
    for (let p of players)
      match.input(p.id, {
        yaw: Math.atan2(-5.6 - p.x, p.z),
        z: 1,
        sprint: true,
        use: true,
      });
  });
  assert.equal(s.phase, "run");
  assert(players.every((p) => !match.blocked(p.x, p.z)));
  const self = players[0];
  advance(96, () => match.input("p0", { z: self.z > -9.8 ? 1 : 0, use: true }));
  assert(self.gold > 0);
  const bank = valley.banks[0];
  advance(165, () =>
    match.input("p0", {
      yaw: Math.atan2(bank.x - self.x, self.z - bank.z),
      z: Math.hypot(bank.x - self.x, bank.z - self.z) > 2 ? 1 : 0,
      use: true,
    }),
  );
  assert.equal(self.done, "Extracted");
  const cash = self.cash;
  advance(61, () => match.input("p0", { use: true }));
  assert.equal(self.cash, cash);
  for (let p of players.slice(1)) match.remove(p.id);
  advance(2);
  assert.equal(s.phase, "results");
  console.log("simulation", count, "players", cash, "banked");
}

// Construct the same buffers as the WebGL adapter, including the reduced meshes.
import { meshData } from "../../src/frontier/geometry.js";
import { ground } from "../../src/kits/frontier/valley.js";
const geometryKeys = new Set();
import { createHash } from "node:crypto";
let triangles = 0,
  lowTriangles = 0;
for (const m of models.values()) {
  for (const low of [false, true]) {
    const g = meshData(low ? m.lod : m.parts, low),
      pos = g.attributes.position;
    assert(
      pos.count > 0 &&
        pos.count % 3 === 0 &&
        Number.isFinite(g.boundingSphere.radius),
    );
    assert(g.attributes.normal.array.every(Number.isFinite));
    if (!low) {
      const key = createHash("sha256").update(pos.array).digest("hex");
      assert(!geometryKeys.has(key), m.id);
      geometryKeys.add(key);
      triangles += pos.count / 3;
    } else lowTriangles += pos.count / 3;
    g.dispose();
  }
}
assert(lowTriangles < triangles);
console.log("geometry", geometryKeys.size, triangles, lowTriangles);
const test = game.reset(16);
for (let target of [...valley.banks, ...valley.veins, ...valley.supplies]) {
  assert(Number.isFinite(ground(target.x, target.z)));
  assert(
    Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).some(
      (t) =>
        !test.blocked(
          target.x + 2.35 * Math.sin(t),
          target.z + 2.35 * Math.cos(t),
        ),
    ),
  );
}
test.add("r1");
test.add("r2");
test.start();
advance(195, () => {
  for (const p of test.state.players)
    if (test.state.phase === "yard")
      test.input(p.id, { yaw: -Math.PI / 2, z: 1, use: true });
});
assert.equal(test.state.phase, "run");
advance(70, () => test.input("r1", { yaw: -Math.PI / 2, shoot: true }));
assert.equal(test.state.players[1].done, "Lost");
assert.equal(test.state.players[0].kills, 1);
advance(48, () => test.input("r1", { reload: true }));
assert.equal(test.state.players[0].mag, 6);
test.state.time = 239.98;
advance(1);
assert.equal(test.state.phase, "results");
assert.equal(test.state.players[0].done, "Stranded");
console.log("combat, reloading, lockdown and interaction clearances passed");

import {
  patchParts,
  inside,
  directions,
} from "../../src/kits/frontier/district.js";
const patches = valley.pages.flatMap((p) => p.items);
const variants = new Set(
  patches.map((item) =>
    JSON.stringify(
      patchParts(item).map(([type, color, ...rest]) => [
        type,
        ...rest.map((v) => Math.round(v * 1000)),
      ]),
    ),
  ),
);
assert.equal(variants.size, patches.length);
assert(variants.size > 2000);
let cells = 0;
for (const mine of valley.shafts) {
  const reached = new Set(),
    queue = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.shift(),
      id = i + "," + j;
    if (reached.has(id)) continue;
    reached.add(id);
    const c = mine.cells.find((v) => v.i === i && v.j === j);
    assert(c);
    directions.forEach(([x, z], k) => {
      if (!c.walls[k]) {
        queue.push([i + x, j + z]);
        assert(inside(mine, 6 * i + 3 * x, 6 * j + 3 * z));
      } else assert(!inside(mine, 6 * i + 3 * x, 6 * j + 3 * z));
    });
  }
  assert.equal(reached.size, mine.cells.length);
  cells += reached.size;
  for (const p of [...mine.stations, ...mine.seams])
    assert(inside(mine, p.x, p.z));
  assert(!test.blocked(mine.gate.x, mine.gate.z), mine.name);
}
console.log(
  "district",
  valley.shafts.length,
  "mines",
  cells,
  "connected sections",
  variants.size,
  "unique patch recipes",
  valley.pages.length,
  "pages",
);
