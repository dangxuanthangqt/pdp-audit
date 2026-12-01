// Keep the web app and the worker alive together: when one exits the other is stopped, and a stop request (Ctrl+C,
// console closed) stops both. The worker is asked through its IPC channel (requestStop), on every OS and for every
// reason: on Windows kill() is TerminateProcess, which skips releasing its singleton lock, and on POSIX it treats a
// second stop signal as "exit now". No child is signalled twice in the normal path.

export interface ChildExit {
  code: number | null;
  signal: NodeJS.Signals | null;
}

/** What the supervisor needs from a child process (a real ChildProcess wrapper, or a fake in tests). */
export interface SupervisedChild {
  name: string;
  exited: Promise<ChildExit>;
  isRunning(): boolean;
  kill(signal: NodeJS.Signals): void;
  /**
   * Ask the child to stop by itself through its IPC channel (the worker: the same graceful path as its SIGINT handler).
   * False when the channel is closed: the supervisor then falls back to a signal. Absent for a child without a channel.
   */
  requestStop?(): boolean;
}

export interface SupervisorOptions {
  /**
   * Windows: Ctrl+C, Ctrl+Break and closing the console reach every process attached to the console, so on such a
   * stop a child without IPC is not signalled (child.kill() there is TerminateProcess). POSIX: the children run in
   * their own process group; a child without IPC gets exactly one SIGTERM from the supervisor.
   */
  consoleSignalsReachChildren: boolean;
  /** After this, a child still running is killed (SIGKILL). */
  graceMs: number;
  log: (line: string) => void;
}

export interface Supervisor {
  /** `signal`: Ctrl+C / console close of the launcher. `internal`: the launcher itself decided to stop. A second call kills. */
  stop(reason: string, source: 'signal' | 'internal'): void;
  /** Exit code for the launcher: 0 after a requested stop, else the code of the child that exited first (1 if none). */
  done: Promise<number>;
}

export function superviseChildren(children: SupervisedChild[], opts: SupervisorOptions): Supervisor {
  let stopping = false;
  let exitCode = 0;
  let graceTimer: NodeJS.Timeout | undefined;
  const running = () => children.filter((c) => c.isRunning());

  const killAll = (signal: NodeJS.Signals) => {
    for (const c of running()) c.kill(signal);
  };
  /** First stop request: IPC when the child has a channel, else one SIGTERM unless it got the console event itself. */
  const askToStop = (source: 'signal' | 'internal') => {
    for (const c of running()) {
      if (c.requestStop?.()) continue;
      if (!(source === 'signal' && opts.consoleSignalsReachChildren)) c.kill('SIGTERM');
    }
  };

  function stop(reason: string, source: 'signal' | 'internal'): void {
    if (stopping) {
      opts.log(`${reason} again: killing ${running().map((c) => c.name).join(' and ') || 'nothing'} now`);
      killAll('SIGKILL');
      return;
    }
    stopping = true;
    opts.log(`${reason}: stopping the web app and the worker`);
    askToStop(source);
    graceTimer = setTimeout(() => {
      const late = running();
      if (late.length === 0) return;
      opts.log(`${late.map((c) => c.name).join(' and ')} did not stop within ${opts.graceMs / 1000} s: killing`);
      killAll('SIGKILL');
    }, opts.graceMs);
    graceTimer.unref?.();
  }

  const done = Promise.all(
    children.map((child) =>
      child.exited.then(({ code, signal }) => {
        if (stopping) return;
        exitCode = code ?? 1;
        const how = code === null ? `was killed (${signal ?? 'unknown signal'})` : `exited with code ${code}`;
        stop(`${child.name} ${how}`, 'internal');
      }),
    ),
  ).then(() => {
    clearTimeout(graceTimer);
    return exitCode;
  });

  return { stop, done };
}
