// Real child processes for the start supervisor: spawn node with a fixed cwd, prefix every output line with the
// child's name, and report the exit once. Also opens the browser.

import { spawn } from 'node:child_process';
import readline from 'node:readline';
import type { ChildSpec } from './start-plan';
import type { ChildExit, SupervisedChild } from './supervise-children';

export interface SpawnOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  /** POSIX: own process group, so a terminal Ctrl+C reaches only the launcher, which then signals each child once. */
  ownProcessGroup: boolean;
  write: (line: string) => void;
}

export function spawnSupervisedChild(spec: ChildSpec, opts: SpawnOptions): SupervisedChild {
  const label = `${spec.name.padEnd(6)}|`;
  const proc = spawn(spec.command, spec.args, {
    cwd: opts.cwd,
    env: opts.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: opts.ownProcessGroup,
  });
  for (const stream of [proc.stdout, proc.stderr]) {
    readline.createInterface({ input: stream, crlfDelay: Infinity }).on('line', (line) => opts.write(`${label} ${line}`));
  }
  let alive = true;
  const exited = new Promise<ChildExit>((resolve) => {
    proc.once('error', (err) => {
      alive = false;
      opts.write(`${label} could not start: ${err.message}`);
      resolve({ code: 1, signal: null });
    });
    proc.once('exit', (code, signal) => {
      alive = false;
      resolve({ code, signal });
    });
  });
  return {
    name: spec.name,
    exited,
    isRunning: () => alive,
    kill(signal) {
      try {
        proc.kill(signal);
      } catch (err) {
        opts.write(`${label} could not send ${signal}: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  };
}

/** Fire and forget: a missing browser opener is logged, never fatal (the URL is printed anyway). */
export function openBrowser(command: { command: string; args: string[] }, log: (line: string) => void): void {
  try {
    const proc = spawn(command.command, command.args, { stdio: 'ignore', detached: true, windowsHide: true });
    proc.on('error', (err) => log(`Could not open the browser (${err.message}); open the address above by hand.`));
    proc.unref();
  } catch (err) {
    log(`Could not open the browser (${err instanceof Error ? err.message : String(err)}); open the address above by hand.`);
  }
}
