import { patina } from "./light.js";
import * as T from "three";
import { random } from "../kits/frontier/models.js";
import { ground, towns } from "../kits/frontier/valley.js";
const cheap = {
  stone: new T.IcosahedronGeometry(0.5),
  round: new T.CylinderGeometry(0.5, 0.5, 1, 6),
};
const base = {
  box: new T.BoxGeometry(),
  beam: new T.BoxGeometry(),
  round: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new T.ConeGeometry(0.5, 1, 7),
  stone: new T.IcosahedronGeometry(0.5, 1),
};
const up = new T.Vector3(0, 1, 0);
export function meshData(parts, low = false) {
  const pos = [],
    colors = [],
    normal = [],
    matrix = new T.Matrix4(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    c = new T.Color(),
    n = new T.Matrix3();
  for (const [type, color, x, y, z, w, h, d, a, b, t] of parts) {
    let g = (low && cheap[type]) || base[type];
    if (!g)
      g = new T.TorusGeometry(
        w / 2,
        h / 2,
        5,
        low ? 10 : 20,
        type === "hoop" ? Math.PI : Math.PI * 2,
      );
    if (type === "beam") q.setFromUnitVectors(up, v.set(a, b, t).normalize());
    else q.setFromEuler(new T.Euler(a, b, t));
    matrix.compose(
      new T.Vector3(x, y, z),
      q,
      base[type] ? new T.Vector3(w, h, d) : new T.Vector3(1, 1, 1),
    );
    n.getNormalMatrix(matrix);
    c.setHex(color);
    let m = g.index?.count || g.attributes.position.count;
    for (let i = 0; i < m; i++) {
      const idx = g.index ? g.index.array[i] : i;
      v.fromBufferAttribute(g.attributes.position, idx).applyMatrix4(matrix);
      pos.push(v.x, v.y, v.z);
      const ao = 0.78 + 0.22 * Math.min(1, Math.max(0, v.y * 1.9));
      v.fromBufferAttribute(g.attributes.normal, idx)
        .applyMatrix3(n)
        .normalize();
      normal.push(v.x, v.y, v.z);
      colors.push(c.r * ao, c.g * ao, c.b * ao);
    }
  }
  const g = new T.BufferGeometry();
  for (let [name, values] of Object.entries({
    position: pos,
    color: colors,
    normal,
  }))
    g.setAttribute(name, new T.Float32BufferAttribute(values, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
export function surface(kind = "wood") {
  return patina(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: kind === "rock" ? 0.68 : 0.84,
    }),
    kind,
  );
}
export function landscape(scene) {
  const rand = random(741),
    g = new T.PlaneGeometry(680, 680, 136, 136);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position,
    c = new T.Color(),
    colors = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i);
    let road =
      towns.some(([u, v]) => Math.abs(x - u) < 5 && Math.abs(z - v) < 34) ||
      Math.abs(x + 7) < 2.7;
    let y = ground(x, z);
    p.setY(i, y - 0.045);
    c.setHex(road ? 0xb5845d : 0xa5603f).multiplyScalar(
      0.85 +
        rand() * 0.13 +
        Math.sin(x * 0.2 + Math.cos(z * 0.11) * 3) * 0.085 +
        Math.sin(z * 0.23) * 0.09,
    );
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    let n = 159 + 96 * rand();
    if (rand() < 0.03) n *= 0.56;
    pixels.set([n, n, n, 255], i);
  }
  const tex = new T.DataTexture(pixels, 256, 256);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(108, 108);
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  let land = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      roughness: 1,
      bumpMap: tex,
      bumpScale: 0.08,
    }),
  );
  patina(land.material, "ground");
  land.receiveShadow = true;
  scene.add(land);
  // Reuse the original heights and normals. Only the visible sectors enter
  // the element buffer, so hills have identical silhouettes across boundaries.
  const sectors = [],
    index = g.index,
    original = index.array.slice();
  index.setUsage(T.DynamicDrawUsage);
  for (let j = 0; j < 136; j += 17)
    for (let i = 0; i < 136; i += 17) {
      const bounds = new T.Box3(),
        data = new Uint16Array(17 * 17 * 6);
      for (let dz = 0; dz < 17; dz++) {
        const off = ((j + dz) * 136 + i) * 6;
        data.set(original.subarray(off, off + 17 * 6), dz * 17 * 6);
      }
      const v = new T.Vector3();
      for (const vertex of data)
        bounds.expandByPoint(v.fromBufferAttribute(p, vertex));
      sectors.push({ data, bounds: bounds.expandByScalar(3), visible: null });
    }
  const frustum = new T.Frustum(),
    clip = new T.Matrix4();
  function groundView(camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    let changed = false;
    for (const sector of sectors) {
      const visible = frustum.intersectsBox(sector.bounds);
      if (visible !== sector.visible) changed = true;
      sector.visible = visible;
    }
    if (!changed) return;
    let n = 0;
    for (const { visible, data } of sectors)
      if (visible) {
        index.array.set(data, n);
        n += data.length;
      }
    g.setDrawRange(0, n);
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
  }

  // Layered sedimentary ridges stay visible past the playable region.
  for (let j = 0; j < 3; j++) {
    let geo = new T.BufferGeometry(),
      positions = [],
      indices = [],
      tint = [];
    for (let i = 0; i <= 260; i++) {
      const a = (i * Math.PI) / 130,
        D = 292 + j * 52,
        h =
          24 +
          j * 15 +
          11 * Math.sin(9 * a + j) +
          6 * Math.sin(29 * a) +
          rand() * 9;
      for (let k = 0; k < 4; k++) {
        let y = [-5, h * 0.58, h * 0.81, h][k],
          d = D + k * 17;
        positions.push(d * Math.sin(a), y, d * Math.cos(a));
        let tone = [0.64, 0.83, 0.72, 1][k];
        tint.push(0.4 * tone, 0.166 * tone, 0.105 * tone);
        if (i && k) {
          let q = i * 4 + k;
          indices.push(q, q - 1, q - 4, q - 4, q - 1, q - 5);
        }
      }
    }
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    scene.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
  }
  const rails = [];
  for (let i = -1; i <= 1; i += 2) {
    rails.push([
      "box",
      0x594940,
      -7 + i * 0.85,
      0.075,
      0,
      0.13,
      0.19,
      440,
      0,
      0,
      0,
    ]);
    rails.push([
      "box",
      0x989287,
      -7 + i * 0.85,
      0.17,
      0,
      0.175,
      0.045,
      440,
      0,
      0,
      0,
    ]);
  }
  for (let i = -264; i <= 264; i++)
    rails.push([
      "box",
      0x5b3925,
      -7,
      0.004,
      i * 0.83,
      2.91,
      0.118,
      0.24,
      0,
      rand() * 0.06,
      0,
    ]);
  const track = new T.Mesh(meshData(rails), surface());
  track.receiveShadow = true;
  scene.add(track);
  return groundView;
}
export function heavens(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(670, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: { value: 0 }, storm: { value: 0 } },
      vertexShader: `varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;uniform float time,storm;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
     vec3 d=normalize(v);float y=max(d.y,0.);
     float s=max(0.,dot(d,normalize(vec3(.24,.21,-1.))));
     vec3 col=mix(vec3(1.,.62,.33),vec3(.15,.42,.55),smoothstep(.025,.53,y));
     col=mix(col,vec3(.043,.18,.32),smoothstep(.46,1.,y));
     vec2 p=d.xz/(.08+y)*vec2(1.,3.8)+time*.008;
     float n=.53*noise(p)+.27*noise(p*2.14)+.14*noise(p*5.3)+.06*noise(p*11.);
     col=mix(col,mix(vec3(.82,.51,.38),vec3(1.,.82,.63),n),smoothstep(.48,.75,n)*smoothstep(.04,.14,y)*.88);
     col+=vec3(.37,.27,.12)*pow(s,6.)+vec3(.61,.38,.16)*pow(s,80.);
     col=mix(col,vec3(1.,.99,.81),smoothstep(.99936,.99949,s));
     gl_FragColor=vec4(mix(col,vec3(.69,.45,.32),storm*.72),1.);
   }`,
    }),
  );
  sky.renderOrder = 100;
  scene.add(sky);
  return sky;
}
