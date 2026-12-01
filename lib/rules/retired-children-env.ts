// PDP_COLLECTION_CHILDREN_FILE pointed the manual bubble lists at another YAML file. Retired (plan 261201-1055,
// controller decision 1): the lists are the rule unit shared/collection-children in the database. Not silently: when the
// variable is still set, the web app and the worker log it once at start and DataStatus shows the notice, so nobody
// believes a file still decides the bubbles.

export const RETIRED_CHILDREN_ENV = 'PDP_COLLECTION_CHILDREN_FILE';

/** For Vi (DataStatus). */
export const RETIRED_CHILDREN_ENV_NOTICE = `${RETIRED_CHILDREN_ENV}: biến này không còn tác dụng; danh sách bộ sưu tập con nằm trong CSDL`;

const LOG_LINE =
  `[rules] ${RETIRED_CHILDREN_ENV} is set but no longer used: the manual bubble lists are the rule unit ` +
  'shared/collection-children in the database (npm run rules:sync imports the source list). Remove it from .env.local.';

/** The notice while the variable is set to something other than blanks, else null. */
export function retiredChildrenEnvNotice(env: NodeJS.ProcessEnv = process.env): string | null {
  return env[RETIRED_CHILDREN_ENV]?.trim() ? RETIRED_CHILDREN_ENV_NOTICE : null;
}

let warned = false;

/** Logs once per process while the variable is set. Returns whether it logged now. */
export function warnRetiredChildrenEnvOnce(log: (line: string) => void = console.warn, env: NodeJS.ProcessEnv = process.env): boolean {
  if (warned || !retiredChildrenEnvNotice(env)) return false;
  warned = true;
  log(LOG_LINE);
  return true;
}
