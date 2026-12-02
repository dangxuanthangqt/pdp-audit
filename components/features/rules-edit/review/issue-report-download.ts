// The error report of a refused file: plain text built in the browser from what the server answered (never stored, never
// HTML), saved through a Blob. The builder is pure and takes its texts already translated.

export interface ReportIssue {
  severityLabel: string;
  sentence: string;
  whereLine: string;
  technicalLine: string;
}

export interface ReportInput {
  title: string;
  file: string;
  /** null: the server gave no hash. */
  sha: string | null;
  at: string;
  totals: string;
  issues: readonly ReportIssue[];
}

/** Header (title, file, sha256, time, totals), then each issue as three lines separated by a blank line. */
export function buildIssueReport(input: ReportInput): string {
  const header = [input.title, input.file, ...(input.sha === null ? [] : [input.sha]), input.at, input.totals];
  const blocks = input.issues.map((i) => `[${i.severityLabel}] ${i.sentence}\n${i.whereLine}\n${i.technicalLine}`);
  return `${[header.join('\n'), ...blocks].join('\n\n')}\n`;
}

/** The file name without `.json` and without anything a file name should not carry (accents dropped, no spaces). */
export function reportFileStem(fileName: string): string {
  const stem = fileName
    .replace(/\.json$/i, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return stem === '' ? 'rules' : stem;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** `YYYY-MM-DD HH:mm` in the local time of the person (the form the app writes its own times in). */
export const localTimestamp = (date: Date): string =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;

const REVOKE_AFTER_MS = 1000;

/** Offer text as a download. A Blob URL is revoked a moment after the click; nothing leaves the browser. */
export function saveTextFile(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS); // a browser may read the Blob a moment after the click
}
