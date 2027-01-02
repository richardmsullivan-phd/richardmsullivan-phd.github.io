"use strict";
// All data are local. Observation columns in tracks.js:
// longitude, latitude, UTC minutes since 1970, kt, hPa, USA status,
// USA_RECORD=L, IBTrACS nature, original time index.
const $ = (id) => document.getElementById(id);
const modes = ["enso", "pdo", "amo", "nao"];
const names = {
  nino: "El Niño",
  nina: "La Niña",
  neutral: "Neutral",
  pos: "Positive",
  neg: "Negative",
  zero: "Zero",
};
const statusNames = {
  TD: "Tropical depression",
  TS: "Tropical storm",
  SD: "Subtropical depression",
  SS: "Subtropical storm",
  HU: "Hurricane",
  EX: "Extratropical",
  ET: "Extratropical",
  DB: "Disturbance",
  LO: "Low",
  WV: "Tropical wave",
};
const format = (t, clock = false) => {
  const d = new Date(t * 60000);
  return (
    d.getUTCDate() +
    " " +
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
      d.getUTCMonth()
    ] +
    " " +
    d.getUTCFullYear() +
    (clock ? " · " + d.toISOString().slice(11, 16) + " UTC" : "")
  );
};
const coord = (x, y) =>
  Math.abs(y).toFixed(2) +
  "°" +
  (y < 0 ? "S" : "N") +
  "  " +
  Math.abs(x).toFixed(2) +
  "°" +
  (x < 0 ? "W" : "E");
const val = (v, u) => (v == null ? "—" : v + " " + u);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tropical = (p) => ["HU", "TS", "TD"].includes(p[5]) || (!p[5] && p[7] === "TS");
const category = (w) => [64, 83, 96, 113, 137].filter((x) => w != null && w >= x).length;
const peakText = (s) =>
  val(s.peak?.[3], "kt") + (category(s.peak?.[3]) ? " · Cat " + category(s.peak[3]) : "");
const dateRange = (s) => format(s.pts[0][2]) + " – " + format(s.pts.at(-1)[2]);
function strongest(list) {
  return list.filter((p) => p[3] != null).sort((a, b) => b[3] - a[3])[0];
}
function stormLabel(s) {
  return s.name === "Unnamed" || !s.name ? "Unnamed " + s.code : s.name;
}
for (const s of storms) {
  s.label = stormLabel(s);
  // Left-endpoint estimate over recorded Atlantic intervals only.
  const minutes = s.pts
    .slice(0, -1)
    .reduce((sum, p, i) => sum + (tropical(p) ? s.pts[i + 1][2] - p[2] : 0), 0);
  s.duration =
    Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + (minutes % 60) + " min" : "");
  s.peak = strongest(s.pts.filter(tropical));
  // One layer per Atlantic track. Strong winds outside tropical stages do not count.
  s.h = Number(s.peak?.[3] >= 64);
  s.low = s.pts.filter((p) => p[4] != null).sort((a, b) => a[4] - b[4])[0];
  s.lands = s.pts.filter((p) => p[6]);
  s.land = strongest(s.lands) || s.lands[0];
  s.key = [s.label, s.y, s.id, s.code].join(" ").toLowerCase();
  const xs = s.pts.map((p) => p[0]),
    ys = s.pts.map((p) => p[1]);
  s.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const yearsList = Object.keys(years).map(Number).reverse();
let year = null,
  matchingStorms = [],
  filtered = [],
  landfallEvents = [],
  visibleLandfalls = [],
  selected = null,
  hover = null,
  hoverLandfallIndex = null,
  point = 0,
  enabled = false;
let W = 0,
  H = 0,
  cx = -55.5,
  cy = 32,
  z = 1,
  sx,
  sy,
  ratio,
  view,
  visible = [],
  cells = new Map(),
  frame = 0;
const map = $("map"),
  front = $("front"),
  base = $("base"),
  chart = $("chart");
const X = (x) => (x - cx) * sx + W / 2,
  Y = (y) => (cy - y) * sy + H / 2;
const lon = (x) => cx + (x - W / 2) / sx,
  lat = (y) => cy - (y - H / 2) / sy;
const inside = (x, y) => x >= 0 && x <= W && y >= 0 && y <= H;
const overlap = (b) => b[0] <= view[2] && b[2] >= view[0] && b[1] <= view[3] && b[3] >= view[1];

// Map interaction settings. The opacity applies to the whole track layer only.
const contextOpacity = 0.2;
const panMargin = 160; // CSS pixels of spare map on each side
const tracksLayer = document.createElement("canvas");
tracksLayer.id = "context-tracks";
tracksLayer.setAttribute("aria-hidden", "true");
base.after(tracksLayer);
const landfallsLayer = document.createElement("canvas");
landfallsLayer.id = "recorded-landfalls";
landfallsLayer.setAttribute("aria-hidden", "true");
tracksLayer.after(landfallsLayer);
const layers = [base, tracksLayer, landfallsLayer];
front.style.cursor = "default";
let centerX,
  centerY,
  paintedZoom,
  shiftX = 0,
  shiftY = 0;

