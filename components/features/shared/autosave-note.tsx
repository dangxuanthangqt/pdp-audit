'use client';

import { AlertTriangle, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useErrorText } from './use-error-text';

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
 * typed: the draft stays in the field, the state says so in words, and the next blur or keystroke retries. Unmounting
 * with an unsaved draft (a virtualised row scrolled away inside the debounce) saves it at once; a failure is a toast.
 */
export function AutosaveNote({ value, label, placeholder, onSave, debounceMs = 1000 }: AutosaveNoteProps) {
  const t = useTranslations('common.autosave');
  const errorText = useErrorText();
  const { toast } = useToast();
  const [draft, setDraft] = useState(value);
  const [state, setState] = useState<SaveState>('idle');
  const [saved, setSaved] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seqRef = useRef(0);
  const latest = useRef({ onSave, toast, t, errorText });
  useEffect(() => {
    latest.current = { onSave, toast, t, errorText };
  });

  // The server value changed (refresh after a rescan) and there is nothing unsaved: take it.
  const [seenValue, setSeenValue] = useState(value);
  if (seenValue !== value) {
    setSeenValue(value);
    if (draft === saved) setDraft(value);
    setSaved(value);
  }

  // What the unmount flush compares: the last committed draft / saved text, and the text a save is sending right now.
  const texts = useRef({ draft, saved });
  const inFlight = useRef<string | null>(null);
  useEffect(() => {
    texts.current = { draft, saved };
  });
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const { draft: unsaved, saved: stored } = texts.current;
      if (unsaved === stored || unsaved === inFlight.current) return;
      latest.current.onSave(unsaved).catch((error: unknown) => {
        const { toast: show, t: tr, errorText: describe } = latest.current;
        show({ title: tr('toastFailed'), description: describe(error), variant: 'error' });
      });
    },
    [],
  );

  async function save(text: string) {
    clearTimeout(timer.current);
    if (text === saved) return;
    const seq = ++seqRef.current;
    inFlight.current = text;
    setState('saving');
    try {
      await latest.current.onSave(text);
      setSaved(text);
      texts.current = { ...texts.current, saved: text }; // an unmount before the re-render must not save it twice
      if (seq === seqRef.current) setState('saved');
    } catch (error) {
      if (seq === seqRef.current) setState('error');
      latest.current.toast({ title: latest.current.t('toastFailed'), description: latest.current.errorText(error), variant: 'error' });
    } finally {
      if (inFlight.current === text) inFlight.current = null;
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
      <p role="status" aria-live="polite" className="flex min-h-4 items-center gap-1 text-xs text-muted-foreground">
        {state === 'saving' ? (
          <>
            {t('saving')}
          </>
        ) : null}
        {state === 'saved' ? (
          <>
            <Check aria-hidden="true" className="size-3.5" /> {t('saved')}
          </>
        ) : null}
        {state === 'error' ? (
          <span className="flex items-center gap-1 text-status-fail">
            <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" /> {t('failed')}
          </span>
        ) : null}
      </p>
    </div>
  );
}
