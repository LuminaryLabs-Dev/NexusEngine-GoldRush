import { encode } from "../src/kits/frontier/wire.js";
// Optional Node host for large matches. Only built files are served.
import { createServer } from "node:http";
import { randomUUID, randomBytes } from "node:crypto";
import { readFileSync, createReadStream } from "node:fs";
import { WebSocketServer, WebSocket } from "ws";
import { createFrontier, buildFrontier } from "../src/kits/frontier/foundry.js";
import { mountMatch } from "../src/kits/frontier/match.js";
const read = (file) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const home = "/NexusEngine-GoldRush/";
const index = read("dist/index.html").replace(
  "<head>",
  '<head><meta name="railway" content="same-origin">',
);
const types = {
  js: "text/javascript",
  css: "text/css",
  woff2: "font/woff2",
  mp3: "audio/mpeg",
  png: "image/png",
  svg: "image/svg+xml",
};
const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/") {
    res.writeHead(302, { Location: home });
    return res.end();
  }
  if (path === home || path === home + "index.html") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(index);
  }
  const file = path.slice(home.length);
  if (!path.startsWith(home) || !/^assets\/[\w.-]+$/.test(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    types[file.split(".").pop()] || "application/octet-stream",
  );
  const stream = createReadStream(new URL("../dist/" + file, import.meta.url));
  stream.on("error", () => {
    res.writeHead(404);
    res.end();
  });
  stream.pipe(res);
});
const doc = (name) => read("src/kits/frontier/" + name + ".nexus");
const { valley } = await buildFrontier(
  createFrontier(),
  doc("Frontier"),
  doc("Model"),
);
const rooms = new Map();
function create(publicRoom) {
  if (rooms.size >= 32) return null;
  let code;
  do {
    code = randomBytes(3).toString("hex").toUpperCase();
  } while (rooms.has(code));
  const engine = createFrontier(),
    match = mountMatch(engine, valley).reset(Date.now() >>> 0);
  const room = {
    code,
    publicRoom,
    match,
    engine,
    clients: new Map(),
    owner: null,
  };
  rooms.set(code, room);
  return room;
}
const wss = new WebSocketServer({
  server,
  path: "/rail",
  maxPayload: 1400,
  perMessageDeflate: false,
});
wss.on("connection", (client, req) => {
  if (
    req.headers.origin &&
    ![`http://${req.headers.host}`, `https://${req.headers.host}`].includes(
      req.headers.origin,
    )
  )
    return client.close(1008);
  const id = randomUUID();
  let room,
    last = -Infinity;
  const guard = setTimeout(() => {
    if (!room) client.close();
  }, 6000);
  client.on("error", () => client.terminate());
  client.on("close", () => {
    clearTimeout(guard);
    if (!room) return;
    room.match.remove(id);
    room.clients.delete(id);
    if (!room.clients.size) rooms.delete(room.code);
    else if (room.owner === id) {
      room.owner = room.clients.keys().next().value;
      room.clients.get(room.owner).send(JSON.stringify({ leader: true }));
    }
  });
  client.on("message", (raw) => {
    let d;
    try {
      d = JSON.parse(raw);
    } catch {
      return client.close(1007);
    }
    if (!d || typeof d !== "object") return;
    if (!room) {
      if (!d.join) return client.close(1008);
      const r = d.quick
        ? [...rooms.values()].find(
            (x) =>
              x.publicRoom &&
              x.match.state.phase === "lobby" &&
              x.clients.size < 100,
          ) || create(true)
        : d.code
          ? rooms.get(d.code)
          : create(false);
      if (!r || !r.match.add(id, d.join.name, d.join.gear))
        return client.close(4003, "Room is full or unavailable");
      room = r;
      room.owner ??= id;
      room.clients.set(id, client);
      client.send(
        JSON.stringify({ id, leader: room.owner === id, code: room.code }),
      );
      return;
    }
    if (d.start && room.owner === id) room.match.start();
    if (d.input && performance.now() - last >= 10) {
      last = performance.now();
      room.match.input(id, d.input);
    }
  });
});
let tick = 0,
  last = performance.now(),
  acc = 0;
setInterval(() => {
  const now = performance.now();
  acc += Math.min(0.18, (now - last) / 1000);
  last = now;
  while (acc >= 1 / 60) {
    tick++;
    acc -= 1 / 60;
    for (const room of rooms.values()) {
      room.engine.tick(1 / 60);
      const s = room.match.state;
      if (tick % (s.phase === "lobby" || s.phase === "results" ? 15 : 5))
        continue;
      const { next, full, patch } = encode(s, room.previous);
      room.previous = next;
      for (const c of room.clients.values()) {
        if (c.readyState !== WebSocket.OPEN || c.bufferedAmount >= 128000) {
          c.synced = false;
          continue;
        }
        c.send(c.synced && patch ? patch : full);
        c.synced = true;
      }
    }
  }
}, 8);
server.listen(
  Number(process.env.PORT || 8091),
  process.env.HOST || "127.0.0.1",
  () => console.log("Railway listening", server.address().port),
);
