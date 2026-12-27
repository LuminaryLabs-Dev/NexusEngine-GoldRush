import { nugget, scales, seal, fortune, book } from "./bullion.js";
import { capacity, grade, payout, same } from "../kits/frontier/district.js";
import "./theme.css";
import source from "../kits/frontier/Frontier.nexus?raw";
import modelSource from "../kits/frontier/Model.nexus?raw";
import { createFrontier, buildFrontier } from "../kits/frontier/foundry.js";
import {
  mountMatch,
  closest,
  prompt,
  distance,
  range,
} from "../kits/frontier/match.js";
import { clamp } from "../kits/frontier/valley.js";
import { frontierView } from "./view.js";
import { soundscape } from "./sound.js";
import { party, railway } from "./party.js";

const el = (id) => document.getElementById(id),
  app = el("app"),
  canvas = el("world");
const audio = soundscape(),
  engine = createFrontier();
const defaults = {
  bank: 0,
  earned: 0,
  history: [],
  runs: 0,
  escaped: 0,
  best: 0,
  gear: "revolver",
  items: ["revolver"],
  quality: "auto",
  mute: false,
  name: "Rider",
};
let profile = { ...defaults };
try {
  Object.assign(
    profile,
    JSON.parse(localStorage.getItem("mercy-rush-v1") || "{}"),
  );
} catch {}
profile.earned = Math.max(profile.bank, profile.earned);
let prospect = false,
  lastZone = 0,
  scanUntil = 0;
function save() {
  try {
    localStorage.setItem("mercy-rush-v1", JSON.stringify(profile));
  } catch {}
}
let game,
  view,
  valley,
  state,
  id = "local",
  screen = "",
  status = "",
  paid = false,
  lastEvent = 0,
  lastPhase = "",
  paused = false;
let yaw = 0,
  pitch = 0,
  drag = false,
  aim = false,
  fire = false,
  keys = {},
  last = 0,
  acc = 0,
  lastBeat = 0,
  msg = "",
  until = 0,
  flash = 0;
const slots = {
  revolver: ["Six-shooter", "Standard issue", 0],
  pick: ["Steel pick", "Faster mining", 35],
  carbine: ["Carbine", "Faster shots and longer reach", 65],
  satchel: ["Prospector bag", "Carry 180 gold", 90],
};
const me = () => state?.players.find((p) => p.id === id);
const safe = (s) =>
  String(s)
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .slice(0, 15);
const connect = document.querySelector('meta[name="railway"]')
  ? railway
  : party;
const net = connect({
  onState: (s, i) => {
    id = i;
    state = s;
    status = "Room " + net.code + " · Waiting for the conductor";
    if (s.phase === "lobby" && el("notice")) el("notice").textContent = status;
  },
  onStatus: (s) => {
    status = s;
    if (el("notice")) el("notice").textContent = s;
  },
  onLost: (s) => {
    lobby(s);
  },
  getMatch: () => game.match,
});
function reset() {
  net.close();
  id = "local";
  paid = false;
  prospect = false;
  lastZone = 0;
  scanUntil = 0;
  lastEvent = 0;
  lastPhase = "lobby";
  paused = false;
  keys = {};
  fire = aim = false;
  pitch = 0;
  msg = "";
  let match = game.reset(Math.floor(Math.random() * 2147483646));
  match.add(id, profile.name, profile.gear);
  state = match.state;
  document.exitPointerLock?.();
}
const btn = (act, label, cls = "") =>
  '<button class="' +
  cls +
  '" data-action="' +
  act +
  '">' +
  label +
  "</button>";
