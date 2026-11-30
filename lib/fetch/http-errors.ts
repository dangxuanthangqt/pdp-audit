// Errors of the polite HTTP client (Python `audit/fetch/http.py`).

export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFound extends FetchError {}

/**
 * The storefront answered with a product (or list) in a shape we do not read. One bad item: the caller skips it and
 * records it (a FetchError, so the Python `except (FetchError, NotFound)` sites keep working), it never crashes a job.
 */
export class UnexpectedShape extends FetchError {}

/** A caller passed a path that does not start with '/' or holds control characters. A bug, not a network event. */
export class InvalidRequestPath extends Error {
  constructor() {
    super("Invalid request path: it must start with '/' and hold no control characters.");
    this.name = 'InvalidRequestPath';
  }
}

/**
 * The site kept answering HTTP 429 (too many requests). Callers stop the whole job instead of skipping one item: every
 * following request would hit the same limit and the job would crawl for hours.
 */
export class RateLimited extends FetchError {}

export const RATE_LIMIT_MESSAGE =
  'lovepop.com is limiting our requests (HTTP 429, too many requests). The job stopped; what was already read is ' +
  'saved. Wait at least 30 minutes before trying again: every try during the block makes it last longer.';
