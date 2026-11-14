// UI audit: screenshots every screen at every size, runs the automatic checks
// and builds ui-audit/report/index.html. See the "UI audit" section of the README.
//
//   pnpm ui-audit                         everything
//   pnpm ui-audit --only=journal          screens whose id contains "journal"
//   pnpm ui-audit --device=phone-portrait one size
//   pnpm ui-audit --theme=light           one theme (the default is light and dark)
//   pnpm ui-audit --engine=chromium       Chromium instead of WebKit
//
// The app runs in local mode (no Supabase keys), so there is no sign-in and the
// data is the fixed seed in seed.mjs. Nothing under src/ is touched.
import { createServer } from 'vite';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEVICES, RETIRED } from './devices.mjs';
import { SCREENS } from './screens.mjs';
import { FIXED_TIME, buildSeed, writeSeed } from './seed.mjs';
import { collectCandidates } from './checks.mjs';
import { buildReport } from './report.mjs';
import { appendRun, loadFindings, loadRuns, merges, noteMeasured, saveFindings } from './findings.mjs';
import { checkPictures } from './check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AUDIT = path.join(ROOT, 'ui-audit');
const REPORT = path.join(AUDIT, 'report');
const EVIDENCE = path.join(AUDIT, 'evidence');
const FINDINGS = path.join(AUDIT, 'findings.json');
const PORT = 4517;
const BASE = `http://127.0.0.1:${PORT}`;

const arg = (name) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3).split(',').filter(Boolean) : null;
};
const only = arg('only');
const onlyDevices = arg('device');
const engineName = arg('engine')?.[0] ?? 'webkit';
const THEMES = ['light', 'dark'];
const themes = THEMES.filter((t) => !arg('theme') || arg('theme').includes(t));
/** Light screenshots keep the plain "screen|size" key; dark ones add "|dark". */
const themed = (theme, sep) => (theme === 'dark' ? sep + 'dark' : '');
const screens = SCREENS.filter((s) => !only || only.some((o) => s.id.includes(o)));
const devices = DEVICES.filter((d) => !onlyDevices || onlyDevices.includes(d.id));
if (!screens.length || !devices.length || !themes.length) {
  console.error('Nothing to capture: no screen, size or theme matches the filters.');
  process.exit(1);
}

