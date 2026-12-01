'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { GradeStep } from './grade-step';
import { ImportStep } from './import-step';
import type { ImageCheckCollection } from './load-image-check';
import { PrepareStep } from './prepare-step';
import { ProgressPanel } from './progress-panel';
import { useImageCheckStatus } from './use-image-check-status';

interface ImageCheckWorkflowProps {
  collections: readonly ImageCheckCollection[];
  initial: string;
}

/**
 * The three steps of an image check (Chuẩn bị, chạy /check-images, Nhập kết quả) around one chosen collection, with its
 * progress under them. The batch folder and the progress are re-read whenever a job ends, so each step shows what the
 * previous one left behind.
 */
export function ImageCheckWorkflow({ collections, initial }: ImageCheckWorkflowProps) {
  const t = useTranslations('imageCheck');
  const [collection, setCollection] = useState(initial);
  const status = useImageCheckStatus(collection);
  const batch = status.data?.batch ?? null;
  return (
    <>
      <ol aria-label={t('stepsLabel')} className="m-0 flex list-none flex-col gap-4 p-0">
        <PrepareStep collections={collections} collection={collection} onCollection={setCollection} batch={batch} onFinished={status.reload} />
        <GradeStep collection={collection} batch={batch} />
        <ImportStep key={collection} collection={collection} batch={batch} onFinished={status.reload} />
      </ol>
      <ProgressPanel status={status} />
    </>
  );
}
