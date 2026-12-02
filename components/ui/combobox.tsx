'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { useId, useState, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/ui/cn';
import { ComboboxPanel, optionKey } from './combobox-panel';
import { controlClasses } from './input';

export interface ComboboxOption {
  value: string;
  label: string;
}

export interface ComboboxProps extends Omit<ComponentPropsWithoutRef<'button'>, 'value' | 'onChange' | 'children' | 'type'> {
  value: string;
  onChange: (value: string) => void;
  options: readonly ComboboxOption[];
  /** Shown on the button while `value` matches no option. */
  placeholder?: string;
  /** Placeholder and accessible name of the search box inside the list, e.g. "Tìm collection". */
  searchPlaceholder: string;
  /** One line shown when the search finds nothing, e.g. "Không tìm thấy collection nào". Never echo the query. */
  emptyText: string;
}

// evon:ui-ux choice-controls.md "Select": the button looks like the input, and keeps the "open" look (border + ring) while the
// list is open. Focus is `focus-visible:` (not `focus:`): after a mouse pick focus returns to the button and `focus:` would
// leave it looking open. Overrides the `focus:` classes that `controlClasses` shares with Input.
const TRIGGER_CLASSES = cn(
  controlClasses,
  // Same chevron as the native Select (`.select-chevron` in app/globals.css), so both kinds of select look alike side by side.
  'select-chevron flex cursor-pointer items-center justify-between gap-2 pr-10 text-left',
  'focus:border-border-control focus:ring-0 focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus',
  'data-[state=open]:border-focus data-[state=open]:ring-2 data-[state=open]:ring-focus',
);

/**
 * Searchable select for long or data-driven lists (> 8 options); short fixed lists keep the native `Select`. A button that
 * looks like the input opens a Radix Popover with a search box and a cmdk list. Matching ignores case and accents
 * (`lib/ui/search-normalize.ts`). `id` and `aria-*` land on the button, so `<label htmlFor>` names it. The option with
 * value `''` ("Tất cả") is an ordinary option supplied by the caller. `onChange` receives the value, not an event.
 */
export function Combobox({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  className,
  disabled,
  onKeyDown,
  ...buttonProps
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const popupId = useId();
  // Highlighted cmdk item. Reset to the chosen option every time the list opens so that one is lit first.
  const [active, setActive] = useState('');
  const selected = options.find((o) => o.value === value);

  const changeOpen = (next: boolean) => {
    if (next) setActive(selected ? optionKey(selected.value) : '');
    setOpen(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      changeOpen(true);
    }
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={changeOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          disabled={disabled}
          title={selected?.label}
          className={cn(TRIGGER_CLASSES, className)}
          onKeyDown={handleKeyDown}
          {...buttonProps}
        >
          <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected ? selected.label : placeholder}</span>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        {/* Never wider or taller than the room Radix measured inside the 8px collision padding: the list scrolls instead
            of the popover running past the screen edge at 375px. */}
        <PopoverPrimitive.Content
          align="start"
          sideOffset={8}
          collisionPadding={8}
          id={popupId}
          aria-label={searchPlaceholder}
          className="z-50 flex max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) max-w-(--radix-popover-content-available-width) flex-col overflow-hidden rounded-2xl border border-border bg-surface-overlay text-foreground shadow-popover outline-hidden"
        >
          <ComboboxPanel
            options={options}
            selectedValue={selected?.value}
            active={active}
            onActiveChange={setActive}
            searchPlaceholder={searchPlaceholder}
            emptyText={emptyText}
            onPick={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
