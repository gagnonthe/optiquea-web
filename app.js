"use strict";
/* Optiquea web — logique portée depuis Models.swift / LevelView.swift / ContentView.swift. */

const PAPER = "#faf5e6";
const RAY_COLORS = ["#d92b20", "#1450c8", "#0a8a33"]; // rouge, bleu, vert
const STARS_KEY = "optiquea.stars.v1";

/* ---------- Validation d'un tracé (TraceValidator) ---------- */
const ANCHOR_TOLERANCE = 2.2; // cm
const ANGLE_TOLERANCE = 4.5;  // degrés

function validateTrace(start, end, dashed, remaining) {
  const drawn = vSub(end, start);
  if (vLen(drawn) <= 1.0) {
    return { accepted: false, message: "Trace un rayon plus long, en partant d'un point entouré." };
  }
  const candidates = remaining
    .filter((s) => vDist(s.anchor, start) <= ANCHOR_TOLERANCE)
    .sort((a, b) => vDist(a.anchor, start) - vDist(b.anchor, start));
  if (candidates.length === 0) {
    return { accepted: false, message: "Pars d'un point entouré : sommet de l'objet, point d'impact sur la lentille ou foyer." };
  }
  let best = null;
  for (const s of candidates) {
    const angle = vAngleDeg(drawn, s.direction);
    let score = angle;
    let failure = null;
    if (angle > ANGLE_TOLERANCE) {
      failure = angle < 22 ? s.errorMessage
        : "Ce rayon ne suit aucune des règles attendues depuis ce point.";
    } else if (s.style === "dashed" && !dashed) {
      failure = "C'est un prolongement virtuel : trace-le en pointillés.";
      score += 2;
    } else if (s.style === "solid" && dashed) {
      failure = "C'est un rayon réel : trace-le en trait plein.";
      score += 2;
    } else if (vLen(drawn) < s.minLength) {
      failure = "Prolonge ton rayon plus loin.";
      score += 2;
    } else if (s.endPoint && vDist(end, s.endPoint) > s.endRadius) {
      failure = s.endErrorMessage;
      score += vDist(end, s.endPoint);
    }
    if (failure === null) {
      const snappedEnd = s.endPoint
        ? s.endPoint
        : vAdd(s.anchor, vMul(vNorm(s.direction), Math.max(vLen(drawn), s.minLength)));
      return { accepted: true, segment: s, snappedEnd };
    }
    if (best === null || score < best.score) best = { segment: s, score, failure };
  }
  return { accepted: false, message: best ? best.failure : "Ce rayon n'est pas correct." };
}

/* ---------- Progression (localStorage) ---------- */
function loadStars() {
  try {
    const raw = localStorage.getItem(STARS_KEY);
    if (!raw) return {};
    const dict = JSON.parse(raw);
    const out = {};
    for (const k of Object.keys(dict)) {
      const id = parseInt(k, 10);
      if (!Number.isNaN(id)) out[id] = dict[k];
    }
    return out;
  } catch (e) { return {}; }
}
function saveStars(stars) {
  try { localStorage.setItem(STARS_KEY, JSON.stringify(stars)); } catch (e) { /* stockage indisponible */ }
}

/* ---------- État ---------- */
let stars = loadStars();
let currentLevel = null;
let drawn = [];            // {segmentId, from, to, dashed, colorIndex}
let dashedMode = false;
let dragStart = null, dragCurrent = null, activePointerId = null;
let errors = 0, hintsUsed = 0, hintStep = 0;
let answers = {};          // index question -> index option
let conclusionChecked = false;
let finished = false;

const $ = (id) => document.getElementById(id);
const remainingSegments = () =>
  currentLevel.segments.filter((s) => !drawn.some((d) => d.segmentId === s.id));
const constructionDone = () => remainingSegments().length === 0;
const isUnlocked = (level) =>
  level.id === 1 || (stars[level.id - 1] || 0) > 0 || (stars[level.id] || 0) > 0;

function starsHTML(n) {
  let html = "";
  for (let i = 1; i <= 3; i++) html += i <= n ? "★" : '<span class="off">★</span>';
  return html;
}

