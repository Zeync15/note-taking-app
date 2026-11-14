// Builds ui-audit/report/index.html: one self-contained page (data inlined, no
// network) with the findings, every screenshot and the checks still to review.
// It opens straight from disk and can be hosted as a plain folder.
import { existsSync, statSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CHECKS } from './checks.mjs';

export async function buildReport({ manifest, findings, ignored = [], merged = {}, runs = [], outDir, evidenceDir }) {
  const withEvidence = findings.map((f) => {
    const evidence = {};
    for (const d of f.devices ?? []) {
      // The ?v= changes when the file does, so a browser never shows an old copy it has kept.
      const at = (name) => {
        const file = path.join(evidenceDir, f.id, `${name}.webp`);
        return existsSync(file) ? `evidence/${f.id}/${name}.webp?v=${Math.round(statSync(file).mtimeMs).toString(36)}` : null;
      };
      evidence[d] = { before: at(`before-${d}`), after: at(`after-${d}`), beforeDark: at(`before-${d}-dark`), afterDark: at(`after-${d}-dark`) };
    }
    // `merged` is worked out from git when the report is built: the fix is in main. It is never stored.
    return { ...f, evidence, merged: merged[f.id] ?? null };
  });
  const data = { project: 'Ze Yen Notebook', run: manifest, findings: withEvidence, ignored, runs, checks: CHECKS };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  await fs.writeFile(path.join(outDir, 'index.html'), PAGE.replace('__DATA__', () => json));
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>UI audit · Ze Yen Notebook</title>
<style>
:root {
  color-scheme: light;
  --bg: #f5f3ee; --surface: #ffffff; --sunk: #efece5; --text: #1c1b1a; --muted: #6a6864; --line: #e2dfd7;
  --accent: #2a2c49; --on-accent: #ffffff; --mark: #e5484d; --flag: #c77700;
  --high: #a8261b; --high-bg: #fde9e6; --medium: #855400; --medium-bg: #fbeed0; --low: #33557d; --low-bg: #e5edf7;
  --ok: #1d6a3a; --ok-bg: #e2f3e7; --quiet: #5d5b57; --quiet-bg: #ebe8e1;
  --shadow: 0 1px 2px rgba(30, 25, 15, .06), 0 10px 28px rgba(30, 25, 15, .08);
  --sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  color-scheme: dark;
  --bg: #131315; --surface: #1c1c1f; --sunk: #25252a; --text: #ececee; --muted: #a2a1a8; --line: #303036;
  --accent: #c7c9f4; --on-accent: #17182b; --mark: #ff6b6f; --flag: #f0b34d;
  --high: #ff9a90; --high-bg: #45201c; --medium: #f0c46c; --medium-bg: #3d2f13; --low: #a8c3e6; --low-bg: #1e2c3e;
  --ok: #86d6a3; --ok-bg: #173221; --quiet: #b1b0b6; --quiet-bg: #2a2a2f;
  --shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 10px 28px rgba(0, 0, 0, .35);
} }
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #131315; --surface: #1c1c1f; --sunk: #25252a; --text: #ececee; --muted: #a2a1a8; --line: #303036;
  --accent: #c7c9f4; --on-accent: #17182b; --mark: #ff6b6f; --flag: #f0b34d;
  --high: #ff9a90; --high-bg: #45201c; --medium: #f0c46c; --medium-bg: #3d2f13; --low: #a8c3e6; --low-bg: #1e2c3e;
  --ok: #86d6a3; --ok-bg: #173221; --quiet: #b1b0b6; --quiet-bg: #2a2a2f;
  --shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 10px 28px rgba(0, 0, 0, .35);
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.55 var(--sans); }
button, select { font: inherit; color: inherit; }
button { cursor: pointer; }
h1, h2, h3, p { margin: 0; }
code, .mono { font-family: var(--mono); font-size: 12.5px; }
.wrap { max-width: 1180px; margin: 0 auto; padding: 0 24px; }
@media (max-width: 600px) { .wrap { padding: 0 16px; } }

.top { border-bottom: 1px solid var(--line); background: var(--surface); }
.top .wrap { display: flex; align-items: center; gap: 16px; padding-top: 18px; padding-bottom: 18px; flex-wrap: wrap; }
.eyebrow { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
.top h1 { font-size: 22px; font-weight: 650; letter-spacing: -.01em; line-height: 1.2; }
.meta { margin-left: auto; text-align: right; font-size: 13px; color: var(--muted); line-height: 1.45; }
.ghost { min-height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: transparent; font-size: 13px; }
.ghost:hover { background: var(--sunk); }
@media (max-width: 600px) { .meta { margin-left: 0; text-align: left; width: 100%; order: 3; } .top .ghost { margin-left: auto; } }

.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 24px 0; }
.stat { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
.stat b { display: block; font-size: 26px; font-weight: 650; letter-spacing: -.02em; line-height: 1.15; }
.stat span { font-size: 13px; color: var(--muted); }
.stat small { display: block; font-size: 12px; color: var(--muted); margin-top: 2px; }

/* scrolls sideways on a narrow screen, and never up and down: nothing may hang below the row, or a scrollbar appears */
.tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin-bottom: 20px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { min-height: 44px; padding: 0 14px; border: none; background: transparent; color: var(--muted); font-weight: 550; white-space: nowrap; }
.tab[aria-selected="true"] { color: var(--text); box-shadow: inset 0 -2px 0 var(--accent); }
.tab .n { margin-left: 6px; font-size: 12px; padding: 1px 7px; border-radius: 10px; background: var(--sunk); color: var(--muted); }

.filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 16px; }
.filters label { font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
/* its own arrow, drawn 12px in from the edge; the browser's sits hard against it */
.filters select { min-height: 36px; padding: 0 32px 0 10px; border: 1px solid var(--line); border-radius: 8px; background-color: var(--surface); -webkit-appearance: none; appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%), linear-gradient(135deg, var(--muted) 50%, transparent 50%);
  background-position: calc(100% - 17px) 55%, calc(100% - 12px) 55%; background-size: 5px 5px; background-repeat: no-repeat; }
.filters .shown { margin-left: auto; font-size: 13px; color: var(--muted); }
.empty { padding: 40px 20px; text-align: center; color: var(--muted); background: var(--surface); border: 1px dashed var(--line); border-radius: 12px; }

