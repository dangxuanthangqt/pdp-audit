'use client';

import { Command } from 'cmdk';
import { Check, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/ui/cn';
import { filterOptions } from '@/lib/ui/search-normalize';
import type { ComboboxOption } from './combobox';

interface ComboboxPanelProps {
  options: readonly ComboboxOption[];
  selectedValue: string | undefined;
  active: string;
  onActiveChange: (key: string) => void;
  searchPlaceholder: string;
  emptyText: string;
  onPick: (value: string) => void;
}

/** cmdk keys items by string and trims it; a prefix keeps the caller's `''` option ("Tất cả") a real, non-empty key. */
export const optionKey = (value: string) => `option:${value}`;

/** The open list: search box on top (full-bleed divider), scrolling options below. Mounted only while the popover is open. */
export function ComboboxPanel({ options, selectedValue, active, onActiveChange, searchPlaceholder, emptyText, onPick }: ComboboxPanelProps) {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const visible = filterOptions(options, query);

  // Open on the chosen option: scroll it into view once (cmdk only scrolls on keyboard moves).
  useEffect(() => {
    listRef.current?.querySelector('[cmdk-item][data-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <Command shouldFilter={false} vimBindings={false} label={searchPlaceholder} value={active} onValueChange={onActiveChange}>
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder={searchPlaceholder}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-hidden placeholder:text-muted-foreground md:h-10 md:text-sm"
        />
      </div>
      <Command.List
        ref={listRef}
        className="max-h-83 overflow-y-auto p-1 pr-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar-track]:my-4 [&_[cmdk-item]+[cmdk-item]]:mt-1"
      >
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">{emptyText}</Command.Empty>
        {visible.map((o) => {
          const chosen = o.value === selectedValue;
          return (
            <Command.Item
              key={o.value}
              value={optionKey(o.value)}
              onSelect={() => onPick(o.value)}
              className={cn(
                'flex min-h-10 cursor-pointer items-center justify-between gap-1 rounded-xl px-3 py-2.5 text-sm text-pretty text-foreground outline-hidden',
                'data-[selected=true]:bg-item-hover',
                chosen && 'font-medium',
              )}
            >
              {o.label}
              {chosen ? <Check aria-hidden className="size-4 shrink-0" /> : null}
            </Command.Item>
          );
        })}
      </Command.List>
    </Command>
  );
}