function sizeLayers() {
  for (const layer of layers) {
    layer.style.pointerEvents = "none";
    layer.style.left = layer.style.top = -panMargin + "px";
    layer.style.width = W + 2 * panMargin + "px";
    layer.style.height = H + 2 * panMargin + "px";
    layer.style.willChange = "transform";
    resizeCanvas(layer);
  }
}

// Season and phase selection
for (const y of yearsList) $("season").add(new Option(y, y));
modes.forEach((id, i) => {
  const div = document.createElement("div");
  div.innerHTML =
    '<label for="' +
    id +
    '">' +
    id.toUpperCase() +
    ' <span id="v' +
    i +
    '" class="value"></span></label><select id="' +
    id +
    '"><option value="">Any phase</option></select>';
  $("modes").append(div);
  const keys = i === 0 ? ["nino", "neutral", "nina"] : ["pos", "neg", "zero"];
  for (const k of keys)
    if (yearsList.some((y) => years[y].m[i] === k)) $(id).add(new Option(names[k], k));
  $(id).onchange = () => chooseYear(null);
});
function chooseYear(y) {
  year = y;
  if (y) modes.forEach((m, i) => ($(m).value = years[y].m[i]));
  filter();
}
const trackEnabled = (s) => $(s.h ? "hurricanes" : "others").checked;
const anyTracksEnabled = () => $("hurricanes").checked || $("others").checked;
function updateEmpty(n = filtered.length, l = landfallEvents.length) {
  const tracks = anyTracksEnabled(), landfalls = $("landfalls").checked;
  $("empty").hidden = !!(n || l);
  if (n || l) return;
  if (!matchingStorms.length) {
    $("empty").textContent = "No matching storms. Try a broader phase selection.";
  } else if (!tracks && !landfalls) {
    $("empty").textContent = "No storm layers selected. Turn on tracks or recorded landfalls.";
  } else {
    const label = tracks && landfalls ? "tracks or recorded landfalls" : tracks ? "tracks" : "recorded landfalls";
    $("empty").textContent = filtered.length || landfallEvents.length
      ? "No " + label + " in view. Use the home button to return to the Atlantic."
      : "No " + label + " match the selected layers.";
  }
}
function filter(keep = false) {
  deselect();
  $("season").value = year || "";
  $("season").classList.toggle("active", !!year);
  const phases = modes.map((m, i) => {
    $(m).classList.toggle("active", !!$(m).value);
    $("v" + i).textContent = year ? years[year].v[i].toFixed(2) : "";
    return $(m).value;
  });
  const matches = yearsList.filter((y) => phases.every((v, i) => !v || v === years[y].m[i]));
  matchingStorms = storms.filter((s) => year ? year === s.y : matches.includes(s.y));
  filtered = matchingStorms.filter(trackEnabled);
  // Landfalls use the climate/year cohort, not the enabled track categories.
  landfallEvents = $("landfalls").checked
    ? matchingStorms.flatMap((s) => s.lands.map((p) => ({ s, p, index: s.pts.indexOf(p) })))
    : [];
  $("count").innerHTML =
    (year
      ? "Season " + year
      : matches.length === 75
        ? "1950–2024"
        : matches.length + " season" + (matches.length === 1 ? "" : "s")) +
    " <span> &nbsp;·&nbsp; " +
    filtered.length.toLocaleString("en-US") +
    " track" +
    (filtered.length === 1 ? "" : "s") +
    ($("landfalls").checked
      ? " &nbsp;·&nbsp; " + landfallEvents.length.toLocaleString("en-US") +
        " recorded landfall" + (landfallEvents.length === 1 ? "" : "s")
      : "") +
    "</span>";
  $("example").textContent = year ? "Compare seasons with these phases" : "Try a phase combination";
  $("yearsummary").textContent =
    (year ? "Years with the same four phases" : "Matching seasons") + " (" + matches.length + ")";
  $("years").replaceChildren(
    ...matches.map((y) => {
      const btn = document.createElement("button");
      btn.textContent = y;
      btn.setAttribute("aria-pressed", String(y === year));
      btn.onclick = () => chooseYear(y === year ? null : y);
      return btn;
    }),
  );
  $("matching").hidden = !matches.length;
  if (!keep) $("matching").open = matches.length <= 12;
  $("notice").hidden = !!year || matches.length >= 5 || !matches.length;
  $("notice").textContent = "Small sample. Interpret these seasons with care.";
  updateEmpty();
  draw();
}
$("season").onchange = (e) => chooseYear(+e.target.value || null);
$("example").onclick = () => {
  if (!year) {
    ["nino", "pos", "pos", "neg"].forEach((k, i) => ($(modes[i]).value = k));
    $("hurricanes").checked = $("others").checked = true;
  }
  chooseYear(null);
};
for (const id of ["hurricanes", "others", "landfalls"]) $(id).onchange = () => filter(true);
$("hover").onchange = () => {
  clearHover();
  updateHover();
};
$("reset").onclick = () => {
  modes.forEach((m) => ($(m).value = ""));
  $("hurricanes").checked = $("others").checked = true;
  $("landfalls").checked = $("countries").checked = false;
  $("hover").value = "auto";
  hideSearch();
  home();
  chooseYear(null);
};

