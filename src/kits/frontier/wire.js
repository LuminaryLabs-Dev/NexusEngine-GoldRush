// Ordered channels. A fresh snapshot is required after a skipped send or roster change.
const fields = [
  "x",
  "z",
  "yaw",
  "hp",
  "mag",
  "reserve",
  "gold",
  "kills",
  "cash",
  "ready",
  "progress",
  "cool",
  "load",
  "move",
  "done",
  "focus",
  "fine",
  "bonus",
  "stolen",
  "refined",
  "latch",
  "cart",
  "zone",
  "scan",
];
const lists = ["players", "bots", "ore", "drops"];
export function encode(state, previous) {
  const full = JSON.stringify({ state }, (_, v) =>
    typeof v === "number" ? Math.round(v * 1000) / 1000 : v,
  );
  const next = JSON.parse(full).state;
  if (
    !previous ||
    previous.phase !== next.phase ||
    lists.some((k) => next[k].length !== previous[k].length) ||
    next.players.some((p, i) => previous.players[i].id !== p.id)
  )
    return { full, next };
  const { time, remaining, serial } = next;
  const delta = {
    time,
    remaining,
    serial,
    events: next.events.filter((e) => e.n > previous.serial),
  };
  for (const k of ["players", "bots"]) {
    const changes = [];
    next[k].forEach((p, i) => {
      const row = [i];
      fields.forEach((f, j) => {
        if (p[f] !== previous[k][i][f]) row.push(j, p[f]);
      });
      if (row.length > 1) changes.push(row);
    });
    if (changes.length) delta[k] = changes;
  }
  for (let k of ["ore", "drops", "falls"]) {
    if (k === "ore") {
      const updates = [];
      next.ore.forEach((v, i) => {
        if (
          v.left !== previous.ore[i].left ||
          v.hidden !== previous.ore[i].hidden
        )
          updates.push([i, v]);
      });
      if (updates.length) delta.strikes = updates;
    } else if (JSON.stringify(previous[k]) !== JSON.stringify(next[k]))
      delta[k] = next[k];
  }
  return { full, next, patch: JSON.stringify({ delta }) };
}
export function decode(previous, packet) {
  if (packet.state) return packet.state;
  const d = packet.delta;
  if (!previous || !d) return null;
  for (const key of ["time", "remaining", "serial", "ore", "drops", "falls"])
    if (key in d) previous[key] = d[key];
  for (const k of ["players", "bots"])
    for (let row of d[k] || []) {
      for (let j = 1; j < row.length; j += 2)
        previous[k][row[0]][fields[row[j]]] = row[j + 1];
    }
  for (const [i, v] of d.strikes || []) previous.ore[i] = v;
  previous.events = previous.events.concat(d.events).slice(-32);
  return previous;
}
