'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type CopyState = 'idle' | 'copied' | 'failed';

/** How long "Copied" / "Could not copy" stays on the button before it goes back to "Copy". */
const RESET_MS = 3000;

/**
 * "Copy" button for a block of text the user has to send to someone (an error line, the rule problem lines). It reports
 * the result on the button itself and in a polite live region, so it works anywhere, also outside the toast provider
 * (the app error boundary). When the browser refuses the clipboard, the text stays selectable for copying by hand.
 */
export function CopyTextButton({ text, className }: { text: string; className?: string }) {
  const t = useTranslations('common.copyText');
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let next: CopyState = 'copied';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      next = 'failed';
    }
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), RESET_MS);
  }

  const Icon = state === 'copied' ? Check : Copy;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" className={className} onClick={() => void copy()}>
        <Icon aria-hidden="true" />
        {state === 'copied' ? t('copied') : t('copy')}
      </Button>
      <span role="status" className="text-sm text-status-fail">
        {state === 'failed' ? t('failed') : null}
      </span>
    </span>
  );
}
