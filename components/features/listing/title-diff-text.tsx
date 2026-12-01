import { useTranslations } from 'next-intl';
import { cn } from '@/lib/ui/cn';

/** One opcode of `charDiff` (lib/checks/naming/duplicate-odoo-name.ts): [op, odoo text, site text]. */
export type TitleDiffOp = readonly [op: string, odoo: string, site: string];

const MARK = 'rounded-sm px-0.5 font-medium underline underline-offset-[3px] [box-decoration-break:clone]';
/**
 * Site side: what is wrong, with a wavy underline (the spell-check cue; a strike-through hides a one-letter change).
 * Odoo side: what it should be, solid underline. The underline keeps colour from being the only signal.
 */
const WRONG = cn(MARK, 'bg-status-fail-bg text-status-fail decoration-wavy decoration-status-fail/70');
const RIGHT = cn(MARK, 'bg-status-pass-bg text-status-pass decoration-status-pass/50');

/** Spaces around a changed word stay outside the mark; a change that is only spaces keeps them (the mark is then the cue). */
function splitEdges(text: string): [string, string, string] {
  const core = text.trim();
  if (!core) return ['', text, ''];
  const start = text.indexOf(core);
  return [text.slice(0, start), core, text.slice(start + core.length)];
}

/**
 * One side of an Odoo -> site title diff. The diff runs on normalised titles (quotes, NFC, single spaces), so any mark left
 * is a real difference. Text missing on this side shows as a thin red caret, so the gap stays visible.
 */
export function TitleDiffText({ ops, side }: { ops: readonly TitleDiffOp[]; side: 'site' | 'odoo' }) {
  const t = useTranslations('listing.check');
  return (
    <span className="wrap-anywhere" data-diff-side={side}>
      {ops.map(([op, odoo, site], i) => {
        const text = side === 'site' ? site : odoo;
        if (op === 'equal') return <span key={i}>{text}</span>;
        if (!text) {
          const missing = side === 'site' ? odoo : site;
          return (
            <span key={i} role="img" aria-label={t('missing', { text: missing })} title={t('missingTitle', { text: missing })} className="mx-px inline-block h-[1em] w-0.5 rounded-full bg-status-fail align-[-0.125em]" />
          );
        }
        const [lead, core, trail] = splitEdges(text);
        return (
          <span key={i}>
            {lead}
            {side === 'site' ? <del className={WRONG}>{core}</del> : <ins className={RIGHT}>{core}</ins>}
            {trail}
          </span>
        );
      })}
    </span>
  );
}
