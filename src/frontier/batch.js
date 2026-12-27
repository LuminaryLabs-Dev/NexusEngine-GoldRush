import * as T from "three";
import { meshData, surface } from "./geometry.js";
export function scenery(scene, models, valley) {
  const material = surface(),
    cache = new Map(),
    batches = new Map(),
    labels = [];
  function geometry(id, far) {
    const k = id + far;
    if (!cache.has(k)) {
      const m = models.get(id);
      cache.set(k, meshData(far ? m.lod : m.parts, far));
    }
    return cache.get(k);
  }
  function object(id, far = false) {
    let m = new T.Mesh(geometry(id, far), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  function label(p, m) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 88;
    let ctx = canvas.getContext("2d");
    ctx.fillStyle = "#32221b";
    ctx.fillRect(0, 0, 512, 88);
    ctx.strokeStyle = "#e5b465";
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, 502, 78);
    ctx.fillStyle = "#ffdf9e";
    ctx.font = "50px Rye, Georgia";
    ctx.textAlign = "center";
    ctx.fillText(m.family.toUpperCase(), 256, 62, 480);
    let texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    let mesh = new T.Mesh(
      new T.PlaneGeometry(5.5, 0.94),
      new T.MeshBasicMaterial({ map: texture }),
    );
    const [, , , H, , , , D] = m.parts[0];
    mesh.position.set(
      p.x + Math.sin(p.yaw) * (D / 2 + 0.16),
      p.y + H * 2 + 0.56,
      p.z + Math.cos(p.yaw) * (D / 2 + 0.16),
    );
    mesh.rotation.y = p.yaw;
    scene.add(mesh);
    labels.push(mesh);
  }
  const tmp = new T.Object3D();
  for (const p of valley.props) {
    let m = models.get(p.id);
    if (/^[A-Z]/.test(m.family)) label(p, m);
    if (!batches.has(p.id)) batches.set(p.id, []);
    tmp.position.set(p.x, p.y, p.z);
    tmp.rotation.y = p.yaw;
    tmp.scale.setScalar(p.s);
    tmp.updateMatrix();
    batches.get(p.id).push({ ...p, matrix: tmp.matrix.clone() });
  }
  let items = [];
  for (let [id, list] of batches) {
    const family = models.get(id).family;
    const max = /^(grass|sage|gravel|yucca|prickly)/.test(family)
      ? 44
      : /^(mesa|spire)/.test(family)
        ? 450
        : /^(barrel|ladder|crate|campfire|lantern|hitch)/.test(family)
          ? 70
          : 140;
    const make = (far) => {
      let mesh = new T.InstancedMesh(geometry(id, far), material, list.length);
      mesh.castShadow = !far;
      mesh.receiveShadow = !far;
      mesh.frustumCulled = true;
      scene.add(mesh);
      return mesh;
    };
    items.push({ list, near: make(false), far: make(true), max });
  }
  let prev = new T.Vector3(1e5, 0, 0),
    dir = new T.Vector3(),
    prior = dir.clone();
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    sphere = new T.Sphere();
  let oldAspect = 0,
    oldFov = 0;
  let oldDetail = -1;
  function update(camera, detail = 1) {
    camera.getWorldDirection(dir);
    if (
      oldDetail === detail &&
      oldAspect === camera.aspect &&
      Math.abs(camera.fov - oldFov) < 2 &&
      camera.position.distanceToSquared(prev) < 3 &&
      prior.dot(dir) > 0.996
    )
      return;
    oldDetail = detail;
    oldAspect = camera.aspect;
    oldFov = camera.fov;
    frustum.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    prev.copy(camera.position);
    prior.copy(dir);
    for (let m of labels)
      m.visible = m.position.distanceToSquared(prev) < 70 ** 2;
    for (const { list, near, far, max: limit } of items) {
      const max =
        limit === 450
          ? limit
          : limit * (detail === 0 ? 0.64 : detail === 2 ? 1.22 : 1);
      near.count = far.count = 0;
      for (const p of list) {
        let dx = p.x - prev.x,
          dz = p.z - prev.z,
          d = dx * dx + dz * dz;
        if (d > max * max || dx * dir.x + dz * dir.z < -(max === 450 ? 50 : 12))
          continue;
        if (limit !== 450) {
          const shape = near.geometry.boundingSphere;
          sphere.center.copy(shape.center).applyMatrix4(p.matrix);
          // Padding covers motion between coarse updates and adjacent shadow casters.
          sphere.radius = shape.radius * p.s + 6 + 0.115 * Math.sqrt(d);
          if (!frustum.intersectsSphere(sphere)) continue;
        }
        const mesh =
          d < (detail === 0 ? 21 : detail === 2 ? 53 : 36) ** 2 ? near : far;
        mesh.setMatrixAt(mesh.count++, p.matrix);
      }
      for (let mesh of [near, far]) {
        mesh.visible = !!mesh.count;
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
        }
      }
    }
  }
  return { update, object };
}
