import {
  createFrontier,
  buildFrontier,
} from "../../src/kits/frontier/foundry.js";
import { mountMatch } from "../../src/kits/frontier/match.js";
import { encode, decode } from "../../src/kits/frontier/wire.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (f) => readFileSync("src/kits/frontier/" + f + ".nexus", "utf8");
for (const seed of [1879, 1880, 1881]) {
  const e = createFrontier();
  const { models, valley } = await buildFrontier(
    e,
    read("Frontier"),
    read("Model"),
    seed,
  );
  const actual = new Set(valley.props.map((p) => p.id));
  console.log(
    seed,
    "catalog",
    models.size,
    "scenery ids",
    actual.size,
    "placements",
    valley.props.length,
  );
  const m = mountMatch(e, valley).reset(seed);
  for (let i = 0; i < 12; i++)
    m.add("r" + i, "Miner " + i, ["carbine", "pick", "satchel"][i % 3]);
  m.start();
  let prev,
    snap,
    frames = 0;
  for (let i = 0; i < 940; i++) {
    if (i === 600) m.remove("r6");
    const s = m.state;
    for (const p of s.players) {
      let yard = s.phase === "yard";
      m.input(p.id, {
        yaw: yard ? Math.atan2(-5.6 - p.x, p.z) : Math.sin(i * 0.01),
        z: 1,
        use: yard || i < 510,
        shoot: !yard && i > 510,
      });
    }
    e.tick(1 / 60);
    if (i % 5 === 0) {
      let { full, next, patch } = encode(s, prev);
      prev = next;
      snap = decode(snap, JSON.parse(patch || full));
      assert.deepEqual(snap, next);
      frames++;
    }
  }
  assert.equal(m.state.phase, "run");
  console.log(
    "wire reconstruction frames",
    frames,
    "actors",
    m.state.players.length,
  );
}
