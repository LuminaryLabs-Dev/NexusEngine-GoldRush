import { decode } from "../../src/kits/frontier/wire.js";
// Start the optional server on loopback first. Each rider connects over its own socket.
import WebSocket from "ws";
import assert from "node:assert/strict";
const n = Number(process.argv[2] || 100),
  port = Number(process.env.PORT || 8091);
assert(Number.isInteger(n) && n >= 2 && n <= 100);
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
const timeout = setTimeout(() => {
  console.error({ phase, finished, frames });
  process.exit(1);
}, 45000);
await connect(0);
await Promise.all(Array.from({ length: n - 1 }, (_, i) => connect(i + 1)));
