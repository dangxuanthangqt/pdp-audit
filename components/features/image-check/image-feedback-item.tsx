'use client';

import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { StatusBadge } from '@/components/status/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { saveImageFeedback, type CheckVerdict, type ImageFeedback } from './image-check-api';
import { useImageCheckErrorText } from './use-image-check-error-text';

export interface ImageCheckLine {
  key: string;
  label: string;
  status: string;
  reason: string;
}

interface ItemProps {
  handle: string;
  check: ImageCheckLine;
  current: { verdict: CheckVerdict; note: string | null } | undefined;
  onSaved: (feedback: ImageFeedback) => void;
}

// Hover never takes the chosen key's colour away (rê vào ô đã chọn giữ màu); the idle key only darkens its text.
const SEGMENT_PRESSED = 'bg-secondary font-semibold text-heading not-disabled:not-aria-busy:hover:bg-secondary-hover not-disabled:not-aria-busy:hover:text-heading';
const SEGMENT_IDLE = 'text-foreground/70 not-disabled:not-aria-busy:hover:bg-item-hover';

/** One AI check with its Đúng/Sai buttons (the pressed one is the verdict; pressing it again removes it) and an optional note. */
export function ImageFeedbackItem({ handle, check, current, onSaved }: ItemProps) {
  const t = useTranslations('imageCheck.feedback');
  const errorText = useImageCheckErrorText();
  const { toast } = useToast();
  const verdictText = (verdict: CheckVerdict) => t(`verdict.${verdict}`);
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState(current?.note ?? '');
  const savedNote = current?.note ?? '';

  async function save(verdict: CheckVerdict | null) {
    setPending(true);
    try {
      onSaved(await saveImageFeedback(handle, check.key, verdict, verdict ? draft.trim() : undefined));
      toast({ title: verdict ? t('saved', { verdict: verdictText(verdict), check: check.label }) : t('removed', { check: check.label }), variant: 'success' });
    } catch (error) {
      toast({ title: t('saveFailed', { check: check.label }), description: errorText(error), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  // Segmented pair (small-controls.md): a sunken mint track, the chosen verdict a mint `secondary` key with forest-green
  // text; not the gradient primary, so six judged checks never make six main buttons and "Sai" never reads as a pass.
  const button = (verdict: CheckVerdict, Icon: typeof Check) => {
    const pressed = current?.verdict === verdict;
    return (
      <Button
        variant="ghost" size="sm" aria-pressed={pressed} disabled={pending} aria-busy={pending || undefined}
        className={pressed ? SEGMENT_PRESSED : SEGMENT_IDLE}
        aria-label={t('verdictLabel', { verdict: verdictText(verdict), check: check.label })} onClick={() => void save(pressed ? null : verdict)}
      >
        <Icon aria-hidden="true" />
        {verdictText(verdict)}
      </Button>
    );
  };

  return (
    <li className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span lang="en" className="font-semibold text-foreground">{check.label}</span>
        <StatusBadge status={check.status} size="sm" />
      </div>
      {check.reason ? <p lang="en" className="text-sm text-foreground-body">{check.reason}</p> : null}
      <div role="group" aria-label={t('groupLabel', { check: check.label })} className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-1 rounded-full bg-background p-1 shadow-(--shadow-segment-track)">
          {button('correct', Check)}
          {button('incorrect', X)}
        </div>
        <span className="text-sm text-foreground-muted">{current ? t('yours', { verdict: verdictText(current.verdict) }) : t('none')}</span>
      </div>
      {current ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-56 flex-1 flex-col gap-1 sm:max-w-md">
            <label htmlFor={`image-note-${check.key}`} className="text-xs font-semibold text-foreground">{t('noteLabel', { check: check.label })}</label>
            <Input id={`image-note-${check.key}`} value={draft} maxLength={5000} autoComplete="off" disabled={pending} onChange={(e) => setDraft(e.target.value)} />
          </div>
          <Button variant="secondary" size="sm" disabled={pending || draft.trim() === savedNote} onClick={() => void save(current.verdict)}>
            {t('saveNote')}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
