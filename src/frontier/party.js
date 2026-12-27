import { decode, encode } from "../kits/frontier/wire.js";
import { Peer } from "peerjs";
// Abruptly closing a tab can leave a PeerJS data channel open after ICE fails.
// Allow a transient loss to recover, then release the rider and the boarding gate.
function watchLink(channel, lost) {
  const rtc = channel.peerConnection;
  if (!rtc) return;
  let grace;
  const stop = () => {
    clearTimeout(grace);
    rtc.removeEventListener("connectionstatechange", check);
  };
  function expire() {
    stop();
    lost();
    channel.close();
  }
  function check() {
    clearTimeout(grace);
    if (rtc.connectionState === "disconnected")
      grace = setTimeout(expire, 4500);
    if (rtc.connectionState === "failed" || rtc.connectionState === "closed")
      expire();
  }
  channel.on("close", stop);
  rtc.addEventListener("connectionstatechange", check);
  check();
}
// One authority accepts intentions only. Inventory, damage and clocks never come from players.
export function party({ onState, onStatus, onLost, getMatch }) {
  let peer,
    server,
    code = "",
    connecting = false,
    deadline,
    mode = "",
    lastSend = 0,
    connections = new Map();
  let previous;
  const synced = new WeakSet();
  const prefix = "goldrush-rail-v10-";
  const local =
    location.hostname === "127.0.0.1" &&
    new URLSearchParams(location.search).has("relay");
  const options = local
    ? {
        host: "127.0.0.1",
        port: 9065,
        path: "/rush",
        secure: false,
        config: { iceServers: [] },
      }
    : {};
  function close() {
    clearTimeout(deadline);
    const old = peer;
    peer = null;
    server = null;
    mode = "";
    code = "";
    connecting = false;
    connections.clear();
    lastSend = 0;
    previous = null;
    old?.destroy();
  }
  function fail(message) {
    close();
    onLost(message);
  }
  function open(request, profile, quick = false, claim = false) {
    close();
    connecting = true;
    code =
      request ||
      (claim
        ? "EXPRESS"
        : Math.random().toString(36).slice(2, 8).toUpperCase());
    mode = request ? "guest" : "host";
    const p = (peer = request
      ? new Peer(options)
      : new Peer(prefix + code, options));
    onStatus("Connecting to the railway…");
    deadline = setTimeout(() => {
      if (peer === p)
        fail(
          server
            ? "Direct connection timed out. Try another network or a dedicated train."
            : "No answer from the station. Try solo or reconnect.",
        );
    }, 30000);
    p.on("error", (e) => {
      if (peer !== p) return;
      // Once established, the data channel can carry a match without signaling.
      // Only the channel or ICE watcher should retire a connected player.
      if (
        !connecting &&
        (connections.size || server?.open) &&
        [
          "network",
          "socket-error",
          "socket-closed",
          "disconnected",
          "peer-unavailable",
        ].includes(e.type)
      ) {
        onStatus("Station offline · Current riders are still connected");
        return;
      }
      if (claim && e.type === "unavailable-id") {
        open("EXPRESS", profile, true);
        return;
      }
      if (quick && e.type === "peer-unavailable") {
        open("", profile);
        return;
      }
      if (!connecting && mode === "host" && e.type === "peer-unavailable")
        return;
      fail("Connection ended · " + e.type);
    });
    p.on("open", () => {
      if (peer !== p) return;
      if (!request) {
        clearTimeout(deadline);
        connecting = false;
        onStatus("Room " + code + " · Invite riders before departure");
        return;
      }
      const c = (server = p.connect(prefix + code, {
        reliable: true,
        serialization: "binary",
      }));
      let snapshot;
      const lost = () => {
        if (peer === p)
          fail("The conductor left. Your previous earnings are safe.");
      };
      watchLink(c, lost);
      c.on("open", () =>
        c.send({ join: { name: profile.name, gear: profile.gear } }),
      );
      c.on("data", (d) => {
        if (peer !== p || !d) return;
        if (d.reject) {
          fail("Room closed or already running. Host a new train.");
          return;
        }
        snapshot = decode(snapshot, d);
        if (
          !Array.isArray(snapshot?.players) ||
          !snapshot.players.some((x) => x.id === p.id)
        )
          return;
        clearTimeout(deadline);
        connecting = false;
        onState(snapshot, p.id);
      });
      c.on("close", lost);
    });
    p.on("connection", (c) => {
      if (peer !== p || mode !== "host") {
        c.close();
        return;
      }
      const drop = () => {
        if (connections.get(c.peer) === c) {
          connections.delete(c.peer);
          getMatch().remove(c.peer);
          if (getMatch().state.phase === "lobby") announce();
        }
      };
      c.on("close", drop);
      c.on("error", drop);
      watchLink(c, drop);
      let last = 0;
      c.on("data", (d) => {
        if (peer !== p || !d) return;
        if (d.join && !connections.has(c.peer)) {
          if (!getMatch().add(c.peer, d.join.name, d.join.gear)) {
            c.send({ reject: true });
            setTimeout(() => c.close(), 350);
            return;
          }
          connections.set(c.peer, c);
          // A tab in the background may never get an animation frame. Send
          // admission and the current roster on the channel event itself.
          announce();
          onStatus(
            "Room " +
              code +
              " · " +
              getMatch().state.players.length +
              " riders",
          );
        } else if (
          d.input &&
          connections.get(c.peer) === c &&
          performance.now() - last >= 12
        ) {
          last = performance.now();
          getMatch().input(c.peer, d.input);
        }
      });
    });
  }
  function announce() {
    if (!connections.size) return;
    const { next } = encode(getMatch().state);
    previous = next;
    for (const c of connections.values()) {
      if (
        c.open &&
        c.bufferSize < 2 &&
        (c.dataChannel?.bufferedAmount ?? 0) < 128000
      ) {
        c.send({ state: next });
        synced.add(c);
      } else synced.delete(c);
    }
  }
  // Fast match claims a public train, or joins its existing lobby.
  function find(profile) {
    open("", profile, false, true);
  }
  function sync(now, input) {
    if (!peer || connecting || now - lastSend < (mode === "guest" ? 33 : 70))
      return;
    lastSend = now;
    if (mode === "guest") {
      if (server?.open && server.bufferSize < 3) server.send({ input });
      return;
    }
    if (!connections.size || getMatch().state.phase === "lobby") return;
    const { next, patch } = encode(getMatch().state, previous);
    previous = next;
    const full = { state: next };
    const update = patch && JSON.parse(patch);
    for (let c of connections.values()) {
      if (
        !c.open ||
        c.bufferSize >= 2 ||
        c.dataChannel?.bufferedAmount >= 128000
      ) {
        synced.delete(c);
        continue;
      }
      c.send(update && synced.has(c) ? update : full);
      synced.add(c);
    }
  }
  return {
    open,
    find,
    close,
    sync,
    get guest() {
      return mode === "guest";
    },
    get busy() {
      return connecting;
    },
    get code() {
      return code;
    },
  };
}

