import * as T from "three";
import { random } from "../kits/frontier/models.js";
import { surface } from "./geometry.js";
const { sin, cos, PI } = Math;
const gold = 0xffc336,
  leather = 0x58321e,
  steel = 0x35302e,
  old = 0x965f32,
  soot = 0x1a1617;
const cloth = surface("cloth");
cloth.side = T.DoubleSide;
const templates = new Map();
// Build one indexed mesh per articulated part. All co-located details share a draw.
function sculpt() {
  const pos = [],
    colors = [],
    idx = [];
  function vertex(x, y, z, c) {
    const col = new T.Color(c);
    pos.push(x, y, z);
    colors.push(col.r, col.g, col.b);
  }
  function join(a, b, n) {
    for (let k = 0; k < n; k++) {
      const i = (k + 1) % n;
      idx.push(a + k, a + i, b + i, a + k, b + i, b + k);
    }
  }
  function profile(c, rows, n = 20, warp = null, x = 0, y = 0, z = 0, t = 0) {
    const start = pos.length / 3;
    for (let i = 0; i < rows.length; i++) {
      const [h, w, d, shift = 0, tint = c] = rows[i];
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 2 * PI;
        let u = sin(a) * w,
          v = h,
          l = cos(a) * d + shift;
        if (warp) [u, v, l] = warp(u, v, l, a, i);
        vertex(
          x + u * cos(t) - v * sin(t),
          y + u * sin(t) + v * cos(t),
          z + l,
          tint,
        );
      }
      if (i) join(start + n * (i - 1), start + n * i, n);
    }
  }
  function oval(c, x, y, z, w, h, d, t = 0, n = 10) {
    const m = n > 12 ? 10 : 6,
      rows = [];
    for (let j = 0; j <= m; j++) {
      const a = PI * (j / m - 0.5);
      rows.push([sin(a) * h, cos(a) * w, cos(a) * d]);
    }
    profile(c, rows, n, null, x, y, z, t);
  }
  function cord(c, pts, rad, n = 6) {
    const path = pts.map((p) => new T.Vector3(...p));
    let start = pos.length / 3,
      last;
    for (let i = 0; i < path.length; i++) {
      const p = path[i],
        a = path[Math.min(path.length - 1, i + 1)]
          .clone()
          .sub(path[Math.max(0, i - 1)])
          .normalize();
      const b = new T.Vector3().crossVectors(a, last || new T.Vector3(0, 0, 1));
      if (b.lengthSq() < 0.001) b.crossVectors(a, new T.Vector3(1, 0, 0));
      b.normalize();
      const v = new T.Vector3().crossVectors(b, a).normalize();
      last = v;
      const r = Array.isArray(rad) ? rad[i] : rad;
      for (let j = 0; j < n; j++) {
        const u = (j / n) * 2 * PI;
        vertex(
          p.x + r * (b.x * sin(u) + v.x * cos(u)),
          p.y + r * (b.y * sin(u) + v.y * cos(u)),
          p.z + r * (b.z * sin(u) + v.z * cos(u)),
          c,
        );
      }
      if (i) join(start + n * (i - 1), start + n * i, n);
    }
  }
  function make(parent, name, x = 0, y = 0, z = 0) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const m = new T.Mesh(geo, cloth);
    m.position.set(x, y, z);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  return { profile, oval, cord, make };
}
function mannequin(t) {
  const g = new T.Group(),
    r = random(t.seed),
    { skin, beard, hat, coat, jaw, brim } = t;
  const red = t.bandit ? 0x6b291a : 0xb2381d;
  let b = sculpt();
  const crease = (x, y, z, a) => [
    x * (1 + 0.025 * sin(9 * a + 3 * y)),
    y + 0.004 * cos(7 * a),
    z + 0.005 * sin(13 * a + 6 * y),
  ];
  b.profile(
    coat,
    [
      [-0.19, 0.217, 0.153],
      [-0.15, 0.216, 0.151],
      [-0.034, 0.199, 0.146],
      [0.015, 0.187, 0.141],
      [0.16, 0.173, 0.125],
      [0.29, 0.208, 0.145],
      [0.39, 0.237, 0.152],
      [0.455, 0.236, 0.133],
      [0.496, 0.143, 0.1],
      [0.519, 0.073, 0.08],
    ],
    32,
    crease,
  );
  b.profile(
    leather,
    [
      [0.015, 0.19, 0.137],
      [0.022, 0.204, 0.154, 0, old],
      [0.084, 0.201, 0.153],
      [0.088, 0.188, 0.144],
    ],
    32,
  );
  b.profile(skin, [
    [0.443, 0.074, 0.075],
    [0.599, 0.069, 0.073],
  ]);
  b.oval(gold, 0, 0.056, 0.155, 0.057, 0.036, 0.012);
  b.oval(leather, 0, 0.057, 0.165, 0.038, 0.019, 0.006);
  for (let i = 0; i < 6; i++)
    b.oval(
      gold,
      0,
      0.122 + i * 0.061,
      0.137 + 0.01 * sin(i),
      0.009,
      0.009,
      0.009,
    );
  for (let j = 0; j < 2; j++) {
    const side = j ? 1 : -1;
    b.cord(
      0x17242a,
      [
        [0, 0.125, 0.13],
        [side * 0.096, 0.315, 0.137],
        [side * 0.176, 0.427, 0.083],
        [side * 0.092, 0.487, 0.084],
      ],
      [0.002, 0.027, 0.034, 0.004],
    );
    b.cord(
      old,
      [
        [side * 0.02, 0.14, 0.14],
        [side * 0.1, 0.32, 0.165],
        [side * 0.179, 0.437, 0.097],
      ],
      0.004,
    );
    b.cord(
      leather,
      [
        [side * 0.162, 0.065, -0.107],
        [side * 0.135, 0.293, -0.126],
        [side * 0.16, 0.467, -0.094],
        [side * 0.166, 0.481, 0.013],
        [side * 0.143, 0.408, 0.119],
        [side * 0.123, 0.217, 0.11],
        [side * 0.132, 0.071, 0.109],
      ],
      0.024,
      8,
    );
    for (let i = 0; i < 6; i++)
      b.oval(
        gold,
        side * (0.059 + 0.021 * i),
        0.051,
        0.151 - 0.007 * i,
        0.009,
        0.029,
        0.011,
      );
    b.oval(leather, side * 0.189, 0.004, 0.034, 0.061, 0.092, 0.072);
  }
  b.profile(
    red,
    [
      [0.348, 0.006, 0.022, 0.15],
      [0.424, 0.104, 0.078, 0.075],
      [0.48, 0.146, 0.15],
      [0.524, 0.114, 0.115],
      [0.551, 0.087, 0.094],
    ],
    34,
    crease,
  );
  b.cord(
    0xf68749,
    [
      [-0.115, 0.472, 0.079],
      [0, 0.402, 0.154],
      [0.12, 0.468, 0.081],
    ],
    0.005,
  );
  b.oval(0x751b0f, -0.097, 0.461, 0.119, 0.049, 0.042, 0.039);
  for (let i = 0; i <= 24; i++) {
    const a = i / 24;
    b.oval(
      0xebad3a,
      0.012 + 0.159 * a,
      0.23 + 0.04 * a - 0.074 * sin(PI * a),
      0.152 - 0.058 * a * a,
      0.0048,
      0.005,
      0.004,
    );
  }
  for (let i = 0; i < 14; i++) {
    b.oval(0xc89056, -0.143, 0.134 + 0.018 * i, 0.112, 0.0017, 0.005, 0.003);
    b.oval(0xc89056, 0.143, 0.134 + 0.018 * i, 0.112, 0.0017, 0.005, 0.003);
  }
  const body = b.make(g, "body", 0, 0.966, 0);
  b = sculpt();
  b.profile(
    skin,
    [
      [-0.138, 0.021, 0.034, 0.049],
      [-0.13, 0.057, 0.064, 0.032],
      [-0.105, 0.083 * jaw, 0.091, 0.012],
      [-0.073, 0.092, 0.1, 0.009],
      [-0.043, 0.097, 0.109, 0.002],
      [-0.012, 0.104, 0.114],
      [0.024, 0.102, 0.107],
      [0.052, 0.105, 0.119],
      [0.092, 0.103, 0.115],
      [0.132, 0.074, 0.082],
      [0.149, 0.015, 0.024],
    ],
    40,
    (x, y, z, a) => [x, y, z + Math.max(0, cos(a)) * 0.008 * cos(a * 3)],
  );
  for (const sign of [-1, 1]) {
    const x = sign * 0.105;
    b.oval(skin, x, -0.008, -0.002, 0.021, 0.04, 0.022, 0.16 * sign);
    b.oval(0x8d452f, x + sign * 0.009, -0.008, 0.013, 0.009, 0.024, 0.008);
    b.oval(beard, x * 0.91, 0.021, 0.023, 0.013, 0.065, 0.028);
    b.cord(
      0x8a4736,
      [
        [sign * 0.016, -0.032, 0.124],
        [sign * 0.033, -0.046, 0.116],
        [sign * 0.045, -0.066, 0.097],
      ],
      [0.003, 0.002, 0.001],
    );
    b.oval(skin, sign * 0.014, -0.022, 0.124, 0.012, 0.008, 0.013);
    b.oval(0x4a241c, sign * 0.012, -0.027, 0.13, 0.006, 0.003, 0.006);
  }
  b.profile(
    skin,
    [
      [-0.029, 0.012, 0.012, 0.13],
      [-0.017, 0.018, 0.022, 0.128],
      [0.001, 0.014, 0.014, 0.12],
      [0.049, 0.012, 0.008, 0.108],
    ],
    16,
  );
  b.oval(beard, 0, 0.013, -0.056, 0.105, 0.111, 0.078, 0, 24);
  b.oval(beard, 0, -0.094, 0.046, 0.094, 0.064, 0.079, 0, 20);
  for (let j = 0; j < 185; j++) {
    const a = r() * 3.55 - 1.775,
      w = sin(a),
      d = cos(a),
      y = -0.096 + r() * 0.026 + Math.abs(w) * 0.045;
    b.cord(
      j % 5 ? beard : 0x72472b,
      [
        [w * 0.089, y, 0.036 + 0.086 * d],
        [w * 0.091, y - 0.038, 0.032 + 0.096 * d],
        [
          w * 0.078,
          y - 0.069 - r() * 0.029 + 0.049 * Math.abs(w),
          0.052 + 0.063 * d,
        ],
      ],
      [0.004, 0.0045, 0.00045],
      4,
    );
  }
  for (const sign of [-1, 1])
    b.cord(
      beard,
      [
        [0, -0.041, 0.125],
        [sign * 0.021, -0.045, 0.13],
        [sign * 0.041, -0.05, 0.121],
        [sign * 0.059, -0.064, 0.102],
        [sign * 0.065, -0.087, 0.095],
      ],
      [0.01, 0.015, 0.014, 0.011, 0.002],
      9,
    );
  if (t.bandit)
    b.profile(
      0x281b17,
      [
        [-0.179, 0.03, 0.036, 0.093],
        [-0.109, 0.111, 0.128, 0.012],
        [-0.012, 0.101, 0.128, 0.008],
      ],
      30,
      crease,
    );
  const crown = (x, y, z, a) => [
    x,
    y +
      Math.pow(Math.abs(sin(a)), 4) * 0.053 * (Math.abs(x) / brim) -
      (0.028 * cos(a) * Math.abs(z)) / brim,
    z,
  ];
  b.profile(
    hat,
    [
      [0.067, 0.088, 0.097],
      [0.064, brim, 0.24],
      [0.073, brim, 0.24, 0, old],
      [0.079, brim - 0.009, 0.227],
      [0.081, 0.133, 0.155],
      [0.09, 0.129, 0.145],
      [0.165, 0.115, 0.14],
      [0.195, 0.108, 0.121],
      [0.199, 0.08, 0.104],
      [0.165, 0.055, 0.082],
      [0.165, 0.001, 0.001],
    ],
    52,
    crown,
  );
  b.profile(
    0x39211a,
    [
      [0.084, 0.133, 0.15],
      [0.09, 0.134, 0.151, 0, old],
      [0.115, 0.13, 0.148],
      [0.119, 0.127, 0.145, 0, old],
    ],
    40,
  );
  for (let j = 0; j < 20; j++) {
    let a = (j * PI) / 10;
    b.oval(
      j % 4 === 0 ? gold : old,
      0.131 * sin(a),
      0.101,
      0.15 * cos(a),
      0.006,
      0.006,
      0.006,
      0,
      7,
    );
  }
  const head = b.make(body, "head", 0, 0.646, 0.006);
  b = sculpt();
  for (const i of [-1, 1]) {
    const x = i * 0.042;
    b.oval(0x592c25, x, 0, 0.103, 0.026, 0.011, 0.013);
    b.oval(0xede1c2, x, 0, 0.109, 0.021, 0.007, 0.01);
    b.oval(0x413921, x + 0.003, -0.001, 0.117, 0.008, 0.007, 0.004);
    b.oval(0x17140e, x + 0.003, -0.001, 0.12, 0.005, 0.006, 0.003);
    b.oval(0xffecb4, x + 0.001, 0.002, 0.123, 0.002, 0.002, 0.002);
  }
  b.make(head, "eyes", 0, 0.013);
  b = sculpt();
  for (const i of [-1, 1])
    b.cord(
      beard,
      [
        [i * 0.012, 0, 0.12],
        [i * 0.043, 0.009, 0.114],
        [i * 0.069, 0.01, 0.097],
        [i * 0.083, 0.004, 0.082],
      ],
      [0.006, 0.012, 0.008, 0.001],
      9,
    );
  b.make(head, "brows", 0, 0.032);
  b = sculpt();
  b.oval(0x2b110c, 0, 0, 0, 0.033, 0.008, 0.01);
  b.oval(0xad5741, 0, -0.005, 0.002, 0.024, 0.004, 0.01);
  b.make(head, "mouth", 0, -0.064, 0.123);
  for (const i of [-1, 1]) {
    b = sculpt();
    b.profile(
      0x25313a,
      [
        [-0.41, 0.069, 0.072],
        [-0.34, 0.082, 0.082],
        [-0.13, 0.098, 0.105],
        [0, 0.096, 0.097],
        [0.051, 0.064, 0.067],
      ],
      18,
      crease,
    );
    const leg = b.make(g, "thigh" + i, i * 0.104, 0.899);
    b = sculpt();
    b.profile(
      0x233039,
      [
        [-0.3, 0.067, 0.066],
        [-0.116, 0.077, 0.083],
        [0, 0.076, 0.079],
        [0.068, 0.063, 0.07],
      ],
      16,
      crease,
    );
    b.profile(
      0x482919,
      [
        [-0.431, 0.072, 0.099, 0.02],
        [-0.36, 0.074, 0.094],
        [-0.28, 0.068, 0.073],
        [-0.145, 0.092, 0.09],
        [-0.124, 0.099, 0.097, 0, old],
        [-0.115, 0.096, 0.095],
      ],
      20,
      crease,
    );
    b.oval(0x412418, 0, -0.401, 0.064, 0.085, 0.063, 0.154);
    b.oval(soot, 0, -0.448, 0.063, 0.087, 0.025, 0.157);
    b.oval(gold, 0.075 * i, -0.327, 0.014, 0.014, 0.018, 0.018);
    b.make(leg, "shin" + i, 0, -0.423);
    b = sculpt();
    b.profile(
      coat,
      [
        [-0.301, 0.071, 0.069],
        [-0.22, 0.08, 0.075],
        [-0.09, 0.086, 0.09],
        [0.008, 0.083, 0.094],
        [0.062, 0.053, 0.062],
        [0.077, 0.02, 0.021],
      ],
      20,
      crease,
    );
    const arm = b.make(body, "arm" + i, i * 0.219, 0.397);
    b = sculpt();
    b.profile(
      coat,
      [
        [-0.247, 0.059, 0.059],
        [-0.18, 0.068, 0.068],
        [-0.07, 0.077, 0.078],
        [0.025, 0.07, 0.069],
        [0.054, 0.046, 0.04],
      ],
      16,
      crease,
    );
    b.profile(
      leather,
      [
        [-0.251, 0.058, 0.06],
        [-0.23, 0.065, 0.067],
        [-0.17, 0.072, 0.074],
        [-0.161, 0.073, 0.076, 0, old],
      ],
      18,
    );
    b.oval(leather, 0, -0.284, 0, 0.051, 0.083, 0.054);
    for (let j = 0; j < 4; j++)
      b.oval(old, 0.01 * i, -0.339, (j - 1.5) * 0.023, 0.041, 0.042, 0.014);
    b.oval(old, -i * 0.034, -0.299, 0.042, 0.025, 0.056, 0.022, -i * 0.26);
    b.make(arm, "fore" + i, 0, -0.289);
    b = sculpt();
    b.profile(
      coat,
      [
        [-0.349, 0.102, 0.012, -0.06],
        [-0.31, 0.111, 0.026, -0.044],
        [-0.11, 0.115, 0.029, -0.022],
        [0, 0.1, 0.024],
      ],
      15,
      crease,
    );
    b.make(body, "tail" + i, 0.104 * i, 0.03, -0.114);
  }
  b = sculpt();
  b.profile(
    0x962717,
    [
      [-0.32, 0.012, 0.007],
      [-0.2, 0.048, 0.012],
      [-0.11, 0.036, 0.016],
      [0.01, 0.031, 0.018],
    ],
    12,
    crease,
  );
  b.make(body, "scarf", -0.105, 0.472, -0.118);
  b = sculpt();
  b.oval(leather, 0, 0, 0, 0.152, 0.161, 0.076, 0, 16);
  b.oval(old, 0, 0.055, -0.04, 0.146, 0.092, 0.051);
  b.oval(gold, 0, 0.002, -0.089, 0.021, 0.02, 0.009);
  for (let k = 0; k < 7; k++)
    b.oval(
      gold,
      (k - 3) * 0.031,
      0.131,
      -0.022,
      0.03,
      0.019 + 0.018 * r(),
      0.031,
    );
  b.make(body, "bag", 0, 0.211, -0.171);
  b = sculpt();
  b.cord(
    old,
    [
      [0, 0.24, 0],
      [0, -0.55, 0],
    ],
    0.018,
    10,
  );
  b.cord(
    steel,
    [
      [0, -0.412, -0.314],
      [0, -0.48, -0.18],
      [0, -0.496, 0],
      [0, -0.478, 0.141],
      [0, -0.43, 0.303],
    ],
    [0.008, 0.034, 0.045, 0.03, 0.004],
    9,
  );
  b.make(g.getObjectByName("fore1"), "pick", 0, -0.316, 0);
  b = sculpt();
  b.cord(
    steel,
    [
      [0, -0.32, 0],
      [0, -0.34, 0.123],
      [0, -0.64, 0.123],
    ],
    [0.022, 0.033, 0.023],
    10,
  );
  b.oval(0x8b663d, 0, -0.395, 0.123, 0.039, 0.064, 0.04);
  b.make(g.getObjectByName("fore1"), "gun");
  const chunk = new T.IcosahedronGeometry(1, 5),
    vs = chunk.attributes.position,
    cs = [];
  // Angular mineral facets, inclusions and a concave vein instead of spheres.
  for (let k = 0; k < vs.count; k++) {
    const x = vs.getX(k),
      y = vs.getY(k),
      z = vs.getZ(k),
      grain = sin(x * 17 + z * 11) * cos(y * 26 + z * 9);
    const u =
      0.95 +
      0.072 * grain +
      0.17 * sin(x * 4 + y * 4 - z * 3) +
      0.094 * Math.sin(y * 6 + z * 8);
    vs.setXYZ(k, 0.082 * x * u, 0.064 * y * u, 0.074 * z * u);
    const c = new T.Color(
      grain < -0.78
        ? 0xaf5d0f
        : grain < -0.35
          ? 0xe48b11
          : grain > 0.61
            ? 0xffdd65
            : 0xffbc24,
    );
    cs.push(c.r, c.g, c.b);
  }
  chunk.computeVertexNormals();
  chunk.setAttribute("color", new T.Float32BufferAttribute(cs, 3));
  const prize = new T.Mesh(chunk, cloth);
  prize.position.set(0.004, -0.305, 0.132);
  prize.name = "prize";
  g.getObjectByName("fore1").add(prize);
  return g;
}
export function rider(t) {
  let template = templates.get(t.id);
  if (!template) {
    template = mannequin(t);
    templates.set(t.id, template);
  }
  const group = template.clone(),
    j = {};
  group.traverse((o) => {
    if (o.name) j[o.name] = o;
  });
  let step = 0,
    coat = 0,
    velocity = 0,
    lean = 0;
  return {
    group,
    animate(p, dt, time, aim = false, portrait = false) {
      const walk = p.move || 0,
        work =
          p.focus?.startsWith("mine") && p.progress ? sin(PI * p.progress) : 0;
      const draw = aim || p.cool > 0.01;
      step += dt * (13 - (2 * (p.gold || 0)) / 180) * walk;
      lean += (walk - lean) * Math.min(1, dt * 10);
      const swing = sin(step) * lean;
      const target = -0.1 - lean * 0.39 - 0.12 * sin(time * 3.4) - 0.2 * work;
      for (let left = dt; left > 0; left -= 0.012) {
        const h = Math.min(left, 0.012);
        velocity += (54 * (target - coat) - 9 * velocity) * h;
        coat += velocity * h;
      }
      j.body.position.y =
        0.966 + Math.abs(swing) * 0.042 + 0.004 * sin(time * 2);
      j.body.rotation.set(
        0.065 * lean + 0.27 * work - (draw ? 0.06 : 0),
        swing * 0.084,
        swing * 0.04,
      );
      j.head.rotation.set(
        portrait ? 0.18 + 0.041 * sin(time * 1.37) : 0.06 + 0.26 * work,
        portrait
          ? 0.45 + 0.076 * sin(time * 0.82)
          : -0.05 * swing + 0.052 * sin(time * 1.24),
        portrait ? 0.04 * sin(time * 0.55) : 0,
      );
      j.eyes.scale.y =
        1 -
        0.96 *
          Math.max(0, 1 - Math.abs(((time + (t.seed % 7)) % 3.9) - 1.9) * 9);
      j.brows.position.y =
        0.031 +
        0.004 * cos(time * 1.4) +
        (p.hp < 45 ? -0.007 : portrait ? 0.004 : 0);
      j.mouth.scale.y = 1 + 1.2 * lean + 0.29 * sin(time * 2.3) + work;
      j.bag.visible = p.gold > 0 || p.gear === "satchel";
      j.bag.scale.setScalar(0.86 + 0.002 * (p.gold || 0));
      j.pick.visible = !!work;
      j.gun.visible = !!draw && !work && !portrait;
      j.prize.visible = portrait;
      j.scarf.rotation.x = -coat * 1.5;
      j.scarf.rotation.z = 0.21 * sin(time * 4) + 0.19 * swing;
      for (const i of [-1, 1]) {
        const right = i === 1;
        j["thigh" + i].rotation.x = -i * swing * 0.62 - (p.cart ? 1.25 : 0);
        j["shin" + i].rotation.x =
          0.06 + 0.79 * Math.max(0, cos(step) * i) * lean + (p.cart ? 1.18 : 0);
        j["arm" + i].rotation.x =
          right && portrait
            ? -0.66
            : right && work
              ? -0.35 - 1.8 * work
              : draw
                ? right
                  ? -1.3
                  : -0.98
                : i * 0.47 * swing - 0.085;
        j["arm" + i].rotation.z = i * 0.09;
        j["fore" + i].rotation.x =
          right && portrait
            ? -1.74
            : right && work
              ? -0.5 - 0.49 * work
              : draw
                ? -0.31
                : -0.25 - 0.13 * swing;
        j["tail" + i].rotation.x = -coat + 0.22 * i * swing;
      }
    },
  };
}
