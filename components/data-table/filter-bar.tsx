'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/ui/cn';
import { TOGGLE_ON, type FilterField } from '@/lib/ui/url-filters';
import { useUrlFilters } from '@/lib/ui/use-url-filters';

interface FilterBarProps {
  fields: readonly FilterField[];
  /** Delay before typing in a search box is written to the URL. */
  searchDebounceMs?: number;
  className?: string;
}

/** Filters live in the URL query: shareable, survive reload, restored by Back. */
export function FilterBar({ fields, searchDebounceMs = 250, className }: FilterBarProps) {
  const { values, setFilters, clear } = useUrlFilters(fields);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // When the URL catches up with (or changes away from) a draft, drop that draft so the URL wins again.
  const urlKey = JSON.stringify(values);
  const [seenUrlKey, setSeenUrlKey] = useState(urlKey);
  if (seenUrlKey !== urlKey) {
    setSeenUrlKey(urlKey);
    setDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([k, v]) => (values[k] ?? '') !== v && timers.current.has(k))));
  }

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);

  function onSearchChange(key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [key]: value }));
    const existing = timers.current.get(key);
    if (existing) clearTimeout(existing);
    timers.current.set(
      key,
      setTimeout(() => {
        timers.current.delete(key);
        setFilters({ [key]: value.trim() });
      }, searchDebounceMs),
    );
  }

  function onClear() {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current.clear();
    setDrafts({});
    clear();
  }

  const active = Object.keys(values).length > 0;

  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className={cn('flex flex-wrap items-end gap-3', className)}>
      {fields.map((field) => {
        const id = `filter-${field.key}`;
        if (field.type === 'toggle') {
          return (
            <div key={field.key} className="flex min-h-11 items-center gap-2">
              <input
                id={id}
                type="checkbox"
                checked={values[field.key] === TOGGLE_ON}
                onChange={(e) => setFilters({ [field.key]: e.target.checked ? TOGGLE_ON : '' })}
                className="size-[18px] accent-primary"
              />
              <label htmlFor={id} className="text-sm font-semibold text-foreground">
                {field.label}
              </label>
            </div>
          );
        }
        return (
          <div key={field.key} className="flex min-w-40 flex-1 flex-col gap-1 sm:max-w-xs">
            <label htmlFor={id} className="text-xs font-semibold text-foreground">
              {field.label}
            </label>
            {field.type === 'search' ? (
              <Input
                id={id}
                type="search"
                placeholder={field.placeholder}
                value={drafts[field.key] ?? values[field.key] ?? ''}
                onChange={(e) => onSearchChange(field.key, e.target.value)}
              />
            ) : (
              <Select id={id} value={values[field.key] ?? ''} onChange={(e) => setFilters({ [field.key]: e.target.value })}>
                <option value="">Tất cả</option>
                {field.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </div>
        );
      })}
      {active ? (
        <Button variant="ghost" onClick={onClear}>
          <X aria-hidden="true" />
          Xóa bộ lọc
        </Button>
      ) : null}
    </form>
  );
}
