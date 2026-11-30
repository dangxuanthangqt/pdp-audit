// Dependency-injection contracts that replace the Python tests' httpx.MockTransport and monkeypatch. Production
// code takes these as optional constructor/function options with real defaults; tests pass fakes.
//
//   Python                                        TypeScript
//   PoliteClient(transport=MockTransport(h))      new PoliteClient(base, { fetch: h })          FetchLike
//   PoliteClient(sleep=..., clock=...)            { sleep, clock }                              SleepFn, ClockFn
//   client.notify = msgs.append                   client.notify = (m) => msgs.push(m)           NotifyFn
//   monkeypatch(http, "BLOCK_LOG", tmp)           { rateLimitLog: path | null }
//   monkeypatch(data, "CHILDREN_FILE", tmp)       applyManualChildren(db, path)
//   monkeypatch(holidays, "default_providers")    explicit `providers` argument (offline: [new RuleProvider()]);
//                                                 where none can be passed (pages), env PDP_HOLIDAYS_OFFLINE=1
//   monkeypatch(image_desc, "BATCH_ROOT", tmp)    { batchRoot: path }
//   monkeypatch(pipeline, "check_products", f)    refreshSeason(db, occ, { checkProducts: f })
//   monkeypatch(webapp, "_conn", ...)             route handlers read the DbHandle from lib/db (tests open a temp file)

/** An HTTP transport: receives the fully built Request, returns the Response (sync for fakes). */
export type FetchLike = (request: Request) => Response | Promise<Response>;

/** Sleep for `seconds` (Python `time.sleep`). Fakes record the value and return at once. */
export type SleepFn = (seconds: number) => void | Promise<void>;

/** Monotonic clock in seconds (Python `time.monotonic`). */
export type ClockFn = () => number;

/** Progress / waiting messages shown to the user (Python `client.notify`, `progress`). */
export type NotifyFn = (message: string) => void;

/** The default transport: the platform fetch. */
export const defaultFetch: FetchLike = (request) => fetch(request);
