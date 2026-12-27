// All dimensions in metres. Local +Z is the front, the origin is the ground contact.
export function random(seed) {
  let n = seed >>> 0;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export function roster({ seed, families, count }) {
  return {
    models: families.flatMap((family, k) =>
      Array.from({ length: count }, (_, v) => ({
        id: family + "-" + v,
        family,
        v,
        seed: seed + v * 7937 + k * 100003 + family.charCodeAt(0) * 359,
      })),
    ),
  };
}
export const timber = 0x844525,
  oak = 0xc78b51,
  pine = 0x613822,
  iron = 0x302c2b,
  steel = 0x635f58,
  brass = 0xe4a839,
  cream = 0xefd198;
const paints = [
  0x9d3d25, 0x316465, 0xb37a3c, 0x7f372d, 0x69705a, 0xede0b4, 0x45575c,
  0x9e612c,
];
export function shape({ recipe: { family: f, v, seed } }) {
  const r = random(seed),
    parts = [],
    q = v % 3,
    p = paints[(v + f.length) % 8],
    dark = 0x251e1c;
  const add = (type, color, x, y, z, w, h, d, a = 0, b = 0, c = 0, l = 0) =>
    parts.push([type, color, x, y, z, w, h, d, a, b, c, l]);
  const B = (...args) => add("box", ...args),
    C = (...args) => add("round", ...args),
    S = (...args) => add("stone", ...args),
    T = (...args) => add("cone", ...args);
  const beam = (col, x, y, z, X, Y, Z, w, l = 0) => {
    const dx = X - x,
      dy = Y - y,
      dz = Z - z;
    add(
      "beam",
      col,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      w,
      Math.hypot(dx, dy, dz),
      w,
      dx,
      dy,
      dz,
      l,
    );
  };
  const ring = (col, x, y, z, d, w = 0.04) =>
    add("ring", col, x, y, z, d, w, d);
  const wheel = (x, y, z, d) => {
    ring(iron, x, y, z, d, 0.075);
    C(oak, x, y, z, 0.22, 0.29, 0.22, Math.PI / 2);
    for (let i = 0; i < 6; i++)
      B(timber, x, y, z, 0.06, d, 0.05, 0, 0, (i * Math.PI) / 6, 1);
  };
  const a = 0.86 + r() * 0.26,
    h = 1 + v * 0.055;
  if (/^[A-Z]/.test(f)) {
    let w = (f === "Cabin" ? 4.5 : 6.2) + q * 0.95 + r() * 0.5,
      d = 5.6 + v * 0.31,
      floors = ["Hotel", "Saloon", "Bank"].includes(f) || v > 3 ? 2 : 1,
      H = floors * 3.25;
    const face = d / 2,
      trim = v % 2 ? cream : oak;
    B(p, 0, H / 2, 0, w, H, d);
    B(timber, 0, 0.11, face + 0.76, w + 0.42, 0.28, 1.95);
    B(iron, 0, H + 0.1, 0, w + 0.48, 0.21, d + 0.4);
    for (let y = 0.4; y < H; y += 0.27)
      B(timber, 0, y, face + 0.016, w, 0.03, 0.04, 0, 0, 0, 1);
    for (let n of [-1, 1]) {
      B(trim, n * (w / 2 - 0.08), H / 2, face + 0.03, 0.2, H, 0.2);
      for (let i = 0; i < 3; i++)
        B(
          trim,
          n * (w / 2 + 0.018),
          H / 2,
          (d * (i - 1)) / 2,
          0.1,
          H,
          0.14,
          0,
          0,
          0,
          1,
        );
    }
    for (let j = 0; j < floors; j++)
      for (let i = -1; i <= 1; i++) {
        const x = i * w * 0.31,
          y = j * 3.25 + 1.58,
          z = face + 0.09,
          door = !i && !j;
        B(trim, x, y, z, 1.52, door ? 2.64 : 1.65, 0.12);
        B(door ? pine : 0x20333a, x, y, z + 0.08, 1.3, door ? 2.5 : 1.42, 0.08);
        B(trim, x, y, z + 0.15, 0.055, door ? 2.45 : 1.43, 0.06, 0, 0, 0, 1);
        B(trim, x, y + 0.12, z + 0.15, 1.32, 0.06, 0.06, 0, 0, 0, 1);
        B(trim, x, y - 0.85, z + 0.1, 1.69, 0.11, 0.23, 0, 0, 0, 1);
        if (!door)
          B(
            0xf9b35e,
            x - 0.32,
            y + 0.42,
            z + 0.13,
            0.54,
            0.46,
            0.025,
            0,
            0,
            0,
            1,
          );
      }
    for (let n = 0; n < 4; n++) {
      let x = (n / 3 - 0.5) * (w - 0.3);
      B(pine, x, 1.55, face + 1.45, 0.16, 2.93, 0.16);
      beam(oak, x, 2.15, face + 1.45, x, 2.83, face + 0.78, 0.11, 1);
    }
    B(pine, 0, 3.02, face + 0.88, w + 0.65, 0.19, 2.04, 0.13);
    B(trim, 0, 2.87, face + 1.88, w + 0.6, 0.18, 0.1);
    B(p, 0, H + 0.56, face, w, 1.34, 0.28);
    B(trim, 0, H + 1.2, face, w + 0.28, 0.19, 0.45);
    B(trim, 0, H - 0.06, face, w + 0.25, 0.14, 0.4);
    if (q !== 1) B(trim, 0, H + 1.45, face, w * 0.56, 0.48, 0.28);
    if (v % 2 || f === "Smithy")
      B(0x83412d, w * 0.32, H - 0.3, -1, 0.61, 3, 0.55);
    if (floors === 2) {
      B(trim, 0, 4.06, face + 1.57, w, 0.1, 0.1);
      for (let x = -w / 2; x < w / 2; x += 0.36)
        B(trim, x, 3.57, face + 1.57, 0.07, 0.94, 0.07, 0, 0, 0, 1);
    }
  } else if (
    ["locomotive", "boxcar", "tender", "coach", "ore cart", "wagon"].includes(f)
  ) {
    let train = ["locomotive", "boxcar", "tender"].includes(f),
      engine = f === "locomotive",
      cart = f === "ore cart",
      L = cart ? 1.9 : train ? 7 + v * 0.18 : 3.25 + 0.14 * v,
      W = train ? 2.6 : 1.65,
      Y = train ? 1 : 0.76;
    B(pine, 0, Y, 0, L, 0.34, W);
    for (let sign of [-1, 1]) {
      let n = train ? 4 : 2;
      for (let k = 0; k < n; k++)
        wheel(
          (k / (n - 1) - 0.5) * L * 0.69,
          Y * 0.51,
          sign * (W / 2 + 0.03),
          Y,
        );
      if (train) B(steel, 0, 0.48, sign * (W / 2 + 0.15), L * 0.78, 0.14, 0.08);
    }
    if (engine) {
      C(iron, -0.67, 2.14, 0, 1.95, L * 0.67, 1.95, 0, 0, Math.PI / 2);
      for (let i = 0; i < 5; i++)
        C(
          i === 0 ? brass : steel,
          -L * 0.421 + i * L * 0.132,
          2.14,
          0,
          2.04,
          0.11,
          2.04,
          0,
          0,
          Math.PI / 2,
        );
      C(iron, -L * 0.31, 3.23, 0, 0.56, 1.96, 0.56);
      C(steel, -L * 0.31, 4.03, 0, 0.89, 0.36, 0.89);
      C(brass, -0.55, 3.02, 0, 0.72, 0.8, 0.72);
      B(p, L * 0.31, 2.31, 0, 2.32, 2.5, 2.49);
      B(iron, L * 0.31, 3.68, 0, 2.87, 0.18, 2.89);
      for (let s of [-1, 1]) B(dark, L * 0.31, 2.77, s * 1.25, 1.5, 0.87, 0.06);
      C(brass, -L * 0.435, 2.14, 0, 0.88, 0.3, 0.88, 0, 0, Math.PI / 2);
      for (let i = -4; i <= 4; i++)
        beam(iron, -L / 2, 1, i * 0.29, -L / 2 - 0.71, 0.28, i * 0.22, 0.105);
    } else {
      let roof = f === "coach" || f === "boxcar",
        H = roof ? (train ? 2.78 : 1.85) : 0.86 + q * 0.13;
      B(f === "tender" ? iron : p, 0, Y + H / 2, 0, L * 0.96, H, W * 0.94);
      if (roof) B(iron, 0, Y + H, 0, L + 0.2, 0.18, W + 0.17);
      for (let s of [-1, 1]) {
        for (let k = -2; k <= 2; k++)
          B(pine, k * L * 0.225, Y + H / 2, s * W * 0.48, 0.11, H, 0.13);
        beam(
          oak,
          -L * 0.45,
          Y,
          s * W * 0.5,
          L * 0.45,
          Y + H,
          s * W * 0.5,
          0.096,
          1,
        );
        if (roof)
          B(dark, 0, Y + H * 0.58, s * W * 0.5, L * 0.32, H * 0.7, 0.05);
      }
      if (f === "wagon")
        for (let i = -1; i <= 1; i++)
          add(
            "hoop",
            cream,
            i * L * 0.39,
            Y + H,
            0,
            W,
            0.09,
            W,
            0,
            Math.PI / 2,
          );
      if (cart || f === "tender")
        for (let k = 0; k < 10; k++)
          S(
            cart ? brass : iron,
            (r() - 0.5) * L * 0.81,
            Y + H,
            (r() - 0.5) * W * 0.69,
            0.46,
            0.52,
            0.52,
          );
    }
  } else if (
    [
      "derrick",
      "water tower",
      "headframe",
      "wind pump",
      "mill",
      "gantry",
      "trestle",
      "bridge",
      "portal",
      "telegraph",
    ].includes(f)
  ) {
    let isBridge = ["bridge", "trestle"].includes(f),
      isGate = f === "portal" || f === "gantry",
      wind = f === "wind pump" || f === "mill";
    let H = (isGate ? 4 : isBridge ? 2.5 : 7) * h,
      w = (isGate ? 4 : isBridge ? 7 : 3.1) * a,
      D = isGate ? 2.15 : 3.05,
      slope = wind || f === "derrick" ? 0.32 : 1;
    if (f === "telegraph") {
      C(pine, 0, H / 2, 0, 0.22, H, 0.22);
      for (let j = 0; j <= q; j++) {
        B(oak, 0, H - j * 0.59, 0, 3, 0.15, 0.17);
        for (let x of [-1.3, -0.84, 0.84, 1.3])
          C(steel, x, H + 0.16 - j * 0.59, 0, 0.13, 0.24, 0.13);
      }
    } else {
      for (let i of [-1, 1])
        for (let j of [-1, 1]) {
          let x = (i * w) / 2,
            z = (j * D) / 2;
          beam(pine, x, 0, z, x * slope, H, z * slope, 0.29);
          beam(timber, x, 0, z, x * slope, H, -z * slope, 0.15);
          if (!isGate) beam(oak, x, 0, z, -x * slope, H, z * slope, 0.15);
          B(timber, 0, H, z * slope, w * slope + 0.58, 0.31, 0.34);
        }
      B(timber, 0, H + 0.18, 0, w * slope + 0.46, 0.22, D * slope + 0.66);
      if (isBridge)
        for (let i = 0; i < 16; i++)
          B(
            oak,
            ((i - 7.5) * w) / 16,
            H + 0.33,
            0,
            w / 17,
            0.1,
            D + 0.77,
            0,
            0,
            0,
            1,
          );
      if (f === "water tower") {
        C(timber, 0, H + 2, 0, 4, 3.75, 4);
        T(iron, 0, H + 4.38, 0, 4.65, 1.13, 4.65);
        for (let j = 0; j < 4; j++)
          C(iron, 0, H + 0.56 + j, 0, 4.09, 0.115, 4.09);
      }
      if (wind) {
        let n = (f === "mill" ? 4 : 10) + q;
        ring(iron, 0, H, 1.94, 3.6);
        for (let k = 0; k < n; k++) {
          let t = (k * Math.PI * 2) / n;
          B(
            k % 2 ? cream : p,
            Math.sin(t) * 1.22,
            H + Math.cos(t) * 1.22,
            1.99,
            0.38,
            1.69,
            0.12,
            0,
            0,
            -t,
          );
        }
        C(iron, 0, H, 2, 0.45, 0.55, 0.45, Math.PI / 2);
      }
      if (isGate) {
        B(pine, 0, H - 0.36, 1.09, w, 0.55, 0.25);
        if (f === "portal") B(dark, 0, H / 2, -1.04, w, H, 0.4);
      }
      if (f === "headframe" || f === "derrick") {
        wheel(0, H + 0.72, 0, 1.5);
        C(iron, 0, H / 2, 0.4, 0.09, H, 0.09);
      }
    }
  } else if (
    [
      "boulder",
      "shale",
      "mesa",
      "spire",
      "gold",
      "gravel",
      "sandstone",
    ].includes(f)
  ) {
    let tall = ["mesa", "spire"].includes(f),
      W = tall
        ? f === "spire"
          ? 6
          : 21
        : f === "gravel"
          ? 0.42
          : f === "gold"
            ? 1.3
            : 2.45;
    let H = tall
      ? 24
      : f === "shale"
        ? 0.53
        : f === "gravel"
          ? 0.21
          : f === "gold"
            ? 0.95
            : 1.8;
    for (let i = 0; i < (tall ? 8 : 4 + q); i++) {
      let k = i ? 0.32 + 0.55 * r() : 1;
      S(
        [0x9f5435, 0xb0613c, 0x7f4232, 0xcb7544, 0xac6846][i % 5],
        i ? (r() - 0.5) * W : 0,
        H * 0.26 * k,
        i ? (r() - 0.5) * W : 0,
        W * a * k,
        H * h * k,
        W * k * (0.6 + r() * 0.47),
        0.24 * r(),
        r() * 3,
        0.19 * r(),
        i > 3 ? 1 : 0,
      );
    }
    if (f === "gold")
      for (let i = 0; i < 12; i++) {
        let t = i * 2.4;
        S(
          i % 2 ? 0xffca47 : 0xffe792,
          Math.sin(t) * 0.52,
          0.61 + r() * 0.34,
          Math.cos(t) * 0.56,
          0.23,
          0.46,
          0.24,
          0.4,
          t,
          0.31,
        );
      }
  } else if (f === "saguaro") {
    C(0x486445, 0, 1.6 * h, 0, 0.42, 3.2 * h, 0.42);
    S(0x688455, 0, 3.2 * h, 0, 0.43, 0.4, 0.43);
    for (let k = 0; k < 2 + q; k++) {
      let t = k * 2.9 + 0.3,
        x = Math.cos(t) * (0.55 + r() * 0.4),
        z = Math.sin(t) * 0.63,
        y = (0.91 + 0.47 * k) * h;
      beam(0x39553f, 0, y, 0, x, y + 0.23, z, 0.26);
      C(0x53744a, x, y + 0.84, z, 0.29, 1.28, 0.29);
      S(0x6c874d, x, y + 1.47, z, 0.29, 0.32, 0.29);
    }
  } else if (["pine", "cottonwood", "deadwood", "juniper"].includes(f)) {
    const H = (f === "juniper" ? 2 : 5.5) * h;
    C(pine, 0, H * 0.32, 0, 0.38, H * 0.69, 0.39);
    for (let j = 0; j < 7 + q; j++) {
      let t = j * 2.4,
        x = Math.cos(t) * H * 0.31 * r(),
        z = Math.sin(t) * H * 0.31 * r(),
        y = H * (0.53 + 0.42 * r());
      if (f === "pine") {
        T(
          j % 2 ? 0x213f37 : 0x314938,
          0,
          H * (0.39 + j * 0.076),
          0,
          H * (0.66 - j * 0.05),
          H * 0.36,
          H * (0.63 - j * 0.05),
          0,
          t,
          0,
        );
        continue;
      }
      beam(pine, 0, H * 0.32, 0, x, y, z, 0.14);
      if (f !== "deadwood")
        S(
          [0x575e32, 0x858343, 0x465039, 0x8e8535][j % 4],
          x,
          y,
          z,
          H * 0.41,
          H * 0.39,
          H * 0.46,
          0.12,
          t,
          0.24,
          j >= 5 ? 1 : 0,
        );
      else beam(timber, x, y, z, x + 0.46, y + 0.89, z - 0.28, 0.064, 1);
    }
  } else if (["grass", "sage", "yucca", "prickly pear"].includes(f)) {
    for (let i = 0; i < 7 + q; i++) {
      let t = i * 2.41,
        x = Math.sin(t) * r() * 0.36,
        z = Math.cos(t) * r() * 0.36,
        H = (0.25 + r() * 0.44) * h;
      if (f === "sage" || f === "prickly pear")
        S(
          f === "sage" ? 0x848051 : 0x547451,
          x,
          H * 0.49,
          z,
          0.35,
          H,
          0.16,
          0.27,
          t,
          x,
          i > 4 ? 1 : 0,
        );
      else
        T(
          f === "grass" ? 0xbd8c43 : 0x7f813c,
          x,
          H * 0.34,
          z,
          0.1,
          H,
          0.13,
          Math.cos(t) * 0.78,
          t,
          Math.sin(t) * 0.88,
          i > 3 ? 1 : 0,
        );
    }
  } else if (f === "bandit" || f === "ranger") {
    const cloth = f === "bandit" ? 0x69251f : p;
    if (f === "bandit") B(0x812c26, 0, 1.57, 0.17, 0.34, 0.15, 0.09);
    else C(brass, -0.15, 1.31, 0.165, 0.1, 0.055, 0.1, Math.PI / 2);
    S(cloth, 0, 1.18, 0, 0.61, 0.87, 0.4);
    B(pine, 0, 0.89, 0, 0.52, 0.14, 0.39);
    B(brass, 0, 0.9, 0.2, 0.14, 0.09, 0.039);
    S(pine, 0, 1.68, -0.072, 0.407, 0.37, 0.38);
    for (const side of [-1, 1]) {
      S(cloth, side * 0.216, 1.366, 0.023, 0.266, 0.274, 0.335);
      beam(oak, side * 0.16, 1.405, -0.15, side * 0.16, 1.04, -0.22, 0.052);
      B(pine, side * 0.229, 0.85, 0, 0.112, 0.287, 0.179, 0, 0, side * 0.13);
      B(brass, side * 0.228, 0.947, -0.081, 0.082, 0.043, 0.029);
      B(timber, side * 0.126, 1.105, -0.332, 0.047, 0.303, 0.025);
      B(brass, side * 0.126, 1.158, -0.357, 0.064, 0.062, 0.025);
    }
    C(cream, 0, 1.28, -0.281, 0.136, 0.48, 0.147, 0, 0, Math.PI / 2);
    T(0x952415, -0.132, 1.363, -0.227, 0.133, 0.318, 0.1, 0.16, 0, -0.45);
    S(0xbe7954, 0, 1.64, 0, 0.38, 0.48, 0.39);
    C(
      f === "bandit" ? iron : pine,
      0,
      1.81,
      0,
      0.79,
      0.063,
      0.71,
      0,
      0,
      (v - 2) * 0.026,
    );
    C(f === "bandit" ? iron : oak, 0, 1.91, 0, 0.44, 0.21, 0.44);
    C(pine, 0, 1.86, 0, 0.457, 0.059, 0.457);
    C(0xa42e1a, 0, 1.5, 0, 0.46, 0.14, 0.47);
    for (let i of [-1, 1]) {
      beam(cloth, i * 0.24, 1.39, 0, i * 0.31, 1.13, 0.23, 0.19);
      beam(timber, i * 0.31, 1.13, 0.23, 0.13 + i * 0.09, 1.26, 0.55, 0.135);
      S(0xb97653, 0.13 + i * 0.09, 1.27, 0.55, 0.15, 0.16, 0.17);
      B(iron, i * 0.075, 1.67, 0.183, 0.045, 0.038, 0.045);
    }
    B(iron, 0.19, 1.34, 0.72, 0.102, 0.13, 0.47);
    B(oak, 0.19, 1.26, 0.57, 0.1, 0.21, 0.12);
    B(pine, 0, 1.14, -0.21, 0.44, 0.39, 0.21);
    B(oak, 0, 1.2, -0.329, 0.42, 0.06, 0.03);
  } else if (["carbine", "revolver", "pick"].includes(f)) {
    let L = f === "carbine" ? 1.22 : 0.44;
    if (f === "pick") {
      C(oak, 0, h * 0.5, 0, 0.075, h, 0.075);
      for (let s of [-1, 1]) beam(steel, 0, h, 0, 0.44 * s, h - 0.16, 0, 0.071);
    } else {
      C(iron, 0, 0.2, 0, 0.073, L * a, 0.073, Math.PI / 2);
      B(pine, 0, 0.12, -L * 0.32, 0.09, 0.23, 0.13, -0.31);
      C(brass, 0, 0.18, -0.08, 0.14, 0.16, 0.14, Math.PI / 2);
      if (f === "carbine") B(oak, 0, 0.13, -0.49, 0.11, 0.19, 0.55);
    }
  } else if (["barrel", "keg", "sack", "lantern", "pump"].includes(f)) {
    let W = (f === "barrel" ? 0.76 : f === "lantern" ? 0.24 : 0.56) * a,
      H = (f === "lantern" ? 0.42 : f === "keg" ? 0.62 : 1) * h;
    C(
      f === "lantern" ? 0xffb942 : f === "sack" ? cream : timber,
      0,
      H / 2,
      0,
      W,
      H,
      W,
    );
    for (let j of [0.09, 0.83])
      C(iron, 0, H * j, 0, W + 0.039, 0.076, W + 0.039);
    C(f === "pump" ? steel : oak, 0, H, 0, W * 0.82, 0.08, W * 0.82);
    if (f === "pump") beam(iron, 0, H, 0, 0.5, H + 0.3, 0, 0.08);
    if (f === "lantern") ring(iron, 0, H + 0.13, 0, 0.24, 0.024);
    if (f === "sack") S(cream, 0, H + 0.09, 0, 0.31, 0.22, 0.29);
    if (f === "keg") C(brass, 0, H / 2, W / 2, 0.087, 0.13, 0.087, Math.PI / 2);
  } else if (["fence", "sign", "hitch", "ladder", "barricade"].includes(f)) {
    const W = (f === "ladder" ? 0.59 : 2.49) * a,
      H = (f === "ladder" ? 3 : f === "sign" ? 2.4 : 1.14) * h;
    for (let j of [-1, 1]) B(pine, j * W * 0.48, H / 2, 0, 0.13, H, 0.15);
    let n = f === "ladder" ? 9 + q : f === "hitch" || f === "sign" ? 1 : 3;
    for (let i = 0; i < n; i++)
      B(
        f === "sign" ? p : oak,
        0,
        (H * (i + 1)) / (n + 0.25),
        0.04,
        W + 0.21,
        f === "sign" ? 0.68 : 0.12,
        0.14,
      );
    if (f === "barricade") beam(timber, -W / 2, 0, 0.19, W / 2, H, 0.19, 0.1);
  } else if (f === "wheel") wheel(0, h / 2, 0, h);
  else if (f === "tent") {
    for (let j of [-1, 1])
      B(cream, j * 0.78, 1 * h, 0, 0.09, 2.64 * h, 3.75, 0, 0, j * 0.66);
    B(pine, 0, 2 * h, 0, 0.13, 0.12, 4);
  } else if (f === "campfire") {
    for (let j = 0; j < 9; j++)
      S(
        steel,
        Math.sin(j * 0.7) * 0.58,
        0.11,
        Math.cos(j * 0.7) * 0.58,
        0.32,
        0.28,
        0.26,
        0,
        j,
        0.23,
      );
    for (let j = 0; j < 5; j++)
      T(
        j % 2 ? 0xffb32d : 0xee5512,
        (r() - 0.5) * 0.48,
        0.36,
        (r() - 0.5) * 0.46,
        0.37,
        h * r() + 0.23,
        0.39,
      );
  } else {
    let W = (f === "satchel" ? 0.43 : f === "crate" ? 0.97 : 1.67) * a,
      H =
        (f === "bench"
          ? 0.47
          : f === "satchel"
            ? 0.32
            : f === "supply rack"
              ? 1.8
              : 0.84) * h,
      D = f === "satchel" ? 0.23 : f === "bench" ? 0.53 : 0.88;
    if (["table", "bench", "supply rack"].includes(f)) {
      for (let i of [-1, 1])
        for (let j of [-1, 1])
          B(timber, i * (W / 2 - 0.1), H / 2, j * (D / 2 - 0.1), 0.1, H, 0.1);
      for (let i = 0; i < (f === "supply rack" ? 4 : 1); i++)
        B(oak, 0, H - i * 0.45, 0, W, 0.1, D);
      if (f === "bench") B(pine, 0, H + 0.23, -D / 2, W, 0.38, 0.08);
    } else {
      B(f === "trunk" ? p : timber, 0, H / 2, 0, W, H, D);
      for (let i of [-1, 1]) {
        B(
          f === "chest" ? brass : oak,
          i * W * 0.38,
          H / 2,
          0,
          0.075,
          H + 0.05,
          D + 0.04,
        );
        if (f === "crate")
          beam(
            oak,
            -W * 0.44,
            0.08,
            i * D * 0.52,
            W * 0.44,
            H - 0.08,
            i * D * 0.52,
            0.093,
          );
      }
      if (f === "trough") B(0x39545b, 0, H + 0.02, 0, W * 0.69, 0.04, D * 0.81);
      else B(brass, 0, H * 0.72, D / 2, 0.12, 0.14, 0.064);
    }
  }
  return { parts };
}
export function finish({ parts, recipe }) {
  return { model: { ...recipe, parts, lod: parts.filter((x) => !x[11]) } };
}