/* ---------- Accueil ---------- */
function renderHome() {
  currentLevel = null;
  $("homeView").classList.remove("hidden");
  $("levelView").classList.add("hidden");
  $("backBtn").classList.add("hidden");
  $("resetBtn").classList.remove("hidden");
  $("pageTitle").textContent = "Optiquea";
  const total = Object.values(stars).reduce((a, b) => a + b, 0);
  $("totalStars").textContent = "★ " + total + "/" + (LEVELS.length * 3);

  const list = $("chapterList");
  list.innerHTML = "";
  for (const chapter of CHAPTERS) {
    const h = document.createElement("h2");
    h.className = "chapter-title";
    h.textContent = chapter;
    list.appendChild(h);
    const wrap = document.createElement("div");
    wrap.className = "level-list";
    for (const level of LEVELS.filter((l) => l.chapter === chapter)) {
      const unlocked = isUnlocked(level);
      const row = document.createElement("button");
      row.type = "button";
      row.className = "level-row" + (unlocked ? "" : " locked");
      row.disabled = !unlocked;
      row.innerHTML =
        '<span class="level-num">' + level.id + "</span>" +
        '<span class="level-text"><span class="level-name"></span><br>' +
        '<span class="level-data"></span></span>' +
        (unlocked
          ? '<span class="level-stars">' + starsHTML(stars[level.id] || 0) + "</span>"
          : '<span class="lock">Verrouillé</span>');
      row.querySelector(".level-name").textContent = level.title;
      row.querySelector(".level-data").textContent = level.dataLine;
      if (unlocked) row.addEventListener("click", () => openLevel(level.id));
      wrap.appendChild(row);
    }
    list.appendChild(wrap);
  }
  window.scrollTo(0, 0);
}

/* ---------- Niveau ---------- */
function openLevel(id) {
  currentLevel = LEVELS.find((l) => l.id === id);
  if (!currentLevel) return;
  drawn = []; dashedMode = false;
  dragStart = dragCurrent = null; activePointerId = null;
  errors = 0; hintsUsed = 0; hintStep = 0;
  answers = {}; conclusionChecked = false; finished = false;

  $("homeView").classList.add("hidden");
  $("levelView").classList.remove("hidden");
  $("backBtn").classList.remove("hidden");
  $("resetBtn").classList.add("hidden");
  $("pageTitle").textContent = "Niveau " + currentLevel.id + " — " + currentLevel.title;
  $("statement").textContent = currentLevel.statement;
  $("dataLine").textContent = currentLevel.dataLine;
  $("objective").textContent = "Objectif : " + currentLevel.objective;
  $("reflex").textContent = "Réflexe : " + currentLevel.reflex;
  $("conclusionSection").classList.add("hidden");
  $("successSection").classList.add("hidden");
  setMessage("", false);
  updateTools();
  updateProgress();
  resizeCanvas();
  window.scrollTo(0, 0);
}

function updateProgress() {
  const total = Math.max(currentLevel.segments.length, 1);
  $("progressLabel").textContent =
    "Rayons construits : " + drawn.length + "/" + currentLevel.segments.length;
  $("progressFill").style.width = (100 * drawn.length / total) + "%";
}

function setMessage(text, isError) {
  const el = $("message");
  if (!text) { el.classList.add("hidden"); el.textContent = ""; return; }
  el.textContent = text;
  el.className = "message " + (isError ? "error" : "ok");
}

function updateTools() {
  const done = constructionDone();
  $("solidBtn").classList.toggle("active", !dashedMode);
  $("dashedBtn").classList.toggle("active", dashedMode);
  $("solidBtn").disabled = done;
  $("dashedBtn").disabled = done;
  $("undoBtn").disabled = drawn.length === 0 || finished;
  $("clearBtn").disabled = drawn.length === 0 || finished;
  $("hintBtn").disabled = done;
}

function handleTrace(start, end) {
  if (constructionDone() || finished) return;
  const verdict = validateTrace(start, end, dashedMode, remainingSegments());
  if (verdict.accepted) {
    drawn.push({
      segmentId: verdict.segment.id,
      from: verdict.segment.anchor,
      to: verdict.snappedEnd,
      dashed: dashedMode,
      colorIndex: verdict.segment.colorIndex
    });
    hintStep = 0;
    if (constructionDone()) {
      setMessage("Construction complète. Réponds à la conclusion ci-dessous.", false);
      renderConclusion();
    } else {
      setMessage("Rayon juste : " + verdict.segment.name.toLowerCase() + ".", false);
    }
  } else {
    errors += 1;
    setMessage(verdict.message, true);
  }
  updateTools();
  updateProgress();
  drawScene();
}

