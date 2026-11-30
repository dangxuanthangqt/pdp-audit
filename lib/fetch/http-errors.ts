// Errors of the polite HTTP client (Python `audit/fetch/http.py`).

export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFound extends FetchError {}

/**
 * The site kept answering HTTP 429 (too many requests). Callers stop the whole job instead of skipping one item: every
 * following request would hit the same limit and the job would crawl for hours.
 */
export class RateLimited extends FetchError {}

export const RATE_LIMIT_MESSAGE =
  'lovepop.com is limiting our requests (HTTP 429, too many requests). The job stopped; what was already read is ' +
  'saved. Wait at least 30 minutes before trying again: every try during the block makes it last longer.';
