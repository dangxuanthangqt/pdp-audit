// npm run odoo:ack-values -- --field <field> --value <value> [--note <text>]
// npm run odoo:ack-values -- --all-new [--note <text>]
// A developer acknowledges new Odoo values (plan 261201-1055 phase 07) in the app database (PDP_DATA_DIR, default
// ./data; its path goes to stderr): one UPDATE of the rows still `new`, `ack_source: developer`, then each value it
// acknowledged is printed. A note goes to `ack_note` (one line, at most 200 characters); `acknowledged_by` is `developer`.
// A person acknowledges one value on the Rules history page (`ack_source: app`).
//   exit 0  done (also when nothing was left to acknowledge)   exit 1  failed   exit 2  bad usage

import { closeDb, getDbHandle } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { acknowledgeOdooValues, odooValueStatus, type AckTarget } from '@/lib/odoo-values/acknowledge-odoo-values';
import { isTrackedOdooField, TRACKED_ODOO_FIELDS } from '@/lib/odoo-values/tracked-odoo-fields';
import { parseCliFlags } from './parse-cli-flags';

const USAGE = [
  'usage: npm run odoo:ack-values -- --field <field> --value <value> [--note <text>]',
  '       npm run odoo:ack-values -- --all-new [--note <text>]',
  `fields: ${TRACKED_ODOO_FIELDS.join(', ')}`,
].join('\n');

function target(argv: string[]): { target: AckTarget; note: string | undefined } | null {
  const flags = parseCliFlags(argv, { values: ['--field', '--value', '--note'], switches: ['--all-new'] });
  if (!flags) return null;
  const { '--field': field, '--value': value, '--note': note } = flags.values;
  if (flags.switches.has('--all-new')) return field === undefined && value === undefined ? { target: { allNew: true }, note } : null;
  if (field === undefined || value === undefined || !isTrackedOdooField(field)) return null;
  return { target: { field, value }, note };
}

function main(argv: string[]): number {
  loadLocalEnv();
  const parsed = target(argv);
  if (!parsed) {
    console.error(USAGE);
    return 2;
  }
  console.error(`Database: ${getDbFilePath()}`);
  try {
    const h = getDbHandle();
    const done = acknowledgeOdooValues(h, parsed.target, { at: nowIso(), by: 'developer', note: parsed.note });
    if (done.length || 'allNew' in parsed.target) {
      console.log(`Acknowledged ${done.length} new Odoo value(s).`);
      for (const v of done) console.log(`  ${v.field} = ${JSON.stringify(v.value)}`);
    } else {
      const { field, value } = parsed.target;
      if (odooValueStatus(h, field, value) === null) console.log(`No Odoo load has seen ${field} = ${JSON.stringify(value)}: nothing to acknowledge.`);
      else console.log(`${field} = ${JSON.stringify(value)} was already acknowledged.`);
    }
    return 0;
  } catch (err) {
    console.error(`odoo:ack-values failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    closeDb();
  }
}

process.exitCode = main(process.argv.slice(2));
