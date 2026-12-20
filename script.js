"use strict";

const INITIAL = 50000;
const RATE = 25;          // new logs per second
const ROW = 22;           // px, must match .log-row in style.css
const MAX_NODES = 60;
const OVERSCAN = 5;
const MAX_LOGS = 200000;  // oldest logs are dropped past this, to bound memory
const TRIM = 10000;

const $ = (id) => document.getElementById(id);
const viewport = $("viewport"), spacer = $("spacer"), rows = $("rows");
const search = $("search"), regex = $("regex"), latest = $("latest");

let logs = [];
let filtered = [];             // logs that pass the level filter
let matches = [];              // positions in filtered that match the search
const levels = new Set(["INFO", "WARN", "ERROR", "DEBUG"]);
let pattern = null;            // RegExp for the current search, or null
let current = null;            // the log selected by Next / Previous
let pinned = true;             // follow new logs
let lastTop = 0;               // scrollTop after our own last update
let paused = false;
let lastTick = performance.now();
let queued = false;
const pool = [];               // reused .log-row elements

/* ---------- data ---------- */

const matchesSearch = (log) => pattern !== null && log.text.search(pattern) !== -1;

function addLog(log) {
  logs.push(log);
  if (!levels.has(log.level)) return;
  filtered.push(log);
  if (matchesSearch(log)) matches.push(filtered.length - 1);
}

function findMatches() {
  matches = [];
  if (pattern) {
    for (let i = 0; i < filtered.length; i++) {
      if (matchesSearch(filtered[i])) matches.push(i);
    }
  }
}

function applyFilter() {
  filtered = logs.filter((log) => levels.has(log.level));
  findMatches();
}

function trim() {
  if (logs.length <= MAX_LOGS) return;
  const before = filtered.length;
  logs = logs.slice(TRIM);
  applyFilter();
  // Keep the same lines on screen after the old ones are gone.
  if (!pinned) {
    viewport.scrollTop -= (before - filtered.length) * ROW;
    lastTop = viewport.scrollTop;
  }
}

/* ---------- drawing ---------- */

function fill(row, log) {
  row.className = `log-row ${log.level}${log === current ? " current" : ""}`;
  if (!matchesSearch(log)) {
    row.textContent = log.text; // textContent never runs markup
    return;
  }
  const parts = [];
  let end = 0;
  for (const hit of log.text.matchAll(pattern)) {
    if (!hit[0]) continue;
    const mark = document.createElement("mark");
    mark.textContent = hit[0];
    parts.push(log.text.slice(end, hit.index), mark);
    end = hit.index + hit[0].length;
  }
  row.replaceChildren(...parts, log.text.slice(end));
}

function render() {
  queued = false;
  // A smaller scrollTop than we left means the user scrolled up.
  if (viewport.scrollTop < lastTop - 1) pinned = false;

  spacer.style.height = `${filtered.length * ROW}px`;
  if (pinned) viewport.scrollTop = viewport.scrollHeight;
  lastTop = viewport.scrollTop;

  const start = Math.max(0, Math.floor(lastTop / ROW) - OVERSCAN);
  const wanted = Math.ceil(viewport.clientHeight / ROW) + OVERSCAN * 2;
  const count = Math.max(0, Math.min(MAX_NODES, wanted, filtered.length - start));

  // Reuse the same elements; only add or remove when the count changes.
  while (pool.length < count) {
    const row = document.createElement("div");
    pool.push(row);
    rows.append(row);
  }
  while (pool.length > count) pool.pop().remove();
  for (let i = 0; i < count; i++) fill(pool[i], filtered[start + i]);
  rows.style.transform = `translateY(${start * ROW}px)`;

  latest.hidden = pinned;
  $("total").textContent = logs.length.toLocaleString();
  $("filtered").textContent = filtered.length.toLocaleString();
  $("nodes").textContent = document.querySelectorAll(".log-row").length;
  const at = current ? matches.indexOf(filtered.indexOf(current)) : -1;
  $("match-count").textContent = !pattern ? "" :
    `${(at + 1).toLocaleString()} of ${matches.length.toLocaleString()} matches`;
}

// Many changes in one frame cause only one redraw.
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(render);
}

/* ---------- stream and scrolling ---------- */

// Counts elapsed time, so a throttled background tab still keeps 25 per second.
function tick() {
  const now = performance.now();
  if (paused) {
    lastTick = now;
    return;
  }
  const due = Math.floor((now - lastTick) * RATE / 1000);
  if (due < 1) return;
  lastTick += due * 1000 / RATE;
  for (let i = 0; i < Math.min(due, 2500); i++) addLog(createLog());
  trim();
  schedule();
}

function onScroll() {
  const top = viewport.scrollTop;
  if (viewport.scrollHeight - top - viewport.clientHeight < 2) pinned = true;
  else if (top < lastTop - 1) pinned = false;
  lastTop = top;
  schedule();
}

/* ---------- search ---------- */

function updateSearch() {
  const query = search.value;
  pattern = null;
  current = null;
  search.classList.remove("error");
  if (query) {
    const source = regex.checked ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      pattern = new RegExp(source, "gi");
    } catch (error) {
      search.classList.add("error");
    }
  }
  findMatches();
  render();
  if (search.classList.contains("error")) $("match-count").textContent = "Invalid regex";
}

function jump(step) {
  if (!matches.length) return;
  const at = current ? filtered.indexOf(current) : -1;
  let index;
  if (at < 0) {
    index = step > 0 ? 0 : matches.length - 1;
  } else if (step > 0) {
    index = matches.findIndex((position) => position > at);
    if (index < 0) index = 0;
  } else {
    index = matches.findLastIndex((position) => position < at);
    if (index < 0) index = matches.length - 1;
  }
  const position = matches[index];
  current = filtered[position];
  pinned = false;
  spacer.style.height = `${filtered.length * ROW}px`;
  // Fixed row height: the row starts at position * ROW. Centre it.
  viewport.scrollTop = position * ROW - (viewport.clientHeight - ROW) / 2;
  lastTop = viewport.scrollTop;
  render();
}

/* ---------- controls ---------- */

let typingTimer = null;
search.addEventListener("input", () => {
  clearTimeout(typingTimer);
  typingTimer = setTimeout(updateSearch, 150);
});
search.addEventListener("keydown", (event) => {
  if (event.key === "Enter") jump(event.shiftKey ? -1 : 1);
});
regex.addEventListener("change", updateSearch);
$("next").addEventListener("click", () => jump(1));
$("prev").addEventListener("click", () => jump(-1));

for (const button of document.querySelectorAll("[data-level]")) {
  button.addEventListener("click", () => {
    const { level } = button.dataset;
    if (levels.has(level)) levels.delete(level);
    else levels.add(level);
    button.setAttribute("aria-pressed", String(levels.has(level)));
    applyFilter();
    spacer.style.height = `${filtered.length * ROW}px`;
    lastTop = viewport.scrollTop; // a shorter list is not a user scroll
    render();
  });
}

$("pause").addEventListener("click", (event) => {
  paused = !paused;
  event.target.textContent = paused ? "Resume stream" : "Pause stream";
});

latest.addEventListener("click", () => {
  pinned = true;
  lastTop = 0;
  render();
});

viewport.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", schedule);

const startTime = Date.now() - INITIAL * 1000 / RATE;
for (let i = 0; i < INITIAL; i++) addLog(createLog(startTime + i * 1000 / RATE));
render();
lastTick = performance.now();
setInterval(tick, 40);
