// Review mode: `pnpm ui-audit:review` serves the report at http://localhost:4518
// with Accept and Reject buttons and a feedback box on every finding. Each
// choice is written straight into ui-audit/findings.json, with a dated line in
// the finding's history, so the record stays in the repo. Opened from disk
// (double-clicking index.html) the same report is read-only.
//
// It only listens on this computer, and only accepts changes sent by its own page.
import http from 'node:http';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildReport } from './report.mjs';
import { EVIDENCE, REPORT, addHistory, loadFindings, loadRuns, noteMerged, saveFindings } from './findings.mjs';

const PORT = 4518;
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`];
const TYPES = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
/** What the owner can set. "fixed" is only set after a rerun proves the fix (see mark.mjs). */
const DECISIONS = ['proposed', 'open', 'rejected'];

export async function rebuild(data) {
  const manifest = JSON.parse(await fs.readFile(path.join(REPORT, 'manifest.json'), 'utf8'));
  await buildReport({ manifest, findings: data.findings, ignored: data.ignored, runs: await loadRuns(), outDir: REPORT, evidenceDir: EVIDENCE });
}

class Refused extends Error {}

async function apply(change) {
  const data = await loadFindings();
  const f = data.findings.find((x) => x.id === change.id);
  if (!f) throw new Refused('There is no finding with that id.');
  if (change.status !== undefined) {
    if (!DECISIONS.includes(change.status)) throw new Refused('That status cannot be set from the report.');
    if (f.status === 'fixed' && change.status !== 'open') throw new Refused('A fixed finding can only be reopened.');
    if (f.status !== change.status) {
      addHistory(f, f.status === 'fixed' ? 'reopened' : { open: 'accepted', rejected: 'rejected', proposed: 'undecided' }[change.status]);
      f.status = change.status;
    }
  }
  if (change.feedback !== undefined) {
    if (typeof change.feedback !== 'string' || change.feedback.length > 4000) throw new Refused('Feedback must be text of at most 4000 characters.');
    const text = change.feedback.trim();
    if (text !== (f.feedback ?? '')) {
      addHistory(f, 'feedback', { note: text || '(feedback removed)' });
      f.feedback = text;
    }
  }
  await saveFindings(data);
  await rebuild(data);
  return { id: f.id, status: f.status, feedback: f.feedback ?? '', history: f.history ?? [], built: await builtAt() };
}

/** When the report page was last built. An open page compares this with its own to know it is out of date. */
const builtAt = async () => Math.round((await fs.stat(path.join(REPORT, 'index.html'))).mtimeMs);

// One change at a time, so two quick clicks cannot overwrite each other.
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function handle(req, res) {
  if (!HOSTS.includes(req.headers.host)) return send(res, 403, { error: 'Wrong host.' });
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/review' && req.method === 'GET') return send(res, 200, { review: true, built: await builtAt() });

  if (url.pathname === '/api/finding' && req.method === 'POST') {
    const origin = req.headers.origin;
    if (!origin || !HOSTS.includes(origin.replace(/^http:\/\//, ''))) return send(res, 403, { error: 'Changes are only accepted from the report page.' });
    if (!String(req.headers['content-type']).startsWith('application/json')) return send(res, 415, { error: 'Send JSON.' });
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 16384) return send(res, 413, { error: 'Too large.' });
    }
    try {
      const saved = await inTurn(() => apply(JSON.parse(raw)));
      console.log(`  ${saved.id}: ${saved.status}${saved.feedback ? ', with feedback' : ''}`);
      return send(res, 200, saved);
    } catch (e) {
      return send(res, e instanceof Refused || e instanceof SyntaxError ? 400 : 500, { error: e instanceof SyntaxError ? 'That was not valid JSON.' : e.message });
    }
  }

  if (req.method !== 'GET') return send(res, 405, { error: 'Not allowed.' });
  const file = path.resolve(REPORT, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(REPORT + path.sep)) return send(res, 403, { error: 'Outside the report.' });
  try {
    return send(res, 200, await fs.readFile(file), TYPES[path.extname(file)] ?? 'application/octet-stream');
  } catch {
    return send(res, 404, { error: 'Not found.' });
  }
}

export async function startReview({ open = true } = {}) {
  if (!existsSync(path.join(REPORT, 'manifest.json'))) {
    console.error('There is no report yet. Run `pnpm ui-audit` first.');
    process.exit(1);
  }
  const data = await loadFindings();
  if (noteMerged(data.findings)) await saveFindings(data); // fixes that have reached main move to the Done tab
  await rebuild(data); // and pick up edits made to findings.json by hand
  // "localhost" can mean either address, so listen on both. Without this,
  // something else on the other one would answer the browser in our place.
  const listen = (host) =>
    new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => handle(req, res).catch((e) => send(res, 500, { error: e.message })));
      server.once('error', reject).listen(PORT, host, () => resolve(server));
    });
  const servers = [await listen('127.0.0.1')];
  try {
    servers.push(await listen('::1'));
  } catch (e) {
    if (e.code === 'EADDRINUSE') {
      servers[0].close();
      throw e;
    } // otherwise this computer has no IPv6, which is fine
  }
  const address = `http://localhost:${PORT}`;
  console.log(`Review mode: ${address}\nChoices save into ui-audit/findings.json. Press Ctrl+C to stop.`);
  if (open) exec(process.platform === 'win32' ? `start "" "${address}"` : process.platform === 'darwin' ? `open "${address}"` : `xdg-open "${address}"`, () => {});
  return { close: () => servers.forEach((s) => s.close()) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startReview({ open: !process.argv.includes('--no-open') }).catch((e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Is review mode already running?` : e);
    process.exit(1);
  });
}
