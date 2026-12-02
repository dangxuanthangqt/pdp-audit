import { describe, expect, it } from 'vitest';
import { verboseProgressLine } from '@/lib/jobs/cli-runner';

const detail = (handle: string, done: number) => JSON.stringify({ v: 1, handle, outcome: 'ok', done, errors: 0, flash_sale: 0, not_in_odoo: 0 });

describe('verboseProgressLine (cli scan -v)', () => {
  it('prints a scan detail as the old "  [i/n] handle" line, never the raw JSON', () => {
    expect(verboseProgressLine(detail('woodland-pack', 12), 40)).toBe('  [12/40] woodland-pack');
  });

  it('prints a question mark when the total is not known', () => {
    expect(verboseProgressLine(detail('a', 1), null)).toBe('  [1/?] a');
  });

  it.each(['Scanning collection \'c\' ...', '  page 4: 1000 products', '{"v":1,"handle":'])('leaves %j unchanged', (message) => {
    expect(verboseProgressLine(message, 40)).toBe(message);
  });
});
