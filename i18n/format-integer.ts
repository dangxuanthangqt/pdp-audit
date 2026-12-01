// Integers look the same in both locales ("1,240"): the numbers are compared against the old tool's pages, and the tests
// expect this form (plan 261201-1739, decision 2). The one place to change if Vietnamese should get "1.240".
const INTEGER_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatInteger(value: number): string {
  return INTEGER_FORMAT.format(value);
}
