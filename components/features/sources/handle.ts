/** Same rule as `isValidHandle` (lib/fetch/storefront.ts), without importing the server-only fetch layer into client code. */
export const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
export const isHandle = (value: string): boolean => value.length <= 255 && HANDLE.test(value);
