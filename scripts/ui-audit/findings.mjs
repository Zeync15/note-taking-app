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

/** Does a pattern match a fingerprint? `*` stands for anything. (The report page has the same rule.) */
export function matches(pattern, text) {
  const parts = pattern.split('*');
  if (parts.length === 1) return text === pattern;
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i === 0) {
      if (!text.startsWith(part)) return false;
      pos = part.length;
    } else if (i === parts.length - 1) {
      return part === '' || (text.length - part.length >= pos && text.endsWith(part));
    } else {
      const at = text.indexOf(part, pos);
      if (at < 0) return false;
      pos = at + part.length;
    }
  }
  return true;
}

/** Is this flagged check, seen at this size, one of the finding's own? A pattern may end in "@size". */
export const detects = (finding, fingerprint, deviceId) =>
  (finding.fingerprints ?? []).some((p) => matches(p, fingerprint) || matches(p, `${fingerprint}@${deviceId}`));

/**
 * Note, on each finding, the sizes at which the script itself has detected it.
 * Only at those sizes can a later run say "no longer detected": elsewhere the
 * finding was logged by eye and silence from the script proves nothing.
 * Returns true if anything was added.
 */
export function noteMeasured(findings, manifest) {
  let grew = false;
  for (const f of findings) {
    if (f.status === 'fixed' || f.status === 'rejected') continue;
    const seen = new Set(f.measuredOn ?? []);
    for (const [key, shot] of Object.entries(manifest.shots)) {
      const deviceId = key.split('|')[1];
      if (seen.has(deviceId) || !(f.devices ?? []).includes(deviceId)) continue;
      if ((shot.candidates ?? []).some((c) => detects(f, c.fingerprint, deviceId))) {
        seen.add(deviceId);
        grew = true;
      }
    }
    if (seen.size) f.measuredOn = manifest.devices.map((d) => d.id).filter((id) => seen.has(id));
  }
  return grew;
}

/**
 * Whether a fixed finding's fix has reached main, worked out from git every time
 * the report is built. Nothing is written back, so one pull request is enough:
 * it carries the fix and its record, and once it is merged the finding shows as
 * done. Returns the merge's commit, date and pull request link, or null.
 *
 * It reads the local copy of origin/main, so fetch first.
 */
export function mergeInfo(finding) {
  if (finding.status !== 'fixed') return null;
  const fix = [...(finding.history ?? [])].reverse().find((h) => h.event === 'fixed');
  if (!fix?.commit) return null;
  const main = git('rev-parse --verify --quiet origin/main') ? 'origin/main' : 'main';
  let inMain = true;
  try {
    execSync(`git merge-base --is-ancestor ${fix.commit} ${main}`, { cwd: ROOT, stdio: 'ignore' });
  } catch {
    inMain = false;
  }
  if (!inMain) {
    // A squash merge gives the fix a new commit. Then go by the record itself: is it marked fixed on main?
    try {
      const onMain = JSON.parse(execSync(`git show ${main}:ui-audit/findings.json`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
      if (onMain.findings?.find((f) => f.id === finding.id)?.status !== 'fixed') return null;
    } catch {
      return null;
    }
    return { commit: git(`rev-parse --short ${main}`), at: null, pr: null };
  }
  // The first merge commit on main that brought the fix in dates the merge, and GitHub's names the pull request.
  const [commit, at, ...subject] = git(`log --ancestry-path --merges --reverse "--format=%h %cI %s" ${fix.commit}..${main}`).split('\n')[0].split(' ');
  const number = /Merge pull request #(\d+)/.exec(subject.join(' '))?.[1];
  const repo = git('remote get-url origin').replace(/\.git$/, '');
  return {
    commit: commit || git(`rev-parse --short ${main}`),
    at: at ? new Date(at).toISOString() : null,
    pr: number && repo.startsWith('https://') ? `${repo}/pull/${number}` : null,
  };
}

/** Each fixed finding whose fix is in main, by id. */
export function merges(findings) {
  const out = {};
  for (const f of findings) {
    const info = mergeInfo(f);
    if (info) out[f.id] = info;
  }
  return out;
}

export const loadRuns = () => readJson(RUNS, []);
export async function appendRun(entry) {
  const runs = await loadRuns();
  runs.push(entry);
  await write(RUNS, runs);
  return runs;
}