const git = (cmd) => {
  try {
    return execSync('git ' + cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

/** The app's own dev server, with no .env so it starts in local mode. */
async function startApp() {
  delete process.env.VITE_SUPABASE_URL;
  delete process.env.VITE_SUPABASE_ANON_KEY;
  const server = await createServer({
    root: ROOT,
    envDir: mkdtempSync(path.join(os.tmpdir(), 'ui-audit-env-')),
    logLevel: 'error',
    server: { port: PORT, strictPort: true, host: '127.0.0.1', open: false },
  });
  await server.listen();
  return server;
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
}

async function capture(page, screen, device) {
  await page.goto(BASE + screen.path, { waitUntil: 'load' });
  await page.locator(`${screen.ready} >> visible=true`).first().waitFor({ timeout: 30000 });
  if (screen.after) await settle(page); // act on a screen that has finished laying out
  const extra = (screen.after && (await screen.after(page, device))) || {};
  if (extra.skip) return { skip: extra.skip };
  if (!extra.held) await settle(page);
  const candidates = await page.evaluate(collectCandidates);
  const png = await page.screenshot({ type: 'png', animations: extra.held ? 'allow' : 'disabled' });
  await extra.cleanup?.();
  return { png, candidates, note: extra.note };
}

/**
 * Evidence images are kept in git, so a finding still shows what was wrong
 * after it is fixed. "Before" is written once, the first time a finding's
 * screen is captured; "after" once the finding is marked fixed. Neither is
 * ever overwritten.
 */
async function writeEvidence(findings, manifest) {
  let written = 0;
  for (const f of findings) {
    if (f.status === 'rejected') continue;
    const kind = f.status === 'fixed' ? 'after' : 'before';
    for (const [deviceId, theme] of (f.devices ?? []).flatMap((d) => THEMES.map((t) => [d, t]))) {
      const shot = manifest.shots[`${f.screen}|${deviceId}${themed(theme, '|')}`];
      const device = manifest.devices.find((d) => d.id === deviceId);
      const out = path.join(EVIDENCE, f.id, `${kind}-${deviceId}${themed(theme, '-')}.webp`);
      if (!shot?.file || !device || existsSync(out)) continue;
      const src = sharp(path.join(REPORT, shot.file));
      const { width, height } = await src.metadata();
      const k = width / device.width;
      const marks = kind === 'before' ? [].concat(f.marks?.[deviceId] ?? []) : [];
      const boxes = (Array.isArray(marks[0]) ? marks : marks.length ? [marks] : [])
        .map(([x, y, w, h]) => `<rect x="${(x - 4) * k}" y="${(y - 4) * k}" width="${(w + 8) * k}" height="${(h + 8) * k}" rx="${6 * k}" fill="none" stroke="#E5484D" stroke-width="${3 * k}"/>`)
        .join('');
      const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${boxes}</svg>`);
      await fs.mkdir(path.dirname(out), { recursive: true });
      const marked = await src.composite([{ input: overlay }]).png().toBuffer();
      await sharp(marked).resize({ width: Math.min(width, 900) }).webp({ quality: 80 }).toFile(out);
      written++;
    }
  }
  return written;
}

async function main() {
  const previous = await readJson(path.join(REPORT, 'manifest.json'), null);
  await fs.mkdir(path.join(REPORT, 'shots'), { recursive: true });
  await fs.mkdir(path.join(REPORT, 'thumbs'), { recursive: true });

  console.log(`UI audit: ${screens.length} screens × ${devices.length} sizes × ${themes.length} theme(s), ${engineName}`);
  const server = await startApp();
  const browser = await (engineName === 'chromium' ? chromium : webkit).launch();
  const seed = buildSeed();
  const shots = {};
  let failed = 0;
  // Stamped on every screenshot, so the report can say when and from which code each one was taken.
  const stamp = { at: new Date().toISOString(), commit: git('rev-parse --short HEAD'), dirty: git('status --porcelain -- src public index.html') !== '' };

  try {
    for (const [theme, device] of themes.flatMap((t) => devices.map((d) => [t, d]))) {
      const label = `${theme.padEnd(6)}${device.name.padEnd(15)}`;
      const context = await browser.newContext({
        viewport: { width: device.width, height: device.height },
        deviceScaleFactor: device.dpr,
        hasTouch: device.touch,
        timezoneId: 'UTC',
        locale: 'en-GB',
        colorScheme: theme,
      });
      await context.clock.install({ time: FIXED_TIME });
      const page = await context.newPage();
      await page.goto(BASE + '/', { waitUntil: 'load' });
      await page.locator('.library').waitFor({ timeout: 60000 }); // the first load also compiles the app
      await writeSeed(page, seed);

      for (const screen of screens) {
        const key = `${screen.id}|${device.id}${themed(theme, '|')}`;
        const name = `${screen.id}--${device.id}${themed(theme, '--')}`;
        try {
          const { png, candidates, note, skip } = await capture(page, screen, device);
          if (skip) {
            shots[key] = { skipped: skip, candidates: [] };
            console.log(`  ${label} ${screen.id.padEnd(22)} skipped: ${skip}`);
            continue;
          }
          const hash = createHash('sha1').update(png).digest('hex').slice(0, 16);
          await sharp(png).webp({ quality: 86 }).toFile(path.join(REPORT, 'shots', name + '.webp'));
          await sharp(png).resize({ width: Math.round(device.width / 2) }).webp({ quality: 80 }).toFile(path.join(REPORT, 'thumbs', name + '.webp'));
          const before = previous?.shots?.[key]?.hash;
          shots[key] = {
            file: `shots/${name}.webp`,
            thumb: `thumbs/${name}.webp`,
            hash,
            ...stamp,
            changed: before ? before !== hash : null,
            note,
            candidates: candidates.map((c) => ({ ...c, fingerprint: `${screen.id}|${c.check}|${c.element}` })),
          };
          console.log(`  ${label} ${screen.id.padEnd(22)} ${candidates.length} flagged${note ? '  (note)' : ''}`);
        } catch (e) {
          failed++;
          shots[key] = { error: String(e.message).split('\n')[0], candidates: [] };
          console.log(`  ${label} ${screen.id.padEnd(22)} FAILED: ${shots[key].error}`);
        }
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }

  // A filtered run keeps the rest of the last run's screenshots in the report.
  const manifest = {
    runAt: stamp.at,
    commit: stamp.commit,
    branch: git('rev-parse --abbrev-ref HEAD'),
    dirty: stamp.dirty,
    engine: engineName,
    devices: DEVICES,
    retired: RETIRED,
    themes: THEMES,
    screens: SCREENS.map(({ id, group, title, path: p }) => ({ id, group, title, path: p })),
    shots: { ...(previous?.shots ?? {}), ...shots },
  };
  for (const key of Object.keys(manifest.shots)) {
    const [s, d, t = 'light'] = key.split('|');
    if (!SCREENS.some((x) => x.id === s) || !DEVICES.some((x) => x.id === d) || !THEMES.includes(t)) delete manifest.shots[key];
  }
  if (!existsSync(FINDINGS)) await fs.writeFile(FINDINGS, JSON.stringify({ findings: [], ignored: [] }, null, 2) + '\n');
  const record = await loadFindings();
  const { findings, ignored } = record;
  if (noteMeasured(findings, manifest)) await saveFindings(record);
  const merged = merges(findings); // fixes already in main, worked out from git; nothing is written for them
  const evidence = await writeEvidence(findings, manifest);
  await fs.rm(path.join(REPORT, 'evidence'), { recursive: true, force: true });
  if (existsSync(EVIDENCE)) await fs.cp(EVIDENCE, path.join(REPORT, 'evidence'), { recursive: true });
  // Make sure the report can only show the right picture in the right place.
  manifest.check = await checkPictures({ manifest, findings });
  await fs.writeFile(path.join(REPORT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const taken = Object.values(shots).filter((s) => s.file);
  const changed = taken.filter((s) => s.changed).length;
  const compared = taken.filter((s) => s.changed !== null).length;

  // Every full run adds one line to ui-audit/runs.json, kept in git, so the
  // state of the app and of the findings can be traced over time. Filtered
  // runs are partial and are not logged.
  const full = !only && !onlyDevices && themes.length === THEMES.length;
  const count = (status) => findings.filter((f) => f.status === status).length;
  if (full) {
    await appendRun({
      at: manifest.runAt,
      commit: manifest.commit,
      branch: manifest.branch,
      dirty: manifest.dirty,
      engine: engineName,
      screenshots: taken.length,
      failed,
      changed: compared ? changed : null,
      flagged: taken.reduce((n, s) => n + s.candidates.length, 0),
      // "fixed" is fixed and waiting for its pull request to merge; "done" is merged
      findings: { proposed: count('proposed'), open: count('open'), fixed: count('fixed') - Object.keys(merged).length, done: Object.keys(merged).length, rejected: count('rejected') },
    });
  }
  await buildReport({ manifest, findings, ignored, merged, runs: await loadRuns(), outDir: REPORT, evidenceDir: EVIDENCE });
  console.log(`\n${taken.length} screenshots, ${taken.reduce((n, s) => n + s.candidates.length, 0)} checks flagged, ${failed} failed.`);
  if (compared) console.log(`${changed} of ${compared} screenshots differ from the last run.`);
  if (evidence) console.log(`${evidence} evidence image(s) added under ui-audit/evidence.`);
  if (full) console.log('Run added to ui-audit/runs.json.');
  const { pictures, problems } = manifest.check;
  if (problems.length) console.log(`Picture check: ${problems.length} problem(s) in ${pictures} pictures.\n${problems.map((p) => '  - ' + p).join('\n')}`);
  else console.log(`Picture check: all ${pictures} pictures are present, the right size and in the right place.`);
  console.log(`Report: ${path.join(REPORT, 'index.html')}`);
  process.exit(failed || problems.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