function giveHint() {
  const next = remainingSegments()[0];
  if (!next) return;
  hintsUsed += 1;
  if (hintStep === 0) {
    setMessage("Indice — " + next.name + " : " + next.hint1, false);
    hintStep = 1;
  } else {
    setMessage("Indice précis — " + next.name + " : " + next.hint2, false);
    hintStep = 0;
  }
}

function restartLevel() {
  drawn = []; answers = {}; conclusionChecked = false; finished = false;
  errors = 0; hintsUsed = 0; hintStep = 0;
  $("conclusionSection").classList.add("hidden");
  $("successSection").classList.add("hidden");
  setMessage("", false);
  updateTools(); updateProgress(); drawScene();
}

/* ---------- Conclusion ---------- */
function renderConclusion() {
  const section = $("conclusionSection");
  section.classList.remove("hidden");
  const wrap = $("conclusionQuestions");
  wrap.innerHTML = "";
  currentLevel.conclusion.forEach((q, qi) => {
    const block = document.createElement("div");
    block.className = "question";
    const prompt = document.createElement("p");
    prompt.className = "question-prompt";
    prompt.textContent = q.prompt;
    block.appendChild(prompt);
    q.options.forEach((option, oi) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn" + (answers[qi] === oi ? " selected" : "");
      let mark = "";
      if (conclusionChecked && oi === q.correctIndex) mark = '<span class="mark good">✓</span>';
      else if (conclusionChecked && answers[qi] === oi) mark = '<span class="mark bad">✗</span>';
      btn.innerHTML = '<span class="radio"></span><span class="option-text"></span>' + mark;
      btn.querySelector(".option-text").textContent = option;
      btn.addEventListener("click", () => {
        answers[qi] = oi;
        renderConclusion();
      });
      block.appendChild(btn);
    });
    if (conclusionChecked) {
      const exp = document.createElement("p");
      exp.className = "explanation";
      exp.textContent = q.explanation;
      block.appendChild(exp);
    }
    wrap.appendChild(block);
  });
  $("validateBtn").disabled =
    Object.keys(answers).length !== currentLevel.conclusion.length;
}

function checkConclusion() {
  conclusionChecked = true;
  const allCorrect = currentLevel.conclusion.every((q, qi) => answers[qi] === q.correctIndex);
  renderConclusion();
  if (allCorrect) {
    let earned;
    if (errors === 0 && hintsUsed === 0) earned = 3;
    else if (errors <= 2 && hintsUsed <= 2) earned = 2;
    else earned = 1;
    finished = true;
    if (earned > (stars[currentLevel.id] || 0)) {
      stars[currentLevel.id] = earned;
      saveStars(stars);
    }
    setMessage("", false);
    $("successStars").innerHTML = starsHTML(earned);
    $("successNextBtn").classList.toggle("hidden", currentLevel.id >= LEVELS.length);
    $("successSection").classList.remove("hidden");
    updateTools();
    $("successSection").scrollIntoView({ behavior: "smooth", block: "center" });
  } else {
    errors += 1;
    setMessage("Conclusion à corriger : regarde les explications et réessaie.", true);
  }
}

/* ---------- Rendu de la scène (SceneRenderer) ---------- */
const canvas = $("scene");
const ctx = canvas.getContext("2d");
let view = { width: 0, height: 0, scale: 1, originX: 0, originY: 0 };

function resizeCanvas() {
  if (!currentLevel) return;
  const b = currentLevel.bounds;
  const cssWidth = canvas.parentElement.clientWidth;
  const aspect = (b.maxX - b.minX) / (b.maxY - b.minY);
  let cssHeight = cssWidth / aspect;
  const maxHeight = Math.min(560, window.innerHeight * 0.72);
  let width = cssWidth;
  if (cssHeight > maxHeight) {
    cssHeight = maxHeight;
    width = cssHeight * aspect;
  }
  canvas.style.width = width + "px";
  canvas.style.height = cssHeight + "px";
  canvas.style.margin = "0 auto";
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  const sx = width / (b.maxX - b.minX);
  const sy = cssHeight / (b.maxY - b.minY);
  view.scale = Math.min(sx, sy);
  view.width = width;
  view.height = cssHeight;
  view.originX = (width - (b.maxX - b.minX) * view.scale) / 2;
  view.originY = (cssHeight - (b.maxY - b.minY) * view.scale) / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene();
}

