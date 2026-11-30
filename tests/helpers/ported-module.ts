// Load a production module that a later phase writes, typed by its contract (tests/helpers/contracts). Until the
// file exists every test that needs it fails with a clear "not implemented yet" message: the ported Python tests
// are the red suite of phases 03–09, and they compile and are collected (all 249) before any logic exists.

import fs from 'node:fs';
import path from 'node:path';
import { MODULE_OWNERS, type PortedModulePath, type PortedModules } from './contracts/ported-modules';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

export class NotImplementedYet extends Error {
  constructor(modulePath: string) {
    const owner = MODULE_OWNERS.find(([prefix]) => modulePath.startsWith(prefix))?.[1] ?? 'a later phase';
    super(`${modulePath} is not implemented yet (${owner}); this ported Python test stays red until it is`);
    this.name = 'NotImplementedYet';
  }
}

const loaded = new Map<string, Promise<unknown>>();

/** Import `modulePath` (relative to the project root) with its contract type. */
export function portedModule<P extends PortedModulePath>(modulePath: P): Promise<PortedModules[P]> {
  const abs = path.join(ROOT, modulePath);
  if (!fs.existsSync(abs)) return Promise.reject(new NotImplementedYet(modulePath));
  let p = loaded.get(modulePath);
  if (!p) {
    p = import(/* @vite-ignore */ abs);
    loaded.set(modulePath, p);
  }
  return p as Promise<PortedModules[P]>;
}

/** Load several modules at once: `const [price, naming] = await portedModules('lib/…', 'lib/…')`. */
export function portedModules<const P extends readonly PortedModulePath[]>(
  ...paths: P
): Promise<{ [K in keyof P]: PortedModules[P[K]] }> {
  return Promise.all(paths.map((p) => portedModule(p))) as Promise<{ [K in keyof P]: PortedModules[P[K]] }>;
}
