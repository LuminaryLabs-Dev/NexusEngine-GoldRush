import { defineRuntimeKit } from "nexusengine/runtime-kit";
import { clamp, towns } from "./valley.js";
import { capacity, guide, inside, same, payout } from "./district.js";
import { random } from "./models.js";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const closest = (p, list) =>
  list.reduce(
    (best, x) => (!best || distance(p, x) < distance(p, best) ? x : best),
    null,
  );
export function prompt(s, p, valley, explore = false) {
  if (!p || p.done) return null;
  if (s.phase === "yard") return { kind: "board", x: -5.6, z: 0 };
  return s.phase === "run" ? guide(s, p, valley, explore) : null;
}
export const range = {
  cash: 3.1,
  mine: 2.8,
  board: 2.5,
  enter: 2.18,
  leave: 2.18,
  cart: 1.88,
  refine: 2.18,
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
    falls: [],
    serial: 0,
  };
  const alerts = new Map();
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
      fine: 0,
      refined: 0,
      bonus: 0,
      stolen: 0,
      zone: 0,
      cart: 0,
      scan: 0,
      latch: false,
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
  function spill(p) {
    if (!p.gold) return;
    state.drops.push({
      x: p.x,
      z: p.z,
      zone: p.zone,
      kind: "loot",
      gold: p.gold,
      fine: p.fine,
      refined: p.refined,
      bonus: p.bonus,
      owner: p.id,
    });
    p.gold = p.fine = p.bonus = p.refined = 0;
  }
  function remove(id) {
    const p = state.players.find((x) => x.id === id);
    if (p?.gold && !p.done) spill(p);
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
      scan: !!c.scan,
      shoot: !!c.shoot,
      sprint: !!c.sprint,
      reload: !!c.reload,
      aim: !!c.aim,
    });
  }
  function emit(type, p, amount = 0) {
    state.events.push({
      n: ++state.serial,
      zone: p.zone || 0,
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
  function spawn(x, z, zone = 0) {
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
      zone,
      fine: 900,
      bonus: 0,
      refined: 0,
      kills: 0,
    });
  }
  function arrive() {
    state.phase = "run";
    state.time = 0;
    controls.clear();
    state.ore = valley.veins.map((v, i) => ({
      ...v,
      kind: "mine",
      zone: 0,
      grade: i && !v.placer ? 64 + Math.floor(rand() * 27) : 100,
      left: 5,
    }));
    for (const shaft of valley.shafts)
      for (const v of shaft.seams)
        state.ore.push({ ...v, left: v.hidden ? 2 : 4 });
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
      if (v.placer) continue;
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
  function blocked(x, z, r = 0.38, zone = 0) {
    if (zone)
      return (
        !inside(valley.shafts[zone - 1], x, z, r) ||
        state.falls.some(
          (f) =>
            f.zone === zone &&
            f.fallen &&
            Math.hypot(x - f.x, z - f.z) < 1.1 + r,
        )
      );
    if (Math.abs(x) > 183 || Math.abs(z) > 183) return true;
    return grid
      .get(key(x, z))
      ?.some((b) => Math.abs(b.x - x) < b.w + r && Math.abs(b.z - z) < b.d + r);
  }
  function clear(a, b) {
    if (!same(a, b)) return false;
    const steps = Math.ceil(distance(a, b) * 2);
    for (let i = 1; i < steps; i++)
      if (
        blocked(
          a.x + ((b.x - a.x) * i) / steps,
          a.z + ((b.z - a.z) * i) / steps,
          0.03,
          a.zone,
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
      if (!blocked(p.x + x, p.z, 0.38, p.zone)) p.x += x;
      if (!blocked(p.x, p.z + z, 0.38, p.zone)) p.z += z;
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
      if (by) by.kills = (by.kills || 0) + 1;
      spill(target);
      target.cart = 0;
      emit("down", target);
    }
  }
  function player(p, dt) {
    if (p.done || (p.ready && state.phase === "yard")) return;
    let c = controls.get(p.id);
    if (!c || state.time - c.at > 0.42) c = { x: 0, z: 0, yaw: p.yaw };
    p.yaw = c.yaw;
    if (!c.use) p.latch = false;
    p.scan = Math.max(0, p.scan - dt);
    if (p.cart) {
      p.z += clamp(p.cart - p.z, -dt * 12, dt * 12);
      if (Math.abs(p.z - p.cart) < 0.01) {
        p.cart = 0;
        p.latch = true;
        emit("stop", p);
      }
      return;
    }
    if (state.phase === "run" && c.scan && !p.scan) {
      p.scan = 4;
      let found = 0;
      for (const v of state.ore)
        if (v.hidden && same(v, p) && distance(p, v) < 15) {
          v.hidden = false;
          found++;
        }
      emit("scan", p, found);
    }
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
          if (bot.done || bot === p || !same(p, bot)) continue;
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
    if (!c.use || p.latch || c.shoot) {
      p.progress = 0;
      return;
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
        enter: 0.38,
        leave: 0.38,
        cart: 0.42,
        refine: 1.6,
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
      case "enter":
      case "leave": {
        const enter = target.kind === "enter";
        const shaft = valley.shafts[(enter ? target.to : p.zone) - 1];
        p.zone = enter ? shaft.zone : 0;
        p.x = enter ? 0 : shaft.gate.x;
        p.z = enter ? 0 : shaft.gate.z + 1.25;
        p.latch = true;
        p.move = 0;
        p.scan = 0;
        if (enter && !state.bots.some((b) => b.zone === p.zone))
          spawn(0, -34, p.zone);
        emit(target.kind, p);
        break;
      }
      case "cart": {
        const shaft = valley.shafts[p.zone - 1];
        p.x = 0;
        p.cart = target.z === -5 ? shaft.stations[2].z : -5;
        p.move = 0;
        p.latch = true;
        emit("rail", p);
        break;
      }
      case "refine": {
        const extra = Math.ceil((p.gold - p.refined) * 0.18);
        p.bonus += extra;
        p.refined = p.gold;
        p.latch = true;
        emit("refine", p, extra);
        break;
      }
      case "mine": {
        const n = Math.min(capacity(p) - p.gold, target.value);
        if (n < 1 || !target.left) break;
        p.gold += n;
        p.fine += target.grade * n;
        target.left--;
        emit("mine", p, n);
        if (
          p.zone &&
          target.grade >= 95 &&
          !state.falls.some((f) => f.zone === p.zone)
        ) {
          state.falls.push({
            zone: p.zone,
            x: p.x,
            z: p.z,
            at: state.time + 3.5,
            fallen: false,
          });
          emit("warning", p);
        }
        if (!p.zone && state.time >= (alerts.get(p.zone) || 0)) {
          spawn(p.x + 3, p.z - 15);
          alerts.set(p.zone, state.time + (p.gold >= 50 ? 6 : 12));
        }
        break;
      }
      case "cash":
        p.cash = payout(p);
        p.gold = 0;
        p.done = "Extracted";
        p.move = 0;
        emit("cash", p, p.cash);
        break;
      case "loot": {
        const take = Math.min(target.gold, capacity(p) - p.gold);
        if (take <= 0) break;
        for (const key of ["fine", "bonus", "refined"]) {
          const amount = Math.floor((target[key] * take) / target.gold);
          p[key] += amount;
          target[key] -= amount;
        }
        p.gold += take;
        target.gold -= take;
        if (!target.gold) state.drops.splice(state.drops.indexOf(target), 1);
        p.stolen += take;
        emit("rob", p, take);
        break;
      }
      case "supply":
        p.hp = Math.min(100, p.hp + 32);
        p.reserve += 12;
        state.drops.splice(state.drops.indexOf(target), 1);
        emit("loot", p);
    }
  }
  function rockfall() {
    for (const f of state.falls) {
      if (f.fallen || state.time < f.at) continue;
      f.fallen = true;
      emit("collapse", f);
      for (const p of [...state.players, ...state.bots]) {
        if (p.done || !same(p, f) || distance(p, f) > 3.2) continue;
        hit(p, 54, null);
        if (distance(p, f) < 1.6 && !p.cart) {
          for (let i = 0; i < 20; i++) {
            const x = f.x + Math.sin(i * 2.4) * 1.76,
              z = f.z + Math.cos(i * 2.4) * 1.76;
            if (!blocked(x, z, 0.38, p.zone)) {
              p.x = x;
              p.z = z;
              break;
            }
          }
        }
      }
    }
    if (state.falls.length)
      state.falls = state.falls.filter((f) => f.at + 8 > state.time);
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
    rockfall();
    state.remaining = Math.max(0, 240 - state.time);
    let alive = state.players.filter((p) => !p.done);
    for (const bot of state.bots) {
      if (bot.done) continue;
      let p = closest(
        bot,
        alive.filter((x) => !x.done && same(x, bot)),
      );
      bot.move = 0;
      if (!p) continue;
      let d = distance(bot, p);
      if (
        d >
        (state.remaining < 45
          ? 64
          : p.gold
            ? 27 + Math.min(41, p.gold * 0.45)
            : 17)
      )
        continue;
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
