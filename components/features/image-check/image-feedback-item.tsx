'use client';

import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/status/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { saveImageFeedback, type CheckVerdict, type ImageFeedback } from './image-check-api';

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

const VERDICT_TEXT: Record<CheckVerdict, string> = { correct: 'Đúng', incorrect: 'Sai' };

/** One AI check with its Đúng/Sai buttons (the pressed one is the verdict; pressing it again removes it) and an optional note. */
export function ImageFeedbackItem({ handle, check, current, onSaved }: ItemProps) {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState(current?.note ?? '');
  const savedNote = current?.note ?? '';

  async function save(verdict: CheckVerdict | null) {
    setPending(true);
    try {
      onSaved(await saveImageFeedback(handle, check.key, verdict, verdict ? draft.trim() : undefined));
      toast({ title: verdict ? `Đã ghi: ${VERDICT_TEXT[verdict]} cho ${check.label}` : `Đã bỏ đánh giá của ${check.label}`, variant: 'success' });
    } catch (error) {
      toast({ title: `Không lưu được đánh giá của ${check.label}`, description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  const button = (verdict: CheckVerdict, Icon: typeof Check) => {
    const pressed = current?.verdict === verdict;
    return (
      <Button
        variant={pressed ? 'default' : 'secondary'} size="sm" aria-pressed={pressed} disabled={pending} aria-busy={pending || undefined}
        aria-label={`${VERDICT_TEXT[verdict]}: ${check.label}`} onClick={() => void save(pressed ? null : verdict)}
      >
        <Icon aria-hidden="true" />
        {VERDICT_TEXT[verdict]}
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
      <div role="group" aria-label={`Đánh giá kết quả ${check.label}`} className="flex flex-wrap items-center gap-2">
        {button('correct', Check)}
        {button('incorrect', X)}
        <span className="text-sm text-foreground-muted">{current ? `Bạn đã đánh giá: ${VERDICT_TEXT[current.verdict]}` : 'Chưa đánh giá'}</span>
      </div>
      {current ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-56 flex-1 flex-col gap-1 sm:max-w-md">
            <label htmlFor={`image-note-${check.key}`} className="text-xs font-semibold text-foreground">Ghi chú cho {check.label} (không bắt buộc)</label>
            <Input id={`image-note-${check.key}`} value={draft} maxLength={5000} autoComplete="off" disabled={pending} onChange={(e) => setDraft(e.target.value)} />
          </div>
          <Button variant="secondary" size="sm" disabled={pending || draft.trim() === savedNote} onClick={() => void save(current.verdict)}>
            Lưu ghi chú
          </Button>
        </div>
      ) : null}
    </li>
  );
}
