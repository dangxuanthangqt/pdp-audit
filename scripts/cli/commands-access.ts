// CLI check-access (Python cli.py cmd_check_access): one request from the tool vs one from the system's own client,
// plus the data ages, for IT. Runs as a job so it never overlaps a scan.

import { reportFailure, resultOf, type CliCommand } from '@/lib/jobs/cli-runner';

const checkAccess: CliCommand = {
  name: 'check-access',
  help: 'check-access  Show whether lovepop.com blocks the tool (1 request) and how old the Odoo data is',
  async run(_args, ctx) {
    const job = await ctx.runJob('check-access', {});
    const code = reportFailure(ctx, job, 'CHECK-ACCESS FAILED');
    if (code !== null) return code;
    for (const line of resultOf<{ lines: string[] }>(job!).lines) ctx.print(line);
    return 0;
  },
};

export const accessCommands: CliCommand[] = [checkAccess];
