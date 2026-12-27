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
