import type { GuideScreenSpec } from '../guide-screen-spec-types';

/**
 * /guide/image-check — Image check (texts: messages/{vi,en}/guide-screen-image-check.json). Step 2 has no label on purpose:
 * its on-screen name contains the command, which the guide never copies.
 */
export const IMAGE_CHECK_GUIDE_SCREEN: GuideScreenSpec = {
  purpose: [
    { id: 'what' },
    { id: 'when', to: '/guide/dashboard' },
    { id: 'next', to: '/guide/product-detail' },
  ],
  blocks: [
    { id: 'step1', label: { key: 'imageCheck.prepare.title' }, to: '/image-check#image-step-1' },
    { id: 'step2', to: '/image-check#image-step-2' },
    { id: 'step2State', label: { key: 'imageCheck.grade.stateNeedsPrepare' } },
    { id: 'step3', label: { key: 'imageCheck.import.title' }, to: '/image-check#image-step-3' },
    { id: 'batchSummary' },
    { id: 'progress', label: { key: 'imageCheck.progress.title' }, to: '/image-check#image-progress' },
    { id: 'accuracy', label: { key: 'imageCheck.accuracy.title' }, to: '/image-check#image-accuracy' },
  ],
  columns: [
    {
      id: 'progress',
      title: { key: 'imageCheck.progress.title' },
      items: [
        { id: 'colCollection', label: { key: 'imageCheck.progress.columns.collection' } },
        { id: 'colProducts', label: { key: 'imageCheck.progress.columns.products' } },
        { id: 'colPending', label: { key: 'imageCheck.progress.columns.pending' } },
        { id: 'colChecked', label: { key: 'imageCheck.progress.columns.checked' } },
      ],
    },
    {
      id: 'accuracy',
      title: { key: 'imageCheck.accuracy.title' },
      items: [
        { id: 'colVersion', label: { key: 'imageCheck.accuracy.columns.version' } },
        { id: 'colJudged', label: { key: 'imageCheck.accuracy.columns.judged' } },
        { id: 'colCorrect', label: { key: 'imageCheck.accuracy.columns.correct' } },
        { id: 'colIncorrect', label: { key: 'imageCheck.accuracy.columns.incorrect' } },
        { id: 'colAccuracy', label: { key: 'imageCheck.accuracy.columns.accuracy' } },
        { id: 'colByCheck', label: { key: 'imageCheck.accuracy.columns.byCheck', values: { check: 'Subject' } } },
      ],
    },
  ],
  controls: [
    { id: 'collectionPick', label: { key: 'imageCheck.prepare.collection' } },
    { id: 'sentiment', label: { key: 'imageCheck.prepare.sentiment' } },
    { id: 'limit', label: { key: 'imageCheck.prepare.limit' } },
    { id: 'onlyChanged', label: { key: 'imageCheck.prepare.onlyChanged' } },
    { id: 'bubbles', label: { key: 'imageCheck.prepare.bubbles' } },
    { id: 'prepareButton', label: { key: 'imageCheck.prepare.submit' } },
    { id: 'copyButton', label: { key: 'imageCheck.grade.copy' } },
    { id: 'resultFile', label: { key: 'imageCheck.import.file' } },
    { id: 'importButton', label: { key: 'imageCheck.import.submit' } },
    { id: 'verdicts', label: { key: 'imageCheck.feedback.verdict.correct' }, to: '/guide/product-detail' },
    { id: 'retry', label: { key: 'imageCheck.retry' } },
  ],
  numbers: [
    {
      id: 'nOption',
      label: {
        key: 'imageCheck.prepare.collectionOption',
        values: { title: 'Advent Calendars', handle: 'advent-countdown-calendars', n: 24, shown: '24' },
      },
    },
    { id: 'nHint', label: { key: 'imageCheck.progress.hint', values: { checked: '12', n: 117, shown: '117' } } },
    { id: 'nChecked', label: { key: 'imageCheck.progress.checked' } },
    { id: 'nPending', label: { key: 'imageCheck.progress.pending' } },
    { id: 'nBatchFacts', label: { key: 'imageCheck.batch.products' } },
    { id: 'nParts', label: { key: 'imageCheck.batch.parts' } },
    { id: 'nSkipped', label: { key: 'imageCheck.prepareOutcome.skipped', values: { list: '…' } } },
    { id: 'nImageErrors' },
    { id: 'nImported', label: { key: 'imageCheck.importOutcome.imported' } },
    { id: 'nAccuracyColors' },
  ],
  states: [
    { id: 'stEmpty', label: { key: 'imageCheck.empty.title' }, to: '/guide/sources' },
    { id: 'stNotPrepared', label: { key: 'imageCheck.grade.noBatch' } },
    { id: 'stNothingToCheck', label: { key: 'imageCheck.prepareOutcome.none' } },
    { id: 'stBatchBroken' },
    { id: 'stNoResults', label: { key: 'imageCheck.import.stateNone' } },
    { id: 'stRefused', label: { key: 'imageCheck.import.refused' } },
    { id: 'stRefusedKinds' },
    { id: 'stProgressError', label: { key: 'imageCheck.progress.readFailed', values: { error: '…' } } },
    { id: 'stNoFeedback', label: { key: 'imageCheck.accuracy.empty' }, to: '/guide/product-detail' },
    { id: 'stCopyFailed', label: { key: 'imageCheck.grade.copyFailed' } },
    { id: 'stLoadError', label: { key: 'errors.load.title' } },
  ],
};