.finding { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 24px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 20px; margin-bottom: 16px; }
@media (max-width: 820px) { .finding { grid-template-columns: minmax(0, 1fr); } }
.shots-pane { min-width: 0; }
.dev-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.dev-tab { min-height: 32px; padding: 0 10px; border: 1px solid var(--line); border-radius: 16px; background: transparent; font-size: 12.5px; color: var(--muted); }
.dev-tab[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
.pair { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); }
.pair.stack { grid-template-columns: minmax(0, 1fr); } /* wide screens: before above after, so both stay large enough to read */
.shot-btn { display: block; width: 100%; padding: 0; border: none; background: var(--sunk); border-radius: 10px; overflow: hidden; text-align: center; }
.shot-btn img { display: block; max-width: 100%; max-height: 460px; margin: 0 auto; }
.cap { font-size: 12px; color: var(--muted); margin-top: 6px; text-align: center; }
.pills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 10px; }
.pill { font-size: 12px; font-weight: 600; padding: 2px 9px; border-radius: 10px; background: var(--quiet-bg); color: var(--quiet); }
.pill.high { background: var(--high-bg); color: var(--high); } .pill.medium { background: var(--medium-bg); color: var(--medium); } .pill.low { background: var(--low-bg); color: var(--low); }
.pill.proposed { background: var(--medium-bg); color: var(--medium); } .pill.open { background: var(--low-bg); color: var(--low); } .pill.fixed { background: var(--ok-bg); color: var(--ok); }
.pill.warn { background: var(--high-bg); color: var(--high); }
.fid { font-family: var(--mono); font-size: 12px; color: var(--muted); }
.finding h3 { font-size: 18px; font-weight: 650; line-height: 1.3; letter-spacing: -.01em; margin-bottom: 12px; }
.field { margin-bottom: 12px; }
.field dt { font-size: 12px; font-weight: 600; color: var(--muted); margin-bottom: 2px; }
.field dd { margin: 0; overflow-wrap: anywhere; }
dl { margin: 0; }
.hist { list-style: none; margin: 2px 0 0; padding: 0; font-size: 13.5px; }
.hist li { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; padding: 5px 0; border-top: 1px solid var(--line); }
.hist li:first-child { border-top: none; }
.hist .when, .at { color: var(--muted); }
.at { font-size: 12.5px; }
.hist a, .runs a { color: inherit; }
.tablewrap { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; }
.runs { width: 100%; border-collapse: collapse; font-size: 14px; }
.runs th, .runs td { text-align: left; padding: 10px 14px; border-top: 1px solid var(--line); vertical-align: top; white-space: nowrap; }
.runs thead th { border-top: none; font-size: 12px; color: var(--muted); font-weight: 600; }
.review-note { margin: 20px 0 0; padding: 10px 14px; border-radius: 10px; background: var(--ok-bg); color: var(--ok); font-size: 14px; }
.review-note[hidden], .check-note[hidden] { display: none; }
.review-note.stale { background: var(--medium-bg); color: var(--medium); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.review-note.stale[hidden] { display: none; }
.check-note { margin: 20px 0 0; padding: 12px 14px; border-radius: 10px; background: var(--high-bg); color: var(--high); font-size: 14px; }
.check-note ul { margin: 6px 0 0; padding-left: 20px; }
.review { margin: 0 0 16px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--sunk); }
.decide { display: flex; flex-wrap: wrap; gap: 8px; }
.decide button { min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); font-weight: 600; font-size: 14px; }
.decide button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
.decide button.quiet { font-weight: 500; color: var(--muted); }
.decide button.quiet[aria-pressed="true"] { color: var(--on-accent); }
.review label { display: block; font-size: 12px; font-weight: 600; color: var(--muted); margin: 12px 0 4px; }
.review textarea { display: block; width: 100%; min-height: 64px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; resize: vertical; }
.review .row2 { display: flex; align-items: center; gap: 10px; margin-top: 8px; flex-wrap: wrap; }
.review .state { font-size: 13px; color: var(--muted); }
.review .state.err { color: var(--high); }

.group h2 { font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 600; margin: 28px 0 8px; }
.row { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 16px; padding: 16px 0; border-top: 1px solid var(--line); align-items: start; }
.row .name { font-weight: 600; line-height: 1.35; }
.row .path { color: var(--muted); display: block; margin-top: 2px; overflow-wrap: anywhere; }
.strip { display: flex; gap: 18px; align-items: flex-end; overflow-x: auto; padding: 4px 4px 8px; }
@media (max-width: 820px) { .row { grid-template-columns: minmax(0, 1fr); gap: 10px; } }
.thumb { flex: none; padding: 0; border: none; background: transparent; position: relative; text-align: center; }
.thumb img, .thumb .miss { display: block; border-radius: 8px; border: 1px solid var(--line); box-shadow: var(--shadow); background: var(--sunk); }
.thumb .miss { display: flex; align-items: center; justify-content: center; font-size: 11px; line-height: 1.3; color: var(--high); padding: 4px; box-shadow: none; }
.thumb .miss.skip { color: var(--muted); background: transparent; border-style: dashed; }
.thumb:disabled { cursor: default; }
details.aside { margin-top: 24px; }
details.aside summary { cursor: pointer; color: var(--muted); font-size: 14px; min-height: 44px; display: flex; align-items: center; }
details.aside .check { opacity: .8; }
.thumb:hover img, .thumb:focus-visible img { outline: 2px solid var(--accent); outline-offset: 2px; }
.thumb .cap { white-space: nowrap; }
.badge { position: absolute; top: -7px; right: -7px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--mark); color: #fff; font-size: 11px; font-weight: 700; line-height: 20px; }
.dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--flag); margin-right: 5px; vertical-align: 1px; }
.legend { font-size: 13px; color: var(--muted); margin-bottom: 4px; display: flex; gap: 16px; flex-wrap: wrap; }
.legend .badge { position: static; display: inline-block; margin-right: 5px; }

