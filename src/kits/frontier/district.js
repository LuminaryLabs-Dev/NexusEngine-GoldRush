import { random } from "./models.js";
import { mines, towns, ground } from "./valley.js";

export const SPAN = 6;
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const names = [
  "Mother Lode",
  "King Solomon",
  "Widow's Luck",
  "Dead Oak",
  "Copper Bell",
  "Elk Vein",
  "Lost Peso",
  "Black Star",
  "North Cut",
  "Cinder Hill",
  "Jackrabbit",
  "Last Chance",
];

// A gallery has one rail trunk, two connecting return loops and two blind headings.
// Both collision and rock faces consume these exact openings.
export function district({ seed, world }) {
  const r = random(seed + 905);
  const shafts = mines.map(([x, z], index) => {
    const zone = index + 1,
      side = index % 2 ? -1 : 1,
      depth = 9 + (index % 3),
      width = 2 + (index % 2);
    const cells = [],
      seen = new Set();
    function add(i, j) {
      const k = i + "," + j;
      if (seen.has(k)) return;
      seen.add(k);
      cells.push({ i, j, seed: Math.floor(r() * 2 ** 29) });
    }
    for (let j = 0; j >= -depth; j--) add(0, j);
    const wings = [];
    for (let f of [1, -1]) {
      const col = f * side * (f === 1 ? width : 2 + Math.floor(r() * 2)),
        top = f === 1 ? -2 : -4,
        bottom = f === 1 ? -6 : -depth + 1;
      wings.push({ col, top, bottom });
      for (let j = top; j >= bottom; j--) add(col, j);
      for (let i = 1; i < Math.abs(col); i++)
        for (let j of [top, bottom]) add(Math.sign(col) * i, j);
      add(col + Math.sign(col), bottom);
      if (r() > 0.5) add(col, top + 1);
    }
    for (const c of cells)
      c.walls = directions.map(
        ([a, b]) => !seen.has(c.i + a + "," + (c.j + b)),
      );
    const gate = {
      kind: "enter",
      zone: 0,
      to: zone,
      x,
      z: index ? z - 4.45 : -19.4,
      name: names[index],
    };
    const at = (kind, x, z) => ({ kind, x, z, zone });
    const stations = [
      at("leave", 0, 1.7),
      at("cart", 0, -5),
      at("cart", 0, -(depth - 1) * SPAN),
      at("refine", -1.9, -17),
    ];
    const seams = [
      { ...at("mine", 1.82, -10), value: 26, grade: 81 + (index % 8) },
      { ...at("mine", 0, -depth * SPAN - 1.2), value: 39, grade: 95 },
    ];
    for (const w of wings) {
      seams.push({
        ...at("mine", w.col * SPAN, w.top * SPAN - 1),
        value: 32,
        grade: 84 + Math.floor(r() * 10),
      });
      seams.push({
        ...at("mine", (w.col + Math.sign(w.col)) * SPAN, w.bottom * SPAN),
        value: 55,
        grade: 99,
        hidden: true,
      });
    }
    return {
      zone,
      seed: seed + zone * 961,
      name: names[index],
      gate,
      stations,
      cells,
      seams,
      depth,
    };
  });
  const stations = [
    ...shafts.map((m) => m.gate),
    ...towns.map(([x, z]) => ({
      kind: "refine",
      zone: 0,
      x: x - 3.8,
      z: z + 5.6,
    })),
  ];
  // Seeded contact detail is grouped into 24 metre pages. Only resident pages expand.
  const pages = new Map();
  for (const prop of world.props) {
    const family = prop.id.split("-")[0];
    if (
      !/^(sage|grass|yucca|saguaro|juniper|prickly pear|shale|sandstone|pine|cottonwood|boulder|deadwood|gravel)$/.test(
        family,
      )
    )
      continue;
    const x = prop.x,
      z = prop.z,
      a = Math.floor(x / 24),
      b = Math.floor(z / 24),
      k = a + "," + b;
    if (!pages.has(k))
      pages.set(k, { x: a * 24 + 12, z: b * 24 + 12, items: [] });
    pages
      .get(k)
      .items.push({
        seed: Math.floor(r() * 2 ** 30),
        x,
        z,
        y: ground(x, z),
        size: prop.s,
        kind: /boulder|shale|sandstone|gravel/.test(family)
          ? 0
          : /grass|sage|yucca/.test(family)
            ? 1
            : 2,
      });
  }
  return { district: { shafts, stations, pages: Array.from(pages.values()) } };
}

