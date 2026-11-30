'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/ui/cn';
import { NAV_ITEMS, isActivePath } from '@/lib/ui/nav-items';

/** Primary navigation: fixed sidebar from lg up, collapsible menu below. Same items and order everywhere. */
export function NavSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <aside className="border-b border-border bg-card lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between px-4 py-2 lg:py-5">
        <Link href="/" className="font-heading text-lg font-bold text-foreground no-underline">
          PDP Audit
        </Link>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-button hover:bg-muted lg:hidden"
          aria-expanded={open}
          aria-controls="primary-nav"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      <nav id="primary-nav" aria-label="Điều hướng chính" className={cn('px-2 pb-4', open ? 'block' : 'hidden lg:block')}>
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-control border-l-4 px-3 text-sm no-underline transition-colors duration-[var(--motion-fast)]',
                    active
                      ? 'border-primary bg-primary-tint font-semibold text-on-primary-tint'
                      : 'border-transparent text-foreground-body hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