function title() {
  reset();
  screen = "start";
  app.innerHTML = `<main class="screen title"><div class="crest">${seal}<div>Mercy Crossing <small>Gold territory &nbsp; · &nbsp; 1879</small></div></div>
  <h1><span>GOLD</span><br><span>RUSH</span></h1>
  <p class="tag">One more strike or a fortune secured?</p>
  <div class="actions">${btn("play-title", "Stake a claim &nbsp; ›", "primary")}${btn("ledger", nugget + profile.bank + " &nbsp; Ledger", "treasury")}</div>
  <div class="foot">${btn("help", "Field guide", "link")}${btn("settings", "Settings", "link")}${btn("credits", "Credits", "link")}<span class="tiny">Solo &nbsp; ✦ &nbsp; Online</span></div></main>`;
}
function info(section) {
  screen = section;
  const text = {
    help: `<h2>Field guide</h2><p>Hold <b>E</b> by the train. At Mercy Crossing, follow the gold marker and hold E to strike. Each load slows you down and draws outlaws. Reach a wagon before lockdown to bank your haul.</p>
    <p><b>Q</b> points to a mine. Inside, use it near side tunnels to reveal hidden seams. Hold E at a rail car to ride, at the furnace to refine and at the gate to leave. Rich veins can collapse. Run from the red marker.</p>
    <p>Purity determines the value of your ore. The furnace adds an 18% weight bonus. Defeat a rival to steal their cargo. Only banked gold survives a run.</p>
    <p>WASD move · Shift sprint · drag or arrows to look · click to capture · left click or Space fire · right click aim · R reload · Esc pause.</p>
    <p>Touch the left side to move and drag right to look. Tap Pan to prospect. Hold Use to interact.</p>`,
    ledger: book(profile),
    settings: `<h2>Settings</h2><label>Detail &nbsp; <select id="quality"><option value="auto">Balanced</option><option value="low">Performance</option><option value="high">High</option></select></label><label><input id="mute" type="checkbox" ${profile.mute ? "checked" : ""}> Mute music and effects</label><p>Performance lowers pixel density and disables dynamic shadows.</p>`,
    credits:
      "<h2>Credits</h2><p>Gold Rush · Luminary Labs<br>Mercy Crossing browser edition</p><p>Nexus Engine · Monarch 0.0.7 branch<br>Frontier model factories · Three.js<br>PeerJS multiplayer</p><p>Original instrumental score · OpenAI Sound<br>Rye and Oswald · SIL Open Font License</p>",
  }[section];
  app.innerHTML =
    '<main class="screen"><div class="panel">' +
    text +
    btn("home", "Back", "primary") +
    "</div></main>";
  if (el("quality")) {
    el("quality").value = profile.quality;
    el("quality").onchange = (e) => {
      profile.quality = e.target.value;
      view.resize(profile.quality);
      save();
    };
    el("mute").onchange = (e) => {
      audio.mute((profile.mute = e.target.checked));
      save();
    };
  }
}
function lobby(note = "") {
  reset();
  screen = "lobby";
  status = note;
  app.innerHTML = `<main class="screen"><section class="panel"><div class="kicker">Westbound &nbsp; • &nbsp; No. 07</div><h2>Gold train</h2>
 <div class="balance">${nugget}${profile.bank} gold <small>in the vault</small></div>${fortune(profile)}
 <div class="row"><input id="name" maxlength="15" aria-label="Rider name" size="11" value="${safe(profile.name)}"><select id="gear" aria-label="Equipment">${Object.entries(
   slots,
 )
   .map(
     ([k, [label, , price]]) =>
       '<option value="' +
       k +
       '">' +
       label +
       (profile.items.includes(k) ? "" : " · " + price + " gold") +
       "</option>",
   )
   .join("")}</select></div>
 <div class="row"><span id="perk"></span>${btn("buy", "Buy")}</div>
 <hr><div class="row">${btn("enter-run", "Depart solo", "primary")}${btn("express", "Quick match")}${btn("host", "Host")}</div>
 <div class="row"><input id="code" maxlength="7" aria-label="Room code" placeholder="Room code">${btn("join", "Join train")}${btn("home", "Back", "link")}</div>
 <p id="notice"></p><div id="riders"></div></section></main>`;
  el("notice").textContent =
    note || "Depart solo or invite friends to a train.";
  el("gear").value = profile.gear;
  el("name").onchange = () => {
    profile.name = safe(el("name").value) || "Rider";
    me().name = profile.name;
    save();
  };
  el("gear").onchange = () => {
    const key = el("gear").value,
      owned = profile.items.includes(key);
    el("perk").textContent = slots[key][1];
    let buy = app.querySelector("[data-action=buy]");
    buy.hidden = owned;
    buy.disabled = profile.bank < slots[key][2];
    if (owned) {
      profile.gear = key;
      me().gear = key;
      save();
    }
  };
  el("gear").onchange();
}
function begin() {
  screen = state.phase;
  app.innerHTML = `<div class="hud"><div class="top"><div id="objective"></div><div class="row"><span id="clock"></span>${btn("pause", "Ⅱ")}</div></div>
 <div id="heading"></div><div id="reticle"></div><div id="hint"><strong id="action"></strong><div id="progress"></div></div>
 <div id="stats"></div><div id="ammo"></div><div id="keys">WASD move &nbsp; · &nbsp; E use &nbsp; · &nbsp; Q prospect &nbsp; · &nbsp; Space fire &nbsp; · &nbsp; R reload</div>
 <div id="message"></div><div id="hurt"></div><canvas id="map" width="270" height="270"></canvas>
 <div id="touch"><button data-action="scan">Pan</button><button data-key="KeyE">Use</button><button data-key="Space">Fire</button><button data-key="KeyR">R</button></div></div>`;
  for (let b of app.querySelectorAll("[data-key]")) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      keys[b.dataset.key] = true;
    };
    b.onlostpointercapture = () => (keys[b.dataset.key] = false);
  }
}
function pause() {
  if (!["run", "yard"].includes(screen)) return;
  paused = !paused;
  keys = {};
  fire = aim = false;
  if (paused) {
    document.exitPointerLock?.();
    app.insertAdjacentHTML(
      "beforeend",
      '<div class="dialog"><h2>' +
        (net.code ? "Online" : "Paused") +
        "</h2><p>" +
        (net.code
          ? "The match continues while this menu is open."
          : "Unbanked gold is lost if you leave.") +
        "</p>" +
        btn("resume", "Resume", "primary") +
        " " +
        btn("home", "Leave") +
        "</div>",
    );
  } else app.querySelector(".dialog")?.remove();
}
function results() {
  screen = "results";
  paused = false;
  document.exitPointerLock?.();
  const p = me();
  if (!paid) {
    profile.runs++;
    profile.bank += p.cash;
    profile.earned += p.cash;
    profile.history = [
      { cash: p.cash, refined: p.bonus, stolen: p.stolen, outcome: p.done },
      ...profile.history,
    ].slice(0, 12);
    profile.best = Math.max(profile.best, p.cash);
    if (p.cash) profile.escaped++;
    paid = true;
    save();
  }
  const leaders = [...state.players]
    .sort((a, b) => b.cash - a.cash)
    .slice(0, 5);
  app.innerHTML = `<main class="screen"><section class="panel"><div class="kicker">Assay receipt &nbsp; • &nbsp; Run ${profile.runs}</div><h2>${p.cash ? "Gold secured" : p.done === "Stranded" ? "Train departed" : "Claim lost"}</h2>
 <div class="balance">${scales} +${p.cash} gold <small>deposited</small></div>
 <p class="receipt">Gold value <b>${p.cash ? Math.floor(p.fine / 100) : 0}</b> &nbsp; · &nbsp; Refining bonus <b>${p.cash ? p.bonus : 0}</b><br>Stolen ore <b>${p.stolen} oz</b> &nbsp; · &nbsp; Outlaws & riders down <b>${p.kills}</b><br>Vault balance <b>${profile.bank} gold</b></p>
 ${fortune(profile)}
 <hr><h3>Top riders</h3><p>${leaders.map((x) => safe(x.name) + " &nbsp; · &nbsp; " + Number(x.cash) + " gold").join("<br>")}</p>
 <div class="row">${btn("play-title", "Ride again", "primary")}${btn("home", "Main menu")}</div></section></main>`;
}
app.addEventListener("click", (e) => {
  const a = e.target.closest("button")?.dataset.action;
  if (!a) return;
  audio.start();
  if (a === "play-title") lobby();
  if (a === "home") title();
  if (["settings", "credits", "help", "ledger"].includes(a)) info(a);
  if (a === "buy") {
    const k = el("gear").value,
      price = slots[k][2];
    if (profile.bank >= price && !profile.items.includes(k)) {
      profile.items.push(k);
      profile.bank -= price;
      profile.gear = k;
      save();
      lobby("Equipped " + slots[k][0]);
    }
  }
  if (a === "enter-run" && !net.guest && !net.busy) {
    if (net.remote) net.start();
    else game.match.start();
  }
  if (a === "host") net.open("", profile);
  if (a === "express") net.find(profile);
  if (a === "join") {
    const code = el("code").value.trim().toUpperCase();
    if (/^[A-Z0-9]{4,7}$/.test(code)) net.open(code, profile);
    else el("notice").textContent = "Enter the room code shown by the host.";
  }
  if (a === "ledger") audio.play("cash");
  if (a === "scan") prospectForGold();
  if (a === "pause" || a === "resume") pause();
});
function prospectForGold() {
  if (screen !== "run" || paused) return;
  scanUntil = performance.now() + 600;
  prospect = me().zone ? true : !prospect;
}
window.onkeydown = (e) => {
  if (e.target.matches("input,select")) return;
  if (e.code === "KeyQ" && !e.repeat) prospectForGold();
  if (e.code === "Escape" && !e.repeat) pause();
  if (e.code === "Space" && ["yard", "run"].includes(screen))
    e.preventDefault();
  keys[e.code] = true;
};
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => {
  keys = {};
  fire = aim = false;
  drag = false;
  stick = { x: 0, z: 0 };
};
let stick = { x: 0, z: 0 },
  touches = new Map();
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (paused || !["run", "yard"].includes(screen)) return;
  if (e.pointerType === "touch") {
    touches.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      left: e.clientX < innerWidth * 0.46,
    });
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  drag = true;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.()?.catch(() => {});
    return;
  }
  if (e.button === 0) fire = true;
  if (e.button === 2) aim = true;
};
window.onpointermove = (e) => {
  let t = touches.get(e.pointerId);
  if (t?.left) {
    stick = {
      x: clamp((e.clientX - t.x) / 55, -1, 1),
      z: clamp((t.y - e.clientY) / 55, -1, 1),
    };
    return;
  }
  if (paused || (!t && !drag && document.pointerLockElement !== canvas)) return;
  const mx = t ? e.clientX - t.x : e.movementX,
    my = t ? e.clientY - t.y : e.movementY;
  if (t) {
    t.x = e.clientX;
    t.y = e.clientY;
  }
  yaw += mx * (aim ? 0.0018 : 0.0038);
  pitch = clamp(pitch + my * 0.002, -0.27, 0.52);
};
window.onpointerup = window.onpointercancel = (e) => {
  if (touches.get(e.pointerId)?.left) stick = { x: 0, z: 0 };
  touches.delete(e.pointerId);
  drag = false;
  if (e.button === 0) fire = false;
  if (e.button === 2) aim = false;
};
function controls(dt) {
  const k = (x) => (keys[x] ? 1 : 0);
  if (!paused) yaw += (k("ArrowRight") - k("ArrowLeft")) * dt * 2.35;
  return paused
    ? { yaw }
    : {
        x: k("KeyD") - k("KeyA") + stick.x,
        z: k("KeyW") - k("KeyS") + stick.z,
        yaw,
        use: k("KeyE"),
        scan: performance.now() < scanUntil,
        sprint: k("ShiftLeft") || k("ShiftRight"),
        shoot: fire || k("Space"),
        reload: k("KeyR"),
        aim,
      };
}
function radar(p, target) {
  let c = el("map").getContext("2d");
  c.clearRect(0, 0, 270, 270);
  c.save();
  c.translate(135, 135);
  c.rotate(-p.yaw);
  function dot(a, color, size, edge = false) {
    let dx = (a.x - p.x) * 3,
      dz = (a.z - p.z) * 3,
      l = Math.hypot(dx, dz);
    if (l > 120 && !edge) return;
    const f = 120 / Math.max(l, 120);
    c.fillStyle = color;
    c.beginPath();
    c.arc(dx * f, dz * f, size, 0, 7);
    c.fill();
  }
  if (state.phase === "run") {
    if (p.zone) {
      c.fillStyle = "#c28c4b57";
      for (const cell of valley.shafts[p.zone - 1].cells)
        c.fillRect(
          (cell.i * 6 - p.x) * 3 - 9,
          (cell.j * 6 - p.z) * 3 - 9,
          18,
          18,
        );
    } else for (let b of valley.banks) dot(b, "#fff2b0", 7);
    for (const a of p.zone
      ? valley.shafts[p.zone - 1].stations
      : valley.stations)
      dot(
        a,
        a.kind === "refine"
          ? "#ff9256"
          : a.kind === "leave"
            ? "#fffce1"
            : "#8cdde0",
        5,
      );
    for (const f of state.falls) if (same(p, f)) dot(f, "#ff4923", 10);

    for (let v of state.ore)
      if (v.left && same(v, p) && !v.hidden) dot(v, "#edb244", 4);
    for (let b of state.bots) if (!b.done && same(p, b)) dot(b, "#ff634c", 5);
    for (let a of state.players)
      if (a !== p && !a.done && same(p, a)) dot(a, "#d1dfff", 5);
  }
  if (target) dot(target, "#ffe478", 9, true);
  c.restore();
  c.fillStyle = "white";
  c.beginPath();
  c.moveTo(135, 121);
  c.lineTo(144, 144);
  c.lineTo(135, 140);
  c.lineTo(126, 144);
  c.fill();
}
let nextHUD = 0;
function hud(now, p, t) {
  if (!el("objective") || now < nextHUD) return;
  nextHUD = now + 50;
  let yard = state.phase === "yard",
    seconds = Math.ceil(state.remaining),
    d = t ? distance(p, t) : 0;
  const full = p.gold >= capacity(p);
  const action = {
    board: "Board the train",
    enter: "Enter " + (t?.name || "mine"),
    leave: "Return to daylight",
    cart: p.cart ? "Riding the ore rail" : "Ride the ore rail",
    refine: "Refine gold  +" + Math.ceil((p.gold - p.refined) * 0.18),
    mine: "Mine gold · " + (t?.grade || 0) + "%",
    cash: "Bank " + payout(p) + " gold",
    loot: "Take " + t?.gold + " gold",
    supply: "Restock",
  };
  el("objective").innerHTML =
    '<span class="tiny">' +
    (yard
      ? "Departure yard"
      : p.zone
        ? valley.shafts[p.zone - 1].name
        : closest(p, valley.banks).label) +
    "</span><b>" +
    (p.ready && yard
      ? "Waiting for riders"
      : action[t?.kind] || "Find supplies") +
    "</b>";
  el("clock").textContent = yard
    ? state.players.filter((a) => a.ready).length + " / " + state.players.length
    : Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  el("heading").textContent = t
    ? (Math.abs(Math.sin(Math.atan2(t.x - p.x, p.z - t.z) - yaw)) < 0.14 &&
      Math.cos(Math.atan2(t.x - p.x, p.z - t.z) - yaw) > 0
        ? "◆"
        : Math.sin(Math.atan2(t.x - p.x, p.z - t.z) - yaw) > 0
          ? "Turn right ›"
          : "‹ Turn left") +
      "  " +
      Math.round(d) +
      " m"
    : "";
  el("hint").hidden = !t || !!p.cart || (p.ready && yard) || d > range[t?.kind];
  el("action").textContent =
    (matchMedia("(pointer:coarse)").matches ? "Hold Use · " : "Hold E · ") +
    (action[t?.kind] || "");
  el("progress").style.width = p.progress * 100 + "%";
  const sig = [p.hp, p.fine, p.gold, p.bonus, yard].join(".");
  if (el("stats").dataset.sig !== sig) {
    el("stats").dataset.sig = sig;
    el("stats").innerHTML =
      (yard
        ? "<small>Vault &nbsp; • &nbsp; " + profile.bank + " gold</small>"
        : `<div class="value">${nugget}${payout(p)} <small>gold at risk</small></div>
   <div class="track"><i style="width:${(100 * p.gold) / capacity(p)}%"></i></div><small>${p.gold}/${capacity(p)} oz &nbsp; • &nbsp; ${full ? "Bag full" : p.gold ? grade(p) + "% pure" : "Empty pan"}</small>`) +
      '<div class="vitals">♥ ' +
      p.hp +
      ' <meter min="0" max="100" value="' +
      p.hp +
      '"></meter></div>';
  }
  el("ammo").innerHTML = yard
    ? ""
    : (p.load ? "Reloading" : p.mag + " / " + p.reserve) +
      '<br><span class="tiny">' +
      (p.gear === "carbine" ? "Carbine" : "Revolver") +
      "</span>";
  el("message").textContent =
    now < until
      ? msg
      : seconds <= 45
        ? "Lockdown approaching"
        : yard
          ? "Walk to the marked carriage"
          : "";
  el("hurt").style.opacity = now < flash ? ".85" : "0";
  radar(p, t);
}
function advance(now) {
  const dt = Math.min(0.18, Math.max(0, (now - last) / 1000));
  last = now;
  const c = controls(dt);
  if (
    !net.guest &&
    !net.remote &&
    (!paused || net.code) &&
    state.phase !== "lobby" &&
    state.phase !== "results"
  ) {
    acc += dt;
    while (acc >= 1 / 60) {
      game.match.input(id, c);
      engine.tick(1 / 60);
      acc -= 1 / 60;
    }
  }
  net.sync(now, c);
  return dt;
}
function frame() {
  const now = performance.now(),
    dt = advance(now);
  const p = me();
  if (lastZone !== p.zone) {
    lastZone = p.zone;
    pitch = 0;
    yaw = p.zone ? 0 : Math.PI;
    prospect = false;
    scanUntil = 0;
    msg = p.zone
      ? "Q to prospect · Gold glints in the walls"
      : "Take the gold to a wagon";
    until = now + 2100;
  }
  if (lastPhase !== state.phase) {
    lastPhase = state.phase;
    if (state.phase !== "yard") keys = {};
    fire = false;
    aim = false;
    if (state.phase === "yard" || state.phase === "run") {
      yaw = state.phase === "yard" ? -Math.PI / 2 : 0;
      pitch = 0;
      begin();
    }
    if (state.phase === "ride") {
      paused = false;
      screen = "ride";
      app.innerHTML =
        '<div class="hud"><div class="ride"><h3>Westbound · No. 07</h3><h2>Mercy Crossing</h2></div></div>';
    }
  }
  if (p.done && screen !== "results") results();
  if (screen === "lobby") {
    const b = app.querySelector("[data-action=enter-run]");
    b.disabled = net.guest || net.busy;
    b.textContent = net.guest
      ? "Waiting for host"
      : net.code
        ? "Start train"
        : "Depart solo";
    const rosterText = net.code
      ? state.players.length +
        " aboard · " +
        state.players
          .slice(0, 5)
          .map((p) => p.name)
          .join(", ")
      : "";
    if (el("riders").textContent !== rosterText)
      el("riders").textContent = rosterText;
    for (let u of app.querySelectorAll(
      "input,select,[data-action=host],[data-action=join],[data-action=express],[data-action=buy]",
    ))
      if (net.code) u.disabled = true;
  }
  for (const e of state.events)
    if (e.n > lastEvent) {
      lastEvent = e.n;
      const d = distance(p, e);
      if (same(p, e) && d < 65) {
        audio.play(
          e.type,
          ((e.x - p.x) * Math.cos(yaw) + (e.z - p.z) * Math.sin(yaw)) / 18,
          1 / (1 + d * 0.1),
        );
        view.fx(e);
      }
      if (e.id === id) {
        const notices = {
          scan: e.amount
            ? "Hidden vein uncovered"
            : p.zone
              ? "Prospecting · Follow the gold"
              : prospect
                ? "Mine entrances marked"
                : "Wagon and surface claims",
          refine: "Refined · +" + e.amount + " gold",
          rob: "Taken · " + e.amount + " gold",
          rail: "Ride to the next platform",
          stop: "Disembarked",
        };
        if (notices[e.type]) {
          msg = notices[e.type];
          until = now + 1450;
        }

        if (e.type === "hit") flash = now + 220;
        if (e.type === "mine" || e.type === "loot" || e.type === "hit") {
          msg =
            e.type === "mine"
              ? "+" + e.amount + " oz · " + grade(p) + "% pure"
              : e.type === "loot"
                ? "Supplies collected"
                : "Hit · −" + e.amount + " health";
          until = now + 1100;
        }
      }
    }
  if (now - lastBeat > 330 && (screen === "ride" || (p.move && !paused))) {
    lastBeat = now;
    audio.play(screen === "ride" ? "rail" : "step");
  }
  const danger = state.falls.find(
    (f) => !f.fallen && same(p, f) && distance(f, p) < 6,
  );
  if (danger) {
    msg = "Cave-in · Move away! " + Math.ceil(danger.at - state.time);
    until = now + 125;
  }
  const target = prompt(state, p, valley, prospect);
  if (!paused) hud(now, p, target);
  view.render(
    dt,
    state,
    p,
    yaw,
    pitch,
    target,
    aim,
    state.phase === "lobby" || screen === "results",
    screen === "start",
  );
  requestAnimationFrame(frame);
}
async function boot() {
  const pack = await buildFrontier(engine, source, modelSource);
  valley = pack.valley;
  game = mountMatch(engine, valley);
  await document.fonts.load("48px Rye");
  view = frontierView(canvas, pack);
  view.resize(profile.quality);
  window.onresize = () => view.resize(profile.quality);
  audio.mute(profile.mute);
  title();
  // Keep an online conductor ticking when the browser suspends animation.
  // Hidden solo sessions stay paused. The same clock prevents double ticks.
  setInterval(() => {
    if (
      document.hidden &&
      net.code &&
      !net.busy &&
      !net.remote &&
      !net.guest &&
      state.phase !== "lobby" &&
      state.phase !== "results"
    )
      advance(performance.now());
  }, 50);
  window.GoldRushHost = {
    getState: () =>
      structuredClone({
        screen,
        phase: state.phase,
        players: state.players,
        localPlayer: me(),
        time: state.time,
        target: prompt(state, me(), valley, prospect),
        falls: state.falls,
        earned: profile.earned,
        events: state.events,
        room: net.code,
        simulation: engine.clock.frame,
        models: pack.models.size,
        graphics: view.stats(),
        music: audio.active(),
        bank: profile.bank,
      }),
  };
  requestAnimationFrame(frame);
}
boot().catch((error) => {
  console.error(error);
  app.innerHTML =
    '<div class="loading">Unable to open Mercy Crossing. Enable WebGL 2 and reload.</div>';
});
