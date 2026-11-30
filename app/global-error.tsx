'use client';

import { AlertTriangle } from 'lucide-react';
import './globals.css';

/**
 * Boundary for an error in the root layout itself (app/error.tsx cannot catch it because it renders inside the layout), so it
 * replaces <html>. It keeps the app's tokens (globals.css) and says what to do; the message is never a stack trace.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="vi">
      <body>
        <div role="alert" className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-3 px-6 text-center">
          <AlertTriangle aria-hidden="true" className="size-8 text-status-fail" />
          <h1 className="font-heading text-xl font-semibold text-foreground">Ứng dụng gặp lỗi nghiêm trọng</h1>
          <p className="text-sm text-foreground-body">Thử tải lại. Nếu vẫn lỗi, gửi mã lỗi bên dưới cho người phụ trách.</p>
          {error.digest ? <p className="text-xs">Mã lỗi: <span className="num">{error.digest}</span></p> : null}
          <button type="button" onClick={reset} className="min-h-11 rounded-button bg-primary px-6 font-heading text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
            Thử lại
          </button>
        </div>
      </body>
    </html>
  );
}
