'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import en from '@/messages/en/errors.json';
import vi from '@/messages/vi/errors.json';
import './globals.css';

/**
 * Boundary for an error in the root layout itself (app/error.tsx cannot catch it because it renders inside the layout), so it
 * replaces <html>. It keeps the app's tokens (globals.css) and says what to do; the message is never a stack trace.
 * evon error-pages.md "standing alone": the same block as in the shell, no card, the product mark centred above it.
 * No NextIntlClientProvider here (the layout that holds it is what failed, and the locale may be unknown): the text is
 * static and bilingual, read straight from the catalogs, English (the default) first and Vietnamese below it (plan 261201-1739, decision 3).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const text = { vi: vi.global, en: en.global };
  return (
    <html lang="en">
      <body>
        <div role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col items-center gap-3 px-4 pt-24 text-center sm:pt-40">
          {/* Official Lovepop mark, original red; alt="" (decorative here, the heading names the page). */}
          <Image src="/brand/lovepop-mark.png" alt="" width={40} height={40} unoptimized className="mb-5 size-10" />
          <h1 className="text-xl font-semibold text-heading">{text.en.title}</h1>
          <p className="text-sm text-pretty text-muted-foreground">{text.en.body}</p>
          <div lang="vi" className="mt-2 flex flex-col gap-1">
            <p className="font-semibold text-heading">{text.vi.title}</p>
            <p className="text-sm text-pretty text-muted-foreground">{text.vi.body}</p>
          </div>
          {error.digest ? (
            <p className="text-xs text-muted-foreground">
              {text.en.digestLabel} / <span lang="vi">{text.vi.digestLabel}</span>: <span className="num">{error.digest}</span>
            </p>
          ) : null}
          <Button onClick={reset} className="mt-3">
            {text.en.retry} / <span lang="vi">{text.vi.retry}</span>
          </Button>
        </div>
      </body>
    </html>
  );
}