// Map projection and navigation. Keep the center under the cursor during zoom.
function resizeCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  const width = Math.round(r.width * ratio);
  const height = Math.round(r.height * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
function pen(canvas) {
  const g = canvas.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return g;
}
function scale() {
  sx = Math.min(W / 95, H / 58.88) * z;
  sy = sx * 0.92;
  // Keep very tall or very wide windows within the coastline coverage.
  sx = Math.max(sx, W / 165);
  sy = Math.max(sy, H / 92);
}
function bound() {
  cx = clamp(cx, -122 + W / 2 / sx, 44 - W / 2 / sx);
  cy = clamp(cy, -7 + H / 2 / sy, 85 - H / 2 / sy);
  view = [lon(0), lat(H), lon(W), lat(0)];
}
function zoomTo(f, x = W / 2, y = H / 2) {
  const a = lon(x),
    b = lat(y);
  z = clamp(f, 1, 16);
  scale();
  cx += a - lon(x);
  cy += b - lat(y);
  requestDraw();
}
function home() {
  z = 1;
  cx = -55.5;
  cy = 32;
  requestDraw();
}
function fitTrack() {
  if (!selected) return;
  const [l, b, r, t] = selected.box;
  cx = (r + l) / 2;
  cy = (b + t) / 2;
  z = clamp(
    (0.78 * Math.min(W / (r - l || 1), H / ((t - b || 1) * 0.92))) / Math.min(W / 95, H / 58.88),
    1,
    16,
  );
  requestDraw();
}
$("fit").onclick = fitTrack;
$("plus").onclick = () => zoomTo(z * 1.55);
$("minus").onclick = () => zoomTo(z / 1.55);
$("home").onclick = home;
function fullLabel() {
  cancelGesture();
  clearHover();
  const active = document.fullscreenElement || $("atlas").classList.contains("expanded");
  $("full").title = active ? "Exit full screen" : "Full screen";
  $("full").setAttribute("aria-label", $("full").title);
  document.body.style.overflow = active ? "hidden" : "";
}
$("full").onclick = async () => {
  const a = $("atlas");
  if (a.dataset.switching) return;
  a.dataset.switching = "true";
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (a.classList.contains("expanded")) a.classList.remove("expanded");
    else {
      try {
        await a.requestFullscreen();
      } catch {
        a.classList.add("expanded");
      }
    }
  } finally {
    delete a.dataset.switching;
    fullLabel();
  }
};
document.addEventListener("fullscreenchange", fullLabel);
// A short drag is a compositor translation. Repaint on release, zoom,
// resize, or when the spare margin has been used up.
function panFrame() {
  frame = 0;
  bound();
  shiftX = (centerX - cx) * sx;
  shiftY = (cy - centerY) * sy;
  if (z !== paintedZoom || Math.max(Math.abs(shiftX), Math.abs(shiftY)) >= panMargin - 1) {
    draw();
    return;
  }
  for (const layer of layers) {
    layer.style.transform = "translate3d(" + shiftX + "px," + shiftY + "px,0)";
  }
  if (selected) overlay();
}
function schedulePan() {
  if (!frame) frame = requestAnimationFrame(panFrame);
}
function requestDraw() {
  $("tip").hidden = true;
  hover = null;
  hoverLandfallIndex = null;
  if (frame) cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    frame = 0;
    draw();
  });
}
function resize() {
  ratio = Math.min(2, window.devicePixelRatio || 1);
  W = map.clientWidth;
  H = map.clientHeight;
  if (!W || !H) return;
  sizeLayers();
  resizeCanvas(front);
  draw();
}
new ResizeObserver(resize).observe(map);
new ResizeObserver(() => {
  if (selected) plot();
}).observe(chart);

