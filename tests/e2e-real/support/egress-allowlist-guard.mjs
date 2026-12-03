// Preloaded (NODE_OPTIONS=--import) into the web app and the worker of a REAL-data run. Like tests/e2e/support/egress-guard.mjs
// but the real site is allowed: a TCP connection to this machine or to an allowed host passes, anything else (Next
// telemetry, Google, an unexpected host) is refused and written to E2E_EGRESS_LOG. Allowed hosts: lovepop.com, the
// Constructor.io host, the Shopify CDN, plus the comma list in E2E_REAL_ALLOWED_HOSTS. The host is judged by its name
// before any DNS lookup.

import fs from 'node:fs';
import net from 'node:net';

const LOG = process.env.E2E_EGRESS_LOG;
const LOOPBACK = /^(?:127(?:\.\d{1,3}){3}|::1|localhost|::ffff:127(?:\.\d{1,3}){3})$/i;
const ALLOWED = new Set(
  [...(process.env.E2E_REAL_ALLOWED_HOSTS ?? '').split(','), 'www.lovepop.com', 'lovepop.com', 'ac.cnstrc.com', 'cdn.shopify.com']
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
);
const connect = net.Socket.prototype.connect;

/** The host of a connect() call, or null for a local pipe / unix socket. Node passes [options, cb] internally. */
function hostOf(args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (first !== null && typeof first === 'object') return first.path ? null : String(first.host ?? 'localhost');
  if (typeof first === 'string' && Number.isNaN(Number(first))) return null; // a pipe path
  return typeof args[1] === 'string' ? args[1] : 'localhost';
}

net.Socket.prototype.connect = function guardedConnect(...args) {
  const host = hostOf(args);
  const bare = host === null ? null : host.replace(/^\[|\]$/g, '').toLowerCase();
  if (bare === null || LOOPBACK.test(bare) || ALLOWED.has(bare)) return connect.apply(this, args);
  const line = `${new Date().toISOString()} pid=${process.pid} refused connection to ${host}`;
  if (LOG) fs.appendFileSync(LOG, `${line}\n`);
  process.nextTick(() => this.destroy(new Error(`E2E egress guard: ${line} (only this machine and the allowed hosts are reachable)`)));
  return this;
};
