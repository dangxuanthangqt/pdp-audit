'use client';

import { AlertTriangle } from 'lucide-react';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { Button } from '@/components/ui/button';

// `<file>.yaml: <key path>: <message>` as produced by RuleFileError (lib/rules/load-rule-file.ts).
const RULE_ERROR = /\.ya?ml: /;

/**
 * Last-resort boundary for the whole app: shows the problem in Vietnamese plus the English detail, never a stack.
 * Next.js replaces the message of an error thrown while rendering a Server Component by a generic one in production
 * (only `digest` survives), so pages must not rely on throwing: they call `loadAllRules()` and render the returned
 * errors with RuleErrorsPanel. This boundary still catches everything else and the dev-mode message.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const detail = error.message.trim();
  const isRuleError = RULE_ERROR.test(detail);
  return (
    <div role="alert" className="mx-auto flex max-w-3xl flex-col items-center gap-3 px-6 py-12 text-center">
      <AlertTriangle aria-hidden="true" className="size-8 text-status-fail" />
      <h1 className="font-heading text-xl font-semibold text-foreground">
        {isRuleError ? 'File luật hoặc cấu hình bị sai định dạng' : 'Có lỗi khi hiển thị trang'}
      </h1>
      <p className="max-w-prose text-sm text-foreground-muted">
        {isRuleError
          ? 'Sửa file YAML theo chi tiết bên dưới rồi tải lại trang. Quét và kiểm tra sẽ không chạy cho đến khi các file luật hợp lệ.'
          : 'Thử tải lại. Nếu vẫn lỗi, gửi chi tiết bên dưới cho người phụ trách.'}
      </p>
      <RuleErrorsPanel lines={detail ? detail.split('\n') : []} className="w-full" />
      {error.digest ? <p className="text-xs text-foreground-muted">Mã lỗi: <span className="num">{error.digest}</span></p> : null}
      <Button onClick={reset}>Thử lại</Button>
    </div>
  );
}