// Coastline vectors are stored as thousandths of a degree.
const caches = {};
function coasts(level) {
  if (!caches[level])
    caches[level] = shore[level].map((a) => {
      const path = new Path2D();
      let l = 180,
        r = -180,
        b = 90,
        t = -90;
      for (let j = 1; j < a.length; j += 2) {
        const x = a[j] / 1000,
          y = a[j + 1] / 1000;
        if (j === 1) path.moveTo(x, y);
        else path.lineTo(x, y);
        l = Math.min(x, l);
        r = Math.max(x, r);
        t = Math.max(t, y);
        b = Math.min(b, y);
      }
      path.closePath();
      return { path, box: [l, b, r, t], land: a[0] !== 2 };
    });
  return caches[level];
}
function background(g) {
  const sea = g.createLinearGradient(0, 0, W, H);
  sea.addColorStop(0, "#103343");
  sea.addColorStop(0.65, "#102c40");
  sea.addColorStop(1, "#0b2538");
  g.fillStyle = sea;
  g.fillRect(-panMargin, -panMargin, W + 2 * panMargin, H + 2 * panMargin);
  g.save();
  g.translate(X(0), Y(0));
  g.scale(sx, -sy);
  g.strokeStyle = "#a4bcb7";
  g.lineWidth = 0.65 / sx;
  g.lineJoin = "round";
  for (const a of coasts(z >= 5 ? "h" : z >= 2 ? "i" : "l")) {
    if (!overlap(a.box)) continue;
    g.fillStyle = a.land ? "#486771" : "#102d3e";
    g.fill(a.path);
    g.stroke(a.path);
  }
  if ($("countries").checked) {
    g.strokeStyle = "#c8d7ce89";
    g.lineWidth = 0.85 / sx;
    g.setLineDash([3.5 / sx, 2 / sx]);
    g.beginPath();
    for (const line of borders) {
      g.moveTo(line[0] / 1000, line[1] / 1000);
      for (let j = 2; j < line.length; j += 2) g.lineTo(line[j] / 1000, line[j + 1] / 1000);
    }
    g.stroke();
  }
  g.restore();
  const labels = [
    [-84, 39, "UNITED STATES", 1, 3],
    [-99.7, 22, "MEXICO", 1, 3],
    [-60, 3, "SOUTH AMERICA", 1, 2],
    [-11, 25, "AFRICA", 1, 3],
    [-40, 53, "NORTH ATLANTIC", 1, 2],
    [-88.5, 25.3, "Gulf of Mexico", 1.6, 5],
    [-74, 15.4, "Caribbean Sea", 1.5, 6],
    [-78.8, 21.5, "Cuba", 2, 12],
    [-76, 24.8, "Bahamas", 2.4, 11],
    [-70.5, 18.9, "Hispaniola", 3, 10],
    [-81.5, 27.8, "Florida", 3, 13],
    [-71.8, 43.4, "New England", 3, 10],
    [-64.8, 32.4, "Bermuda", 2.6, 16],
    [-66.4, 18.22, "Puerto Rico", 5, 16],
    [-77.3, 18.08, "Jamaica", 5, 16],
    [-89, 19.9, "Yucatán", 3, 16],
    [-59.55, 13.18, "Barbados", 5, 16],
    [-61, 15.5, "Lesser Antilles", 3, 5],
    [-64, 46, "Gulf of St. Lawrence", 4, 11],
    [-24, 16, "Cabo Verde", 3, 13],
    [-72.4, 40.82, "Long Island", 8, 16],
    [-75, 35.6, "Cape Hatteras", 6, 16],
    [-75.3, 23.2, "Long Island", 11, 16],
    [-74.1, 22.4, "Crooked Island", 11, 16],
    [-74.5, 23.6, "Rum Cay", 11, 16],
  ];
  g.textAlign = "center";
  for (const [x, y, name, min, max] of labels) {
    if (
      z < min ||
      z > max ||
      X(x) < -panMargin ||
      X(x) > W + panMargin ||
      Y(y) < -panMargin ||
      Y(y) > H + panMargin
    )
      continue;
    g.font = min === 1 ? "bold " + (W > 650 ? 11 : 9) + "px Arial" : "italic 13px Georgia";
    g.letterSpacing = min === 1 ? "1.8px" : "0px";
    g.fillStyle = min === 1 ? "#cee3e1bb" : "#e7f5f4dc";
    g.fillText(name, X(x), Y(y));
  }
  g.letterSpacing = "0px";
}

