'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import './globals.css';

/**
 * Boundary for an error in the root layout itself (app/error.tsx cannot catch it because it renders inside the layout), so it
 * replaces <html>. It keeps the app's tokens (globals.css) and says what to do; the message is never a stack trace.
 * evon error-pages.md "standing alone": the same block as in the shell, no card, the product mark centred above it.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="vi">
      <body>
        <div role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col items-center gap-3 px-4 pt-24 text-center sm:pt-40">
          {/* Official Lovepop mark, original red; alt="" (decorative here, the heading names the page). */}
          <Image src="/brand/lovepop-mark.png" alt="" width={40} height={40} unoptimized className="mb-5 size-10" />
          <h1 className="text-xl font-semibold text-heading">Ứng dụng gặp lỗi nghiêm trọng</h1>
          <p className="text-sm text-pretty text-muted-foreground">Thử tải lại. Nếu vẫn lỗi, gửi mã lỗi bên dưới cho người phụ trách.</p>
          {error.digest ? <p className="text-xs text-muted-foreground">Mã lỗi: <span className="num">{error.digest}</span></p> : null}
          <Button onClick={reset} className="mt-3">
            Thử lại
          </Button>
        </div>
      </body>
    </html>
  );
}
