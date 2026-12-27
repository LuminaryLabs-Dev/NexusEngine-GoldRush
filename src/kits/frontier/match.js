import { defineRuntimeKit } from "nexusengine/runtime-kit";
import { clamp, towns } from "./valley.js";
import { random } from "./models.js";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const closest = (p, list) =>
  list.reduce(
    (best, x) => (!best || distance(p, x) < distance(p, best) ? x : best),
    null,
  );
export function prompt(s, p, valley) {
  if (!p || p.done) return null;
  if (s.phase === "yard") return { kind: "board", x: -5.6, z: 0 };
  const loot = closest(p, s.drops);
  const bank = closest(p, valley.banks);
  const ore = closest(
    p,
    s.ore.filter((v) => v.left > 0),
  );
  if (loot && distance(p, loot) < 2.55) return loot;
  if (p.gold && distance(p, bank) < 3.1) return { ...bank, kind: "cash" };
  if (
    ore &&
    distance(p, ore) < 2.8 &&
    p.gold < (p.gear === "satchel" ? 180 : 100)
  )
    return ore;
  if (p.gold) return { ...bank, kind: "cash" };
  return ore || loot;
}
export const range = {
  cash: 3.1,
  mine: 2.8,
  board: 2.5,
  loot: 2.55,
  supply: 2.55,
};
export function makeMatch(valley, seed = 1) {
  const rand = random(seed),
    controls = new Map();
  const state = {
    seed,
    phase: "lobby",
    time: 0,
    remaining: 240,
    players: [],
    bots: [],
    drops: [],
    ore: [],
    events: [],
    serial: 0,
  };
  let ambush = 0;
  function add(id, name = "Rider", gear = "revolver") {
    if (
      state.phase !== "lobby" ||
      state.players.length >= 100 ||
      state.players.some((p) => p.id === id)
    )
      return false;
    const index = state.players.length;
    state.players.push({
      id,
      name:
        String(name)
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 15) || "Rider",
      gear: ["carbine", "pick", "satchel"].includes(gear) ? gear : "revolver",
      x: -0.6 + (index % 4),
      z: Math.floor(index / 4) * 1.2,
      yaw: -Math.PI / 2,
      hp: 100,
      mag: 6,
      reserve: 24,
      gold: 0,
      kills: 0,
      cash: 0,
      ready: false,
      progress: 0,
      cool: 0,
      load: 0,
      move: 0,
      done: "",
    });
    return true;
  }
  function remove(id) {
    const p = state.players.find((x) => x.id === id);
    if (p?.gold && !p.done)
      state.drops.push({ x: p.x, z: p.z, kind: "loot", gold: p.gold });
    state.players = state.players.filter((x) => x.id !== id);
    controls.delete(id);
  }
  function input(id, c) {
    if (!c || typeof c !== "object") return;
    const num = (x) => (Number.isFinite(x) ? clamp(x, -1, 1) : 0);
    controls.set(id, {
      at: state.time,
      x: num(c.x),
      z: num(c.z),
      yaw: Number.isFinite(c.yaw) ? c.yaw % (Math.PI * 2) : 0,
      use: !!c.use,
      shoot: !!c.shoot,
      sprint: !!c.sprint,
      reload: !!c.reload,
      aim: !!c.aim,
    });
  }
  function emit(type, p, amount = 0) {
    state.events.push({
      n: ++state.serial,
      type,
      id: p.id,
      x: p.x,
      z: p.z,
      amount,
    });
    if (state.events.length > 32) state.events.shift();
  }
  function start() {
    if (state.phase !== "lobby" || !state.players.length) return false;
    state.phase = "yard";
    state.time = 0;
    return true;
  }
  function spawn(x, z) {
    const id = "outlaw-" + (state.bots.length + 1);
    state.bots.push({
      id,
      x,
      z,
      hp: 64,
      yaw: 0,
      cool: 1.9 + rand() * 1.8,
      move: 0,
      done: "",
      gold: 9,
    });
  }
  function arrive() {
    state.phase = "run";
    state.time = 0;
    controls.clear();
    state.ore = valley.veins.map((v) => ({ ...v, kind: "mine", left: 5 }));
    state.drops = valley.supplies.map((v) => ({ ...v, kind: "supply" }));
    state.players.forEach((p, i) => {
      let [x, z] = towns[Math.floor(i / 20) % towns.length];
      p.x = x + [0, -1.14, 1.14, -2.28, -3.42][i % 5];
      p.z = z + Math.floor((i % 20) / 5) * 1.08;
      p.yaw = 0;
      p.progress = 0;
      p.move = 0;
    });
    for (let b of valley.banks) {
      spawn(b.x + 1, b.z - 34);
      spawn(b.x - 7, b.z + 36);
    }
    for (let i = 2; i < valley.veins.length; i += 4) {
      const v = valley.veins[i];
      spawn(v.x - 8, v.z - 7);
    }
  }
  // Axis-aligned solids share the layout with the mesh adapter. Index at 8 m.
  const grid = new Map();
  const key = (x, z) => Math.floor(x / 8) * 1024 + Math.floor(z / 8);
  for (const b of valley.blocks)
    for (
      let x = Math.floor((b.x - b.w - 1) / 8);
      x <= Math.floor((b.x + b.w + 1) / 8);
      x++
    )
      for (
        let z = Math.floor((b.z - b.d - 1) / 8);
        z <= Math.floor((b.z + b.d + 1) / 8);
        z++
      ) {
        const i = x * 1024 + z;
        if (!grid.has(i)) grid.set(i, []);
        grid.get(i).push(b);
      }
  function blocked(x, z, r = 0.38) {
    if (Math.abs(x) > 183 || Math.abs(z) > 183) return true;
    return grid
      .get(key(x, z))
      ?.some((b) => Math.abs(b.x - x) < b.w + r && Math.abs(b.z - z) < b.d + r);
  }
  function clear(a, b) {
    const steps = Math.ceil(distance(a, b) * 2);
    for (let i = 1; i < steps; i++)
      if (
        blocked(
          a.x + ((b.x - a.x) * i) / steps,
          a.z + ((b.z - a.z) * i) / steps,
          0.03,
        )
      )
        return false;
    return true;
  }
  function walk(p, x, z) {
    if (state.phase === "yard") {
      p.x = clamp(p.x + x, -5.15, 9);
      p.z = clamp(p.z + z, -32, 32);
    } else {
      if (!blocked(p.x + x, p.z)) p.x += x;
      if (!blocked(p.x, p.z + z)) p.z += z;
    }
    p.move = Math.hypot(x, z) > 0.0001 ? 1 : 0;
  }
  function hit(target, damage, by) {
    target.hp = Math.max(0, target.hp - damage);
    target.progress = 0;
    emit("hit", target, damage);
    if (!target.hp) {
      target.done = "Lost";
      target.move = 0;
      by.kills = (by.kills || 0) + 1;
      state.drops.push({
        kind: "loot",
        x: target.x,
        z: target.z,
        gold: target.gold || 4,
      });
      target.gold = 0;
      emit("down", target);
    }
  }
  function player(p, dt) {
    if (p.done || (p.ready && state.phase === "yard")) return;
    let c = controls.get(p.id);
    if (!c || state.time - c.at > 0.42) c = { x: 0, z: 0, yaw: p.yaw };
    p.yaw = c.yaw;
    const sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw),
      speed =
        ((c.aim ? 2.9 : c.sprint ? 8 : 5.4) * dt) /
        Math.max(1, Math.hypot(c.x, c.z)) /
        (1 + p.gold * 0.002);
    walk(p, (c.z * sn + c.x * cs) * speed, (-c.z * cs + c.x * sn) * speed);
    if (state.phase === "run") {
      p.cool = Math.max(0, p.cool - dt);
      if (p.load > 0) {
        p.load = Math.max(0, p.load - dt);
        if (!p.load) {
          const n = Math.min(6 - p.mag, p.reserve);
          p.mag += n;
          p.reserve -= n;
        }
      }
      if ((c.reload || !p.mag) && !p.load && p.mag < 6 && p.reserve) {
        p.load = 1.35;
        emit("reload", p);
      }
      if (c.shoot && p.mag && !p.load && !p.cool) {
        p.mag--;
        p.cool = p.gear === "carbine" ? 0.23 : 0.38;
        emit("shot", p);
        let best = null,
          D = p.gear === "carbine" ? 68 : 46;
        for (let bot of [...state.players, ...state.bots]) {
          if (bot.done || bot === p) continue;
          let dx = bot.x - p.x,
            dz = bot.z - p.z,
            t = dx * sn - dz * cs;
          if (
            t > 0 &&
            t < D &&
            Math.abs(dx * cs + dz * sn) < 0.65 + t * (c.aim ? 0.025 : 0.049) &&
            clear(p, bot)
          ) {
            best = bot;
            D = t;
          }
        }
        if (best) hit(best, c.aim ? 48 : 34, p);
      }
    }
    const target = prompt(state, p, valley);
    if (
      !c.use ||
      !target ||
      distance(p, target) > range[target.kind] ||
      c.shoot
    ) {
      p.progress = 0;
      return;
    }
    const tag = target.kind + target.x + ":" + target.z;
    if (tag !== p.focus) {
      p.focus = tag;
      p.progress = 0;
    }
    p.progress +=
      dt /
      {
        board: 0.36,
        cash: 1.25,
        mine: p.gear === "pick" ? 0.51 : 0.88,
        loot: 0.27,
        supply: 0.32,
      }[target.kind];
    if (p.progress < 1) return;
    p.progress = 0;
    switch (target.kind) {
      case "board":
        p.ready = true;
        p.move = 0;
        emit("board", p);
        break;
      case "mine": {
        const capacity = p.gear === "satchel" ? 180 : 100;
        if (p.gold >= capacity) break;
        const n = Math.min(capacity - p.gold, target.value);
        p.gold += n;
        target.left--;
        emit("mine", p, n);
        if (!ambush || state.time > ambush) {
          spawn(p.x + 3, p.z - 15);
          ambush = state.time + 12;
        }
        break;
      }
      case "cash":
        p.cash = p.gold;
        p.gold = 0;
        p.done = "Extracted";
        p.move = 0;
        emit("cash", p, p.cash);
        break;
      default:
        p.hp = Math.min(100, p.hp + 32);
        p.reserve += 12;
        p.gold = Math.min(
          p.gear === "satchel" ? 180 : 100,
          p.gold + (target.gold || 0),
        );
        state.drops.splice(state.drops.indexOf(target), 1);
        emit("loot", p);
    }
  }
  function tick(dt) {
    if (state.phase === "results" || state.phase === "lobby") return;
    state.time += dt;
    if (state.phase === "ride") {
      if (state.time > 3.2) arrive();
      return;
    }
    for (const p of state.players) player(p, dt);
    if (state.phase === "yard") {
      if (state.players.every((p) => p.ready)) {
        state.phase = "ride";
        state.time = 0;
      }
      return;
    }
    state.remaining = Math.max(0, 240 - state.time);
    let alive = state.players.filter((p) => !p.done);
    for (const bot of state.bots) {
      if (bot.done) continue;
      let p = closest(
        bot,
        alive.filter((x) => !x.done),
      );
      bot.move = 0;
      if (!p) break;
      let d = distance(bot, p);
      if (d > (state.remaining < 45 ? 64 : p.gold ? 32 : 17)) continue;
      bot.yaw = Math.atan2(p.x - bot.x, bot.z - p.z);
      if (d > 8) {
        let t = bot.yaw + (clear(bot, p) ? 0 : 1.02);
        walk(bot, Math.sin(t) * dt * 1.8, -Math.cos(t) * dt * 1.8);
      }
      bot.cool -= dt;
      if (d < 18 && bot.cool <= 0 && clear(bot, p)) {
        emit("shot", bot);
        bot.cool = 1.45 + rand() * 1.55;
        if (rand() < 0.78) hit(p, 9 + Math.floor(rand() * 6), bot);
      }
    }
    if (!state.remaining)
      for (let p of alive)
        if (!p.done) {
          p.done = "Stranded";
          p.gold = 0;
        }
    if (state.players.every((p) => p.done)) state.phase = "results";
  }
  return { state, add, remove, input, start, tick, blocked };
}
export function mountMatch(engine, valley) {
  const game = {
    match: null,
    reset(seed) {
      this.match = makeMatch(valley, seed);
      return this.match;
    },
  };
  engine.installKit(
    defineRuntimeKit({
      id: "goldrush.match",
      install: ({ engine }) => {
        engine.n.goldrush = game;
      },
      systems: [() => game.match?.tick(engine.clock.delta)],
    }),
  );
  return game;
}