function toScreen(p) {
  const b = currentLevel.bounds;
  return {
    x: view.originX + (p.x - b.minX) * view.scale,
    y: view.originY + (b.maxY - p.y) * view.scale
  };
}
function toScene(px, py) {
  const b = currentLevel.bounds;
  return V(
    b.minX + (px - view.originX) / view.scale,
    b.maxY - (py - view.originY) / view.scale
  );
}

function strokeSegment(from, to, color, dashed, width) {
  const a = toScreen(from), b = toScreen(to);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.setLineDash(dashed ? [7, 6] : []);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Pointe de flèche au milieu, dans le sens de propagation.
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.max(Math.hypot(dx, dy), 0.001);
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(mid.x + ux * 7, mid.y + uy * 7);
  ctx.lineTo(mid.x - ux * 5 + px * 5, mid.y - uy * 5 + py * 5);
  ctx.moveTo(mid.x + ux * 7, mid.y + uy * 7);
  ctx.lineTo(mid.x - ux * 5 - px * 5, mid.y - uy * 5 - py * 5);
  ctx.stroke();
  ctx.restore();
}

function drawText(text, pos, size, color) {
  const p = toScreen(pos);
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = "600 " + size + "px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, p.x, p.y);
  ctx.restore();
}

function drawLens(lens) {
  const top = toScreen(V(lens.x, lens.halfHeight));
  const bottom = toScreen(V(lens.x, -lens.halfHeight));
  ctx.save();
  ctx.strokeStyle = lens.color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.stroke();
  // Pointes de flèche : vers l'extérieur si convergente, vers l'intérieur si divergente.
  const s = lens.focal > 0 ? 1 : -1;
  ctx.lineWidth = 2.5;
  for (const [point, dirY] of [[top, -1], [bottom, 1]]) {
    const tipY = point.y - dirY * s * 12;
    ctx.beginPath();
    ctx.moveTo(point.x, tipY);
    ctx.lineTo(point.x - 6, tipY + dirY * s * 10);
    ctx.moveTo(point.x, tipY);
    ctx.lineTo(point.x + 6, tipY + dirY * s * 10);
    ctx.stroke();
  }
  ctx.restore();
  if (lens.label) {
    drawText(lens.label, V(lens.x, lens.halfHeight + 1.1), 13, lens.color);
  }
}

