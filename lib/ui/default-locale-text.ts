// Text in the default locale (Vietnamese) for plain modules that must hand back a readable string (an Error message, a
// job-result line) but never import next-intl (docs/i18n.md: lib/ui returns keys and parts, components translate).
// Components show the translated text from the code / parts instead; this string is what a caller that only reads
// `error.message` shows. Only plain `{name}` arguments and ICU's `''` (one apostrophe) are understood, so a message used
// here must not need plural or select.

export function fillPlainMessage(template: string, values: Readonly<Record<string, string>> = {}): string {
  return template.replace(/''|\{(\w+)\}/g, (whole, name?: string) => (name === undefined ? "'" : (values[name] ?? whole)));
}
