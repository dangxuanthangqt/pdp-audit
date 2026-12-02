'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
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
  const t = useTranslations('common.filter');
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
    return () => pending.forEach((timer) => clearTimeout(timer));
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
    timers.current.forEach((timer) => clearTimeout(timer));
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
          // evon:ui-ux checkbox (choice-controls.md) instead of the native accent-colour box; the visible label stays tied by id.
          return (
            <div key={field.key} className="flex h-11 items-center md:h-10">
              <Checkbox
                id={id}
                aria-label={field.label}
                checked={values[field.key] === TOGGLE_ON}
                onChange={(e) => setFilters({ [field.key]: e.target.checked ? TOGGLE_ON : '' })}
              />
              <label htmlFor={id} className="-ml-1.5 cursor-pointer text-sm font-medium text-foreground">
                {field.label}
              </label>
            </div>
          );
        }
        return (
          // A search box gets more room than a select so its placeholder is not cut ("SKU hoặc tên sản phẩm" at 375).
          <div key={field.key} className={cn('flex flex-1 flex-col gap-1.5 sm:max-w-xs', field.type === 'search' ? 'min-w-56' : 'min-w-40')}>
            <label htmlFor={id} className="w-fit cursor-pointer text-sm font-medium text-foreground">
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
            ) : field.searchable ? (
              <Combobox
                id={id}
                value={values[field.key] ?? ''}
                onChange={(value) => setFilters({ [field.key]: value })}
                options={[{ value: '', label: t('all') }, ...(field.options ?? [])]}
                searchPlaceholder={t('searchIn', { field: field.label.toLowerCase() })}
                emptyText={t('noMatch', { field: field.label.toLowerCase() })}
              />
            ) : (
              <Select id={id} value={values[field.key] ?? ''} onChange={(e) => setFilters({ [field.key]: e.target.value })}>
                <option value="">{t('all')}</option>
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
          {t('clear')}
        </Button>
      ) : null}
    </form>
  );
}
