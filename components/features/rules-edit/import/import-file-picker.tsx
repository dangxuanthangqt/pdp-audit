'use client';

import { BookOpen, Download, FileCode2, FileJson, FileText, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef, useState, type DragEvent } from 'react';
import { RULE_FILE_GUIDE_ROUTE, RULES_EXPORT_URL, RULES_SCHEMA_URL } from '../rules-edit-routes';
import { Button } from '@/components/ui/button';
import { LINK_CHIP, LINK_CHIP_EXTERNAL } from '@/components/ui/link-chip-classes';
import { cn } from '@/lib/ui/cn';
import { fileNameParts, MAX_IMPORT_FILE_MB, takeFirstFile, type ProblemView } from './import-file-problem';

interface ImportFilePickerProps {
  file: File | null;
  problem: ProblemView | null;
  note: 'many' | null;
  /** The check is running: the button is busy and nothing else can change. */
  checking: boolean;
  /** Something is running or finished that a new file would replace: the button reads "Choose another file". */
  hasResult: boolean;
  /** The check button is offered (before a result; a re-check lives in the impact block). */
  canCheck: boolean;
  /** The apply is running: nothing here may change. */
  locked: boolean;
  onChoose: (file: File, many: boolean) => void;
  onCheck: () => void;
}

const CHIP = cn(LINK_CHIP, LINK_CHIP_EXTERNAL);

/**
 * Step 1: a drop zone (a thin dashed hairline on a faint tint, as file-upload.md and the Odoo upload on /sources), the real
 * file input hidden (the button beside opens it), the rule stated BEFORE choosing (a .json file, up to 2 MB), a way to get a
 * file to start from, and the check button. The chosen file stays in the page's state (no localStorage) so a failed send can be
 * retried; only its name and size are looked at here, never its content.
 */
export function ImportFilePicker({ file, problem, note, checking, hasResult, canCheck, locked, onChoose, onCheck }: ImportFilePickerProps) {
  const t = useTranslations('rulesEdit');
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = checking || locked;

  function choose(files: ArrayLike<File>) {
    const { file: first, many } = takeFirstFile(files);
    if (first) onChoose(first, many);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!busy) choose(event.dataTransfer.files);
  }

  const parts = file ? fileNameParts(file.name) : null;
  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors sm:px-6 sm:py-8',
          dragging ? 'border-foreground/40 bg-background' : 'border-foreground/25 bg-background/60',
        )}
      >
        <FileJson aria-hidden="true" className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium text-pretty text-foreground [@media(hover:none)]:hidden">{dragging ? t('picker.dropping') : t('picker.drop')}</p>
        <p className="text-sm text-pretty text-muted-foreground">{t('picker.rule', { mb: String(MAX_IMPORT_FILE_MB) })}</p>
        {/* Not a tab stop: invisible, it would take focus with nothing on screen; the button below opens it. */}
        <input
          ref={input}
          id="rules-file"
          type="file"
          tabIndex={-1}
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            choose(e.target.files ?? []);
            e.target.value = ''; // the same file chosen again must still raise `change`
          }}
        />
        <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          {hasResult ? t('picker.chooseOther') : t('picker.choose')}
        </Button>
        <label htmlFor="rules-file" className="sr-only">{t('picker.fileLabel')}</label>
      </div>
      {file && parts ? (
        <p className="flex min-w-0 gap-1 text-sm text-foreground" title={parts.cut ? file.name : undefined}>
          {t.rich('picker.chosen', {
            file: file.name,
            // The name in one line cut in the middle: the head may be cut, the end with the extension never.
            cut: () => (
              <span className="inline-flex min-w-0 max-w-full align-bottom">
                <span className="truncate">{parts.head}</span>
                <span className="shrink-0">{parts.tail}</span>
              </span>
            ),
            kb: String(Math.max(1, Math.round(file.size / 1024))),
            num: (chunks) => <span className="num ml-1 shrink-0 text-muted-foreground">{chunks}</span>,
          })}
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="text-sm font-medium text-pretty text-status-fail">
          {'code' in problem ? t(`picker.problem.${problem.code}`, { mb: String(MAX_IMPORT_FILE_MB) }) : problem.text}
        </p>
      ) : note ? (
        <p role="status" className="text-sm text-pretty text-muted-foreground">{t('picker.problem.many')}</p>
      ) : null}
      {canCheck ? (
        <div>
          <Button loading={checking} disabled={!file || problem !== null || locked} onClick={onCheck}>
            {checking ? null : <ShieldCheck aria-hidden="true" />}
            {checking ? t('picker.checking') : t('picker.submit')}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <p className="text-sm text-pretty text-muted-foreground">{t('picker.help')}</p>
        <div className="flex flex-wrap gap-2">
          <a href={RULES_EXPORT_URL} download className={CHIP}>
            <Download aria-hidden="true" className="size-3" />
            {t('entry.export')}
          </a>
          <a href={RULES_SCHEMA_URL} download className={CHIP}>
            <FileCode2 aria-hidden="true" className="size-3" />
            {t('entry.schema')}
          </a>
          <Link href={RULE_FILE_GUIDE_ROUTE} className={CHIP}>
            <FileText aria-hidden="true" className="size-3" />
            {t('entry.ruleFile')}
          </Link>
          <Link href="/guide/rules#import" className={CHIP}>
            <BookOpen aria-hidden="true" className="size-3" />
            {t('entry.guide')}
          </Link>
        </div>
      </div>
    </div>
  );
}
