// Set a finding's status from the command line and record why, so every fix
// can be traced to its commit, its pull request and the proof that it worked.
//
//   pnpm ui-audit:mark F002 fixed --pr=https://github.com/owner/repo/pull/12 --note="Rerun no longer flags the switch; buttons are 44px tall."
//   pnpm ui-audit:mark F004 rejected --note="Keeping the book shape on the phone."
//
// The commit recorded is the current one, so run this after committing the fix.
// Run `pnpm ui-audit` afterwards: a fixed finding then gets its "after" pictures.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { REPORT, STATUSES, addHistory, loadFindings, saveFindings } from './findings.mjs';
import { rebuild } from './review.mjs';

const [id, status] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const EVENTS = { proposed: 'undecided', open: 'accepted', fixed: 'fixed', rejected: 'rejected' };

if (!id || !STATUSES.includes(status)) {
  console.error(`Usage: pnpm ui-audit:mark <id> <${STATUSES.join('|')}> [--pr=<link>] [--note="what the rerun showed"]`);
  process.exit(1);
}
const data = await loadFindings();
const finding = data.findings.find((f) => f.id === id);
if (!finding) {
  console.error(`There is no finding ${id}.`);
  process.exit(1);
}
if (status === 'fixed' && !option('note')) {
  console.error('A fix needs --note saying what the rerun showed, so the proof is on record.');
  process.exit(1);
}
const event = finding.status === 'fixed' && status === 'open' ? 'reopened' : EVENTS[status];
const entry = addHistory(finding, event, { pr: option('pr'), note: option('note') });
finding.status = status;
await saveFindings(data);
if (existsSync(path.join(REPORT, 'manifest.json'))) await rebuild(data);
console.log(`${id} is now ${status} (commit ${entry.commit ?? 'unknown'}${entry.pr ? ', ' + entry.pr : ''}).`);
