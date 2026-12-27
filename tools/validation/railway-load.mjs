import { towns } from "../../src/kits/frontier/valley.js";
import { decode } from "../../src/kits/frontier/wire.js";
// Start the optional server on loopback first. Each rider connects over its own socket.
import WebSocket from "ws";
import assert from "node:assert/strict";
const n = Number(process.argv[2] || 100),
  port = Number(process.env.PORT || 8091);
assert(Number.isInteger(n) && n >= 2 && n <= 100);
const scramble = process.argv.includes("--scramble");
const heist = process.argv.includes("--heist");
const clients = [],
  ids = new Set();
let code,
  phase = "lobby",
  frames = 0,
  bytes = 0,
  started,
  finished = 0;
const start = performance.now();
function connect(i) {
  return new Promise((resolve, reject) => {
    const c = new WebSocket("ws://127.0.0.1:" + port + "/rail");
    clients.push(c);
    c.on("open", () =>
      c.send(JSON.stringify({ join: { name: "Test " + i }, code })),
    );
    c.on("error", reject);
    c.on("message", (raw) => {
      frames++;
      bytes += raw.length;
      const d = JSON.parse(raw);
      if (d.id) {
        c.rider = d.id;
        ids.add(d.id);
        code = d.code;
        resolve();
        return;
      }
      if (phase === "complete") return;
      const s = (c.view = decode(c.view, d));
      if (!s) return;
      if (i === 0 && s.players.length === n && phase === "lobby") {
        phase = "boarding";
        c.send(JSON.stringify({ start: true }));
        started = performance.now();
      }
      if (s.phase === "yard") {
        const p = s.players.find((x) => x.id === c.rider);
        c.send(
          JSON.stringify({
            input: {
              yaw: Math.atan2(-5.6 - p.x, p.z),
              z: 1,
              sprint: true,
              use: true,
            },
          }),
        );
      }
      if (scramble && s.phase === "run") {
        phase = s.phase;
        race(s, c);
        return;
      }
      if (heist && (s.phase === "run" || s.phase === "results")) {
        phase = s.phase;
        pursue(s, c, i);
        return;
      }
      if (s.phase === "run") {
        if (!c.active) {
          c.active = true;
          finished++;
        }
        c.send(
          JSON.stringify({ input: { yaw: i * 0.4, z: 1, shoot: i % 3 === 0 } }),
        );
        if (!i && s.time > 2) {
          assert.equal(s.players.length, n);
          assert.equal(finished, n);
          assert.equal(ids.size, n);
          assert(s.players.every((p) => Number.isFinite(p.x) && p.ready));
          assert(s.events.some((e) => e.type === "shot"));
          console.log(
            JSON.stringify({
              clients: n,
              connected: ids.size,
              field: finished,
              frames,
              bytes,
              elapsedMs: Math.round(performance.now() - start),
              matchMs: Math.round(performance.now() - started),
            }),
          );
          phase = "complete";
          clearTimeout(timeout);
          for (let peer of clients) peer.close();
        }
      }
    });
  });
}
// All clients race for five strikes per town and bank them. Compare the set of
// winners and ore remaining on every connection, including empty-handed riders.
function race(s, c) {
  if (c.paid) return;
  const i = s.players.findIndex((p) => p.id === c.rider);
  assert(i >= 0);
  const j = Math.floor(i / 20),
    [a, b] = towns[j],
    p = s.players[i];
  const claim = s.ore.find((v) => v.zone === 0 && v.x === a && v.z === b - 11);
  assert(claim && claim.left >= 0);
  c.active = true;
  if (!p.done) {
    const x = a + (p.gold ? 2 : 0),
      z = b + (p.gold ? 1.2 : -10.5);
    c.send(
      JSON.stringify({
        input: {
          yaw: Math.atan2(x - p.x, p.z - z),
          z: Math.hypot(x - p.x, z - p.z) > 0.65 ? 1 : 0,
          sprint: true,
          use: true,
        },
      }),
    );
  }
  const expected = towns.reduce(
    (v, _, k) => v + Math.min(5, Math.max(0, n - 20 * k)),
    0,
  );
  const winners = s.players.filter((v) => v.cash);
  if (winners.reduce((sum, v) => sum + v.cash, 0) < expected * 12) return;
  assert.equal(s.players.length, n);
  assert.equal(winners.length, expected);
  assert(
    winners.every((v) => v.done === "Extracted" && v.cash === 12 && !v.gold),
  );
  for (const [k, [x, z]] of towns.entries()) {
    const v = s.ore.find((v) => v.zone === 0 && v.x === x && v.z === z - 11);
    assert.equal(v.left, 5 - Math.min(5, Math.max(0, n - 20 * k)));
  }
  c.paid = winners.map((w) => w.id).join(",");
  if (++finished === n) {
    assert.equal(new Set(clients.map((v) => v.paid)).size, 1);
    assert.equal(ids.size, n);
    assert(clients.every((v) => v.active));
    console.log(
      JSON.stringify({
        clients: n,
        witnesses: finished,
        extractions: expected,
        banked: 12 * expected,
        frames,
        bytes,
        elapsedMs: Math.round(performance.now() - start),
        status: "passed",
      }),
    );
    phase = "complete";
    clearTimeout(timeout);
    for (const peer of clients) peer.close();
  }
}
// A scripted holdup uses ordinary movement, mining, aiming and hold-to-use inputs.
// Each client independently decodes and witnesses the strike, death, theft and payout.
function pursue(s, c, i) {
  if (c.paid) return;
  const victim = s.players.find((p) => p.id === clients[0].rider);
  const robber = s.players.find((p) => p.id === clients[1].rider);
  if (!victim || !robber) return;
  c.seen ??= new Set();
  for (const e of s.events) {
    if (e.id === victim.id && ["mine", "down"].includes(e.type))
      c.seen.add(e.type);
    if (e.id === robber.id && ["shot", "rob", "cash"].includes(e.type))
      c.seen.add(e.type);
  }
  if (robber.cash) {
    assert.equal(victim.done, "Lost");
    assert.equal(robber.done, "Extracted");
    assert.equal(victim.gold, 0);
    assert.equal(robber.stolen, robber.cash);
    assert.equal(robber.kills, 1);
    assert.equal(c.seen.size, 5);
    assert.equal(s.players.length, n);
    assert.equal(s.ore[0].left, 5 - robber.cash / 12);
    assert(!s.drops.some((d) => d.owner === victim.id));
    c.paid = robber.cash;
    if (++finished === n) {
      assert.equal(new Set(clients.map((x) => x.paid)).size, 1);
      assert.equal(ids.size, n);
      console.log(
        JSON.stringify({
          clients: n,
          witnesses: finished,
          banked: robber.cash,
          frames,
          bytes,
          elapsedMs: Math.round(performance.now() - start),
          status: "passed",
        }),
      );
      phase = "complete";
      clearTimeout(timeout);
      for (const peer of clients) peer.close();
    }
    return;
  }
  if (i > 1) return;
  const p = i === 0 ? victim : robber;
  if (p.done) return;
  const aim = (x, z, dist = 0.68) => ({
    yaw: Math.atan2(x - p.x, p.z - z),
    z: Math.hypot(x - p.x, z - p.z) > dist ? 1 : 0,
    sprint: true,
  });
  let input;
  if (!i) input = victim.gold ? {} : { ...aim(0, -10), use: true };
  else if (p.stolen) input = { ...aim(2, 1.2, 1.25), use: true };
  else if (victim.done) input = { ...aim(victim.x, victim.z, 1.22), use: true };
  else if (victim.gold)
    input = { ...aim(victim.x, victim.z, 100), aim: true, shoot: true };
  else input = aim(0, -5);
  c.send(JSON.stringify({ input }));
}
const timeout = setTimeout(() => {
  console.error({
    phase,
    finished,
    frames,
    actors: clients[0]?.view?.players.slice(0, 2),
    last: clients[0]?.view?.events.slice(-4),
  });
  process.exit(1);
}, 45000);
await connect(0);
// Keep the two actors on the same spawn lane even when spectators connect out of order.
await connect(1);
await Promise.all(Array.from({ length: n - 2 }, (_, i) => connect(i + 2)));
