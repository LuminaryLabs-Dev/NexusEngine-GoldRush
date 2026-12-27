import { random } from "./models.js";
const { sin, cos, abs, hypot, max, min } = Math;
export const clamp = (n, a, b) => max(a, min(n, b));
export const towns = [
  [0, 0, "Mercy Crossing"],
  [-95, -96, "Coyote Hollow"],
  [113, -67, "Dry Wells"],
  [68, 112, "Elk Ridge"],
  [-111, 82, "Ash Creek"],
];
export const mines = [
  [0, -11],
  [36, -44],
  [-45, -30],
  [-69, -66],
  [89, -38],
  [52, 75],
  [-78, 59],
  [12, 60],
  [29, -108],
  [-139, 1],
  [125, 20],
  [-58, 142],
];
export function ground(x, z) {
  let t = min(...towns.map(([a, b]) => hypot(x - a, z - b)));
  let w = clamp(min(t - 24, abs(x + 7) - 5) / 25, 0, 1);
  return (
    w *
    w *
    (3 - 2 * w) *
    (1.2 +
      1.6 * sin(0.07 * x) * cos(z * 0.095) +
      1.3 * sin(z * 0.071) +
      0.45 * cos(x * 0.21 + z * 0.16) +
      0.13 * sin(z * 0.57) * sin(x * 0.46) +
      max(0, hypot(x, z) - 160) *
        (0.16 + 0.075 * sin(x * 0.033) * cos(z * 0.08)))
  );
}
export function layout({ seed }) {
  const r = random(seed),
    props = [],
    blocks = [],
    veins = [],
    banks = [],
    supplies = [];
  const put = (f, v, x, z, yaw = 0, s = 1, box = null, y = ground(x, z)) => {
    const id = f + "-" + v;
    props.push({ id, x, z, yaw, s, y });
    if (box) blocks.push({ x, z, w: box[0] / 2, d: box[1] / 2 });
  };
  let streets = [
    "Station",
    "Saloon",
    "Bank",
    "Hotel",
    "Sheriff",
    "Gunsmith",
    "Grocery",
    "Stable",
    "Post Office",
    "Smithy",
    "Undertaker",
    "Trading Post",
    "Mercantile",
    "Livery",
    "Cabin",
    "Assay Office",
  ];
  for (let [j, [a, b, label]] of towns.entries()) {
    for (let side of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        let x = a + side * (side < 0 && !j ? 16 : 12),
          z = b + i * 11,
          ang = (-side * Math.PI) / 2;
        const name =
          !j && i === 0 && side < 0
            ? "Station"
            : streets[(10 * j + (side > 0 ? 5 : 0) + i + 2) % 16];
        put(
          name,
          (j + i + 7) % 6,
          x,
          z,
          ang,
          1,
          [7.1, 6.8 + ((j + i + 7) % 3)],
          0,
        );
        put(
          i % 2 ? "barrel" : "hitch",
          (i + 3 + j) % 8,
          x - side * 5.8,
          z + 2.8,
          ang,
          0.93,
        );
        if (i % 2)
          put(
            "lantern",
            j,
            x - side * 5.8,
            z + 2.8,
            ang,
            1,
            null,
            1 + ((i + 3 + j) % 8) * 0.055,
          );
      }
    banks.push({ x: a + 4, z: b + 2, label });
    put("wagon", j, a + 4, b + 2, 0, 1, [3.4, 1.78]);
    put("water tower", j, a - 22, b + 12);
    put("wind pump", j, a + 21, b - 14);
    put("coach", j, a + 4, b - 18, 0.2, 1, [3.5, 1.8]);
    for (let i of [-1, 1]) {
      let x = a - 2,
        z = b + 16 * i;
      supplies.push({ x, z });
      put("fence", j, a + 4, b + 11 * i, 0, 1, [2.5, 0.28]);
    }
  }
  for (let [j, [x, z]] of mines.entries()) {
    veins.push({ x, z, value: 12 + (j % 4) * 7 });
    if (!j) {
      put("portal", 0, 0, -21, 0, 1, [5, 2]);
      put("headframe", 2, 4.8, -23);
      put("ore cart", 2, -3.65, -18.6, 0.12, 1, [2, 1.4]);
      continue;
    }
    for (let k of [-1, 1])
      veins.push({ x: x + 3.4 * k, z: z + k * 2, value: 21 + j });
    put("portal", j % 6, x, z - 6, 0, 1, [5, 2]);
    put("headframe", j % 6, x + 5, z - 6);
    put("ore cart", j % 6, x - 4, z - 3, 0.15, 1, [2, 1.6]);
    put("spire", j % 10, x + 1, z - 10, 0, 1.22, [6, 5]);
    put("crate", j % 8, x + 4, z - 0.9, 0.2, 1, [1, 1]);
    put("ladder", j % 8, x + 5, z - 4);
  }
  // All five arrival groups get a five-strike placer claim on their main street.
  for (const [x, z] of towns.slice(1))
    veins.push({ x, z: z - 11, value: 12, placer: true });
  for (let k = 0; k < 10; k++) {
    let t = k * 2.4,
      x = sin(t) * 148,
      z = cos(t) * 148;
    put("tent", k % 8, x, z, 0, 1, [3, 3]);
    put("campfire", k % 8, x + 2, z + 4);
    put("table", k % 8, x + 5, z + 2);
    put("bench", k % 8, x + 5, z + 3);
    put("supply rack", k % 8, x - 4, z - 1);
    put("derrick", k % 6, x - 9, z - 10);
    supplies.push({ x: x - 2, z: z + 3 });
  }
  for (let i = -12; i <= 12; i++) put("telegraph", (i + 12) % 6, -9.75, i * 16);
  for (let j = 0; j < 115; j++) {
    let t = j * 2.4,
      d = 210 + r() * 112,
      x = sin(t) * d,
      z = cos(t) * d;
    if (abs(x + 7) > 14)
      put(j % 4 ? "mesa" : "spire", j % 10, x, z, t, 1 + r() * 2.45);
  }
  for (let j = 0; j < 4100; j++) {
    const x = r() * 384 - 192,
      z = r() * 384 - 192;
    if (
      abs(x + 7) < 3 ||
      towns.some(([a, b]) => abs(x - a) < 22 && abs(z - b) < 27) ||
      mines.some(([a, b]) => hypot(a - x, b - z) < 12)
    )
      continue;
    let f = [
      "sage",
      "grass",
      "yucca",
      "grass",
      "prickly pear",
      "juniper",
      "saguaro",
      "grass",
      "deadwood",
      "shale",
      "boulder",
      "sandstone",
      "gravel",
      "sage",
      "cottonwood",
      "pine",
    ][j % 16];
    let s = 0.54 + r() * 0.84;
    put(
      f,
      j % 10,
      x,
      z,
      r() * 6.28,
      s,
      ["boulder", "sandstone"].includes(f) ? [1.8 * s, 1.8 * s] : null,
    );
  }
  for (const [j, [x, z]] of towns.entries()) {
    for (let k = 0; k < 48; k++) {
      const side = k % 2 ? 1 : -1,
        offset = side < 0 && !j ? 4.72 : 5.47;
      put(
        k % 8 === 0 ? "yucca" : k % 3 ? "grass" : "gravel",
        k % 10,
        x + side * (offset + r() * 0.56),
        z + r() * 50 - 25,
        r() * 6,
        0.31 + r() * 0.54,
      );
    }
    put("saguaro", j, x + 5.7, z - 23.7, 1, 0.86);
    put("saguaro", j + 2, x - 4.65, z - 26, 0.2, 1.23);
    put("keg", j, x + 6.5, z - 6);
    put("trough", j, x + 6.25, z + 6, Math.PI / 2);
    put("wheel", j, x + 6.47, z + 4, Math.PI / 2);
  }
  return { props, blocks, banks, veins, supplies };
}
