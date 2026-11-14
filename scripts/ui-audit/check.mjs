// Checks that the report can only show the right picture in the right place.
// It runs at the end of every audit and its result is shown in the report:
// every screenshot exists and is exactly its device's size, light and dark
// come in pairs, every finding has its before picture (and its after, once
// fixed) at each of its sizes, and every outline sits inside its screen.
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { EVIDENCE, REPORT } from './findings.mjs';

const size = async (file) => {
  const { width, height } = await sharp(file).metadata();
  return { width, height };
};

export async function checkPictures({ manifest, findings }) {
  const problems = [];
  let pictures = 0;
  const themes = manifest.themes ?? ['light'];
  const suffix = (theme, sep) => (theme === 'dark' ? sep + 'dark' : '');

  for (const screen of manifest.screens) {
    for (const device of manifest.devices) {
      const where = (theme) => `${screen.id} at ${device.name} (${theme})`;
      const light = manifest.shots[`${screen.id}|${device.id}`];
      for (const theme of themes) {
        const shot = manifest.shots[`${screen.id}|${device.id}${suffix(theme, '|')}`];
        if (!shot) {
          problems.push(`${where(theme)} was never captured.`);
          continue;
        }
        if (shot.error) problems.push(`${where(theme)} failed to capture: ${shot.error}`);
        if (theme === 'dark' && !!shot.file !== !!light?.file) problems.push(`${where(theme)} does not pair with its light screenshot.`);
        if (!shot.file) continue;
        const expected = `${screen.id}--${device.id}${suffix(theme, '--')}.webp`;
        if (shot.file !== `shots/${expected}` || shot.thumb !== `thumbs/${expected}`) problems.push(`${where(theme)} points at the wrong file (${shot.file}).`);
        for (const rel of [shot.file, shot.thumb]) {
          const file = path.join(REPORT, rel);
          if (!existsSync(file)) {
            problems.push(`${where(theme)}: ${rel} is missing.`);
            continue;
          }
          pictures++;
          if (rel !== shot.file) continue;
          const got = await size(file);
          const want = { width: device.width * device.dpr, height: device.height * device.dpr };
          if (got.width !== want.width || got.height !== want.height) problems.push(`${where(theme)} is ${got.width}×${got.height}, not the ${want.width}×${want.height} of its device.`);
        }
      }
    }
  }

  for (const f of findings) {
    if (f.status === 'rejected') continue;
    if (!manifest.screens.some((s) => s.id === f.screen)) problems.push(`${f.id} names a screen that does not exist: ${f.screen}.`);
    for (const deviceId of f.devices ?? []) {
      const device = manifest.devices.find((d) => d.id === deviceId);
      // A size the audit no longer captures: what was recorded at it stays, and nothing new is expected.
      const retired = !device && (manifest.retired ?? []).some((d) => d.id === deviceId);
      if (retired) continue;
      if (!device) {
        problems.push(`${f.id} names a size that does not exist: ${deviceId}.`);
        continue;
      }
      const marks = [].concat(f.marks?.[deviceId] ?? []);
      for (const [x, y, w, h] of Array.isArray(marks[0]) ? marks : marks.length ? [marks] : []) {
        if (x < 0 || y < 0 || x + w > device.width || y + h > device.height) problems.push(`${f.id}'s outline at ${device.name} falls outside the screen.`);
      }
      for (const theme of themes) {
        for (const kind of f.status === 'fixed' ? ['before', 'after'] : ['before']) {
          const name = `${f.id}/${kind}-${deviceId}${suffix(theme, '-')}.webp`;
          const kept = path.join(EVIDENCE, name);
          if (!existsSync(kept)) {
            problems.push(`${f.id} has no ${kind} picture at ${device.name} (${theme}).`);
            continue;
          }
          pictures++;
          if (!existsSync(path.join(REPORT, 'evidence', name))) problems.push(`${f.id}'s ${kind} picture at ${device.name} (${theme}) was not copied into the report.`);
          const got = await size(kept);
          if (Math.abs(got.width / got.height - device.width / device.height) > 0.01) problems.push(`${f.id}'s ${kind} picture at ${device.name} (${theme}) is the wrong shape for that device.`);
        }
      }
    }
  }
  return { at: new Date().toISOString(), pictures, problems };
}
