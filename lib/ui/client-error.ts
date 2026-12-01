import viErrors from '@/messages/vi/errors.json';
import { fillPlainMessage } from './default-locale-text';

/** Errors the browser side words itself (network down, a status without a message, a malformed answer): `errors.client.*`. */
export type ClientErrorCode = keyof (typeof viErrors)['client'];
export type ClientErrorValues = Readonly<Record<string, string>>;

/** The default-locale (Vietnamese) text of a client error code, e.g. for a loader that stores a message. */
export function clientErrorText(code: ClientErrorCode, values: ClientErrorValues = {}): string {
  return fillPlainMessage(viErrors.client[code], values);
}

/**
 * An error with a code the UI translates (`useErrorText` in components/features/shared). `message` is the default-locale
 * text, for code that only reads it. `code` null: the message is data (a server's own words) and is shown as is.
 */
export class ClientError extends Error {
  constructor(
    message: string,
    readonly code: ClientErrorCode | null = null,
    readonly values: ClientErrorValues = {},
  ) {
    super(message);
    this.name = 'ClientError';
  }
}

export const clientError = (code: ClientErrorCode, values: ClientErrorValues = {}): ClientError =>
  new ClientError(clientErrorText(code, values), code, values);
