'use client';

import { Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type MouseEvent } from 'react';
import { buttonVariants, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { apiGetFile } from './api-client';
import { useErrorText } from './use-error-text';

interface ExcelDownloadLinkProps {
  href: string;
  label: string;
  variant?: ButtonProps['variant'];
}

/** `attachment; filename="x.xlsx"` -> "x.xlsx". */
const fileNameOf = (disposition: string | null): string | null => /filename="([^"]+)"/.exec(disposition ?? '')?.[1] ?? null;

/**
 * Download link of an Excel export (GET /api/export). Building a large workbook takes seconds, so a click fetches it,
 * shows that it is working, saves it under the server's file name and says how it ended (toast). Without JavaScript it
 * stays a plain download link, and a failed download can simply be clicked again.
 */
export function ExcelDownloadLink({ href, label, variant = 'secondary' }: ExcelDownloadLinkProps) {
  const t = useTranslations('common.excel');
  const errorText = useErrorText();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);

  async function download(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const res = await apiGetFile(href);
      const name = fileNameOf(res.headers.get('content-disposition')) ?? 'pdp-audit.xlsx';
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast({ title: t('downloaded', { name }), variant: 'success' });
    } catch (error) {
      toast({ title: t('failed'), description: errorText(error), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  // Busy like Button: not faded, no hover (buttonVariants skips hover while aria-busy), progress cursor.
  const Icon = pending ? Loader2 : Download;
  return (
    <a href={href} download onClick={(e) => void download(e)} aria-busy={pending || undefined} className={buttonVariants({ variant })}>
      <Icon aria-hidden="true" className={pending ? 'animate-spin motion-reduce:animate-none' : undefined} />
      {label}
    </a>
  );
}
