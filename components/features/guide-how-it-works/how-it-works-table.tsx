import type { ReactNode } from 'react';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';

const TD = 'border-b border-border px-3 py-2 align-top text-pretty';

interface Props {
  caption: string;
  head: readonly string[];
  /** One row per item: the first cell is the row's heading (`th scope="row"`), the rest are plain cells. */
  rows: readonly { id: string; cells: readonly ReactNode[] }[];
}

/**
 * A small reference table of the page, built like the rules-file guide's field tables: a named, focusable scroll region
 * (it scrolls sideways on a phone) holding a real table with a caption and `th scope` for both headings and row names.
 */
export function HowItWorksTable({ caption, head, rows }: Props) {
  return (
    <ScrollFadeRegion label={caption}>
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm/6">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((label) => (
              <th key={label} scope="col" className={`${TABLE_TH} text-left`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells: [first, ...rest] }) => (
            <tr key={id}>
              <th scope="row" className={`${TD} min-w-44 font-normal`}>{first}</th>
              {rest.map((cell, i) => (
                <td key={i} className={`${TD} min-w-40`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollFadeRegion>
  );
}
