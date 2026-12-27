import * as T from "three";
import { towns, ground } from "../kits/frontier/valley.js";
import { random } from "../kits/frontier/models.js";
// Contact shade remains visible beneath boots, wheels and eaves on low detail.
export function weathering(scene, pack, train) {
  const size = 64,
    data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const d = Math.hypot((i - 31.5) / 32, (j - 31.5) / 32);
      data.set(
        [255, 255, 255, Math.floor(180 * Math.max(0, 1 - d * d) ** 2)],
        (j * size + i) * 4,
      );
    }
  const alpha = new T.DataTexture(data, size, size);
  alpha.needsUpdate = true;
  alpha.magFilter = T.LinearFilter;
  const floor = new T.PlaneGeometry(1, 1);
  floor.rotateX(-Math.PI / 2);
  const shade = new T.MeshBasicMaterial({
    map: alpha,
    color: 0x3c2116,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  });
  const stamp = (w, d) => {
    let o = new T.Mesh(floor, shade);
    o.scale.set(w, 1, d);
    o.position.y = 0.019;
    return o;
  };
  const plates = [],
    o = new T.Object3D(),
    rand = random(2726);
  function place(x, z, w, d, angle = 0) {
    o.position.set(x, ground(x, z) + 0.019, z);
    o.rotation.y = angle;
    o.scale.set(w, 1, d);
    o.updateMatrix();
    plates.push(o.matrix.clone());
  }
  for (let b of pack.valley.blocks) place(b.x, b.z, b.w * 3.55, b.d * 3.55);
  for (let [x, z] of towns) {
    for (let side of [-1, 1])
      for (let k = 0; k < 54; k++) {
        place(
          x + side * 1.05 + Math.sin(k * 0.26) * 0.32,
          z + k - 27,
          0.19 + rand() * 0.13,
          2.27,
          Math.cos(k * 0.26) * 0.09,
        );
      }
    for (let i = 0; i < 90; i++)
      place(
        x + (rand() - 0.5) * 16,
        z + (rand() - 0.5) * 47,
        0.22 + rand() * 0.71,
        0.22 + rand(),
        rand() * 6,
      );
  }
  const marks = new T.InstancedMesh(floor, shade, plates.length);
  plates.forEach((m, i) => marks.setMatrixAt(i, m));
  scene.add(marks);
  for (let j = 0; j < 5; j++) {
    let m = stamp(5, 12);
    m.position.set(0, -0.14, 15.4 - j * 7.7);
    train.add(m);
  }
  const plume = new T.Group();
  const fog = new T.SpriteMaterial({
    map: alpha,
    color: 0xffe6c4,
    transparent: true,
    depthWrite: false,
  });
  for (let j = 0; j < 10; j++) plume.add(new T.Sprite(fog.clone()));
  train.add(plume);
  function wind(time) {
    plume.children.forEach((m, i) => {
      const a = (i / 10 + time * 0.2) % 1;
      m.position.set(
        -a * a * 3.6 + Math.sin(a * 11) * 0.2,
        4.05 + a * 4,
        17.57 - a * 4.8,
      );
      m.scale.setScalar(0.65 + 3.85 * a);
      m.material.opacity = (1 - a) * 0.72;
    });
  }
  return { stamp, wind };
}
