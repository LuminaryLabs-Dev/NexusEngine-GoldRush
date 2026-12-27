// Vector die cuts share one silhouette from the title to the extraction receipt.
export const nugget =
  '<svg class="nugget" viewBox="0 0 48 42" aria-hidden="true"><path fill="#693b16" stroke="#e6a637" d="M2 27 9 10 26 3 39 9 46 25 37 36 15 40Z"/><path fill="#ffd768" d="M2 27 9 10 26 3 22 17 12 30Z"/><path fill="#fff4ae" d="M9 10 26 3 39 9 22 17Z"/><path fill="#e9961b" d="M22 17 39 9 46 25 33 23 25 35 12 30Z"/><path fill="#ffe689" d="m22 17 10-3 1 9-8 12-4-8Z"/><path fill="#b96511" d="m2 27 10 3 13 5 8-12 13 2-9 11-22 4Z"/><path fill="#fff4cb" d="m10 8 1-8 2 8 7 2-7 1-2 8-1-8-8-1Z"/></svg>';
export const scales =
  '<svg class="scales" viewBox="0 0 92 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M46 5V53M26 55H66M8 15Q24 5 46 14Q68 5 84 15M5 36 18 13 31 36M61 36 74 13 87 36"/><path fill="currentColor" d="M4 36Q18 54 32 36ZM60 36Q74 54 88 36ZM41 54 46 30 51 54ZM46 2 42 8 46 14 50 8Z"/></g></svg>';
export const seal =
  '<svg viewBox="0 0 84 84" class="seal" aria-hidden="true"><circle cx="42" cy="42" r="39" stroke="currentColor" stroke-width="2" fill="#201811"/><g fill="none" stroke="currentColor"><circle cx="42" cy="42" r="36" stroke-width="3.5" stroke-dasharray="1.3 2.2"/><circle cx="42" cy="42" r="32"/><path d="M26 27 57 60M58 27 27 60" stroke-width="4"/><path fill="currentColor" d="M16 43Q20 23 43 17 27 25 16 43M68 43Q64 23 41 17 57 25 68 43M42 51l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></g></svg>';
const tiers = [
  [0, "Greenhorn"],
  [40, "Panner"],
  [125, "Prospector"],
  [350, "Claim owner"],
  [800, "Gold baron"],
  [2000, "Rail magnate"],
  [5000, "Mother Lode"],
];
export function fortune(profile) {
  const i = tiers.findLastIndex(([min]) => profile.earned >= min),
    [base, title] = tiers[i],
    next = tiers[i + 1];
  const progress = next
    ? (100 * (profile.earned - base)) / (next[0] - base)
    : 100;
  return (
    '<div class="fortune">' +
    seal +
    "<div><small>" +
    title +
    " &nbsp; • &nbsp; " +
    profile.earned +
    ' lifetime gold</small><div class="track"><i style="width:' +
    progress +
    '%"></i></div><small>' +
    (next ? next[0] - profile.earned + " gold to " + next[1] : "Highest rank") +
    "</small></div></div>"
  );
}
export function book(p) {
  const records = p.history
    .map(
      (e, i) =>
        "<tr><td>#" +
        (p.runs - i) +
        "</td><td>" +
        (["Extracted", "Stranded", "Lost"].includes(e.outcome)
          ? e.outcome
          : "Lost") +
        "</td><td>" +
        Number(e.stolen) +
        "</td><td>+" +
        Number(e.refined) +
        "</td><td>" +
        Number(e.cash) +
        "</td></tr>",
    )
    .join("");
  return (
    '<div class="kicker">Mercy Crossing &nbsp; • &nbsp; Assay office</div><h2>Gold ledger</h2><div class="balance">' +
    nugget +
    p.bank +
    " gold</div>" +
    fortune(p) +
    "<p>" +
    p.escaped +
    (p.escaped === 1 ? " escape in " : " escapes in ") +
    p.runs +
    (p.runs === 1 ? " run" : " runs") +
    " &nbsp; · &nbsp; Record " +
    p.best +
    " gold</p>" +
    (records
      ? "<table><thead><tr><th>Run</th><th>Result</th><th>Stolen</th><th>Bonus</th><th>Banked</th></tr></thead><tbody>" +
        records +
        "</tbody></table>"
      : "<p>Bring gold to the wagon to make your first deposit.</p>")
  );
}
