/**
 * A file shown as it is written. A scrollable region the keyboard can reach (named, focusable), monospace and never
 * wrapped, so the indentation stays readable and a long line scrolls sideways. To copy it: select the text, or use the
 * download link beside it (no clipboard code: the app may be served over plain http, where the browser has none).
 * `fit`: a short file shows whole; the long ones stop at 28rem and scroll.
 */
export function ExampleCodeBlock({ label, text, fit = false }: { label: string; text: string; fit?: boolean }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={`max-w-full overflow-auto rounded-lg bg-item-hover focus-visible:outline-offset-[-2px] ${fit ? '' : 'max-h-[28rem]'}`}>
      <pre lang="en" className="w-max min-w-full p-3 font-mono text-xs leading-5 text-foreground">{text}</pre>
    </div>
  );
}
