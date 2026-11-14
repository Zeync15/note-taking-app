// Shared by the audit's scripts: where its files live, and how the record
// (ui-audit/findings.json) and the run log (ui-audit/runs.json) are read and
// written. Every change to a finding goes through addHistory, so the file
// keeps a dated trail of what happened to it and at which commit.
import fs from 'node:fs/promises';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const AUDIT = path.join(ROOT, 'ui-audit');
export const REPORT = path.join(AUDIT, 'report');
export const EVIDENCE = path.join(AUDIT, 'evidence');
export const FINDINGS = path.join(AUDIT, 'findings.json');
export const RUNS = path.join(AUDIT, 'runs.json');

export const STATUSES = ['proposed', 'open', 'fixed', 'rejected'];

const git = (cmd) => {
  try {
    return execSync('git ' + cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};

export const gitInfo = () => ({
  commit: git('rev-parse --short HEAD'),
  branch: git('rev-parse --abbrev-ref HEAD'),
  dirty: git('status --porcelain -- src public index.html') !== '',
});

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

/** Two-space JSON, with short lists (sizes, outlines) kept on one line. */
export function format(data) {
  const json = JSON.stringify(data, null, 2).replace(/\[\n((?:\s*(?:-?\d+(?:\.\d+)?|"(?:[^"\\]|\\.)*"),?\n)+)\s*\]/g, (whole, inner) => {
    const line = '[' + inner.trim().split(/\s*\n\s*/).join(' ') + ']';
    return line.length <= 140 ? line : whole;
  });
  return json + '\n';
}

async function write(file, data) {
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, format(data));
  await fs.rename(tmp, file);
}

export const loadFindings = async () => ({ findings: [], ignored: [], ...(await readJson(FINDINGS, {})) });
export const saveFindings = (data) => write(FINDINGS, data);

/**
 * Add one dated line to a finding's history. Events: found, accepted, rejected,
 * undecided, reopened, feedback, severity, updated, fixed. `extra` may carry a
 * note, and for a fix the pull request and what the rerun showed.
 */
export function addHistory(finding, event, extra = {}) {
  const entry = { at: new Date().toISOString(), event, commit: gitInfo().commit || undefined };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== '') entry[k] = v;
  (finding.history ??= []).push(entry);
  return entry;
}

export const loadRuns = () => readJson(RUNS, []);
export async function appendRun(entry) {
  const runs = await loadRuns();
  runs.push(entry);
  await write(RUNS, runs);
  return runs;
}
