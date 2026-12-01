// How the launcher (scripts/start.ts) asks the worker to stop: one message on the IPC channel it spawns the worker with.
// A signal cannot do it on every OS: on Windows child.kill() is TerminateProcess, which skips the worker's cleanup (the
// running job marked stopped, the singleton lock released). Shared by both sides; no imports, so the launcher can load it.

export const SHUTDOWN_MESSAGE = { type: 'shutdown' } as const;

export const isShutdownMessage = (message: unknown): boolean =>
  typeof message === 'object' && message !== null && (message as { type?: unknown }).type === SHUTDOWN_MESSAGE.type;
