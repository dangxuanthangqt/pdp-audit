// "Is lovepop.com blocking the tool?" for IT (Python `cli.cmd_check_access`): ONE request from the tool and the same
// request from the operating system's own client (PowerShell Invoke-WebRequest on Windows, curl elsewhere), same
// User-Agent, plus the age of the product data and of the Odoo export. Both requests are injectable (tests never touch
// the network). The secret header, when configured, goes only on the tool's request and is never printed.

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import type { DbHandle } from '@/lib/db/client';
import { defaultFetch, type FetchLike } from '@/lib/domain/injectables';
import type { IsoDate } from '@/lib/domain/season';
import { baseUrl, rateLimitLogPath, resolveSecretHeader, USER_AGENT } from '@/lib/fetch/fetch-config';
import { getMeta } from '@/lib/scan/meta';
import { daysBetween } from '@/lib/season/date-rules';

export interface AccessProbe {
  fetch: FetchLike;
  /** Run a program without a shell; resolves with its output (a non-zero exit rejects). */
  run: (file: string, args: string[], timeoutMs: number) => Promise<{ stdout: string; stderr: string }>;
  platform: NodeJS.Platform;
}

const execFileAsync = promisify(execFile);
export const defaultAccessProbe: AccessProbe = {
  fetch: defaultFetch,
  run: async (file, args, timeoutMs) => {
    const { stdout, stderr } = await execFileAsync(file, args, { timeout: timeoutMs, windowsHide: true, encoding: 'utf8' });
    return { stdout, stderr };
  },
  platform: process.platform,
};

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const LINE = '='.repeat(70);

/** The tool's request; `withSecret` when it carried the Cloudflare secret header (its value is never printed). */
async function toolRequest(url: string, probe: AccessProbe): Promise<{ lines: string[]; withSecret: boolean }> {
  let label = '   Tool (Node fetch):';
  let withSecret = false;
  try {
    const headers = new Headers({ 'User-Agent': USER_AGENT });
    const secret = resolveSecretHeader(undefined, url); // a malformed setting is reported below, by name only
    if (secret) {
      headers.set(secret.name, secret.value);
      label = '   Tool (Node fetch, with the Cloudflare secret header):';
      withSecret = true;
    }
    const r = await probe.fetch(new Request(url, { headers, signal: AbortSignal.timeout(30_000) }));
    const out = [`${label}  HTTP ${r.status}   server=${r.headers.get('server') ?? 'None'}   retry-after=${r.headers.get('retry-after') || '-'}`];
    if (r.status !== 200) out.push(`   Response body: ${(await r.text()).trim().slice(0, 120)}`);
    else await r.body?.cancel();
    return { lines: out, withSecret };
  } catch (e) {
    return { lines: [`${label}  ERROR ${messageOf(e)}`], withSecret };
  }
}

/** Status and Server header from `curl -D -` output (the last status line wins: 100 Continue, redirects). */
function parseCurlHeaders(stdout: string): string {
  let status = '?';
  let server = 'None';
  for (const line of stdout.split(/\r?\n/)) {
    const s = /^HTTP\/[\d.]+\s+(\d{3})/.exec(line);
    if (s) status = s[1]!;
    const v = /^server:\s*(.*)$/i.exec(line);
    if (v) server = v[1]!.trim();
  }
  return `HTTP ${status}   server=${server}`;
}

async function systemRequest(url: string, probe: AccessProbe): Promise<string> {
  if (probe.platform === 'win32') {
    const q = (s: string) => s.replaceAll("'", "''"); // PowerShell single-quoted string
    const ps = `try { $r = Invoke-WebRequest -Uri '${q(url)}' -UserAgent '${q(USER_AGENT)}' -UseBasicParsing -TimeoutSec 30; ` +
      `"HTTP $($r.StatusCode)   server=$($r.Headers['Server'])" } catch { ` +
      `"HTTP $([int]$_.Exception.Response.StatusCode)   server=$($_.Exception.Response.Headers['Server'])" }`;
    try {
      const out = await probe.run('powershell', ['-NoProfile', '-Command', ps], 60_000);
      return `   PowerShell, same UA:  ${(out.stdout || out.stderr).trim()}`;
    } catch (e) {
      return `   PowerShell, same UA:  could not run (${messageOf(e)})`;
    }
  }
  try {
    const out = await probe.run('curl', ['-sS', '-o', '/dev/null', '-D', '-', '-A', USER_AGENT, '--max-time', '30', url], 60_000);
    return `   curl, same UA:        ${parseCurlHeaders(out.stdout)}`;
  } catch (e) {
    return `   curl, same UA:        could not run (${messageOf(e)})`;
  }
}

function blockLogLines(): string[] {
  const file = rateLimitLogPath();
  if (!fs.existsSync(file)) return ['   No HTTP 429 logged yet (logging started 2026-11-27).'];
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l !== '');
  return [`   Blocks logged so far: ${lines.length} (file ${file}). Last ones:`, ...lines.slice(-5).map((l) => `     ${l.replaceAll('\t', '  ')}`)];
}

/** The report, line by line (the job result and the CLI print it). */
export async function checkAccessReport(h: DbHandle, probe: AccessProbe, today: IsoDate): Promise<string[]> {
  const url = `${baseUrl().replace(/\/+$/, '')}/collections.json?limit=1`;
  const out = [LINE, '1) lovepop.com access (Cloudflare)', `   URL:        ${url}`, `   User-Agent: ${USER_AGENT}`, '-'.repeat(70)];
  const tool = await toolRequest(url, probe);
  out.push(...tool.lines, await systemRequest(url, probe));
  out.push("   → Same PC, same moment, same User-Agent. If the tool gets 429 and the system's client gets 200, Cloudflare is",
    "     blocking the tool's HTTP client itself, not the IP or the request rate.");
  if (tool.withSecret) {
    const other = probe.platform === 'win32' ? 'PowerShell' : 'curl';
    out.push("   Note: only the tool's request carried the Cloudflare secret header;",
      `     the ${other} request was sent WITHOUT the secret header, so a different answer may come from the header, not the client.`);
  }
  out.push(`   Product data in the tool was last read from the site on: ${getMeta(h.db, 'catalog_refreshed_at') || 'never'}`);
  out.push(...blockLogLines(), LINE, '2) Odoo product data');
  const src = getMeta(h.db, 'odoo_source');
  const srcDate = getMeta(h.db, 'odoo_source_date');
  out.push(`   File in use: ${src || 'none'}  (exported ${srcDate || '?'}, loaded ${getMeta(h.db, 'odoo_loaded_at') || '?'})`);
  if (srcDate && /^\d{4}-\d{2}-\d{2}/.test(srcDate)) {
    out.push(`   → ${daysBetween(srcDate.slice(0, 10), today)} days old. Updated only when someone exports it from Odoo and uploads it on the Sources page.`);
  }
  out.push(LINE);
  return out;
}
