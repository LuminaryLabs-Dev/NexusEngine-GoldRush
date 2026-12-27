import { galleries, surfaceDetail } from "./galleries.js";
import { same, inside } from "../kits/frontier/district.js";
import { weathering } from "./weathering.js";
import * as T from "three";
import { landscape, heavens } from "./geometry.js";
import { scenery } from "./batch.js";
import { ground, clamp } from "../kits/frontier/valley.js";
import { distance } from "../kits/frontier/match.js";
export function frontierView(canvas, pack) {
  const { models, valley } = pack;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.095, 850);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const gl = renderer.getContext(),
    dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    dbg &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  const sky = heavens(scene);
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
  landscape(scene);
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
  const legGeo = new T.CylinderGeometry(0.143, 0.104, 0.78, 8),
    bootGeo = new T.CapsuleGeometry(0.111, 0.179, 3, 8);
  const pants = new T.MeshStandardMaterial({ color: 0x26383b }),
    boots = new T.MeshStandardMaterial({ color: 0x39221c });
  function actor(p, bot, i) {
    const group = new T.Group(),
      body = batch.object((bot ? "bandit-" : "ranger-") + (i % 6));
    group.add(body);
    const legs = [];
    group.add(stamp(1.65, 1.24));
    for (let side of [-1, 1]) {
      let leg = new T.Group();
      leg.position.set(side * 0.14, 0.85, 0);
      const shin = new T.Mesh(legGeo, pants),
        boot = new T.Mesh(bootGeo, boots);
      shin.castShadow = true;
      shin.position.y = -0.38;
      boot.position.set(0, -0.74, 0.061);
      boot.rotation.x = Math.PI / 2;
      leg.add(shin, boot);
      group.add(leg);
      legs.push(leg);
    }
    let bag = batch.object("satchel-0");
    bag.position.set(-0.16, 0.94, -0.29);
    bag.scale.setScalar(0.7);
    group.add(bag);
    let tool = batch.object("pick-1");
    tool.position.set(0.33, 0.81, 0.34);
    tool.scale.setScalar(0.69);
    group.add(tool);
    if (p.gear === "carbine") {
      let gun = batch.object("carbine-0");
      gun.position.set(0.19, 1.15, 0.74);
      group.add(gun);
    }
    live.add(group);
    actors.set(p.id, { group, body, legs, bag, tool });
    return actors.get(p.id);
  }
  function resize(quality) {
    if (software && quality === "auto") quality = "low";
    detail = quality === "low" ? 0 : quality === "high" ? 2 : 1;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        quality === "low" ? 0.66 : quality === "high" ? 1.65 : 1.12,
      ),
    );
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.shadowMap.enabled = quality !== "low";
  }
  resize("auto");
  let elapsed = 0,
    frame = 0,
    lastMenu = -1;
  function render(dt, s, me, yaw, pitch, target, aim, menu) {
    elapsed += dt;
    if (menu && frame > 1 && elapsed - lastMenu < 0.18) return;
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
    if (!zone) wind(elapsed);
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
    for (let [i, p] of roster.entries()) {
      if (menu || ride || !same(me, p) || p.done || distance(me, p) > 85)
        continue;
      const a = actors.get(p.id) || actor(p, i >= s.players.length, i);
      a.group.visible = true;
      a.group.position.set(p.x, height(p.x, p.z) + (p.cart ? 0.56 : 0), p.z);
      a.group.rotation.y = Math.PI - (p === me ? yaw : p.yaw);
      const step = Math.sin(elapsed * 13) * p.move;
      a.body.rotation.z = step * 0.045;
      a.legs[0].rotation.x = 0.55 * step;
      a.legs[1].rotation.x = -0.55 * step;
      a.body.position.y = Math.abs(step) * 0.055;
      a.body.rotation.x =
        (p.cool > 0.28 && i < s.players.length ? -0.055 : 0) +
        (p.progress ? 0.14 * Math.sin(p.progress * 3.14) : 0);
      a.bag.visible = p.gold > 0;
      a.tool.visible = !!(p.progress && p.focus?.startsWith("mine"));
      a.tool.rotation.x = 0.27 + Math.sin(p.progress * 6) * 0.88;
    }
    for (let m of deposits.values()) m.visible = false;
    if (inField) {
      for (const [i, v] of [...s.ore, ...s.drops].entries()) {
        if (!same(me, v) || v.hidden || v.left === 0 || distance(me, v) > 100)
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
    sky.position.copy(camera.position);
    dust.position.copy(camera.position);
    dust.position.x += Math.sin(elapsed * 0.3) * 6;
    const x = Math.round(camera.position.x / 3) * 3,
      z = Math.round(camera.position.z / 3) * 3;
    sun.position.set(x + 38, 51, z - 53);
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
    if (!zone) batch.update(camera);
    pages = details(camera.position, detail, !zone);
    renderer.render(screen, camera);
  }
  return {
    render,
    resize,
    fx,
    stats: () => ({
      frame,
      pages,
      zone: currentZone,
      detail,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
    }),
  };
}
