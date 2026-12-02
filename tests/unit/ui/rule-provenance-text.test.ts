import { describe, expect, it } from 'vitest';
import { changeReasonText, decisionByText, decisionNoteText, decisionSourceText } from '@/components/features/rules-reports/rule-provenance-text';

// The fixed phrases stored with the rules become keys (English shows English); rule data stays as stored.
describe('rule provenance text', () => {
  it('turns the stored decision phrases into keys and keeps a person or free text as is', () => {
    expect(decisionByText('Quy tắc gốc')).toEqual({ key: 'originalRules' });
    expect(decisionByText('Vi')).toEqual({ raw: 'Vi' });
    expect(decisionSourceText('File quy tắc gốc')).toEqual({ key: 'originalRulesFile' });
    expect(decisionSourceText('a call on 2026-11-12')).toEqual({ raw: 'a call on 2026-11-12' });
  });

  it('never shows a rule document file name: keeps what it says, or names it generically', () => {
    expect(decisionSourceText('PRICING_RULES.md: Nesting Card, chấp nhận cả hai giá')).toEqual({ raw: 'Nesting Card, chấp nhận cả hai giá' });
    expect(decisionSourceText('SEASONS.md')).toEqual({ key: 'ruleDocument' });
  });

  it('hides a note that points at source code', () => {
    expect(decisionNoteText('Mô tả dùng isSkipConfiguration cùng danh sách, ở lib/checks/description.ts#check')).toBeUndefined();
    expect(decisionNoteText('Vi chốt qua chat')).toBe('Vi chốt qua chat');
    expect(decisionNoteText(undefined)).toBeUndefined();
  });

  it('translates only the reasons the app writes itself, old wording included', () => {
    expect(changeReasonText('python-sync', 'Đồng bộ từ file gốc (tự nhập khi file gốc đổi)')).toEqual({ key: 'autoSync' });
    expect(changeReasonText('python-sync', 'Đồng bộ từ Python (tự nhập khi bản sao đổi)')).toEqual({ key: 'autoSync' });
    expect(changeReasonText('upgrade', 'Nâng cấu trúc lưu quy tắc: product-types v1 → v2')).toEqual({ key: 'upgrade', values: { summary: 'product-types v1 → v2' } });
    expect(changeReasonText('python-sync', 'Đồng bộ từ file gốc')).toEqual({ raw: 'Đồng bộ từ file gốc' });
    expect(changeReasonText('ui', 'Sửa giá theo yêu cầu')).toEqual({ raw: 'Sửa giá theo yêu cầu' });
    expect(changeReasonText('seed', 'Khởi tạo từ bộ quy tắc gốc (cơ sở dữ liệu trống)')).toEqual({ key: 'seed' });
    expect(changeReasonText('seed', 'test')).toEqual({ raw: 'test' });
  });
});
