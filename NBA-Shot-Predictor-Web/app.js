"use strict";
const $ = (id) => document.getElementById(id),
  html = (id, s) => ($(id).innerHTML = s);
const opts = (arr, sel) =>
  arr
    .map(
      ([v, n]) =>
        `<option value="${v}" ${v == sel ? "selected" : ""}>${n}</option>`,
    )
    .join("");
const list = (arr) => arr.map((v, i) => [i, v]);
const kv = (a, b) => `<div class="kv"><span>${a}</span><b>${b}</b></div>`;
const metrics = (pairs) =>
  '<div class="metrics">' +
  pairs
    .map(
      ([a, b]) =>
        `<div class="metric"><small>${a}</small><strong>${b}</strong></div>`,
    )
    .join("") +
  "</div>";
const table = (heads, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  heads.map((h) => "<th>" + h + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table></div>";
const pages = ["Predictor", "Analytics", "Compare", "Leaders", "Model"],
  titles = [
    "Shot predictor",
    "Player analytics",
    "Compare players",
    "League leaders",
    "Model performance",
  ];
const presets = [
  ["At rim", 25, 7],
  ["Mid-range", 13, 19],
  ["Left corner", 2, 9],
  ["Right corner", 48, 9],
  ["Top of arc", 25, 30],
  ["Right wing", 44, 22],
];
let id,
  x = 44,
  y = 22,
  q = 4,
  sec = 120,
  page = 0,
  mode = 0,
  other,
  historyList = [],
  filters = {},
  palette = false;
const sorted = (arr) =>
  [...arr].sort((a, b) => D.players[a].localeCompare(D.players[b]));
function playerChoices() {
  const t = +$("team").value;
  return sorted(t < 0 ? D.players.keys() : rosters[t]);
}
function roster() {
  html(
    "names",
    playerChoices()
      .map((i) => '<option value="' + D.players[i] + '"></option>')
      .join(""),
  );
  $("player").value = D.players[id];
}
function where(a, b) {
  $("x").value = a;
  $("y").value = b;
}
function apply() {
  try {
    const i = playerChoices().find(
      (i) =>
        D.players[i].toLowerCase() === $("player").value.trim().toLowerCase(),
    );
    if (i === undefined) throw Error("Choose a player from the list.");
    const a = $("x").valueAsNumber,
      b = $("y").valueAsNumber,
      period = +$("period").value;
    sec = validate(period, $("time").value, a, b);
    q = period;
    x = a;
    y = b;
    if (i !== id) filters = {};
    id = i;
    if (other === id) other = id === 0 ? 1 : 0;
    $("bestNote").textContent = "";
    $("error").textContent = "";
    render();
    return true;
  } catch (e) {
    $("error").textContent = e.message;
    return false;
  }
}
const now = (i) => shot(i, x, y, q, sec);
function navigate(i) {
  page = i;
  render();
}
function render() {
  $("headline").textContent = titles[page];
  $("controls").hidden = page >= 3;
  $("layout").className = page >= 3 ? "full" : "";
  $("share").hidden = page !== 0;
  [...$("nav").children].forEach((b, j) =>
    b.classList.toggle("active", j === page),
  );
  $("predict").textContent = page ? "Apply setup →" : "Predict shot →";
  [predictor, analytics, compare, leaders, modelPage][page]();
}
function start() {
  const params = new URLSearchParams(location.search);
  id = D.ids.indexOf(+params.get("player"));
  if (id < 0) id = D.players.indexOf("Stephen Curry");
  other = D.players.indexOf("LeBron James");
  if (other === id) other = D.players.indexOf("Stephen Curry");
  const t = D.teams.findIndex((_, i) => rosters[i].has(id));
  html("team", opts([[-1, "All teams"], ...list(D.teams)], t));
  roster();
  if (params.has("x")) {
    try {
      const a = +params.get("x"),
        b = +params.get("y"),
        period = +params.get("q"),
        time = params.get("time");
      sec = validate(period, time, a, b);
      x = a;
      y = b;
      q = period;
      $("period").value = q;
      $("time").value = time;
    } catch {}
  }
  where(x, y);
  $("team").onchange = () => {
    filters = {};
    if (!playerChoices().includes(id)) id = playerChoices()[0];
    roster();
    apply();
  };
  $("player").onfocus = (e) => e.target.select();
  $("player").oninput = () => {
    if (playerChoices().some((i) => D.players[i] === $("player").value))
      apply();
  };
  for (const el of ["period", "time", "x", "y", "player"])
    $(el).onchange = apply;
  $("predict").onclick = () => {
    if (apply() && innerWidth < 1100)
      $("view").scrollIntoView({ behavior: "smooth" });
  };
  $("best").onclick = () => {
    if (!apply()) return;
    const best = presets
      .map(([label, a, b]) => ({ ...shot(id, a, b, q, sec), label }))
      .sort((a, b) => b.ep - a.ep)[0];
    where(best.x, best.y);
    apply();
    $("bestNote").textContent =
      best.label + " · " + best.ep.toFixed(2) + " pts, highest of six presets.";
  };
  $("reset").onclick = () => {
    where(44, 22);
    apply();
  };
  presets.forEach(([name, a, b]) => {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.onclick = () => {
      where(a, b);
      apply();
    };
    $("presets").append(btn);
  });
  pages.forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => navigate(i);
    $("nav").append(b);
  });
  $("about").onclick = () => {
    navigate(4);
    scrollTo(0, 0);
  };
  $("share").onclick = async () => {
    if (!apply()) return;
    const u = new URL(location.href);
    u.search = new URLSearchParams({
      player: D.ids[id],
      x,
      y,
      q,
      time: $("time").value,
    });
    try {
      await navigator.clipboard.writeText(u.href);
      $("share").textContent = "Copied ✓";
      setTimeout(() => ($("share").textContent = "⤴  Share shot"), 1600);
    } catch {
      prompt("Copy this shot link", u.href);
    }
  };
  $("loading").hidden = true;
  $("app").hidden = false;
  render();
}
const modes = [
  "Make probability",
  "Expected points",
  "Historical FG%",
  "Shot frequency",
  "vs. league",
  "Makes & misses",
];
function court(key, i, m) {
  return `<article class="card court"><div class="row"><h2>${key === "main" ? "Shot map" : D.players[i]}</h2>${key === "main" ? '<select id="mode" aria-label="Map type">' + opts(list(modes), m) + "</select>" : '<span class="badge">' + (key === "historyCourt" ? "Historical" : pct(now(i).p)) + "</span>"}</div>
 <div class="stage"><canvas width="1000" height="940" tabindex="0" aria-label="Shot map for ${D.players[i]}. Click or use arrow keys to move." id="${key}"></canvas><div hidden class="tip" id="${key}Tip"></div></div>
 <div class="legend" id="${key}Scale"></div></article>`;
}
function color(t) {
  const colors = palette
    ? [
        [45, 42, 92],
        [73, 87, 158],
        [100, 155, 196],
        [166, 213, 220],
        [255, 245, 170],
      ]
    : [
        [59, 68, 126],
        [40, 131, 171],
        [57, 197, 159],
        [248, 210, 77],
        [255, 120, 63],
      ];
  const v = Math.max(0, Math.min(0.999, t)) * 4,
    k = Math.floor(v);
  return (
    "rgb(" +
    colors[k]
      .map((a, j) => Math.round(a + (v - k) * (colors[k + 1][j] - a)))
      .join(",") +
    ")"
  );
}
function draw(key, i, m, rows = byPlayer[i]) {
  const canvas = $(key),
    c = canvas.getContext("2d"),
    tip = $(key + "Tip");
  c.scale(20, 20);
  c.fillStyle = "#0c1117";
  c.fillRect(0, 0, 50, 47);
  const bins = new Map();
  function bin(a, b) {
    const j = Math.floor(b / 2.5),
      k = Math.min(19, Math.floor(a / 2.5));
    return j * 30 + k;
  }
  if (m >= 2)
    for (const r of rows) {
      const a = 25 + r[2] / 10,
        b = 5.25 + r[3] / 10;
      if (b > 47) continue;
      const k = bin(a, b);
      if (!bins.has(k)) bins.set(k, [0, 0, 0]);
      const f = bins.get(k);
      f[0]++;
      f[1] += r[4];
      f[2] += league.z[r[12]].fg;
      if (m === 5) {
        c.fillStyle = r[4] ? "#57efbdcc" : "#ff735eaa";
        c.beginPath();
        c.arc(a, b, 0.21, 0, 7);
        c.fill();
      }
    }
  const max = Math.max(1, ...[...bins.values()].map((f) => f[0]));
  const sample = (a, b) => {
    const s = shot(i, a, b, q, sec),
      f = bins.get(bin(a, b));
    if (m === 0) return [(s.p - 0.25) / 0.51, pct(s.p)];
    if (m === 1) return [(s.ep - 0.55) / 1.1, s.ep.toFixed(2) + " pts"];
    if (!f) return [null, "No attempts"];
    const [n, h, l] = f,
      delta = (h - l) / n;
    return [
      m === 3 ? Math.sqrt(n / max) : m === 4 ? 0.5 + delta : h / n,
      m === 4
        ? (delta * 100).toFixed(1) + " pp · " + n + " FGA"
        : h + "/" + n + " · " + pct(h / n),
      n,
    ];
  };
  if (m !== 5) {
    const step = m < 2 ? 1.18 : 2.5;
    for (let j = 0; j * step * 0.866 < 48; j++) {
      const b = m < 2 ? j * step * 0.866 + 0.35 : (j + 0.5) * step;
      if (b > 48) break;
      for (let a = m < 2 ? ((j % 2) * step) / 2 : step / 2; a < 51; a += step) {
        const [v, , n] = sample(a, b);
        if (v === null) continue;
        c.globalAlpha =
          m === 2 || m === 4 ? Math.min(0.96, 0.27 + n * 0.11) : 0.87;
        c.fillStyle = color(v);
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const theta = ((k + 0.5) * Math.PI) / 3;
          c.lineTo(
            a + Math.cos(theta) * step * 0.52,
            b + Math.sin(theta) * step * (m < 2 ? 0.52 : 0.59),
          );
        }
        c.closePath();
        c.fill();
      }
    }
  }
  c.globalAlpha = 1;
  c.strokeStyle = "#f0f5f9c9";
  c.lineWidth = 0.13;
  const line = (...pairs) => {
    c.beginPath();
    for (const [a, b] of pairs) c.lineTo(a, b);
    c.stroke();
  };
  const arc = (a, b, r, l = 0, h = 2 * Math.PI) => {
    c.beginPath();
    c.arc(a, b, r, l, h);
    c.stroke();
  };
  const ang = Math.acos(22 / 23.75),
    join = 5.25 + 23.75 * Math.sin(ang);
  c.strokeRect(0.07, 0.07, 49.86, 46.86);
  c.strokeRect(17, 0, 16, 19);
  arc(25, 19, 6, 0, Math.PI);
  c.setLineDash([0.55, 0.55]);
  arc(25, 19, 6, Math.PI, 2 * Math.PI);
  c.setLineDash([]);
  line([3, 0], [3, join]);
  line([47, 0], [47, join]);
  arc(25, 5.25, 23.75, ang, Math.PI - ang);
  arc(25, 5.25, 4, 0, Math.PI);
  arc(25, 47, 6, Math.PI, Math.PI * 2);
  c.strokeStyle = "white";
  c.lineWidth = 0.23;
  line([22, 4], [28, 4]);
  arc(25, 5.25, 0.75);
  c.setLineDash([0.5, 0.5]);
  c.lineWidth = 0.12;
  line([25, 5.25], [x, y]);
  c.setLineDash([]);
  c.fillStyle = "#0c0d11";
  c.beginPath();
  c.arc(x, y, 1.08, 0, 7);
  c.fill();
  arc(x, y, 1.08);
  c.fillStyle = "#ffcf3b";
  c.beginPath();
  c.arc(x, y, 0.52, 0, 7);
  c.fill();
  const labels = [
    ["25%", "76%+"],
    ["0.55", "1.65+"],
    ["0%", "100%"],
    ["1 FGA", max + " FGA"],
    ["−50 pp", "+50 pp"],
  ][m];
  html(
    key + "Scale",
    m === 5
      ? '<span class="mint">● Made</span><span style="color:#ff826f">● Missed</span>'
      : labels[0] +
          '<div class="ramp" ' +
          (palette
            ? 'style="background:linear-gradient(90deg,#2d2a5c,#49579e,#649bc4,#a6d5dc,#fff5aa)"'
            : "") +
          "></div>" +
          labels[1],
  );
  function loc(e) {
    const r = canvas.getBoundingClientRect();
    return [
      +((50 * (e.clientX - r.left)) / r.width).toFixed(2),
      +((47 * (e.clientY - r.top)) / r.height).toFixed(2),
    ];
  }
  canvas.onpointermove = (e) => {
    const [a, b] = loc(e);
    tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(58, a * 2)) + "%";
    tip.style.top = Math.max(0, b * 2 - 9) + "%";
    tip.textContent =
      sample(a, b)[1] + " · " + Math.hypot(a - 25, b - 5.25).toFixed(1) + " ft";
  };
  canvas.onpointerleave = () => (tip.hidden = true);
  canvas.onclick = (e) => {
    where(...loc(e));
    apply();
  };
  canvas.onkeydown = (e) => {
    const delta = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.key];
    if (delta) {
      e.preventDefault();
      where(
        Math.max(0, Math.min(50, x + delta[0])),
        Math.max(0, Math.min(47, y + delta[1])),
      );
      apply();
      $(key).focus();
    }
  };
}
function predictor() {
  const s = now(id),
    z = profiles[id].z[s.z],
    l = league.z[s.z],
    base = shot(id, x, y, q, sec, league).p;
  html(
    "view",
    `<div class="split"><div class="stack">${court("main", id, mode)}
 <div class="row"><small>${mode < 2 ? "Select a spot or use the arrow keys." : "All teams · frontcourt only · " + (mode === 4 ? "vs. zone averages" : mode === 3 ? "attempts per bin" : "makes / attempts") + "."}</small><button id="palette" class="link">${palette ? "Default colors" : "High contrast"}</button></div>
 </div><section class="card pad results"><div>
 <div class="row"><span class="cap">MAKE PROBABILITY</span><span class="badge">${s.value} PT</span></div>
 <div class="big gold">${(s.p * 100).toFixed(1)}<span>%</span></div>
 <h2>${D.players[id]}</h2><p>${zones[s.z]} · ${s.d.toFixed(1)} ft</p>
 <div class="track"><b style="width:${s.p * 100}%"></b></div><div class="row"><small>Make ${pct(s.p)}</small><small>Miss ${pct(1 - s.p)}</small></div>
 <hr><div class="row"><h3>Expected points</h3><h2 class="mint">${s.ep.toFixed(2)}</h2></div>
 ${kv("Player in zone", pct(z.fg) + " · " + z.m + "/" + z.n)}${kv("League in zone", pct(l.fg))}
 <details><summary>What affects this estimate?</summary><p>Using league shooting rates at the same spot and clock gives ${pct(base)}. Your player’s smoothed zone and shot-type rates shift that by ${((s.p - base) * 100).toFixed(1)} percentage points. ${z.n < 25 ? "Limited zone sample." : ""} History includes all teams.</p><h3>Shot breakdown</h3><p>Grouped Shapley values compare this shot with the mid-range preset at Q2 6:00 using league rates. Effects are in percentage points.</p><div id="effects"></div></details></div>
 <div><hr><h3>Simulate attempts</h3><p>Draw outcomes at this probability.</p><div class="tabs"><button id="one">1 shot</button><button id="many">1,000 shots</button></div><p class="mint" id="sim" aria-live="polite"></p></div></section>
 <div class="card pad wide"><div class="row"><h2>Shot history</h2><button class="link" id="clear">Clear</button></div><div class="history" id="history"></div></div></div>`,
  );
  const effect = explain(id, x, y, q, sec);
  html(
    "effects",
    kv("Reference", pct(effect.base)) +
      effect.deltas
        .map((v, j) =>
          kv(
            ["Location", "Period", "Time left", "Shooting history"][j],
            (v > 0 ? "+" : "") + (100 * v).toFixed(2) + " pp",
          ),
        )
        .join(""),
  );
  draw("main", id, mode);
  $("mode").onchange = (e) => {
    mode = +e.target.value;
    predictor();
  };
  $("palette").onclick = () => {
    palette = !palette;
    predictor();
  };
  for (const [key, n] of [
    ["one", 1],
    ["many", 1000],
  ])
    $(key).onclick = () => {
      const r = simulate(s, n);
      $("sim").textContent =
        n === 1
          ? r.made
            ? "Made · " + r.points + " points"
            : "Missed · 0 points"
          : r.made +
            " made · " +
            r.missed +
            " missed · " +
            num(r.points) +
            " points (" +
            pct(r.made / n) +
            ")";
    };
  const item = { id, x, y, q, time: $("time").value, p: s.p };
  if (JSON.stringify(historyList[0]) !== JSON.stringify(item))
    historyList.unshift(item);
  historyList.length = Math.min(8, historyList.length);
  function showHistory() {
    html(
      "history",
      historyList
        .map(
          (h, i) =>
            `<button data-i="${i}">${D.players[h.id]} · ${Math.hypot(h.x - 25, h.y - 5.25).toFixed(1)} ft · ${pct(h.p)}</button>`,
        )
        .join(""),
    );
    for (const b of $("history").children)
      b.onclick = () => {
        const h = historyList[b.dataset.i];
        $("team").value = -1;
        id = h.id;
        roster();
        where(h.x, h.y);
        $("time").value = h.time;
        $("period").value = h.q;
        apply();
      };
  }
  $("clear").onclick = () => {
    historyList = [];
    showHistory();
  };
  showHistory();
}
function zoneTable(rows) {
  return table(
    ["Zone", "Made", "FGA", "FG%", "Pts / shot"],
    groups(rows).map((v, i) => [
      zones[i],
      v.m,
      v.n,
      pct(v.fg),
      v.n ? v.ep.toFixed(2) : "—",
    ]),
  );
}
function analytics() {
  let rows = byPlayer[id].filter(
    (r) => +$("team").value < 0 || r[1] === +$("team").value,
  );
  const f = filters;
  const games = [...new Set(rows.map((r) => r[13]))];
  if (+f.games)
    rows = rows.filter((r) => games.slice(-f.games).includes(r[13]));
  rows = rows.filter(
    (r) =>
      (!f.home || +f.home === r[9]) &&
      (!f.opp || +f.opp === r[8]) &&
      (!f.act || +f.act === r[10]) &&
      (!f.period ||
        (+f.period === 7 ? r[5] >= 4 && r[6] <= 120 : r[5] === +f.period)) &&
      (!f.from || dateStr(r[7]) >= f.from) &&
      (!f.to || dateStr(r[7]) <= f.to),
  );
  const filter = (k, label, options) =>
    '<select aria-label="' +
    label +
    '" id="f' +
    k +
    '">' +
    opts([["", label], ...options], f[k] ?? "") +
    "</select>";
  const v = stats(rows),
    dates = [...new Set(rows.map((r) => r[7]))].slice(-20);
  const values = dates.map((i) => stats(rows.filter((r) => r[7] === i)));
  html(
    "view",
    `<div class="stack"><article class="card pad"><div class="row"><h2>${D.players[id]}</h2><button class="link" id="resetF">Clear filters</button></div><p>Filter historical attempts. Player estimates use the full sample.</p>
 <div class="filters">${filter("games", "All games", [
   [5, "Last 5 games"],
   [10, "Last 10 games"],
 ])}${filter("home", "All venues", [
   [1, "Home"],
   [0, "Away"],
 ])}${filter("opp", "All opponents", list(D.teams))}${filter("act", "All actions", list(D.actions))}${filter(
   "period",
   "All periods",
   [
     [1, "Q1"],
     [2, "Q2"],
     [3, "Q3"],
     [4, "Q4"],
     [5, "OT"],
     [6, "2OT"],
     [7, "Final 2 min · Q4 & OT"],
   ],
 )}
 <input type="date" aria-label="From date" id="ffrom" value="${f.from || ""}"><input type="date" aria-label="Through date" id="fto" value="${f.to || ""}"></div></article>
 ${metrics([
   ["Field goals", v.m + " / " + v.n],
   ["FG%", pct(v.fg)],
   ["Points", v.pts],
   ["Points / shot", v.n ? v.ep.toFixed(2) : "—"],
 ])}
 <div class="compare">${court("historyCourt", id, 5)}<div class="card pad"><h2>Recent shooting</h2><p>FG% by game date · last 20 matching dates</p>
 ${v.n ? '<svg viewBox="0 0 320 160" class="chart">' + values.map((a, i) => `<rect x="${(320 * i) / values.length}" y="${150 - 145 * a.fg}" width="${260 / values.length}" height="${Math.max(2, 145 * a.fg)}" rx="2" fill="#ffcf3b"><title>${dateStr(dates[i])} · ${a.m}/${a.n}</title></rect>`).join("") + '</svg><div class="row"><small>' + dateStr(dates[0]) + "</small><small>" + dateStr(dates.at(-1)) + "</small></div>" : "No attempts match."}
 <hr>${[0, 1]
   .map((i) => {
     const a = stats(rows.filter((r) => r[11] === i));
     return kv(i + 2 + " pointers", a.m + "/" + a.n + " · " + pct(a.fg));
   })
   .join(
     "",
   )}<small>Chart shows frontcourt locations. Totals include heaves.</small></div></div>
 <div class="card pad"><h2>Shot zones</h2>${zoneTable(rows)}</div>
 <div class="card pad"><h2>By opponent</h2>${table(
   ["Opponent", "FG", "FG%"],
   [...new Set(rows.map((r) => r[8]))].map((i) => {
     let a = stats(rows.filter((r) => r[8] === i));
     return [D.teams[i], a.m + "/" + a.n, pct(a.fg)];
   }),
 )}</div></div>`,
  );
  draw("historyCourt", id, 5, rows);
  for (const k of ["games", "home", "opp", "act", "period", "from", "to"])
    $("f" + k).onchange = (e) => {
      filters[k] = e.target.value;
      analytics();
    };
  $("resetF").onclick = () => {
    filters = {};
    analytics();
  };
}
function compare() {
  if (other === id) other = id === 0 ? 1 : 0;
  const ids = [id, other],
    s = now(id);
  html(
    "view",
    `<div class="stack"><div class="card pad"><div class="row"><h2>Same spot · ${s.d.toFixed(1)} ft</h2><span class="badge">${s.value} PT</span></div>
 <label for="other">Compare ${D.players[id]} with</label><select id="other">${opts(
   sorted(D.players.keys())
     .filter((i) => i !== id)
     .map((i) => [i, D.players[i]]),
   other,
 )}</select></div>
 <div class="compare">${court("left", id, 0)}${court("right", other, 0)}</div>
 <div class="card pad">${table(
   ["All teams", ...ids.map((i) => D.players[i])],
   [
     ["Make probability", ...ids.map((i) => pct(now(i).p))],
     ["Expected points", ...ids.map((i) => now(i).ep.toFixed(3))],
     ["FG% overall", ...ids.map((i) => pct(stats(byPlayer[i]).fg))],
     ...zones.map((name, z) => [
       name,
       ...ids.map((i) => {
         let s = profiles[i].z[z];
         return pct(s.fg) + " (" + s.m + "/" + s.n + ")";
       }),
     ]),
   ],
 )}</div></div>`,
  );
  draw("left", id, 0);
  draw("right", other, 0);
  $("other").onchange = (e) => {
    other = +e.target.value;
    compare();
  };
}
function leaders() {
  html(
    "view",
    `<div class="card pad"><div class="filters"><select id="rankZone" aria-label="Zone">${opts([[-1, "All zones"], ...list(zones)], -1)}</select><select id="rankMetric" aria-label="Rank by">${opts(
      [
        ["ep", "Points per shot"],
        ["fg", "FG%"],
        ["n", "Attempts"],
        ["pts", "Points"],
      ],
      "ep",
    )}</select><select id="min" aria-label="Minimum attempts">${opts(
      [1, 25, 50, 100, 250, 500].map((i) => [i, "Minimum " + i + " FGA"]),
      100,
    )}</select></div><p>Select a player to explore their shot chart. All teams combined.</p><div id="ranks"></div></div>`,
  );
  function rank() {
    const z = +$("rankZone").value,
      k = $("rankMetric").value;
    const a = profiles
      .map((pr, i) => ({ i, ...(z < 0 ? stats(byPlayer[i]) : pr.z[z]) }))
      .filter((s) => s.n >= +$("min").value)
      .sort((a, b) => b[k] - a[k] || b.n - a.n);
    html(
      "ranks",
      a.length
        ? table(
            ["Player", "FGM", "FGA", "FG%", "Points", "Pts / shot"],
            a.map((s, j) => [
              `${j + 1}. <button class="link" data-id="${s.i}">${D.players[s.i]}</button>`,
              s.m,
              s.n,
              pct(s.fg),
              s.pts,
              s.ep.toFixed(3),
            ]),
          )
        : "No players meet this threshold.",
    );
    $("ranks")
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            id = +b.dataset.id;
            $("team").value = -1;
            roster();
            filters = {};
            navigate(1);
            scrollTo(0, 0);
          }),
      );
  }
  for (const k of ["rankZone", "rankMetric", "min"]) $(k).onchange = rank;
  rank();
}
function modelPage() {
  const m = D.metrics;
  html(
    "view",
    `<div class="stack">${metrics([
      ["Brier ↓", m.brier.toFixed(5)],
      ["Log loss ↓", m.loss.toFixed(4)],
      ["ROC AUC", m.auc.toFixed(4)],
      ["Accuracy", pct(m.accuracy)],
      ["Precision", pct(m.precision)],
      ["Recall", pct(m.recall)],
      ["F1", m.f1.toFixed(3)],
    ])}
 <div class="compare"><div class="card pad"><h2>Calibration</h2><p>Horizontal axis · predicted make rate. Vertical axis · actual make rate. The diagonal represents perfect calibration.</p>
 <svg viewBox="0 0 300 240" class="chart"><path d="M40 10V210H240M40 210L240 10" fill="none" stroke="#657082" stroke-dasharray="4 3"/>${m.bins.map(([i, n, p, y]) => `<circle cx="${40 + 200 * p}" cy="${210 - 200 * y}" r="${3 + Math.sqrt(n) / 26}" fill="#ffcf3b"><title>${pct(p)} predicted · ${pct(y)} observed · ${n} shots</title></circle>`).join("")}<g fill="#aaa" font-size="10"><text x="8" y="14">100%</text><text x="25" y="225">0%</text><text x="228" y="225">100%</text></g></svg>
 ${kv("Training mean · Brier", m.baseline.toFixed(5))}${kv("Before calibration", m.raw.toFixed(5))}${kv("After calibration", m.brier.toFixed(5))}</div>
 <div class="card pad"><h2>Chronological evaluation</h2>${kv("Train · Oct 23 – Jan 31", num(m.train))}${kv("Calibrate · February", num(m.cal))}${kv("Test · Mar 1 – Apr 13", num(m.test))}
 <p>LightGBM uses 85 trees with distance, angle, court position, zone, shot value, period, clock and smoothed player shooting rates. Rates include previous dates only in evaluation. February scores fit a logistic calibration curve.</p><hr>
 <h3>Confusion matrix · 50% cutoff</h3>${table(
   ["Actual", "Predict miss", "Predict make"],
   m.cm.map((r, i) => [i ? "Make" : "Miss", ...r.map(num)]),
 )}
 <p>Test outcomes entered later player histories only after their game date. This benchmark trained on 523 players. For interactive use the trees were refit on all 564 players using the same February calibration map. The displayed test scores apply to the earlier model. Player histories combine teams. Players with few attempts lean toward fixed zone and shot-type priors.</p></div></div>
 <div class="card pad"><h2>Data &amp; methodology</h2><p>2024–25 shot chart sample · 1,029 games. Removed 179,232 repeated rows using game and event IDs. All 564 players are available. Zones use court geometry, with corner threes at 22 ft and the arc at 23.75 ft. Ten source labels disagree with geometry. Historical points use the recorded value. The interactive map covers the offensive half. Zone totals group deep heaves with above-the-break threes.</p><p>Team filters the roster and analytics. Opponent, action and venue filters describe historical shots only. The model cannot see defenders, score or shot clock. Late-game filters use time only. Expected points exclude free throws. Simulations draw independent attempts with a fixed probability. This sample does not cover every game.</p></div></div>`,
  );
}
load()
  .then(start)
  .catch((e) => {
    $("loading").textContent =
      "Could not load shot data. Use a current browser with gzip support and reload. " +
      e.message;
  });
