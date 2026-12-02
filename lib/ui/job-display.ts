// How a job is named in the UI: shared by the global strip and the queue warning so the two cannot drift apart.

/** Job type -> its name `common.job.type.<key>`. */
const TYPE_KEY = {
  catalog: 'catalog', check: 'check', scan: 'scan', season: 'season', holidays: 'holidays', 'check-access': 'checkAccess',
  'odoo-validate': 'odooValidate', 'odoo-load': 'odooLoad', 'rules-impact': 'rulesImpact', 'image-prepare': 'imagePrepare', 'image-import': 'imageImport',
} as const;

/** The `common.job.type.<key>` of a job type; null for a type the UI has no name for (it is then shown as stored). */
export const jobTypeKey = (type: string): (typeof TYPE_KEY)[keyof typeof TYPE_KEY] | null =>
  Object.hasOwn(TYPE_KEY, type) ? TYPE_KEY[type as keyof typeof TYPE_KEY] : null;

/** The collection handle a job was queued for (`payload.handle`); null when it has none. */
export const handleOf = (payload: unknown): string | null =>
  typeof payload === 'object' && payload !== null && 'handle' in payload && typeof payload.handle === 'string' ? payload.handle : null;
