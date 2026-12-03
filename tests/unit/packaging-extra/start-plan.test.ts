// The pure parts of scripts/start.ts (phase 10): the two child commands, when to build, how to open the browser,
// the port setting and the health wait.
import net from 'node:net';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { appPort, browserCommand, childSpecs, isHealthy, migrateSpec, needsBuild, waitForHealthy } from '@/scripts/start/start-plan';

const ROOT = path.join('C:', 'Users', 'Vi', 'Lovepop audit', 'pdp-audit-web'); // a folder with spaces

describe('childSpecs', () => {
  it('web = next start on 127.0.0.1:<port>, worker = worker/main.ts through tsx with an IPC channel; both run node itself (no shell, no npx)', () => {
    const nextBin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
    expect(childSpecs({ root: ROOT, execPath: '/node', nextBin, port: 3000 })).toStrictEqual([
      { name: 'web', command: '/node', args: [nextBin, 'start', '--hostname', '127.0.0.1', '--port', '3000'] },
      { name: 'worker', command: '/node', args: ['--import', 'tsx', path.join(ROOT, 'worker', 'main.ts')], ipc: true },
    ]);
  });
});

describe('migrateSpec', () => {
  it('runs db:migrate as its own node child from the project folder, and fails the start when the database has no rules', () => {
    expect(migrateSpec({ root: ROOT, execPath: '/node' })).toStrictEqual({
      command: '/node',
      args: ['--import', 'tsx', path.join(ROOT, 'lib', 'db', 'migrate-cli.ts'), '--require-rules'],
    });
  });
});

describe('needsBuild', () => {
  it('builds when the production BUILD_ID is missing or a rebuild is asked for', () => {
    const buildId = path.join(ROOT, '.next', 'BUILD_ID');
    expect(needsBuild(ROOT, { force: false, exists: (f) => f === buildId })).toBe(false);
    expect(needsBuild(ROOT, { force: false, exists: () => false })).toBe(true);
    expect(needsBuild(ROOT, { force: true, exists: () => true })).toBe(true);
  });
});

describe('browserCommand', () => {
  it.each([
    ['darwin', 'open', ['http://127.0.0.1:3000']],
    ['win32', 'cmd.exe', ['/c', 'start', '', 'http://127.0.0.1:3000']], // start "" <url>: the empty title keeps the URL an argument
    ['linux', 'xdg-open', ['http://127.0.0.1:3000']],
  ] as const)('%s', (platform, command, args) => {
    expect(browserCommand(platform, 'http://127.0.0.1:3000')).toEqual({ command, args });
  });
});

describe('appPort', () => {
  it('defaults to 3000; PDP_PORT moves it; anything but a port number is refused', () => {
    expect(appPort({})).toBe(3000);
    expect(appPort({ PDP_PORT: ' ' })).toBe(3000);
    expect(appPort({ PDP_PORT: '3123' })).toBe(3123);
    for (const bad of ['abc', '80', '70000', '3000.5']) expect(() => appPort({ PDP_PORT: bad })).toThrow(/PDP_PORT/);
  });
});

describe('waitForHealthy', () => {
  it('polls /api/health until it answers ok', async () => {
    let calls = 0;
    const fetch = async () => {
      calls++;
      if (calls < 3) throw new Error('ECONNREFUSED');
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    await expect(waitForHealthy('http://127.0.0.1:3000', { fetch, timeoutMs: 5000, intervalMs: 1 })).resolves.toBe(true);
    expect(calls).toBe(3);
  });

  it('gives up after the timeout, or at once when told the start was aborted', async () => {
    const down = async (): Promise<Response> => new Response('{"ok":false}', { status: 503 });
    await expect(waitForHealthy('http://127.0.0.1:3000', { fetch: down, timeoutMs: 20, intervalMs: 1 })).resolves.toBe(false);
    let calls = 0;
    const counted = async () => (calls++, down());
    await expect(waitForHealthy('http://127.0.0.1:3000', { fetch: counted, timeoutMs: 5000, intervalMs: 1, aborted: () => true })).resolves.toBe(false);
    expect(calls).toBe(0);
  });
});

describe('isHealthy', () => {
  it('gives up after 2 s when a program on the port accepts the connection but never answers', async () => {
    const sockets = new Set<net.Socket>();
    const server = net.createServer((socket) => void sockets.add(socket)); // accepts, never writes a byte
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as net.AddressInfo;
    try {
      const started = Date.now();
      await expect(isHealthy(`http://127.0.0.1:${port}`)).resolves.toBe(false); // the real fetch, not an injected one
      expect(Date.now() - started).toBeLessThan(5000);
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    }
  }, 15_000);
});
