// CLI season commands (the Python web season and holiday jobs, here for Claude Code and dev): the light season refresh
// of one occasion (name or slug) and the holiday calendar refresh. Both run as jobs on the shared queue.

import { parseArgs } from 'node:util';
import { reportFailure, resultOf, type CliCommand } from '@/lib/jobs/cli-runner';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { occasionFromSlug } from '@/lib/season/seasons';

const season: CliCommand = {
  name: 'season',
  help: 'season -o <occasion or slug> [-v]  Re-read the Part A collection lists and check every Part B product',
  async run(args, ctx) {
    const { values } = parseArgs({ args, options: { occasion: { type: 'string', short: 'o' }, verbose: { type: 'boolean', short: 'v', default: false } } });
    if (!values.occasion) throw new Error('season needs --occasion / -o (e.g. Christmas or valentines-day)');
    const cfg = loadSeasonsConfig();
    const occasion = Object.hasOwn(cfg.occasions, values.occasion) ? values.occasion : occasionFromSlug(cfg, values.occasion);
    if (!occasion) {
      ctx.print(`Unknown occasion '${values.occasion}'. Known: ${Object.keys(cfg.occasions).join(', ')}`);
      return 1;
    }
    const job = await ctx.runJob('season', { occasion }, { verbose: values.verbose });
    const code = reportFailure(ctx, job, 'SEASON REFRESH FAILED');
    if (code !== null) return code;
    ctx.print(resultOf<{ message: string }>(job!).message);
    return 0;
  },
};

const holidays: CliCommand = {
  name: 'holidays',
  help: 'holidays  Refresh the holiday calendar (Google, Hebcal, Nager.Date, rules) for last, this and next year',
  async run(_args, ctx) {
    const job = await ctx.runJob('holidays', {});
    const code = reportFailure(ctx, job, 'HOLIDAYS FAILED');
    if (code !== null) return code;
    ctx.print(resultOf<{ message: string }>(job!).message);
    return 0;
  },
};

export const seasonCommands: CliCommand[] = [season, holidays];
