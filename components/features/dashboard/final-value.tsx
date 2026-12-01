/** The final value for screen readers, placed after the label (server-rendered; the visible count-up digits are aria-hidden). */
export function FinalValue({ value }: { value: number }) {
  return <span className="sr-only">{value.toLocaleString('en-US')}</span>;
}