function drawScene() {
  if (!currentLevel) return;
  const level = currentLevel;
  const b = level.bounds;
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, view.width, view.height);

  // Grille tous les 5 cm
  ctx.strokeStyle = "rgba(22,19,12,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(b.minX / 5) * 5; x <= b.maxX; x += 5) {
    const p1 = toScreen(V(x, b.minY)), p2 = toScreen(V(x, b.maxY));
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
  }
  for (let y = Math.ceil(b.minY / 5) * 5; y <= b.maxY; y += 5) {
    const p1 = toScreen(V(b.minX, y)), p2 = toScreen(V(b.maxX, y));
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
  }
  ctx.stroke();

  // Axe optique orienté
  ctx.strokeStyle = "rgba(22,19,12,0.55)";
  ctx.lineWidth = 1.5;
  const ax1 = toScreen(V(b.minX, 0)), ax2 = toScreen(V(b.maxX, 0));
  ctx.beginPath();
  ctx.moveTo(ax1.x, ax1.y); ctx.lineTo(ax2.x, ax2.y);
  ctx.stroke();
  const tip = toScreen(V(b.maxX - 0.4, 0));
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x - 10, tip.y - 4);
  ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x - 10, tip.y + 4);
  ctx.stroke();

  // Plans focaux
  for (const plane of level.focalPlanes) {
    const p1 = toScreen(V(plane.x, b.minY + 0.5));
    const p2 = toScreen(V(plane.x, b.maxY - 0.5));
    ctx.save();
    ctx.strokeStyle = "rgba(107,100,85,0.8)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
    drawText(plane.label, V(plane.x, b.maxY - 0.6), 11, "#6b6455");
  }

  // Segments donnés dans l'énoncé
  for (const s of level.givenSegments) {
    strokeSegment(s.from, s.to, s.color, s.dashed, 2.5);
  }

  // Lentilles
  for (const lens of level.lenses) drawLens(lens);

  // Objet AB
  if (level.object) {
    const o = level.object;
    strokeSegment(V(o.x, 0), V(o.x, o.height), "#16130c", false, 3.5);
    drawText("A", V(o.x - 0.9, -1.2), 15, "#16130c");
    drawText("B", V(o.x - 0.9, o.height + 0.5), 15, "#16130c");
  }

  // Rayons validés, verrouillés
  for (const d of drawn) {
    strokeSegment(d.from, d.to, RAY_COLORS[d.colorIndex % RAY_COLORS.length], d.dashed, 3);
  }

  // Points d'ancrage des rayons restants, entourés en orange
  const anchors = [];
  for (const s of remainingSegments()) {
    if (!anchors.some((a) => vDist(a, s.anchor) < 0.1)) anchors.push(s.anchor);
  }
  for (const anchor of anchors) {
    const c = toScreen(anchor);
    ctx.save();
    ctx.strokeStyle = "#e07b00";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e07b00";
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Aperçu du tracé en cours
  if (dragStart && dragCurrent) {
    strokeSegment(dragStart, dragCurrent, "#6b6455", dashedMode, 2.5);
  }

  // Étiquettes de points (F, F', O, I…)
  for (const label of level.pointLabels) {
    drawText(label.text, V(label.position.x + label.dx, label.position.y + label.dy), 15, "#16130c");
    const c = toScreen(label.position);
    ctx.save();
    ctx.fillStyle = "#16130c";
    ctx.beginPath();
    ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Échelle 5 cm
  const scaleY = b.minY + 0.7, scaleX = b.minX + 1;
  const s1 = toScreen(V(scaleX, scaleY)), s2 = toScreen(V(scaleX + 5, scaleY));
  ctx.save();
  ctx.strokeStyle = "#16130c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y);
  ctx.stroke();
  ctx.restore();
  drawText("5 cm", V(scaleX + 2.5, scaleY + 0.8), 11, "#16130c");

  ctx.restore();
}

/* ---------- Tracé tactile / Apple Pencil (Pointer Events) ---------- */
function pointerScenePos(event) {
  const rect = canvas.getBoundingClientRect();
  return toScene(event.clientX - rect.left, event.clientY - rect.top);
}

canvas.addEventListener("pointerdown", (event) => {
  if (!currentLevel || constructionDone() || finished) return;
  if (activePointerId !== null) return;
  activePointerId = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  dragStart = pointerScenePos(event);
  dragCurrent = dragStart;
  event.preventDefault();
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== activePointerId || !dragStart) return;
  dragCurrent = pointerScenePos(event);
  drawScene();
  event.preventDefault();
});
function endPointer(event, cancelled) {
  if (event.pointerId !== activePointerId) return;
  const start = dragStart;
  const end = pointerScenePos(event);
  dragStart = dragCurrent = null;
  activePointerId = null;
  if (!cancelled && start) handleTrace(start, end);
  else drawScene();
}
canvas.addEventListener("pointerup", (event) => endPointer(event, false));
canvas.addEventListener("pointercancel", (event) => endPointer(event, true));

/* ---------- Boutons ---------- */
$("backBtn").addEventListener("click", renderHome);
$("resetBtn").addEventListener("click", () => {
  if (window.confirm("Effacer toutes les étoiles et reverrouiller les niveaux ?")) {
    stars = {};
    saveStars(stars);
    renderHome();
  }
});
$("solidBtn").addEventListener("click", () => { dashedMode = false; updateTools(); });
$("dashedBtn").addEventListener("click", () => { dashedMode = true; updateTools(); });
$("undoBtn").addEventListener("click", () => {
  drawn.pop();
  setMessage("", false);
  updateTools(); updateProgress(); drawScene();
});
$("clearBtn").addEventListener("click", () => {
  drawn = [];
  setMessage("", false);
  updateTools(); updateProgress(); drawScene();
});
$("hintBtn").addEventListener("click", giveHint);
$("restartBtn").addEventListener("click", restartLevel);
$("validateBtn").addEventListener("click", checkConclusion);
$("successBackBtn").addEventListener("click", renderHome);
$("successNextBtn").addEventListener("click", () => {
  if (currentLevel && currentLevel.id < LEVELS.length) openLevel(currentLevel.id + 1);
});
window.addEventListener("resize", () => { if (currentLevel) resizeCanvas(); });
window.addEventListener("orientationchange", () => {
  setTimeout(() => { if (currentLevel) resizeCanvas(); }, 150);
});

/* ---------- Démarrage + PWA ---------- */
renderHome();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* hors-ligne indisponible, app utilisable quand même */ });
  });
}
