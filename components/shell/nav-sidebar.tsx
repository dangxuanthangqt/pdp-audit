'use client';

import { Menu, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/ui/cn';
import { NAV_ITEMS, isActivePath } from '@/lib/ui/nav-items';
import { LocaleSwitch } from './locale-switch';

// Below lg the menu is a panel that slides in from the left under the top bar (layouts/app/shell.md: 500 ms in / 350 ms out
// on the sheet curve, translate only, light scrim). `visibility` flips after the slide-out so closed links leave the Tab order.
const SHEET_CLOSED = 'max-lg:invisible max-lg:-translate-x-full max-lg:[transition:translate_350ms_cubic-bezier(0.32,0.72,0,1),visibility_0s_linear_350ms]';
const SHEET_OPEN = 'max-lg:visible max-lg:translate-x-0 max-lg:[transition:translate_500ms_cubic-bezier(0.32,0.72,0,1)]';

/**
 * Primary navigation (DESIGN.md Mint sương): from lg a floating white card (radius 24, soft shadow, no border) with the
 * Lovepop mark; below lg a top bar whose toggle opens the same list as a left sheet. Same items and order everywhere.
 * The VI / EN switch follows the list: in the card footer from lg, at the bottom of the sheet below it.
 */
export function NavSidebar() {
  const t = useTranslations('shell');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const asideRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Back/forward (no link click) must close the sheet too: reset during render, not in an effect.
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setOpen(false);
  }

  // Closing hides the links (visibility), which would drop focus to <body>: hand it back to the toggle first.
  const close = () => {
    if (asideRef.current?.querySelector('#primary-nav')?.contains(document.activeElement)) toggleRef.current?.focus();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (asideRef.current?.querySelector('#primary-nav')?.contains(document.activeElement)) toggleRef.current?.focus();
      setOpen(false);
    };
    // The page behind the scrim leaves the Tab order and the accessibility tree while the sheet is open.
    const content = asideRef.current?.nextElementSibling;
    content?.setAttribute('inert', '');
    // Widening to lg hides the toggle: close so the page does not stay inert with no way back.
    const wide = window.matchMedia?.('(min-width: 64rem)');
    const onWide = (event: MediaQueryListEvent) => event.matches && setOpen(false);
    wide?.addEventListener('change', onWide);
    document.addEventListener('keydown', onKey);
    return () => {
      content?.removeAttribute('inert');
      wide?.removeEventListener('change', onWide);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <aside ref={asideRef} className="sticky top-0 z-30 border-b border-border bg-surface lg:top-5 lg:w-62 lg:shrink-0 lg:rounded-sidebar lg:border-b-0 lg:p-3.5 lg:shadow-card">
      <div className="relative z-50 flex h-14 items-center justify-between bg-surface px-4 lg:h-auto lg:px-1.5 lg:pb-3">
        <Link href="/" className="inline-flex h-10 items-center gap-2.5 rounded-xl text-base font-bold text-heading no-underline">
          {/* Official Lovepop mark, original red (DESIGN.md); alt="" because the name stands next to it. `unoptimized`: a 5 KB
              file needs no resizing, and the optimizer's internal fetch is refused by the Host guard in proxy.ts (403). */}
          <Image src="/brand/lovepop-mark.png" alt="" width={28} height={28} unoptimized priority className="size-7 shrink-0" />
          PDP Audit
        </Link>
        <button
          ref={toggleRef}
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-item-hover lg:hidden"
          aria-expanded={open}
          aria-controls="primary-nav"
          aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      <div
        aria-hidden="true"
        onClick={close}
        className={cn(
          'fixed inset-x-0 top-14 bottom-0 z-40 bg-foreground/15 transition-opacity lg:hidden',
          open ? 'opacity-100 duration-500' : 'pointer-events-none opacity-0 duration-350',
        )}
      />
      <nav
        id="primary-nav"
        aria-label={t('nav.label')}
        className={cn(
          'max-lg:fixed max-lg:top-14 max-lg:bottom-0 max-lg:left-0 max-lg:z-40 max-lg:w-72 max-lg:overflow-y-auto max-lg:bg-surface max-lg:p-3 max-lg:shadow-modal',
          open ? SHEET_OPEN : SHEET_CLOSED,
        )}
      >
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm no-underline transition-colors md:min-h-10',
                    active ? 'bg-secondary font-semibold text-heading' : 'font-medium text-muted-foreground hover:bg-item-hover hover:text-foreground',
                  )}
                >
                  <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                  {t(`sections.${key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
        <LocaleSwitch className="mt-3 border-t border-border px-1.5 pt-3" />
      </nav>
    </aside>
  );
}