// Index visible line segments in screen coordinates. Distance is measured in CSS pixels.
const cellSize = 30;
function indexSegment(s, i, x, y, u, v) {
  const left = Math.min(x, u),
    right = Math.max(x, u),
    top = Math.min(y, v),
    bottom = Math.max(y, v);
  if (right < 0 || bottom < 0 || left > W || top > H) return false;
  const dx = u - x,
    dy = v - y;
  const seg = { s, i, x, y, dx, dy, d2: dx * dx + dy * dy };
  for (let a = Math.floor(left / cellSize); a <= Math.floor(right / cellSize); a++)
    for (let b = Math.floor(top / cellSize); b <= Math.floor(bottom / cellSize); b++) {
      const key = a * 10000 + b;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(seg);
    }
  return true;
}
function nearest(x, y, radius = 6, only = null) {
  let best = radius * radius,
    hit = null;
  const a = Math.floor(x / cellSize),
    b = Math.floor(y / cellSize);
  for (let i = a - 1; i <= a + 1; i++)
    for (let j = b - 1; j <= b + 1; j++) {
      for (const t of cells.get(i * 10000 + j) || []) {
        if (only && t.s !== only) continue;
        const dx = x - t.x,
          dy = y - t.y;
        const f = t.d2 ? clamp((dx * t.dx + dy * t.dy) / t.d2, 0, 1) : 0;
        const ds = (dx - f * t.dx) ** 2 + (dy - f * t.dy) ** 2;
        if (ds < best) {
          best = ds;
          hit = { s: t.s, index: t.i + (f > 0.5 ? 1 : 0) };
        }
      }
    }
  return hit;
}
function nearestLandfall(x, y, radius = 6, only = null) {
  let best = radius * radius, hit = null;
  for (const event of visibleLandfalls) {
    if (only && event.s !== only) continue;
    const d2 = (event.x - x) ** 2 + (event.y - y) ** 2;
    if (d2 <= best) {
      best = d2;
      hit = event;
    }
  }
  return hit;
}
function hitTargetText() {
  const tracks = anyTracksEnabled(), landfalls = $("landfalls").checked;
  return tracks && landfalls ? "a track or landfall" : tracks ? "a track" : landfalls ? "a landfall" : "";
}
function updateHover() {
  // A sparse regional view can support hover even with many seasons selected.
  const target = hitTargetText();
  const auto = !!year || visible.length <= 100 || (visible.length <= 250 && density < 0.78);
  enabled = !!target && ($("hover").value === "on" || ($("hover").value === "auto" && auto));
  $("hint").textContent = !target
    ? "Enable a storm layer to inspect storms."
    : enabled
      ? "Hover to preview. Click or tap to pin a storm."
      : $("hover").value === "off"
        ? "Click or tap " + target + " to inspect it."
        : "Hover paused in dense views. Zoom in or choose a season.";
}
let density = 0;
function draw() {
  if (!W || !H) return;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  scale();
  bound();
  centerX = cx;
  centerY = cy;
  paintedZoom = z;
  shiftX = shiftY = 0;
  for (const layer of layers) layer.style.transform = "translate3d(0,0,0)";
  // Paint beyond the viewport, but measure density and build hit targets
  // only for the actual visible area.
  view = [lon(-panMargin), lat(H + panMargin), lon(W + panMargin), lat(-panMargin)];
  const land = pen(base);
  land.translate(panMargin, panMargin);
  background(land);
  const g = pen(tracksLayer);
  g.clearRect(0, 0, W + 2 * panMargin, H + 2 * panMargin);
  g.translate(panMargin, panMargin);
  const paddedTracks = [];
  visible = [];
  cells.clear();
  let length = 0;
  for (const s of filtered) {
    if (!overlap(s.box)) continue;
    const path = new Path2D();
    let x,
      y,
      seen = false;
    s.pts.forEach((p, i) => {
      const u = X(p[0]),
        v = Y(p[1]);
      if (!i) path.moveTo(u, v);
      else {
        path.lineTo(u, v);
        if (indexSegment(s, i - 1, x, y, u, v)) {
          seen = true;
          length += Math.hypot(u - x, v - y);
        }
      }
      x = u;
      y = v;
    });
    s.path = path;
    paddedTracks.push(s);
    if (seen) visible.push(s);
  }
  density = (length * 6) / W / H;
  const n = visible.length;
  const opacity = clamp(5.6 / Math.sqrt(n || 1), 0.14, 0.96);
  g.lineJoin = g.lineCap = "round";
  g.lineWidth = n > 250 ? 1.15 : n > 90 ? 1.25 : n > 30 ? 1.45 : 1.85;
  for (const h of [0, 1]) {
    g.strokeStyle = h ? "#ffa660" : "#78c9f5";
    g.globalAlpha = opacity * (h ? 1 : 0.82);
    for (const s of paddedTracks) if (s.h === h) g.stroke(s.path);
  }
  g.globalAlpha = 1;
  // An independent canvas keeps landfalls visible even when tracks are hidden or faded.
  const markers = pen(landfallsLayer);
  markers.clearRect(0, 0, W + 2 * panMargin, H + 2 * panMargin);
  markers.translate(panMargin, panMargin);
  visibleLandfalls = [];
  for (const event of landfallEvents) {
    const x = X(event.p[0]), y = Y(event.p[1]);
    if (x < -panMargin || x > W + panMargin || y < -panMargin || y > H + panMargin) continue;
    dot(markers, x, y, z >= 3 ? 3.6 : 2.8, "#ffe192", "#172f40");
    if (inside(x, y)) visibleLandfalls.push({ ...event, x, y });
  }
  $("zoom").textContent = z.toFixed(1) + "×";
  $("visible").textContent = n.toLocaleString("en-US") + " track" + (n === 1 ? "" : "s") + " in view";
  updateEmpty(n, visibleLandfalls.length);
  updateHover();
  overlay();
}
function dot(g, x, y, r, color, border) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = border;
  g.lineWidth = 1.4;
  g.stroke();
}
function overlay() {
  const g = pen(front);
  g.clearRect(0, 0, W, H);
  const s = selected || hover;
  if (!s) return;
  const showTrack = trackEnabled(s) && s.path && overlap(s.box);
  if (!showTrack) {
    // Inspecting a marker must never turn a hidden track layer back on.
    const p = s.pts[selected ? point : hoverLandfallIndex];
    if (p?.[6] && $("landfalls").checked && inside(X(p[0]), Y(p[1]))) {
      dot(g, X(p[0]), Y(p[1]), 5, "#ffe192", "#fff");
    }
    if (selected && p) $("badge").classList.toggle("below", X(p[0]) < 320 && Y(p[1]) < 95);
    return;
  }
  // A highlight never changes the land or water colors.
  g.save();
  g.translate(shiftX, shiftY);
  g.lineJoin = g.lineCap = "round";
  g.lineWidth = selected ? 3.8 : 4.8;
  g.strokeStyle = "#071d2dba";
  g.stroke(s.path);
  g.lineWidth = selected ? 1.8 : 2.5;
  g.strokeStyle = "#ffe192";
  g.stroke(s.path);
  g.restore();
  if (!selected) return;
  const q = s.pts[point];
  $("badge").classList.toggle("below", X(q[0]) < 320 && Y(q[1]) < 95);
  let last = null;
  for (const p of s.pts) {
    const x = X(p[0]),
      y = Y(p[1]);
    if (!inside(x, y)) continue;
    if (!last || Math.hypot(x - last[0], y - last[1]) >= 9 || p[6]) {
      dot(g, x, y, p[6] ? 3.6 : 2.45, p[6] ? "#ff8242" : "#ffe192", "#172f40");
      last = [x, y];
    }
  }
  const p = s.pts[point];
  dot(g, X(p[0]), Y(p[1]), 6, "#ed7137", "#fff");
}
function clearHover() {
  hover = null;
  hoverLandfallIndex = null;
  $("tip").hidden = true;
  overlay();
}
function showTip(s, x, y, landfallIndex = null) {
  const t = $("tip");
  if (hover !== s || hoverLandfallIndex !== landfallIndex) {
    hover = s;
    hoverLandfallIndex = landfallIndex;
    overlay();
    const l = landfallIndex === null ? s.land : s.pts[landfallIndex];
    t.innerHTML =
      "<strong>" +
      s.label +
      " · " +
      s.y +
      "</strong><small>" +
      dateRange(s) +
      "</small>" +
      "Peak tropical wind &nbsp; " +
      peakText(s) +
      "<br>Minimum pressure &nbsp; " +
      val(s.low?.[4], "hPa") +
      "<br>" +
      (l
        ? (landfallIndex === null ? "Strongest flagged landfall" : "Recorded landfall") + " &nbsp; " +
          val(l[3], "kt") +
          "<small>" +
          format(l[2], true) +
          "</small>"
        : "No landfall flagged") +
      "<small>" +
      years[s.y].m
        .map((k, i) =>
          i === 0 ? names[k] : modes[i].toUpperCase() + " " + { pos: "+", neg: "−", zero: "0" }[k],
        )
        .join(" · ") +
      "</small>" +
      "<small>Click to inspect storm</small>";
  }
  t.hidden = false;
  t.style.left =
    clamp(x + 18 + t.offsetWidth > W ? x - 18 - t.offsetWidth : x + 18, 5, W - t.offsetWidth - 5) +
    "px";
  t.style.top = clamp(y - 25, 5, H - t.offsetHeight - 5) + "px";
}
function preview(x, y) {
  $("coords").textContent = coord(lon(x), lat(y));
  if (selected) {
    const hit = nearestLandfall(x, y, 7, selected) || nearest(x, y, 16, selected);
    if (hit && point !== hit.index) inspect(hit.index, false);
  } else if (enabled) {
    const landfall = nearestLandfall(x, y);
    const hit = landfall || nearest(x, y);
    if (hit) {
      showTip(hit.s, x, y, landfall ? landfall.index : null);
    } else if (hover) clearHover();
  }
}

