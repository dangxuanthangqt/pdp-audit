'use client';

import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

interface AutosaveNoteProps {
  /** Saved value from the server (or the last saved one). */
  value: string;
  /** Accessible name, e.g. "Ghi chú cho Price". */
  label: string;
  placeholder?: string;
  /** Persist the text. Reject with an Error to keep the draft and show the message. */
  onSave: (text: string) => Promise<void>;
  debounceMs?: number;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Free-text note: saves on blur or after `debounceMs` of silence (1 s like the Python UI). A failed save never loses what was
 * typed: the draft stays in the field, the state says so in words, and the next blur or keystroke retries.
 */
export function AutosaveNote({ value, label, placeholder, onSave, debounceMs = 1000 }: AutosaveNoteProps) {
  const { toast } = useToast();
  const [draft, setDraft] = useState(value);
  const [state, setState] = useState<SaveState>('idle');
  const [saved, setSaved] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seqRef = useRef(0);
  const latest = useRef({ onSave, toast });
  useEffect(() => {
    latest.current = { onSave, toast };
  });

  // The server value changed (refresh after a rescan) and there is nothing unsaved: take it.
  const [seenValue, setSeenValue] = useState(value);
  if (seenValue !== value) {
    setSeenValue(value);
    if (draft === saved) setDraft(value);
    setSaved(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  async function save(text: string) {
    clearTimeout(timer.current);
    if (text === saved) return;
    const seq = ++seqRef.current;
    setState('saving');
    try {
      await latest.current.onSave(text);
      setSaved(text);
      if (seq === seqRef.current) setState('saved');
    } catch (error) {
      if (seq === seqRef.current) setState('error');
      latest.current.toast({ title: 'Không lưu được ghi chú', description: error instanceof Error ? error.message : undefined, variant: 'error' });
    }
  }

  function onChange(text: string) {
    setDraft(text);
    setState('idle');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(text), debounceMs);
  }

  return (
    <div className="flex flex-col gap-1">
      <Input value={draft} aria-label={label} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onBlur={() => void save(draft)} />
      <p role="status" aria-live="polite" className="flex min-h-4 items-center gap-1 text-xs text-foreground-muted">
        {state === 'saving' ? (
          <>
            <Loader2 aria-hidden="true" className="size-3 animate-spin motion-reduce:animate-none" /> Đang lưu…
          </>
        ) : null}
        {state === 'saved' ? (
          <>
            <Check aria-hidden="true" className="size-3" /> Đã lưu
          </>
        ) : null}
        {state === 'error' ? (
          <span className="flex items-center gap-1 text-status-fail">
            <AlertTriangle aria-hidden="true" className="size-3" /> Chưa lưu được, nội dung vẫn còn trong ô. Bấm ra ngoài để thử lại.
          </span>
        ) : null}
      </p>
    </div>
  );
}
