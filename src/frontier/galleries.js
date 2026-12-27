import * as T from "three";
import { meshData, surface } from "./geometry.js";
import { random } from "../kits/frontier/models.js";
import { directions, patchParts } from "../kits/frontier/district.js";

function builder() {
  const parts = [];
  const add = (c, x, y, z, w, h, d, a = 0, b = 0, t = 0, type = "box") =>
    parts.push([type, c, x, y, z, w, h, d, a, b, t]);
  return { add, parts, mesh: () => new T.Mesh(meshData(parts), surface()) };
}
export function surfaceDetail(scene, pack) {
  const { valley } = pack,
    resident = new Map(),
    mat = surface();
  const furnace = builder();
  for (const s of valley.stations)
    if (s.kind === "refine") kiln(furnace.add, s.x, s.z);
  scene.add(furnace.mesh());
  let lastX = Infinity,
    lastZ = Infinity,
    queue = [],
    lastBudget = 0;
  return (eye, quality, enabled) => {
    if (!enabled) {
      for (const m of resident.values()) m.visible = false;
      lastX = Infinity;
      return resident.size;
    }
    const radius = quality === 0 ? 32 : quality === 1 ? 48 : 62;
    if (Math.hypot(lastX - eye.x, lastZ - eye.z) > 5 || lastBudget !== radius) {
      lastX = eye.x;
      lastZ = eye.z;
      lastBudget = radius;
      const d = (p) => Math.hypot(p.x - eye.x, p.z - eye.z);
      for (const [p, m] of resident) {
        m.visible = d(p) < radius + 16;
        if (d(p) > radius + 32) {
          scene.remove(m);
          m.geometry.dispose();
          resident.delete(p);
        }
      }
      queue = valley.pages
        .filter((p) => d(p) < radius + 16 && !resident.has(p))
        .sort((a, b) => d(a) - d(b));
    }
    if (queue.length) {
      const page = queue.shift(),
        parts = [];
      for (const item of page.items)
        for (const part of patchParts(item)) {
          part[2] += item.x;
          part[3] += item.y;
          part[4] += item.z;
          parts.push(part);
        }
      const m = new T.Mesh(meshData(parts, true), mat);
      m.receiveShadow = true;
      scene.add(m);
      resident.set(page, m);
    }
    return resident.size;
  };
}
function kiln(add, x, z) {
  add(0x392b26, x, 0.49, z, 1.13, 1, 0.83);
  for (let layer = 0; layer < 6; layer++)
    for (let i = 0; i < 3; i++) {
      if (layer > 0 && layer < 4 && i === 1) continue;
      add(
        [0x934629, 0x6c3422, 0x8c4121][(layer + i) % 3],
        x + (i - 1) * 0.38,
        layer * 0.17 + 0.1,
        z + 0.44,
        0.36,
        0.158,
        0.16,
      );
    }
  add(0xffb72b, x, 0.42, z + 0.425, 0.35, 0.45, 0.05);
  add(0x352c26, x, 1.04, z, 1.2, 0.09, 1);
  add(0x332721, x - 0.3, 1.65, z - 0.23, 0.28, 1.16, 0.28, 0, 0, 0, "round");
  for (let i = 0; i < 3; i++)
    add(
      0xffcd40,
      x + 0.22,
      1.15 + 0.115 * i,
      z + 0.15,
      0.5 - i * 0.07,
      0.115,
      0.25,
      0,
      0.11 * i,
    );
}
// Baked lamp pools and seams on continuous rock walls keep distant chambers legible.
function bedrock(shaft, lamps) {
  const positions = [],
    colors = [],
    indices = [],
    c = new T.Color(),
    r = random(shaft.seed);
  function panel(x, z, k) {
    const isWall = k < 4,
      base = positions.length / 3;
    const [nx, nz] = directions[k] || [0, 0],
      N = isWall ? 10 : 8,
      H = isWall ? 9 : 8;
    for (let j = 0; j <= H; j++)
      for (let i = 0; i <= N; i++) {
        const edge = !i || !j || i === N || j === H;
        let u = (i / N) * 6 - 3,
          v = j / H,
          span = edge ? 3 : 3 - r() * 0.27 - 0.15 * Math.sin(v * 8 + u * 0.5);
        let X = x + (isWall ? nx * span + nz * u : u),
          Z = z + (isWall ? nz * span - nx * u : v * 6 - 3);
        let Y = isWall
          ? v * 5.6 - 0.34 + (edge ? 0 : 0.29 * (r() - 0.5))
          : k === 4
            ? edge
              ? -0.035
              : -0.08 + r() * 0.085
            : edge
              ? 4.96
              : 4.86 - r() * 0.54;
        if (isWall && j === 0) {
          X = x + nx * 3 + nz * u;
          Z = z + nz * 3 - nx * u;
        }
        const strata = Math.sin(6 * Y + Math.sin(X * 1.7) + Z * 0.64);
        const ore = isWall && strata > 0.74 && r() < 0.22;
        c.setHex(
          ore
            ? 0x9a7138
            : k === 4
              ? 0x775442
              : [0x4b4239, 0x6a5846, 0x665750, 0x4a4546][Math.floor(r() * 4)],
        );
        c.multiplyScalar(
          (0.82 + 0.38 * r() + 0.14 * strata) * (k === 5 ? 0.6 : 1),
        );
        let light = 0;
        for (const l of lamps)
          light +=
            1 / (1 + 0.43 * ((l.x - X) ** 2 + (l.z - Z) ** 2 + (l.y - Y) ** 2));
        c.r += 0.46 * light;
        c.g += 0.16 * light;
        c.b += 0.028 * light;
        positions.push(X, Y, Z);
        colors.push(c.r, c.g, c.b);
        if (i && j) {
          const a = base + j * (N + 1) + i;
          indices.push(a - N - 2, a - N - 1, a, a - N - 2, a, a - 1);
        }
      }
  }
  for (const c of shaft.cells) {
    for (let k = 0; k < 6; k++)
      if (k >= 4 || c.walls[k]) panel(c.i * 6, c.j * 6, k);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat = surface();
  mat.side = T.DoubleSide;
  return new T.Mesh(g, mat);
}
export function galleries(pack, batch, glow) {
  const scene = new T.Scene(),
    { valley } = pack;
  scene.fog = new T.FogExp2(0x1a2025, 0.039);
  scene.background = new T.Color(0x101416);
  scene.add(new T.HemisphereLight(0xaccce6, 0x9a6942, 1.04));
  const lamp = new T.PointLight(0xffcd82, 26, 16, 1.66),
    distant = new T.PointLight(0xff9e43, 26, 14, 1.6);
  scene.add(lamp, distant);
  const cart = batch.object("ore cart-1");
  cart.rotation.y = Math.PI / 2;
  cart.scale.setScalar(0.81);
  scene.add(cart);
  const rubble = builder(),
    rand = random(702);
  for (let j = 0; j < 35; j++)
    rubble.add(
      0x66554b,
      rand() * 2 - 1,
      rand() * 0.89,
      rand() * 2 - 1,
      0.4 + rand(),
      0.56 + rand(),
      0.58 + rand(),
      rand(),
      rand(),
      rand(),
      "stone",
    );
  const rocks = rubble.mesh();
  scene.add(rocks);
  let built,
    lamps = [],
    zone = 0;
  function load(shaft) {
    if (zone === shaft.zone) return;
    if (built) {
      scene.remove(built);
      built.traverse((m) => {
        if (m.userData.owned) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    }
    built = new T.Group();
    scene.add(built);
    zone = shaft.zone;
    const { add, mesh } = builder(),
      gold = 0xfcb832,
      iron = 0x3d3936,
      oak = 0x815231;
    function own(m) {
      m.userData.owned = true;
      built.add(m);
    }
    lamps = [];
    for (const cell of shaft.cells) {
      const x = cell.i * 6,
        z = cell.j * 6,
        r = random(cell.seed);
      const along = cell.i === 0 || (cell.walls[1] && cell.walls[3]);
      const span = (col, dx, y, dz, w, h, d, tilt = 0) =>
        along
          ? add(col, x + dx, y, z + dz, w, h, d, 0, 0, tilt)
          : add(col, x + dz, y, z + dx, d, h, w, -tilt);
      for (let i of [-1, 1]) {
        span(oak, 2.32 * i, 2, 0, 0.31, 4.25, 0.36, -i * 0.034);
        span(iron, 2.37 * i, 0.33, 0, 0.37, 0.34, 0.395);
        span(0xa0693f, i * 1.89, 3.41, 0, 0.21, 1.36, 0.26, i * -0.79);
        span(0x523726, i * 1.82, 4.29, 0, 0.28, 0.32, 6.05);
        for (let k of [1, 3.69])
          span(iron, 2.33 * i, k, 0.193, 0.085, 0.085, 0.06);
      }
      span(0xa76b3d, 0, 4, 0, 5.53, 0.36, 0.47);
      for (let i = 0; i < 6; i++) {
        const dx = (i % 2 === 0 ? -1 : 1) * (2.47 + r() * 0.29);
        span(
          0x4e4034,
          dx,
          0.13,
          -2.5 + i,
          0.18 + r() * 0.35,
          0.2 + r() * 0.52,
          0.4 + r() * 0.65,
          r() * 0.44,
        );
      }
      if (!cell.i) {
        for (let i = -4; i <= 4; i++)
          add(
            0x513521,
            x,
            0.025,
            z + i * 0.667,
            1.92,
            0.099,
            0.22,
            0,
            0.043 * r(),
          );
        for (let dx of [-0.59, 0.59]) {
          add(0x766a5a, dx, 0.13, z, 0.093, 0.13, 6.01);
          add(0xb49e78, dx, 0.208, z, 0.115, 0.028, 6.01);
        }
      }
      const side = (cell.i + cell.j) % 2 ? 1 : -1;
      const lx = x + (along ? side * 2.06 : 0.27),
        lz = z + (along ? 0.27 : side * 2.06);
      if ((cell.j + cell.i) % 2 === 0 || cell.i === 0) {
        lamps.push({ x: lx, y: 2.53, z: lz });
        add(iron, lx, 3.27, lz, 0.04, 1.24, 0.04);
        add(gold, lx, 2.53, lz, 0.22, 0.34, 0.22, 0, 0, 0, "round");
        for (let t of [-1, 1])
          add(iron, lx, 2.53 + t * 0.19, lz, 0.3, 0.06, 0.3);
        const halo = new T.Sprite(glow);
        halo.position.set(lx, 2.53, lz);
        halo.scale.setScalar(2.5);
        built.add(halo);
      }
      if (cell.i !== 0 && cell.walls.filter(Boolean).length >= 2) {
        const crate = batch.object("crate-" + Math.floor(r() * 7));
        crate.position.set(x - 1.72, 0.02, z + 1.72);
        crate.rotation.y = r();
        built.add(crate);
      }
    }
    kiln(add, -1.94, -17);
    for (let i = 0; i < 9; i++)
      add(0xb97e40, (i - 4) * 0.38, 1.76, 2.8, 0.355, 3.56, 0.2);
    for (const t of shaft.stations.filter((t) => t.kind === "cart")) {
      add(0x855433, 1.66, 0.14, t.z, 1.68, 0.25, 2.8);
      for (let k = 0; k < 8; k++)
        add(0xb0885c, 1.66, 0.29, t.z - 1.22 + k * 0.35, 1.68, 0.059, 0.33);
    }
    own(bedrock(shaft, lamps));
    own(mesh());
  }
  function update(p, s, time) {
    load(valley.shafts[p.zone - 1]);
    lamp.position.set(p.x + 0.22, 2.14, p.z + 0.24);
    lamp.intensity = 25 + Math.sin(time * 19) * 0.66;
    let d = Infinity;
    for (const l of lamps) {
      const t = (l.x - p.x) ** 2 + (l.z - p.z) ** 2;
      if (t < d && t > 11) {
        d = t;
        distant.position.set(l.x, l.y, l.z);
      }
    }
    const shaft = valley.shafts[p.zone - 1];
    cart.position.set(
      0,
      0.22,
      p.cart
        ? p.z
        : Math.abs(p.z + 5) < Math.abs(p.z - shaft.stations[2].z)
          ? -5
          : shaft.stations[2].z,
    );
    const f = s.falls.find((f) => f.zone === p.zone);
    rocks.visible = !!f;
    if (f) {
      rocks.position.set(
        f.x,
        Math.min(3.84, Math.max(0, (f.at - s.time) * 9)),
        f.z,
      );
      rocks.rotation.y = f.fallen ? 0 : Math.sin(time * 28) * 0.19;
    }
    return scene;
  }
  return { scene, update };
}