// Pointer, touch, pinch and keyboard navigation
function local(e, el = front) {
  const b = el.getBoundingClientRect();
  return [e.clientX - b.left, e.clientY - b.top];
}
const pointers = new Map();
let moved = false,
  origin;
function gesture() {
  const [a, b] = [...pointers.values()];
  if (!b) return [a[0], a[1], 0];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])];
}
front.onpointerdown = (e) => {
  if (e.button !== 0) return;
  if (!pointers.size && frame) draw();
  front.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, local(e));
  if (pointers.size === 1) {
    moved = false;
    origin = local(e);
  } else moved = true;
  clearHover();
};
front.onpointermove = (e) => {
  const [x, y] = local(e);
  if (!pointers.has(e.pointerId)) {
    if (!frame && !pointers.size && e.pointerType !== "touch") preview(x, y);
    return;
  }
  if (!moved && Math.hypot(x - origin[0], y - origin[1]) < 4) return;
  moved = true;
  const [x0, y0, r0] = gesture();
  pointers.set(e.pointerId, [x, y]);
  const [u, v, r] = gesture();
  if (r0 && r) zoomTo((z * r) / r0, x0, y0);
  cx -= (u - x0) / sx;
  cy += (v - y0) / sy;
  bound();
  $("coords").textContent = "";
  if (pointers.size === 1) schedulePan();
  else requestDraw();
};
front.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size) return;
  if (moved) {
    requestDraw();
    return;
  }
  const [x, y] = local(e);
  const radius = e.pointerType === "touch" ? 16 : 7;
  const hit = nearestLandfall(x, y, radius) || nearest(x, y, radius);
  if (hit) pin(hit.s, hit.index);
  else deselect();
};
function cancelGesture() {
  if (!pointers.size) return;
  pointers.clear();
  moved = true;
  requestDraw();
}
front.onpointercancel = cancelGesture;
front.onlostpointercapture = (e) => {
  if (pointers.has(e.pointerId)) cancelGesture();
};
window.addEventListener("blur", cancelGesture);
front.onpointerleave = () => {
  if (!pointers.size) clearHover();
  $("coords").textContent = "";
};
front.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    zoomTo(
      z * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -180, 180) * 0.0028),
      ...local(e),
    );
  },
  { passive: false },
);
front.onkeydown = (e) => {
  switch (e.key) {
    case "Home":
      home();
      break;
    case "+":
    case "=":
      zoomTo(z * 1.5);
      break;
    case "-":
      zoomTo(z / 1.5);
      break;
    case "ArrowLeft":
      cx -= (W / sx) * 0.13;
      break;
    case "ArrowRight":
      cx += (W / sx) * 0.13;
      break;
    case "ArrowUp":
      cy += (H / sy) * 0.13;
      break;
    case "ArrowDown":
      cy -= (H / sy) * 0.13;
      break;
    default:
      return;
  }
  e.preventDefault();
  requestDraw();
};
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("results").hidden) hideSearch();
  else if ($("atlas").classList.contains("expanded")) $("full").click();
  else if (!document.fullscreenElement) deselect();
});