.check { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; margin-bottom: 10px; }
.check .what { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin-bottom: 4px; }
.check code { overflow-wrap: anywhere; }
.check .detail { color: var(--muted); font-size: 13.5px; margin-bottom: 8px; }
.where { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { min-height: 30px; padding: 0 10px; border: 1px solid var(--line); border-radius: 15px; background: transparent; font-size: 12.5px; }
.chip:hover { background: var(--sunk); }
.intro { color: var(--muted); font-size: 14px; margin-bottom: 14px; max-width: 70ch; }

.lb { position: fixed; inset: 0; z-index: 10; background: var(--bg); display: flex; flex-direction: column; }
.lb[hidden] { display: none; }
.lb-bar { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--surface); flex-wrap: wrap; }
.lb-title { font-weight: 600; margin-right: auto; line-height: 1.3; }
.lb-title span { display: block; font-weight: 400; font-size: 13px; color: var(--muted); }
.lb-bar .ghost { min-width: 44px; min-height: 44px; }
.lb-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 320px; }
.lb-stage { min-width: 0; min-height: 0; overflow: auto; display: flex; align-items: flex-start; justify-content: center; padding: 20px; }
.lb-stage { cursor: zoom-out; } /* the empty space around the picture closes the viewer */
.lb-frame { position: relative; flex: none; line-height: 0; box-shadow: var(--shadow); border-radius: 10px; cursor: default; }
.lb-frame img { display: block; border-radius: 10px; max-width: calc(100vw - 380px); max-height: calc(100vh - 120px); width: auto; height: auto; }
.box { position: absolute; border: 2px solid var(--mark); border-radius: 5px; pointer-events: none; box-shadow: 0 0 0 2px rgba(255, 255, 255, .7); }
.box.flag { border-style: dashed; border-color: var(--flag); }
.lb-side { border-left: 1px solid var(--line); background: var(--surface); overflow: auto; padding: 16px; font-size: 13.5px; }
.lb-side h4 { margin: 0 0 8px; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.lb-side section { margin-bottom: 20px; }
.lb-side .item { display: block; width: 100%; text-align: left; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: transparent; margin-bottom: 6px; line-height: 1.4; }
.lb-side .item[aria-pressed="true"] { border-color: var(--flag); background: var(--sunk); }
.lb-side .item small { display: block; color: var(--muted); overflow-wrap: anywhere; }
.note { background: var(--medium-bg); color: var(--medium); border-radius: 8px; padding: 8px 10px; }
@media (max-width: 820px) {
  .lb-body { grid-template-columns: minmax(0, 1fr); overflow: auto; display: block; }
  .lb-stage { overflow: visible; padding: 16px; }
  .lb-frame img { max-width: calc(100vw - 32px); max-height: none; }
  .lb-side { border-left: none; border-top: 1px solid var(--line); overflow: visible; }
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <div><div class="eyebrow">UI audit</div><h1 id="project"></h1></div>
  <div class="meta" id="meta"></div>
  <button class="ghost" id="theme" type="button"></button>
</div></header>
<main class="wrap">
  <div class="check-note" id="check-note" hidden></div>
  <p class="review-note stale" id="stale-note" hidden>The report has been rebuilt since this page loaded. <button class="ghost" type="button" id="reload">Reload to see it</button></p>
  <p class="review-note" id="review-note" hidden>Review mode. Accept or reject each finding and add your own words; every choice is saved into ui-audit/findings.json as you make it.</p>
  <section class="stats" id="stats" aria-label="Summary"></section>
  <nav class="tabs" role="tablist" id="tabs"></nav>
  <section id="view"></section>
</main>
<div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="Screenshot" hidden>
  <div class="lb-bar">
    <div class="lb-title" id="lb-title"></div>
    <button class="ghost" type="button" data-move="screen:-1" aria-label="Previous screen">↑</button>
    <button class="ghost" type="button" data-move="screen:1" aria-label="Next screen">↓</button>
    <button class="ghost" type="button" data-move="device:-1" aria-label="Previous size">←</button>
    <button class="ghost" type="button" data-move="device:1" aria-label="Next size">→</button>
    <button class="ghost" type="button" id="lb-close" aria-label="Close">Close</button>
  </div>
  <div class="lb-body">
    <div class="lb-stage"><div class="lb-frame" id="lb-frame"></div></div>
    <aside class="lb-side" id="lb-side"></aside>
  </div>
</div>
<script id="data" type="application/json">__DATA__</script>
<script>
(function () {
  var D = JSON.parse(document.getElementById('data').textContent);
  var run = D.run, devices = run.devices, screens = run.screens, shots = run.shots, findings = D.findings;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // Sizes the audit no longer captures are still known by name, so older findings and pictures read correctly.
  var dev = function (id) { return devices.concat(run.retired || []).find(function (d) { return d.id === id; }); };
  var scr = function (id) { return screens.find(function (s) { return s.id === id; }); };
  var theme = null;
  try { theme = localStorage.getItem('ui-audit-theme'); } catch (e) {}
  var isDark = function () { return theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  // The theme switch changes the report and the screenshots together: dark shows the app as captured in dark mode.
  var shot = function (s, d) { return (isDark() && shots[s + '|' + d + '|dark']) || shots[s + '|' + d]; };
  // A screenshot's address carries its fingerprint, so a rerun that changes the picture changes the address
  // and a browser can never show an old copy it has kept.
  var u = function (x, which) { return x[which] + (x.hash ? '?v=' + x.hash : ''); };
  var when = function (iso) { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };
  var captured = function (x) { return x.at ? ' · captured ' + when(x.at) + (x.commit ? ' at ' + x.commit + (x.dirty ? ' + uncommitted changes' : '') : '') : ''; };
  var screenName = function (id) { var s = scr(id); return s ? s.group + ' · ' + s.title : id; };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var active = function (f) { return f.status === 'proposed' || f.status === 'open'; };
  // Done means fixed and merged. "Merged" is not stored: it was worked out from git when this report was built.
  var isDone = function (f) { return f.status === 'fixed' && !!f.merged; };
  var isRejected = function (f) { return f.status === 'rejected'; };
  // Each finding lives on exactly one tab: Findings (still to do), Done or Rejected.
  var isToDo = function (f) { return !isDone(f) && !isRejected(f); };
  var homeTab = function (f) { return isDone(f) ? 'done' : isRejected(f) ? 'rejected' : 'findings'; };
  var statusLabel = function (f) { return isDone(f) ? 'Done' : f.status === 'fixed' ? 'Fixed, waiting for merge' : ({ proposed: 'Proposed', open: 'Accepted', rejected: 'Rejected' })[f.status] || f.status; };

  // Which checks are already tied to a finding, or set aside with a reason.
  // A pattern is a fingerprint ("screen|check|element") where * stands for anything.
  function matches(pattern, text) {
    var parts = pattern.split('*'), pos = 0;
    if (parts.length === 1) return text === pattern;
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (i === 0) { if (text.indexOf(part) !== 0) return false; pos = part.length; }
      else if (i === parts.length - 1) return part === '' || (text.length - part.length >= pos && text.slice(text.length - part.length) === part);
      else { var at = text.indexOf(part, pos); if (at < 0) return false; pos = at + part.length; }
    }
    return true;
  }
  // A pattern may end in "@size" to apply at one size only.
  var cache = {};
  function judged(fp, device) {
    var key = fp + '@' + device;
    if (cache[key]) return cache[key];
    var hit = function (p) { return matches(p, fp) || matches(p, key); };
    var f = findings.find(function (x) { return (x.fingerprints || []).some(hit); });
    var ig = f ? null : D.ignored.find(function (x) { return hit(x.match); });
    return (cache[key] = { finding: f || null, ignored: ig || null });
  }
  var allChecks = [];
  // A check seen in both themes is listed once; one seen only in dark mode is marked as such.
  Object.keys(shots).forEach(function (key) {
    var parts = key.split('|'), dark = parts[2] === 'dark';
    var light = dark && shots[parts[0] + '|' + parts[1]];
    (shots[key].candidates || []).forEach(function (c) {
      if (light && (light.candidates || []).some(function (x) { return x.fingerprint === c.fingerprint; })) return;
      allChecks.push({ screen: parts[0], device: parts[1], dark: dark, c: c, j: judged(c.fingerprint, parts[1]) });
    });
  });
  var unreviewed = allChecks.filter(function (x) { return !x.j.finding && !x.j.ignored; });
  var setAside = allChecks.filter(function (x) { return x.j.ignored; });
  var stillSeen = function (f) {
    return allChecks.some(function (x) { return x.j.finding === f && (f.devices || []).indexOf(x.device) >= 0; });
  };
  var findingsOn = function (s, d) { return findings.filter(function (f) { return f.screen === s && (f.devices || []).indexOf(d) >= 0 && active(f); }); };

  // ── header ──
  $('project').textContent = D.project;
  $('meta').innerHTML = esc(new Date(run.runAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })) +
    '<br><span class="mono">' + esc(run.branch || '') + (run.commit ? ' @ ' + esc(run.commit) : '') + (run.dirty ? ' + uncommitted changes' : '') + '</span> · ' + esc(run.engine === 'chromium' ? 'Chromium' : 'WebKit');
  var themeBtn = $('theme');
  var applyTheme = function () {
    if (theme) document.documentElement.setAttribute('data-theme', theme);
    themeBtn.textContent = isDark() ? 'Light theme' : 'Dark theme';
  };
  var setTheme = function (t) {
    theme = t;
    try { localStorage.setItem('ui-audit-theme', theme); } catch (e) {}
    applyTheme();
    if (current) show(current);
    if (!$('lb').hidden) drawLb();
  };
  themeBtn.onclick = function () { setTheme(isDark() ? 'light' : 'dark'); };
  applyTheme();

  // ── summary ──
  var taken = Object.keys(shots).filter(function (k) { return shots[k].file; });
  var failed = Object.keys(shots).filter(function (k) { return shots[k].error; }).length;
  var skipped = Object.keys(shots).filter(function (k) { return shots[k].skipped; }).length;
  var count = function (st) { return findings.filter(function (f) { return f.status === st; }).length; };
  var compared = taken.filter(function (k) { return shots[k].changed !== null && shots[k].changed !== undefined; });
  var changed = compared.filter(function (k) { return shots[k].changed; }).length;
  var stat = function (n, label, small) { return '<div class="stat"><b>' + n + '</b><span>' + label + '</span>' + (small ? '<small>' + small + '</small>' : '') + '</div>'; };
  function drawStats() {
   $('stats').innerHTML =
    stat(taken.length, 'Screenshots', screens.length + ' screens × ' + devices.length + ' sizes' + ((run.themes || []).length > 1 ? ' × light and dark' : '') + (skipped ? ', ' + skipped + ' with nothing to scroll' : '') + (failed ? ', ' + failed + ' failed' : '')) +
    stat(count('proposed') + count('open'), 'Findings to fix', count('proposed') + ' proposed, ' + count('open') + ' accepted') +
    stat(findings.filter(isDone).length, 'Done', (count('fixed') - findings.filter(isDone).length) + ' fixed and waiting for merge, ' + count('rejected') + ' rejected') +
    stat(groupChecks(unreviewed).length, 'Checks to review', 'Flagged by the script, not yet looked at') +
    (compared.length ? stat(changed, 'Changed since last run', 'of ' + compared.length + ' compared') : '');
  }
  drawStats();

  // ── tabs ──
  var views = [
    { id: 'findings', label: 'Findings', n: function () { return findings.filter(isToDo).length; }, draw: drawFindings },
    { id: 'done', label: 'Done', n: function () { return findings.filter(isDone).length; }, draw: drawDone },
    { id: 'rejected', label: 'Rejected', n: function () { return findings.filter(isRejected).length; }, draw: drawRejected },
    { id: 'screens', label: 'Screens', n: screens.length, draw: drawScreens },
    { id: 'checks', label: 'Checks to review', n: groupChecks(unreviewed).length, draw: drawChecks },
    { id: 'runs', label: 'Runs', n: (D.runs || []).length, draw: drawRuns },
  ];

  // ── history: what happened to a finding, and every full run of the audit ──
  var day = function (iso) { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
  var EVENTS = { found: 'Found', accepted: 'Accepted', rejected: 'Rejected', undecided: 'Set back to undecided', reopened: 'Reopened', feedback: 'Feedback', severity: 'Severity changed', updated: 'Updated', fixed: 'Fixed', merged: 'Merged' };
  var link = function (pr) {
    return /^https?:\\/\\//.test(pr) ? '<a href="' + esc(pr) + '" target="_blank" rel="noopener">' + esc(pr.replace(/^https?:\\/\\/(www\\.)?/, '')) + '</a>' : esc(pr);
  };
  function timeline(f) {
    var h = (f.history || []).slice();
    // The merge is read from git, not stored, so it is added here as the last line.
    if (isDone(f)) h.push({ at: f.merged.at, event: 'merged', commit: f.merged.commit, pr: f.merged.pr, note: 'The fix is in main.' });
    if (!h.length) return '';
    return '<div class="field"><dt>History</dt><dd><ol class="hist">' + h.map(function (x) {
      return '<li><span class="when">' + esc(x.at ? day(x.at) : '') + '</span><span><b>' + esc(EVENTS[x.event] || x.event) + '</b>' +
        (x.note ? ': ' + esc(x.note) : '') +
        (x.commit || x.pr ? ' <span class="at">' + (x.commit ? 'at commit <code>' + esc(x.commit) + '</code>' : '') + (x.pr ? (x.commit ? ', ' : '') + link(x.pr) : '') + '</span>' : '') +
        '</span></li>';
    }).join('') + '</ol></dd></div>';
  }
  function drawRuns() {
    var runs = (D.runs || []).slice().reverse();
    var html = '<p class="intro">Every full run of the audit, newest first. Runs limited to some screens, sizes or one theme are not logged.</p>';
    if (!runs.length) html += '<div class="empty">No full run has been logged yet.</div>';
    else {
      html += '<div class="tablewrap"><table class="runs"><thead><tr><th>When</th><th>Commit</th><th>Screenshots</th><th>Changed</th><th>Proposed</th><th>Accepted</th><th>Fixed, not merged</th><th>Done</th><th>Rejected</th></tr></thead><tbody>' +
        runs.map(function (r) {
          var f = r.findings || {};
          return '<tr><td>' + esc(new Date(r.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })) + '</td>' +
            '<td><code>' + esc(r.commit || '') + '</code>' + (r.dirty ? ' + changes' : '') + '<br><span class="at">' + esc(r.branch || '') + '</span></td>' +
            '<td>' + esc(r.screenshots) + (r.failed ? ' (' + esc(r.failed) + ' failed)' : '') + '</td>' +
            '<td>' + (r.changed === null || r.changed === undefined ? 'First run' : esc(r.changed)) + '</td>' +
            '<td>' + esc(f.proposed || 0) + '</td><td>' + esc(f.open || 0) + '</td><td>' + esc(f.fixed || 0) + '</td><td>' + esc(f.done || 0) + '</td><td>' + esc(f.rejected || 0) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    $('view').innerHTML = html;
  }

  // ── review mode: only when served by "pnpm ui-audit:review", which can save ──
  var review = false;
  var builtAt = null; // when the report this page shows was built, as the review server reports it
  var drafts = {};  // finding id -> feedback typed but not yet saved
  var notices = {}; // finding id -> { text, err } shown beside its Save button
  var byId = function (id) { return findings.find(function (f) { return f.id === id; }); };
  function post(change) {
    return fetch('api/finding', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Could not save.'); return j; }); });
  }
  function saveFinding(change) {
    var id = change.id;
    if (drafts[id] !== undefined) change.feedback = drafts[id];
    notices[id] = { text: 'Saving…' };
    post(change).then(function (saved) {
      var f = byId(id);
      f.status = saved.status;
      f.feedback = saved.feedback;
      f.history = saved.history;
      delete drafts[id];
      notices[id] = { text: 'Saved to findings.json' };
      if (saved.built) builtAt = saved.built; // this page's own save rebuilt the report; that is not a reason to reload
    }, function (e) {
      notices[id] = { text: 'Not saved: ' + e.message, err: true };
    }).then(function () { drawStats(); if (current) show(current); });
  }
  function reviewBlock(f) {
    if (!review) return '';
    var set = function (status, label, quiet) {
      return '<button type="button"' + (quiet ? ' class="quiet"' : '') + ' data-set="' + esc(f.id) + '|' + status + '" aria-pressed="' + (f.status === status) + '">' + label + '</button>';
    };
    var text = drafts[f.id] !== undefined ? drafts[f.id] : (f.feedback || '');
    var n = notices[f.id] || (drafts[f.id] !== undefined ? { text: 'Not saved yet' } : null);
    return '<div class="review"><div class="decide" role="group" aria-label="Your decision on ' + esc(f.id) + '">' +
      (f.status === 'fixed' ? set('open', 'Reopen') : set('open', 'Accept') + set('rejected', 'Reject') + set('proposed', 'Undecided', true)) + '</div>' +
      '<label for="fb-' + esc(f.id) + '">Your feedback</label>' +
      '<textarea id="fb-' + esc(f.id) + '" data-feedback="' + esc(f.id) + '" placeholder="How you want it fixed, or why it is not a problem">' + esc(text) + '</textarea>' +
      '<div class="row2"><button class="ghost" type="button" data-save="' + esc(f.id) + '">Save feedback</button>' +
      '<span class="state' + (n && n.err ? ' err' : '') + '" role="status">' + esc(n ? n.text : '') + '</span></div></div>';
  }
  var current = null;
  function show(id) {
    var v = views.find(function (x) { return x.id === id; }) || views.find(function (x) { return x.id === (findings.length ? 'findings' : 'screens'); });
    current = v.id;
    $('tabs').innerHTML = views.map(function (x) {
      return '<button class="tab" role="tab" type="button" data-view="' + x.id + '" aria-selected="' + (x.id === v.id) + '">' + x.label + '<span class="n">' + (typeof x.n === 'function' ? x.n() : x.n) + '</span></button>';
    }).join('');
    v.draw();
    try { history.replaceState(null, '', '#' + v.id); } catch (e) {}
  }
  $('tabs').onclick = function (e) { var b = e.target.closest('[data-view]'); if (b) show(b.dataset.view); };

  // ── findings ──
  var filter = { status: 'all', severity: 'all', device: 'all', screen: 'all' };
  var picked = {}; // finding id -> device shown
  function drawFindings() {
    var opt = function (v, label, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    var sel = function (key, label, options) {
      return '<label>' + label + ' <select data-filter="' + key + '">' + opt('all', 'All', filter[key]) + options.map(function (o) { return opt(o[0], o[1], filter[key]); }).join('') + '</select></label>';
    };
    var pool = findings.filter(isToDo); // merged fixes live on the Done tab, rejected findings on the Rejected tab
    if (filter.status === 'rejected') filter.status = 'all';
    var usedScreens = screens.filter(function (s) { return pool.some(function (f) { return f.screen === s.id; }); });
    var list = pool.filter(function (f) {
      return (filter.status === 'all' || f.status === filter.status) && (filter.severity === 'all' || f.severity === filter.severity) &&
        (filter.device === 'all' || (f.devices || []).indexOf(filter.device) >= 0) && (filter.screen === 'all' || f.screen === filter.screen);
    });
    var html = '<div class="filters">' +
      sel('status', 'Status', [['proposed', 'Proposed'], ['open', 'Accepted'], ['fixed', 'Fixed, waiting for merge']]) +
      sel('severity', 'Severity', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]) +
      sel('device', 'Size', devices.map(function (d) { return [d.id, d.name]; })) +
      sel('screen', 'Screen', usedScreens.map(function (s) { return [s.id, screenName(s.id)]; })) +
      '<span class="shown">' + list.length + ' of ' + pool.length + ' shown</span></div>' +
      '<p class="intro"><b>High:</b> something cannot be used, or the screen looks broken at a glance. <b>Medium:</b> everything works and nothing looks broken, but it is cramped or awkward. <b>Low:</b> polish most people would not notice.</p>';
    if (!findings.length) html += '<div class="empty">No findings recorded yet. The Screens tab has every screenshot, and Checks to review lists what the script flagged.</div>';
    else if (!pool.length) html += '<div class="empty">Nothing left to do. Every finding is on the Done or Rejected tab.</div>';
    else if (!list.length) html += '<div class="empty">Nothing matches these filters.</div>';
    html += list.map(card).join('');
    $('view').innerHTML = html;
  }
  function drawDone() {
    var mergedAt = function (f) { return (f.merged && f.merged.at) || ''; };
    var list = findings.filter(isDone).sort(function (a, b) { return mergedAt(a) < mergedAt(b) ? 1 : -1; });
    var html = '<p class="intro">Findings whose fix has been merged into main, newest first. Each keeps its before and after pictures and its history. If one comes back in a later run it is flagged here and can be reopened.</p>';
    if (!list.length) html += '<div class="empty">Nothing here yet. A finding moves here once the pull request that fixed it is merged.</div>';
    html += list.map(card).join('');
    $('view').innerHTML = html;
  }
  function drawRejected() {
    var rejectedAt = function (f) { var h = f.history || []; for (var i = h.length - 1; i >= 0; i--) if (h[i].event === 'rejected') return h[i].at; return ''; };
    var list = findings.filter(isRejected).sort(function (a, b) { return rejectedAt(a) < rejectedAt(b) ? 1 : -1; });
    var html = '<p class="intro">Findings you decided not to fix, newest first, each with the reason in its history. They are kept so the same thing is not raised again.' +
      (review ? ' To bring one back, set it to Undecided or Accept.' : '') + '</p>';
    if (!list.length) html += '<div class="empty">Nothing has been rejected.</div>';
    html += list.map(card).join('');
    $('view').innerHTML = html;
  }
  var STATUS = { proposed: 'Proposed', open: 'Accepted', fixed: 'Fixed', rejected: 'Rejected' };
  // The pictures a finding shows at one size: its saved "before", then its saved
  // "after" once fixed. A finding not yet recorded as fixed, but which the latest
  // run no longer detects at this size, shows that run's screenshot as "now".
  // Only at a size where the script has itself detected the finding (measuredOn). At a
  // size where it was logged by eye, silence from the script proves nothing.
  function goneOn(f, d) {
    return active(f) && (f.measuredOn || []).indexOf(d) >= 0 && !allChecks.some(function (x) { return x.j.finding === f && x.device === d; });
  }
  function pictures(f, d) {
    var all = (f.evidence || {})[d] || {};
    var ev = isDark() && (all.beforeDark || all.afterDark) ? { before: all.beforeDark, after: all.afterDark } : all;
    var s = shot(f.screen, d), name = (dev(d) || {}).name || d, list = [];
    var now = !!(s && s.file);
    var gone = goneOn(f, d) && !!ev.before && now;
    if (ev.before) list.push({ key: 'before', label: ev.after || gone ? 'Before' : name, src: ev.before });
    if (ev.after) list.push({ key: 'after', label: 'After', src: ev.after });
    else if (gone) list.push({ key: 'now', label: 'Now, in the latest run', src: u(s, 'file'), shot: s });
    if (!list.length && now) list.push({ key: 'now', label: 'Latest run', src: u(s, 'file'), shot: s });
    return { list: list, gone: gone };
  }
  function card(f) {
    var ds = f.devices || [];
    var d = picked[f.id] && ds.indexOf(picked[f.id]) >= 0 ? picked[f.id] : ds[0];
    var pic = pictures(f, d), gone = pic.gone;
    // Each picture opens as itself: "Before" opens the saved before picture, not the latest run.
    var pics = pic.list.map(function (x) {
      return '<div><button class="shot-btn" type="button" data-ev="' + esc(f.id) + '|' + esc(d) + '|' + x.key + '" aria-label="Open this picture: ' + esc(x.label) + '"><img loading="lazy" src="' + esc(x.src) + '" alt="' + esc(x.label + ': ' + f.title) + '"></button><div class="cap">' + esc(x.label) + '</div></div>';
    }).join('') || '<div class="empty">No screenshot yet for this size.</div>';
    var field = function (label, value, mono) { return value ? '<div class="field"><dt>' + label + '</dt><dd' + (mono ? ' class="mono"' : '') + '>' + esc(value) + '</dd></div>' : ''; };
    return '<article class="finding ' + esc(f.status) + '" id="' + esc(f.id) + '">' +
      '<div class="shots-pane">' +
        (ds.length > 1 ? '<div class="dev-tabs">' + ds.map(function (x) { return '<button class="dev-tab" type="button" data-pick="' + esc(f.id) + '|' + esc(x) + '" aria-pressed="' + (x === d) + '">' + esc((dev(x) || {}).name || x) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="pair' + ((dev(d) || {}).width > (dev(d) || {}).height ? ' stack' : '') + '">' + pics + '</div>' +
      '</div>' +
      '<div>' +
        '<div class="pills"><span class="fid">' + esc(f.id) + '</span>' +
          '<span class="pill ' + esc(f.severity) + '">' + esc(cap(f.severity || '')) + '</span>' +
          '<span class="pill ' + esc(f.status) + '">' + esc(statusLabel(f)) + '</span>' +
          '<span class="pill">' + esc(D.checks[f.type] || 'Looks wrong') + '</span>' +
          (f.status === 'fixed' && stillSeen(f) ? '<span class="pill warn">Still detected in the latest run</span>' : '') +
          (gone ? '<span class="pill fixed">Not detected in the latest run</span>' : '') +
        '</div>' +
        '<h3>' + esc(f.title) + '</h3>' + reviewBlock(f) +
        '<dl>' + (review ? '' : field('Your feedback', f.feedback)) + field('What is wrong', f.description) + field('Expected', f.expected) + field('Suggested fix', f.suggestedFix) +
          field('Where', screenName(f.screen) + ' — ' + ds.map(function (x) { return (dev(x) || {}).name || x; }).join(', ')) +
          field('Source', f.source, true) + field('Notes', f.notes) + timeline(f) + '</dl>' +
      '</div></article>';
  }

  // ── screens ──
  var SCALE = 0.16;
  function drawScreens() {
    var groups = [];
    screens.forEach(function (s) { if (groups.indexOf(s.group) < 0) groups.push(s.group); });
    var html = '<div class="legend"><span><span class="badge">2</span>findings to fix on this screenshot</span><span><span class="dot"></span>changed since the last run</span></div>';
    groups.forEach(function (g) {
      html += '<div class="group"><h2>' + esc(g) + '</h2>';
      screens.filter(function (s) { return s.group === g; }).forEach(function (s) {
        html += '<div class="row"><div><span class="name">' + esc(s.title) + '</span><span class="path mono">' + esc(s.path) + '</span></div><div class="strip">';
        devices.forEach(function (d) {
          var x = shot(s.id, d.id);
          var w = Math.round(d.width * SCALE), h = Math.round(d.height * SCALE);
          var n = findingsOn(s.id, d.id).length;
          var inner = x && x.file
            ? '<img loading="lazy" width="' + w + '" height="' + h + '" src="' + esc(u(x, 'thumb')) + '" alt="' + esc(s.title + ', ' + d.name) + '">'
            : '<span class="miss' + (x && x.skipped ? ' skip' : '') + '" style="width:' + w + 'px;height:' + h + 'px">' + esc(x && x.error ? 'Capture failed' : x && x.skipped ? x.skipped : 'Not captured') + '</span>';
          html += '<button class="thumb" type="button" ' + (x && x.file ? 'data-open="' + esc(s.id) + '|' + esc(d.id) + '"' : 'disabled') + '>' + inner +
            (n ? '<span class="badge">' + n + '</span>' : '') +
            '<div class="cap">' + (x && x.changed ? '<span class="dot"></span>' : '') + esc(d.name) + '</div></button>';
        });
        html += '</div></div>';
      });
      html += '</div>';
    });
    $('view').innerHTML = html;
  }

  // ── checks still to review ──
  function groupChecks(list) {
    var map = {}, out = [];
    list.forEach(function (x) {
      var key = x.c.check + '|' + x.c.element;
      if (!map[key]) { map[key] = { check: x.c.check, element: x.c.element, detail: x.c.detail, where: [] }; out.push(map[key]); }
      map[key].where.push(x);
    });
    var order = Object.keys(D.checks);
    return out.sort(function (a, b) { return order.indexOf(a.check) - order.indexOf(b.check) || b.where.length - a.where.length; });
  }
  function drawChecks() {
    var groups = groupChecks(unreviewed);
    var html = '<p class="intro">What the script measured and nobody has judged yet. Each one becomes a finding or is rejected; either way it leaves this list.</p>';
    if (!groups.length) html += '<div class="empty">Nothing waiting. Every flagged check is tied to a finding or set aside with a reason.</div>';
    var block = function (g, reason) {
      return '<div class="check"><div class="what"><span class="pill">' + esc(D.checks[g.check] || g.check) + '</span><code>' + esc(g.element) + '</code></div>' +
        '<div class="detail">' + esc(g.detail) + (g.where.length > 1 ? ' Seen on ' + g.where.length + ' screenshots.' : '') + (reason ? '<br><b>Set aside:</b> ' + esc(reason) : '') + '</div><div class="where">' +
        g.where.map(function (x) {
          return '<button class="chip" type="button" data-open="' + esc(x.screen) + '|' + esc(x.device) + '" data-flag="' + esc(x.c.fingerprint) + '"' + (x.dark ? ' data-dark="1"' : '') + '>' + esc(screenName(x.screen) + ' · ' + (dev(x.device) || {}).name + (x.dark ? ' · dark mode only' : '')) + '</button>';
        }).join('') + '</div></div>';
    };
    groups.forEach(function (g) { html += block(g); });
    var aside = groupChecks(setAside);
    if (aside.length) {
      html += '<details class="aside"><summary>' + aside.length + ' set aside as not a defect, each with its reason</summary>' +
        aside.map(function (g) { return block(g, g.where[0].j.ignored.reason); }).join('') + '</details>';
    }
    $('view').innerHTML = html;
  }

  // ── full screenshot ──
  // The viewer has two modes. "shot" shows a screen from the latest run, with what
  // the script flagged. "ev" shows one of a finding's own pictures (before, after
  // or now) exactly as saved, so a before picture never shows the fixed screen.
  var lb = { mode: 'shot', screen: null, device: null, flag: null };
  var lastFocus = null;
  function showLb() {
    if ($('lb').hidden) lastFocus = document.activeElement;
    drawLb();
    $('lb').hidden = false;
    document.body.style.overflow = 'hidden';
    $('lb-close').focus();
  }
  function drawLb() { if (lb.mode === 'ev') drawPicture(); else drawShot(); }
  function nav(labels) {
    var b = document.querySelectorAll('#lb [data-move]');
    for (var i = 0; i < b.length; i++) { b[i].setAttribute('aria-label', labels[i]); b[i].title = labels[i]; }
  }
  function openShot(s, d, flag) {
    if (!shot(s, d) || !shot(s, d).file) return;
    lb = { mode: 'shot', screen: s, device: d, flag: flag || null };
    showLb();
  }
  function openPicture(id, d, key) {
    lb = { mode: 'ev', fid: id, device: d, key: key };
    showLb();
  }
  var KEYS = { before: 'Before', after: 'After', now: 'Now, in the latest run' };
  function drawPicture() {
    var f = byId(lb.fid), d = dev(lb.device), list = pictures(f, lb.device).list;
    var cur = list.find(function (x) { return x.key === lb.key; }) || list[0];
    if (!cur) return closeShot();
    lb.key = cur.key;
    nav(['Previous size', 'Next size', 'Previous picture', 'Next picture']);
    $('lb-title').innerHTML = esc(f.id + ' · ' + KEYS[cur.key]) + '<span>' + esc(d.name + ' · ' + d.width + ' × ' + d.height + (/-dark\\./.test(cur.src) ? ' · dark mode' : ' · light mode') + (cur.shot ? captured(cur.shot) : cur.key === 'before' ? ' · as saved when found' : ' · as saved when fixed')) + '</span>';
    $('lb-frame').innerHTML = '<img src="' + esc(cur.src) + '" alt="' + esc(KEYS[cur.key] + ': ' + f.title + ', ' + d.name) + '">';
    var item = function (attr, value, label, on) { return '<button class="item" type="button" ' + attr + '="' + esc(value) + '" aria-pressed="' + on + '">' + esc(label) + '</button>'; };
    var side = '<section><h4>Finding</h4><button class="item" type="button" data-goto="' + esc(f.id) + '"><b>' + esc(f.id) + '</b> ' + esc(f.title) + '<small>' + esc(cap(f.severity || '')) + ' · ' + esc(statusLabel(f)) + '</small></button></section>';
    side += '<section><h4>Pictures at this size</h4>' + list.map(function (x) { return item('data-evkey', x.key, KEYS[x.key], x.key === cur.key); }).join('') +
      (list.length > 1 ? '<p>The ← and → keys switch between them.</p>' : '') + '</section>';
    if ((f.devices || []).length > 1) side += '<section><h4>Sizes</h4>' + f.devices.map(function (x) { return item('data-evdev', x, (dev(x) || {}).name || x, x === lb.device); }).join('') + '</section>';
    side += '<section><button class="item" type="button" data-latest="1">Open this screen in the latest run, with what the script flagged</button></section>';
    $('lb-side').innerHTML = side;
  }
  function closeShot() {
    $('lb').hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function drawShot() {
    var x = shot(lb.screen, lb.device), d = dev(lb.device);
    nav(['Previous screen', 'Next screen', 'Previous size', 'Next size']);
    $('lb-title').innerHTML = esc(screenName(lb.screen)) + '<span>' + esc(d.name + ' · ' + d.width + ' × ' + d.height + (x.file.indexOf('--dark') > 0 ? ' · dark mode' : ' · light mode') + captured(x)) + (x.changed ? ' · changed since the last run' : '') + '</span>';
    var pct = function (r) { return 'left:' + (r[0] / d.width * 100) + '%;top:' + (r[1] / d.height * 100) + '%;width:' + (r[2] / d.width * 100) + '%;height:' + (r[3] / d.height * 100) + '%'; };
    var boxes = '';
    var fs = findingsOn(lb.screen, lb.device);
    fs.forEach(function (f) {
      if (goneOn(f, lb.device)) return; // its outline marks where the problem was; this run no longer has it
      var m = (f.marks || {})[lb.device] || [];
      (Array.isArray(m[0]) ? m : m.length ? [m] : []).forEach(function (r) { boxes += '<div class="box" style="' + pct(r) + '"></div>'; });
    });
    var flagged = x.candidates || [];
    flagged.forEach(function (c) { if (c.fingerprint === lb.flag) c.rects.forEach(function (r) { boxes += '<div class="box flag" style="' + pct(r) + '"></div>'; }); });
    $('lb-frame').innerHTML = '<img src="' + esc(u(x, 'file')) + '" alt="' + esc(screenName(lb.screen) + ', ' + d.name) + '">' + boxes;
    var side = '';
    if (x.note) side += '<section><div class="note">' + esc(x.note) + '</div></section>';
    side += '<section><h4>Findings here</h4>' + (fs.length ? fs.map(function (f) {
      return '<button class="item" type="button" data-goto="' + esc(f.id) + '"><b>' + esc(f.id) + '</b> ' + esc(f.title) + '<small>' + esc(cap(f.severity || '')) + ' · ' + esc(statusLabel(f)) + '</small></button>';
    }).join('') : '<p>None.</p>') + '</section>';
    side += '<section><h4>Flagged by the script</h4>' + (flagged.length ? flagged.map(function (c) {
      var j = judged(c.fingerprint, lb.device);
      return '<button class="item" type="button" data-flag="' + esc(c.fingerprint) + '" aria-pressed="' + (c.fingerprint === lb.flag) + '"><b>' + esc(D.checks[c.check] || c.check) + '</b>' + (c.count > 1 ? ' × ' + c.count : '') +
        '<small class="mono">' + esc(c.element) + '</small><small>' + esc(c.detail) + (j.finding ? ' In ' + esc(j.finding.id) + '.' : j.ignored ? ' Set aside: ' + esc(j.ignored.reason) : '') + '</small></button>';
    }).join('') : '<p>Nothing flagged.</p>') + '</section>';
    $('lb-side').innerHTML = side;
  }
  function move(kind, step) {
    if (lb.mode === 'ev') {
      var f = byId(lb.fid);
      if (kind === 'device') {
        var l = pictures(f, lb.device).list, at = l.findIndex(function (x) { return x.key === lb.key; });
        lb.key = l[(at + step + l.length) % l.length].key;
      } else {
        var ds = f.devices || [], j = ds.indexOf(lb.device);
        lb.device = ds[(j + step + ds.length) % ds.length];
      }
      return drawPicture();
    }
    var list = kind === 'screen' ? screens.map(function (s) { return s.id; }) : devices.map(function (d) { return d.id; });
    var i = list.indexOf(lb[kind]);
    for (var n = 0; n < list.length; n++) {
      i = (i + step + list.length) % list.length;
      var s = kind === 'screen' ? list[i] : lb.screen, d = kind === 'device' ? list[i] : lb.device;
      if (shot(s, d) && shot(s, d).file) { lb = { mode: 'shot', screen: s, device: d, flag: null }; drawShot(); return; }
    }
  }
  $('lb-close').onclick = closeShot;
  $('lb').addEventListener('click', function (e) {
    if (e.target.classList.contains('lb-stage')) return closeShot(); // a click on the empty space around the picture
    var m = e.target.closest('[data-move]');
    if (m) { var p = m.dataset.move.split(':'); return move(p[0], +p[1]); }
    var fl = e.target.closest('.lb-side [data-flag]');
    if (fl) { lb.flag = lb.flag === fl.dataset.flag ? null : fl.dataset.flag; return drawShot(); }
    var ek = e.target.closest('[data-evkey]');
    if (ek) { lb.key = ek.dataset.evkey; return drawPicture(); }
    var ed = e.target.closest('[data-evdev]');
    if (ed) { lb.device = ed.dataset.evdev; return drawPicture(); }
    if (e.target.closest('[data-latest]')) return openShot(byId(lb.fid).screen, lb.device);
    var go = e.target.closest('[data-goto]');
    if (go) { closeShot(); filter = { status: 'all', severity: 'all', device: 'all', screen: 'all' }; show(homeTab(byId(go.dataset.goto))); var el = $(go.dataset.goto); if (el) el.scrollIntoView({ block: 'start' }); }
  });
  document.addEventListener('keydown', function (e) {
    if ($('lb').hidden) return;
    if (e.key === 'Escape') closeShot();
    else if (e.key === 'ArrowLeft') move('device', -1);
    else if (e.key === 'ArrowRight') move('device', 1);
    else if (e.key === 'ArrowUp') { e.preventDefault(); move('screen', -1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move('screen', 1); }
  });

  $('view').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) {
      var p = o.dataset.open.split('|');
      if (o.dataset.dark && !isDark()) setTheme('dark');
      return openShot(p[0], p[1], o.dataset.flag);
    }
    var ev = e.target.closest('[data-ev]');
    if (ev) { var k = ev.dataset.ev.split('|'); return openPicture(k[0], k[1], k[2]); }
    var pk = e.target.closest('[data-pick]');
    if (pk) { var q = pk.dataset.pick.split('|'); picked[q[0]] = q[1]; return drawFindings(); }
    var st = e.target.closest('[data-set]');
    if (st) { var c = st.dataset.set.split('|'); return saveFinding({ id: c[0], status: c[1] }); }
    var sv = e.target.closest('[data-save]');
    if (sv) {
      var box = $('fb-' + sv.dataset.save);
      return saveFinding({ id: sv.dataset.save, feedback: box ? box.value : '' });
    }
  });
  $('view').addEventListener('input', function (e) {
    var t = e.target.closest('[data-feedback]');
    if (t) { drafts[t.dataset.feedback] = t.value; delete notices[t.dataset.feedback]; }
  });
  $('view').addEventListener('change', function (e) {
    var s = e.target.closest('[data-filter]');
    if (s) { filter[s.dataset.filter] = s.value; drawFindings(); }
  });

  show((location.hash || '').slice(1));
  if (/^https?:$/.test(location.protocol)) {
    var ask = function () { return fetch('api/review', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); };
    ask().then(function (j) {
      if (!j || !j.review) return;
      review = true;
      builtAt = j.built;
      $('review-note').hidden = false;
      show(current);
      // If the report is rebuilt behind this page (an audit run, a fix recorded), the page is out of date.
      // Reload by itself when nothing would be lost; otherwise say so and let the reader choose.
      setInterval(function () {
        ask().then(function (k) {
          if (!k || k.built === builtAt) return;
          if (!Object.keys(drafts).length && $('lb').hidden) location.reload();
          else $('stale-note').hidden = false;
        }, function () {});
      }, 4000);
    }, function () {});
  }
  $('reload').onclick = function () { location.reload(); };

  // What the last run's picture check found. Silent when everything is in order.
  var chk = run.check;
  if (chk && chk.problems && chk.problems.length) {
    $('check-note').hidden = false;
    $('check-note').innerHTML = '<b>' + chk.problems.length + ' picture problem' + (chk.problems.length > 1 ? 's' : '') + ' in the last run.</b> The report may be showing a wrong or missing picture.<ul>' +
      chk.problems.slice(0, 8).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + (chk.problems.length > 8 ? '<li>and ' + (chk.problems.length - 8) + ' more</li>' : '') + '</ul>';
  }
})();
</script>
</body>
</html>
`;