// Structural parts in local coordinates. Distinct blades, mineral flakes, twigs
// and seed heads are generated per patch, independent of camera and load order.
export function patchParts(item) {
  const r = random(item.seed),
    parts = [],
    s = item.size;
  const n = 5 + Math.floor(r() * 6);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283,
      t = 0.14 + r() * 0.74,
      dx = Math.cos(a),
      dz = Math.sin(a),
      x = dx * t * s,
      z = dz * t * s;
    if (item.kind === 0 || (item.kind === 2 && i % 2 === 0)) {
      const w = (0.09 + r() * 0.31) * s;
      parts.push([
        "stone",
        [0x925535, 0xbc8c61, 0x634132, 0x876353][i % 4],
        x,
        0.018,
        z,
        w,
        w * (0.32 + r() * 0.6),
        w * (0.49 + r() * 0.67),
        0.17 * r(),
        a,
        0.15 * r(),
      ]);
    } else {
      const h = (0.18 + r() * 0.62) * s,
        lean = 0.09 + t * 0.55;
      parts.push([
        "cone",
        item.kind === 1 ? [0xd6ad60, 0x968440, 0xb88142][i % 3] : 0x77593b,
        x * 0.57,
        h * 0.39,
        z * 0.57,
        0.045 * s,
        h,
        0.062 * s,
        lean * dz,
        a,
        -lean * dx,
      ]);
      if (i % 3 === 0)
        parts.push([
          "stone",
          0xe4ba74,
          x * 0.57 + dx * h * lean * 0.41,
          h * 0.79,
          z * 0.57 + dz * h * lean * 0.41,
          0.045,
          h * 0.21,
          0.056,
          lean * dz,
          a,
          -lean * dx,
        ]);
    }
  }
  return parts;
}
const grids = new WeakMap();
export function inside(shaft, x, z, r = 0.37) {
  let keys = grids.get(shaft);
  if (!keys) {
    keys = new Set(shaft.cells.map((c) => c.i * 100 + c.j));
    grids.set(shaft, keys);
  }
  for (const u of [x - r, x + r])
    for (const v of [z - r, z + r])
      if (!keys.has(Math.round(u / SPAN) * 100 + Math.round(v / SPAN)))
        return false;
  return true;
}
export const capacity = (p) => (p.gear === "satchel" ? 180 : 100);
export const grade = (p) => (p.gold ? Math.round(p.fine / p.gold) : 0);
export const payout = (p) => Math.floor(p.fine / 100) + p.bonus;
export const same = (a, b) => (a.zone || 0) === (b.zone || 0);
export function guide(s, p, valley, explore = false) {
  const shaft = valley.shafts[p.zone - 1];
  const closest = (a, filter = () => true) => {
    let best,
      d = Infinity;
    for (let t of a)
      if (same(p, t) && filter(t)) {
        const v = distance2(p, t);
        if (v < d) {
          best = t;
          d = v;
        }
      }
    return best;
  };
  const ore = closest(s.ore, (v) => v.left > 0 && !v.hidden);
  const act = closest(
    shaft ? shaft.stations : valley.stations,
    (t) => t.kind !== "refine" || p.gold > p.refined,
  );
  const loot = closest(s.drops, (d) => !d.gold || p.gold < capacity(p));
  const bank = shaft ? shaft.stations[0] : closest(valley.banks);
  if (p.cart) return { kind: "cart", zone: p.zone, x: 0, z: p.cart };
  if (loot && distance2(p, loot) < 2.55 ** 2) return loot;
  if (p.gold && !shaft && distance2(p, bank) < 3.1 ** 2)
    return { ...bank, kind: "cash" };
  if (act && distance2(p, act) < (act.kind === "cart" ? 1.88 : 2.18) ** 2)
    return act;
  if (ore && distance2(p, ore) < 2.8 ** 2 && p.gold < capacity(p)) return ore;
  if (explore && !shaft)
    return closest(valley.stations, (t) => t.kind === "enter");
  if (explore && shaft && ore && p.gold < capacity(p)) return ore;
  if (p.gold) return shaft ? bank : { ...bank, kind: "cash" };
  return ore || act || loot;
}