// Selection and linked time series
function deselect() {
  selected = null;
  tracksLayer.style.opacity = "1";
  $("badge").hidden = true;
  $("detail").hidden = true;
  const target = hitTargetText();
  $("instruction").textContent = "Scroll to zoom · Drag to pan" +
    (target ? " · Click " + target + " to inspect" : "");
  clearHover();
}
$("close").onclick = deselect;
function pin(s, i) {
  clearHover();
  selected = s;
  tracksLayer.style.opacity = String(contextOpacity);
  $("detail").hidden = false;
  $("instruction").textContent = trackEnabled(s)
    ? "Follow the gold track or scrub the chart · Orange points mark flagged landfalls"
    : "Scrub the chart · The track remains hidden by your layer settings";
  $("stormTitle").textContent = s.label + " · " + s.y;
  $("metadata").textContent =
    s.code + "  /  " + s.id + "   ·   " + dateRange(s) + "   ·   " + s.pts.length + " positions";
  const l = s.land;
  $("summary").innerHTML =
    "<div><strong>Peak tropical wind</strong>" +
    peakText(s) +
    "</div>" +
    "<div><strong>Minimum pressure</strong>" +
    val(s.low?.[4], "hPa") +
    "</div>" +
    "<div><strong>Est. tropical duration</strong>" +
    s.duration +
    "</div>" +
    "<div><strong>Strongest flagged landfall</strong>" +
    (l ? val(l[3], "kt") + "<br>" + format(l[2], true) : "None flagged") +
    "</div>";
  $("step").max = s.pts.length - 1;
  $("dates").innerHTML =
    "<span>" + format(s.pts[0][2]) + "</span><span>" + format(s.pts.at(-1)[2]) + "</span>";
  inspect(i, false);
}
function inspect(i, follow = true) {
  if (!selected) return;
  point = clamp(i, 0, selected.pts.length - 1);
  const p = selected.pts[point];
  $("step").value = point;
  const stage =
    statusNames[p[5]] ||
    { TS: "Tropical", SS: "Subtropical", ET: "Extratropical" }[p[7]] ||
    "Unclassified";
  const title = format(p[2], true) + " · " + stage + (p[6] ? " · Landfall" : "");
  $("readout").innerHTML =
    "<b>" +
    title +
    "</b><br>" +
    coord(p[0], p[1]) +
    ' &nbsp; <b class="wind">Wind ' +
    val(p[3], "kt") +
    '</b> &nbsp; <b class="pressure">Pressure ' +
    val(p[4], "hPa") +
    "</b>";
  $("badge").hidden = false;
  $("badge").innerHTML =
    "<b>" +
    selected.label +
    " · " +
    selected.y +
    "</b> &nbsp; " +
    format(p[2], true) +
    "<br>" +
    stage +
    " · " +
    val(p[3], "kt") +
    " · " +
    val(p[4], "hPa") +
    (p[6] ? " · Landfall" : "");
  $("step").setAttribute(
    "aria-valuetext",
    title + " " + coord(p[0], p[1]) + " " + val(p[3], "kt") + " " + val(p[4], "hPa"),
  );
  if (follow && (trackEnabled(selected) || (p[6] && $("landfalls").checked)) && !inside(X(p[0]), Y(p[1]))) {
    cx = p[0];
    cy = p[1];
    requestDraw();
  }
  overlay();
  plot();
}
$("step").oninput = (e) => inspect(+e.target.value);
function plot() {
  if (!selected || !chart.clientWidth) return;
  resizeCanvas(chart);
  const g = pen(chart),
    w = chart.clientWidth,
    h = chart.clientHeight;
  g.clearRect(0, 0, w, h);
  const pts = selected.pts,
    start = pts[0][2],
    duration = pts.at(-1)[2] - start || 1;
  const timeX = (p) => 32 + ((w - 68) * (p[2] - start)) / duration;
  const y = (v) => h - 14 - (h - 30) * v;
  g.font = "11px Arial";
  g.textBaseline = "middle";
  g.lineWidth = 1;
  for (const k of [0, 0.5, 1]) {
    g.fillStyle = "#dfe6e6";
    g.fillRect(32, y(k), w - 68, 1);
  }
  for (const col of [3, 4]) {
    const data = pts.map((p) => p[col]).filter((v) => v != null);
    if (!data.length) continue;
    const color = col === 3 ? "#b75927" : "#197ca2";
    const low = col === 3 ? 0 : Math.floor(Math.min(...data) / 10) * 10;
    const high = Math.max(low + 20, Math.ceil(Math.max(...data) / 20) * 20);
    const py = (p) => y((p[col] - low) / (high - low));
    g.textAlign = col === 3 ? "right" : "left";
    g.fillStyle = color;
    for (const k of [0, 0.5, 1]) g.fillText(low + (high - low) * k, col === 3 ? 26 : w - 30, y(k));
    g.strokeStyle = color;
    g.lineWidth = 1.9;
    g.beginPath();
    let gap = true;
    for (const p of pts) {
      if (p[col] == null) {
        gap = true;
        continue;
      }
      if (gap) g.moveTo(timeX(p), py(p));
      else g.lineTo(timeX(p), py(p));
      gap = false;
    }
    g.stroke();
    for (const p of pts) if (p[col] != null) g.fillRect(timeX(p) - 0.85, py(p) - 0.85, 1.7, 1.7);
    const q = pts[point];
    if (q[col] != null) dot(g, timeX(q), py(q), 4, color, "white");
  }
  g.fillStyle = "#1a384ba8";
  g.fillRect(timeX(pts[point]), 5, 1, h - 9);
}
function scrub(e) {
  const a = selected.pts;
  const t =
    a[0][2] +
    clamp((local(e, chart)[0] - 32) / (chart.clientWidth - 68), 0, 1) * (a.at(-1)[2] - a[0][2]);
  let i = 0;
  while (i + 1 < a.length && Math.abs(t - a[i + 1][2]) < Math.abs(t - a[i][2])) i++;
  if (i !== point) inspect(i);
}
chart.onpointerdown = scrub;
chart.onpointermove = (e) => {
  if (e.pointerType === "mouse" || e.buttons) scrub(e);
};