// The dedicated build uses the same input and state contract as the peer host.
export function railway({ onState, onStatus, onLost }) {
  let socket,
    code = "",
    leader = false,
    id = "",
    busy = false,
    last = 0;
  function close() {
    const old = socket;
    socket = null;
    old?.close();
    code = id = "";
    leader = busy = false;
  }
  function open(request, profile, quick = false) {
    close();
    busy = true;
    code = request || "…";
    let snapshot;
    const s = (socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/rail",
    ));
    onStatus("Connecting…");
    s.onopen = () =>
      s.send(
        JSON.stringify({
          join: { name: profile.name, gear: profile.gear },
          code: request,
          quick,
        }),
      );
    s.onmessage = (event) => {
      if (socket !== s) return;
      const d = JSON.parse(event.data);
      if (d.id) {
        id = d.id;
        code = d.code;
      }
      if ("leader" in d) leader = d.leader;
      if ((d.state || d.delta) && id) {
        snapshot = decode(snapshot, d);
        if (!snapshot) return;
        busy = false;
        onState(snapshot, id);
        if (leader)
          onStatus("Room " + code + " · Invite riders before departure");
      }
    };
    s.onclose = (e) => {
      if (s === socket) {
        close();
        onLost(
          e.code === 4003
            ? "Room unavailable. Try another train."
            : "Connection ended. Banked gold is saved.",
        );
      }
    };
  }
  return {
    open,
    close,
    find: (p) => open("", p, true),
    start() {
      if (leader && !busy) socket.send(JSON.stringify({ start: true }));
    },
    sync(now, input) {
      if (!busy && socket?.readyState === 1 && now - last > 30) {
        last = now;
        socket.send(JSON.stringify({ input }));
      }
    },
    get remote() {
      return !!socket;
    },
    get guest() {
      return !!socket && !leader;
    },
    get busy() {
      return busy;
    },
    get code() {
      return code;
    },
  };
}
