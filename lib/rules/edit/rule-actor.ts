// Who a rules change is written under (the `actor` of its change set): the web app takes PDP_APP_USER, the CLI
// PDP_RULES_ACTOR; without them both use the name of the user logged in to the machine, else "cli".
// Control characters are dropped and the name is cut, so nothing odd reaches the history.

import os from 'node:os';

export const MAX_ACTOR_LENGTH = 80;

type Env = Readonly<Record<string, string | undefined>>;

const CONTROL = /[\u0000-\u001f\u007f]/g;
const clean = (name: string | undefined): string => (name ?? '').replace(CONTROL, '').trim().slice(0, MAX_ACTOR_LENGTH);

type MachineUser = () => string;
const osUser: MachineUser = () => os.userInfo().username;

function machineActor(machineUser: MachineUser): string {
  try {
    return clean(machineUser()) || 'cli';
  } catch {
    return 'cli';
  }
}

export const webActor = (env: Env = process.env, machineUser: MachineUser = osUser): string =>
  clean(env.PDP_APP_USER) || machineActor(machineUser);

export const cliActor = (env: Env = process.env, machineUser: MachineUser = osUser): string =>
  clean(env.PDP_RULES_ACTOR) || machineActor(machineUser);
