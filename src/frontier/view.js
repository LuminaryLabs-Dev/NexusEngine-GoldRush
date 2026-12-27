import { rider } from "./riders.js";
import { daylight } from "./light.js";
import { galleries, surfaceDetail } from "./galleries.js";
import { same, inside } from "../kits/frontier/district.js";
import { weathering } from "./weathering.js";
import * as T from "three";
import { landscape, heavens, meshData } from "./geometry.js";
import { scenery } from "./batch.js";
import { ground, clamp } from "../kits/frontier/valley.js";
import { distance } from "../kits/frontier/match.js";
export function frontierView(canvas, pack) {
  const { models, valley } = pack;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.095, 850);
  // Four-sample MSAA has a disproportionate cost on rasterizers without a GPU.
  // Inspect a disposable context before committing the canvas attributes.
  const probe = document
    .createElement("canvas")
    .getContext("webgl2", { powerPreference: "high-performance" });
  const debug = probe?.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!debug &&
    /swiftshader|llvmpipe/i.test(
      probe.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    );
  probe?.getExtension("WEBGL_lose_context")?.loseContext();
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !software,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sky = heavens(scene),
    sunbeams = daylight(scene);
  scene.fog = new T.FogExp2(0xf2af7d, 0.0066);
  scene.add(new T.HemisphereLight(0xffedd6, 0xc08562, 1.73));
  const sun = new T.DirectionalLight(0xffdfab, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.034;
  sun.shadow.bias = -0.00025;
  Object.assign(sun.shadow.camera, {
    left: -36,
    right: 36,
    top: 36,
    bottom: -36,
    near: 0.5,
    far: 155,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const groundView = landscape(scene);
  const batch = scenery(scene, models, valley),
    actors = new Map(),
    deposits = new Map();
  const train = new T.Group();
  scene.add(train);
  for (let [i, id] of [
    "locomotive-0",
    "tender-0",
    "boxcar-0",
    "boxcar-1",
    "boxcar-2",
  ].entries()) {
    const m = batch.object(id);
    m.rotation.y = Math.PI / 2;
    m.position.z = 15.4 - i * 7.7;
    train.add(m);
  }
  const { stamp, wind } = weathering(scene, pack, train);
  const glow = new T.SpriteMaterial({
    map: stamp(1, 1).material.map,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xffb044,
    transparent: true,
    opacity: 0.51,
  });
  const mine = galleries(pack, batch, glow),
    details = surfaceDetail(scene, pack);
  const live = new T.Group();
  scene.add(live);
  let currentZone = 0,
    pages = 0,
    detail = 1;
  const gold = new T.MeshBasicMaterial({ color: 0xffcf55, toneMapped: false });
  const beacon = new T.OctahedronGeometry(0.26);
  const marker = new T.Mesh(beacon, gold);
  live.add(marker);
  const ambientDust = new T.BufferGeometry();
  const specks = new Float32Array(700 * 3);
  for (let i = 0; i < specks.length; i++)
    specks[i] =
      Math.random() * (i % 3 === 1 ? 12 : 75) - (i % 3 === 1 ? 0 : 37.5);
  ambientDust.setAttribute("position", new T.BufferAttribute(specks, 3));
  const dust = new T.Points(
    ambientDust,
    new T.PointsMaterial({
      color: 0xffd993,
      size: 0.034,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  live.add(dust);
  const sparks = [],
    chip = new T.TetrahedronGeometry(0.06),
    blood = new T.MeshBasicMaterial({ color: 0xa12b12 }),
    smoke = new T.MeshBasicMaterial({ color: 0xc79964 });
  function fx(e) {
    if (
      ![
        "shot",
        "rob",
        "refine",
        "collapse",
        "mine",
        "hit",
        "cash",
        "loot",
        "down",
      ].includes(e.type)
    )
      return;
    for (let k = 0; k < 10; k++) {
      const m = new T.Mesh(
        chip,
        e.type === "hit" ? blood : e.type === "down" ? smoke : gold,
      );
      live.add(m);
      m.position.set(e.x, (e.zone ? 0 : ground(e.x, e.z)) + 1.24, e.z);
      sparks.push({
        m,
        v: new T.Vector3(
          Math.random() * 5 - 2.5,
          Math.random() * 4,
          Math.random() * 5 - 2.5,
        ),
        life: 0.45,
      });
    }
  }
  const portrait = rider(pack.riders[0]);
  const mount = new T.Group();
  scene.add(mount);
  mount.add(portrait.group);
  const keyLight = new T.PointLight(0xffdfb4, 1.04, 2.6, 1.55);
  keyLight.position.set(-0.43, 0.17, -0.3);
  mount.add(keyLight);
  const preview = { hp: 100, move: 0, gold: 0 };
  // Keep the distant roster at one draw per uniform, including boots and legs.
  const distant = new Map(),
    pose = new T.Object3D();
  function crowd(role, p, y, angle, time) {
    let line = distant.get(role.id);
    if (!line) {
      const parts = [...models.get(role.id).lod];
      for (const side of [-1, 1]) {
        const x = side * 0.115;
        parts.push(
          ["round", 0x243237, x, 0.51, 0, 0.18, 0.83, 0.19, 0, 0, 0],
          ["round", 0x42261a, x, 0.19, 0, 0.188, 0.33, 0.2, 0, 0, 0],
          ["box", 0x382418, x, 0.066, 0.042, 0.186, 0.132, 0.3, 0, 0, 0],
        );
      }
      line = new T.InstancedMesh(
        meshData(parts, true),
        batch.object(role.id, true).material,
        128,
      );
      line.frustumCulled = false;
      line.count = 0;
      live.add(line);
      distant.set(role.id, line);
    }
    pose.position.set(
      p.x,
      y + (p.move ? Math.abs(Math.sin(time * 13)) * 0.042 : 0),
      p.z,
    );
    pose.rotation.set(0, angle, p.move ? 0.04 * Math.sin(time * 13) : 0);
    pose.updateMatrix();
    line.setMatrixAt(line.count++, pose.matrix);
  }
  function actor(p, role) {
    const a = rider(role);
    a.group.add(stamp(1.5, 1.05));
    live.add(a.group);
    actors.set(p.id, a);
    return a;
  }
  let mode = "auto",
    scale = 1,
    fast = 0,
    slow = 0,
    previousFrame = 0,
    totalTime = 0,
    samples = 0,
    fps = 0;
  let frozenBackdrop = false;
  function updateResolution() {
    frozenBackdrop = false;
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = detail > 0;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  function resize(quality) {
    mode = quality;
    previousFrame = totalTime = samples = fast = slow = fps = 0;
    const low = quality === "low" || (software && quality === "auto");
    detail = low ? 0 : quality === "high" ? 2 : 1;
    scale = Math.min(
      devicePixelRatio,
      low ? (software ? 0.59 : 0.79) : quality === "high" ? 1.7 : 1.18,
    );
    updateResolution();
  }
  function tune(menu) {
    const now = performance.now();
    if (menu || document.hidden) {
      previousFrame = totalTime = samples = fast = slow = 0;
      return;
    }
    if (previousFrame) {
      totalTime += now - previousFrame;
      samples++;
      if (samples >= 45) {
        fps = (1000 * samples) / totalTime;
        totalTime = 0;
        samples = 0;
        if (mode === "auto") {
          slow = fps < 51 ? slow + 1 : 0;
          fast = fps > 58 ? fast + 1 : 0;
          const before = scale,
            budget = detail;
          if (slow >= 2) {
            if (detail > 0 && scale <= 0.92) detail--;
            else scale = Math.max(software ? 0.5 : 0.68, scale - 0.12);
            slow = 0;
          } else if (fast >= 5 && !software) {
            const max = Math.min(devicePixelRatio, 1.3);
            if (scale >= max - 0.01) detail = 1;
            scale = Math.min(max, scale + 0.06);
            fast = 0;
          }
          if (before !== scale || detail !== budget) updateResolution();
        }
      }
    }
    previousFrame = now;
  }
  resize("auto");
  let elapsed = 0,
    frame = 0,
    lastMenu = -1;
  function render(dt, s, me, yaw, pitch, target, aim, menu, title) {
    tune(menu);
    elapsed += dt;
    // A software renderer can leave the backdrop under a static panel intact.
    // This keeps lobby and signaling responsive even on a saturated CPU.
    const freeze = software && menu && !title;
    if (freeze && frozenBackdrop) return;
    if (
      menu &&
      frame > 1 &&
      frozenBackdrop === freeze &&
      elapsed - lastMenu < (software ? 0.18 : 0.033)
    )
      return;
    frozenBackdrop = freeze;
    lastMenu = elapsed;
    frame++;
    let storm =
      s.phase === "run"
        ? clamp(Math.sin(s.time * 0.042 - 1.45) * 1.25, 0, 1)
        : 0;
    sky.material.uniforms.time.value = elapsed;
    sky.material.uniforms.storm.value = storm;
    sun.intensity = 3.28 - storm * 1.58;
    scene.fog.density = 0.0064 + storm * 0.011;
    const ride = s.phase === "ride",
      inField = s.phase === "run" || s.phase === "results";
    const zone = menu ? 0 : me.zone;
    const screen = zone ? mine.update(me, s, elapsed) : scene;
    const height = zone ? () => 0 : ground;
    if (currentZone !== zone) {
      currentZone = zone;
      screen.add(live);
      for (const a of sparks) live.remove(a.m);
      sparks.length = 0;
    }
    if (!zone) {
      wind(elapsed);
      sunbeams(elapsed, storm, detail);
    }
    train.visible = !inField;
    train.position.set(-7, 0.18, ride ? s.time * s.time * 4 : 0);
    // Retire meshes when the roster changes. Replaying can reuse a rider ID
    // with a different loadout, so the lobby also ends the actor lifetime.
    const roster = [...s.players, ...s.bots];
    const active = new Set(roster.map((p) => p.id));
    for (const [id, a] of actors) {
      if (s.phase === "lobby" || !active.has(id)) {
        live.remove(a.group);
        actors.delete(id);
      } else a.group.visible = false;
    }
    for (const line of distant.values()) line.count = 0;
    let fineActors = 1;
    for (let [i, p] of roster.entries()) {
      if (menu || ride || !same(me, p) || p.done || distance(me, p) > 85)
        continue;
      const role = pack.riders[(i >= s.players.length ? 6 : 0) + (i % 6)];
      let a = actors.get(p.id);
      const near =
        p === me ||
        (distance(me, p) < (detail ? 15 : 8) + (a?.wasNear ? 2 : 0) &&
          fineActors < (detail ? 8 : 3));
      const angle = Math.PI - (p === me ? yaw : p.yaw),
        y = height(p.x, p.z) + (p.cart ? 0.56 : 0);
      if (!near) {
        if (a) a.wasNear = false;
        crowd(role, p, y, angle, elapsed);
        continue;
      }
      if (p !== me) fineActors++;
      a ??= actor(p, role);
      a.wasNear = true;
      a.group.visible = true;
      a.group.position.set(p.x, y, p.z);
      a.group.rotation.y = angle;
      a.animate(p, dt, elapsed, p === me && aim);
    }
    for (const line of distant.values()) {
      line.visible = !!line.count;
      if (line.visible) line.instanceMatrix.needsUpdate = true;
    }
    for (let m of deposits.values()) m.visible = false;
    if (inField) {
      for (const [i, v] of [...s.ore, ...s.drops].entries()) {
        if (
          !same(me, v) ||
          v.hidden ||
          v.left === 0 ||
          distance(me, v) > (detail ? 90 : 56)
        )
          continue;
        const id =
          v.kind === "mine"
            ? "gold-" + (i % 10)
            : v.kind === "supply"
              ? "chest-1"
              : "satchel-3";
        const tag = id + "@" + i;
        if (!deposits.has(tag)) {
          let m = batch.object(id);
          m.add(stamp(2.3, 1.8));
          deposits.set(tag, m);
          live.add(m);
        }
        let m = deposits.get(tag);
        m.visible = true;
        m.position.set(v.x, height(v.x, v.z), v.z);
        if (v.kind === "loot")
          m.position.y += 0.22 + 0.08 * Math.sin(elapsed * 3);
      }
    }
    marker.visible = !!target && !ride && !menu && !me.done;
    if (marker.visible) {
      marker.position.set(
        target.x,
        height(target.x, target.z) +
          (target.kind === "cash" ? 3 : 2.12) +
          0.135 * Math.sin(elapsed * 3),
        target.z,
      );
      marker.rotation.y = elapsed * 1.6;
    }
    if (menu) {
      const drift = Math.sin(elapsed * 0.084);
      camera.position.set(-1 + drift * 1.2, 3.15 + drift * 0.36, 31);
      camera.lookAt(-15, 2.1, 5.5);
    } else if (ride) {
      camera.position.set(4, 2.45 + s.time * 0.41, 21 + s.time * 3);
      camera.lookAt(-7, 2, 14 + s.time * 2);
    } else {
      const sn = Math.sin(yaw),
        cs = Math.cos(yaw),
        y = height(me.x, me.z);
      let back = aim ? 2.2 : zone ? 3.35 : 4.65,
        side = aim ? 0.66 : 0.79;
      // Pull the shoulder camera inside a blocked sightline.
      for (let b = 0.4; b <= back; b += 0.28) {
        let x = me.x - sn * b + cs * side,
          z = me.z + cs * b + sn * side;
        if (
          zone
            ? !inside(valley.shafts[zone - 1], x, z, 0.45)
            : valley.blocks.some(
                (k) =>
                  Math.abs(x - k.x) < k.w + 0.15 &&
                  Math.abs(z - k.z) < k.d + 0.15,
              ) ||
              (!inField && x < -5.45)
        ) {
          back = Math.max(0.3, b - 0.3);
          break;
        }
      }
      let x = me.x - sn * back + cs * side,
        z = me.z + cs * back + sn * side;
      camera.position.set(
        x,
        Math.min(
          zone ? 3.6 : 1000,
          Math.max(height(x, z) + 0.31, y + 1.49 + back * (0.27 + pitch)),
        ),
        z,
      );
      camera.lookAt(me.x + sn * 10, y + 1.32 - pitch * 9, me.z - cs * 10);
    }
    let fov = aim ? 42 : menu ? 51 : 63;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 13);
    camera.updateProjectionMatrix();
    mount.visible = title && camera.aspect >= 0.86;
    if (mount.visible) {
      mount.position.copy(camera.position);
      mount.quaternion.copy(camera.quaternion);
      const range = 1.25;
      portrait.group.position.set(
        Math.min(0.91, camera.aspect * 0.286),
        -1.494,
        -range,
      );
      portrait.group.rotation.y = -0.51;
      portrait.animate(preview, dt, elapsed, false, true);
      keyLight.position.x = portrait.group.position.x - 0.48;
    }
    sky.position.copy(camera.position);
    dust.position.copy(camera.position);
    dust.position.x += Math.sin(elapsed * 0.3) * 6;
    const x = Math.round(camera.position.x / 3) * 3,
      z = Math.round(camera.position.z / 3) * 3;
    sun.position.set(x + 26, 43, z - 64);
    sun.target.position.set(x, 0, z);
    for (let i = sparks.length - 1; i >= 0; i--) {
      let a = sparks[i];
      a.v.y -= dt * 10;
      a.m.position.addScaledVector(a.v, dt);
      a.life -= dt;
      a.m.scale.setScalar(Math.max(0, a.life * 2.3));
      if (a.life <= 0) {
        live.remove(a.m);
        sparks.splice(i, 1);
      }
    }
    if (!zone) {
      groundView(camera);
      batch.update(camera, detail);
    }
    pages = details(camera.position, detail, !zone);
    renderer.render(screen, camera);
  }
  return {
    render,
    resize,
    fx,
    stats: () => ({
      frame,
      fps: Math.round(fps * 10) / 10,
      scale,
      software,
      pages,
      zone: currentZone,
      detail,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
    }),
  };
}