// Storm finder includes every season. Choosing a result isolates its season.
$("countries").onchange = requestDraw;
$("fold").onclick = () => {
  const open = $("atlas").classList.toggle("filtersOpen");
  $("fold").setAttribute("aria-expanded", String(open));
};
const search = $("search"),
  results = $("results");
function hideSearch() {
  results.hidden = true;
  search.value = "";
  search.setAttribute("aria-expanded", "false");
}
function findStorms() {
  const words = search.value.trim().toLowerCase().split(/\s+/);
  const found = (words[0] ? storms : filtered)
    .filter((s) => words.every((w) => s.key.includes(w)))
    .reverse();
  results.hidden = false;
  search.setAttribute("aria-expanded", "true");
  results.textContent = found.length ? "" : "No matches. Try a name, year or ID.";
  for (const s of found.slice(0, 60)) {
    const b = document.createElement("button");
    b.innerHTML =
      "<span>" + s.label + " · " + s.y + "</span><small>" + val(s.peak?.[3], "kt") + "</small>";
    b.onclick = () => {
      hideSearch();
      if (!filtered.includes(s) || !year) {
        $(s.h ? "hurricanes" : "others").checked = true;
        chooseYear(s.y);
      }
      pin(s, Math.max(0, s.pts.indexOf(s.peak)));
      fitTrack();
      front.focus({ preventScroll: true });
      map.scrollIntoView({ block: "nearest" });
    };
    results.append(b);
  }
  if (found.length > 60)
    results.insertAdjacentHTML(
      "beforeend",
      "<small>Showing 60 of " + found.length + ". Type to narrow the list.</small>",
    );
}
search.onfocus = search.oninput = findStorms;
search.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === "ArrowDown") {
    e.preventDefault();
    if (results.hidden) findStorms();
    const first = results.querySelector("button");
    if (e.key === "Enter") first?.click();
    else first?.focus();
  }
};
results.onkeydown = (e) => {
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    if (e.key === "ArrowUp") (e.target.previousElementSibling || search).focus();
    else e.target.nextElementSibling?.focus();
  }
};
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".search")) hideSearch();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".search")) hideSearch();
});
$("methods").addEventListener("toggle", () => {
  if ($("methods").open) $("methods").scrollIntoView({ block: "nearest" });
});
document.querySelector(".source").onclick = () => {
  $("methods").open = true;
};
filter();
resize();
