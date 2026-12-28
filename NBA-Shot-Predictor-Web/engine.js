"use strict";
let D, records, byPlayer, profiles, league, rosters;
const zones = [
  "Restricted area",
  "Paint · non-RA",
  "Mid-range",
  "Left corner 3",
  "Right corner 3",
  "Above the break 3",
];
const pct = (n) => (Number.isFinite(n) ? (100 * n).toFixed(1) + "%" : "—");
const num = (n) => n.toLocaleString("en-US");
const dateStr = (i) => String(D.dates[i]).replace(/(....)(..)(..)/, "$1-$2-$3");
function stats(rows) {
  let m = 0,
    pts = 0;
  for (const r of rows) {
    m += r[4];
    pts += r[4] * (2 + r[11]);
  }
  return { n: rows.length, m, pts, fg: m / rows.length, ep: pts / rows.length };
}
function groups(rows) {
  return zones.map((_, i) => stats(rows.filter((r) => r[12] === i)));
}
function profile(rows) {
  const z = groups(rows),
    type = [0, 1].map((i) => stats(rows.filter((r) => +(r[12] > 2) === i)));
  return {
    z,
    type,
    zr: z.map((s, i) => (s.m + 40 * D.prior[i]) / (s.n + 40)),
    tr: type.map((s, i) => (s.m + 80 * [0.54, 0.36][i]) / (s.n + 80)),
  };
}
function init(data) {
  D = data;
  records = D.records;
  byPlayer = D.players.map(() => []);
  rosters = D.teams.map(() => new Set());
  for (const r of records) {
    byPlayer[r[0]].push(r);
    rosters[r[1]].add(r[0]);
  }
  profiles = byPlayer.map(profile);
  league = profile(records);
}
async function load() {
  const buf = Uint8Array.from(atob(packed), (x) => x.charCodeAt(0));
  const stream = new Blob([buf])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  init(await new Response(stream).json());
}
function score(f) {
  let s = 0;
  for (let t of D.trees) {
    while (typeof t !== "number") t = t[f[t[0]] <= t[1] ? 2 : 3];
    s += t;
  }
  return 1 / (1 + Math.exp(-D.a * s - D.b));
}
function shot(id, x, y, q, sec, pr = profiles[id]) {
  const dx = x - 25,
    dy = y - 5.25,
    d = Math.hypot(dx, dy),
    three = +(Math.abs(dx) > 22 || d > 23.75);
  const z = three
    ? dy <= Math.sqrt(23.75 ** 2 - 22 ** 2)
      ? dx < 0
        ? 3
        : 4
      : 5
    : d <= 4
      ? 0
      : Math.abs(dx) <= 8 && y <= 19
        ? 1
        : 2;
  const p = score([
    d,
    Math.abs(dx),
    dy,
    Math.atan2(dx, dy),
    q,
    sec,
    z,
    three,
    pr.zr[z],
    pr.tr[three],
  ]);
  return { p, d, z, value: 2 + three, ep: p * (2 + three), x, y };
}
// Exact four-group Shapley attribution relative to one stated counterfactual.
function explain(id, x, y, q, sec) {
  const scores = Array.from(
    { length: 16 },
    (_, m) =>
      shot(
        id,
        m & 1 ? x : 13,
        m & 1 ? y : 19,
        m & 2 ? q : 2,
        m & 4 ? sec : 360,
        m & 8 ? profiles[id] : league,
      ).p,
  );
  const deltas = [1, 2, 4, 8].map((bit) => {
    let sum = 0;
    for (let m = 0; m < 16; m++)
      if (!(bit & m)) {
        const size = m.toString(2).split("1").length - 1;
        sum +=
          (scores[m | bit] - scores[m]) * [1 / 4, 1 / 12, 1 / 12, 1 / 4][size];
      }
    return sum;
  });
  return { base: scores[0], deltas };
}
function simulate(s, n) {
  let m = 0;
  for (let i = 0; i < n; i++) m += +(Math.random() < s.p);
  return { made: m, missed: n - m, points: m * s.value };
}
function validate(q, time, x, y) {
  if (!Number.isInteger(q) || q < 1 || q > 6 || !/^\d{1,2}:[0-5]\d$/.test(time))
    throw Error("Enter a clock in M:SS format.");
  const [m, s] = time.split(":").map(Number),
    sec = m * 60 + s;
  if (sec > (q > 4 ? 300 : 720))
    throw Error(
      q > 4 ? "Overtime starts at 5:00." : "Regulation starts at 12:00.",
    );
  if (!(x >= 0 && x <= 50 && y >= 0 && y <= 47))
    throw Error("Use X from 0 to 50 and Y from 0 to 47.");
  return sec;
}
if (typeof module !== "undefined")
  module.exports = {
    init,
    stats,
    shot,
    simulate,
    explain,
    score,
    validate,
    groups,
    getData: () => ({ D, byPlayer, league, rosters, profiles }),
  };
