// The error report the person can save and send: built on the client from what the server answered, as plain text (never
// HTML, never stored). Pure builder: the texts are passed in already translated.
import { describe, expect, it } from 'vitest';
import { buildIssueReport, localTimestamp, reportFileStem } from '@/components/features/rules-edit/review/issue-report-download';

const text = { title: 'Báo cáo lỗi nhập tệp quy tắc', file: 'Tệp: rules.json', sha: 'sha256: abc123', at: 'Kiểm lúc: 2026-12-02 10:05', totals: '2 lỗi, 1 cảnh báo' };
const issue = (n: number, severityLabel = 'Lỗi') => ({
  severityLabel, sentence: `Câu số ${n}`, whereLine: `Chỗ lỗi: product-types/card › price.prices[${n}]`, technicalLine: `Dòng kỹ thuật: product-types/card › price: error ${n}`,
});

describe('buildIssueReport', () => {
  it('has the header (title, file, sha256, time, totals), then each issue as three lines', () => {
    const report = buildIssueReport({ ...text, issues: [issue(1), issue(2), issue(3, 'Cảnh báo')] });
    const lines = report.split('\n');
    expect(lines.slice(0, 5)).toEqual([text.title, text.file, text.sha, text.at, text.totals]);
    expect(report).toContain('[Lỗi] Câu số 1\nChỗ lỗi: product-types/card › price.prices[1]\nDòng kỹ thuật: product-types/card › price: error 1');
    expect(report).toContain('[Cảnh báo] Câu số 3');
    expect(report.endsWith('\n')).toBe(true);
  });

  it('leaves out the sha256 line when the server gave none, and keeps text as typed (no HTML escaping, no markup added)', () => {
    const report = buildIssueReport({ ...text, sha: null, issues: [{ ...issue(1), sentence: 'a <b>&</b> b' }] });
    expect(report).not.toContain('sha256');
    expect(report).toContain('[Lỗi] a <b>&</b> b');
    expect(report).not.toContain('&amp;');
  });
});

describe('reportFileStem', () => {
  it('drops the .json extension and anything a file name should not carry', () => {
    expect(reportFileStem('rules.json')).toBe('rules');
    expect(reportFileStem('Bộ quy tắc (mới).JSON')).toBe('Bo-quy-tac-moi');
    expect(reportFileStem('...')).toBe('rules');
  });
});

describe('localTimestamp', () => {
  it('is YYYY-MM-DD HH:mm in the local time of the person', () => {
    expect(localTimestamp(new Date(2026, 11, 2, 9, 5, 59))).toBe('2026-12-02 09:05');
  });
});
