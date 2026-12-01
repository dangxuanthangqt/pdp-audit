// Preloaded (NODE_OPTIONS=--import) into the web app and the worker during E2E: every outgoing TCP connection to a host
// that is not this machine is refused and written to E2E_EGRESS_LOG, so a request that would bypass the local stub
// (lovepop.com, Constructor, the Shopify CDN, Next telemetry, Google) fails loudly instead of reaching the network.
// The specs read the log after each test; any line fails that test.

import fs from 'node:fs';
import net from 'node:net';

const LOG = process.env.E2E_EGRESS_LOG;
const LOOPBACK = /^(?:127(?:\.\d{1,3}){3}|::1|localhost|::ffff:127(?:\.\d{1,3}){3})$/i;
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
  if (host === null || LOOPBACK.test(host.replace(/^\[|\]$/g, ''))) return connect.apply(this, args);
  const line = `${new Date().toISOString()} pid=${process.pid} refused connection to ${host}`;
  if (LOG) fs.appendFileSync(LOG, `${line}\n`);
  process.nextTick(() => this.destroy(new Error(`E2E egress guard: ${line} (only 127.0.0.1 is reachable during E2E)`)));
  return this;
};
