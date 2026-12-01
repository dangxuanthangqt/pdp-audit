// Spec-side client of the network stub's control endpoints (the stub runs in the Playwright runner process).

import type { RunInfo } from './run-info';
import type { StubMode, StubRequest } from './network-stub-server';

export type { StubRequest };

export async function stubRequests(run: RunInfo): Promise<StubRequest[]> {
  const r = await fetch(`${run.stubUrl}/__stub/requests`);
  return ((await r.json()) as { requests: StubRequest[] }).requests;
}

export async function setStubMode(run: RunInfo, mode: Partial<StubMode>): Promise<void> {
  const r = await fetch(`${run.stubUrl}/__stub/mode`, { method: 'POST', body: JSON.stringify(mode) });
  if (!r.ok) throw new Error(`stub mode not set: HTTP ${r.status}`);
}
