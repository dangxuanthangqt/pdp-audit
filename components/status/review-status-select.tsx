'use client';

import { Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/checks/model';
import { NOT_REVIEWED_LABEL, REVIEW_META } from '@/lib/ui/review-meta';

interface ReviewStatusSelectProps {
  value: ReviewStatus | null;
  /** Persist the change. Rejecting reverts the control and shows an error toast. */
  onChange: (next: ReviewStatus | null) => Promise<void>;
  /** Accessible name, e.g. "Review cho giá niêm yết". */
  label: string;
  disabled?: boolean;
  /** Classes for the select (default `w-36`); use `w-full` inside a column that sets the width. */
  className?: string;
}

export function ReviewStatusSelect({ value, onChange, label, disabled = false, className = 'w-36' }: ReviewStatusSelectProps) {
  const id = useId();
  const { toast } = useToast();
  const [pending, setPending] = useState<ReviewStatus | null | undefined>(undefined);
  const shown = pending !== undefined ? pending : value;

  async function handleChange(raw: string) {
    const next = raw === '' ? null : (raw as ReviewStatus);
    setPending(next);
    try {
      await onChange(next);
      toast({ title: 'Đã lưu review', variant: 'success' });
    } catch (error) {
      toast({
        title: 'Không lưu được review',
        description: error instanceof Error ? error.message : 'Lỗi không xác định',
        variant: 'error',
      });
    } finally {
      setPending(undefined);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        value={shown ?? ''}
        disabled={disabled || pending !== undefined}
        aria-busy={pending !== undefined || undefined}
        onChange={(e) => void handleChange(e.target.value)}
        className={className}
      >
        <option value="">{NOT_REVIEWED_LABEL}</option>
        {REVIEW_STATUSES.map((s) => (
          <option key={s} value={s}>
            {REVIEW_META[s].label}
          </option>
        ))}
      </Select>
      {pending !== undefined ? <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> : null}
    </span>
  );
}
