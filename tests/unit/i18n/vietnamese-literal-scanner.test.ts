import { describe, expect, it } from 'vitest';
import { findVietnameseLiterals } from '@/scripts/i18n/vietnamese-literal-scanner';

describe('findVietnameseLiterals', () => {
  it('finds string literals, template parts, JSX text and JSX attributes', () => {
    const src = [
      "const a = 'Lỗi';",
      'const b = `Đã quét ${n} sản phẩm`;',
      'const c = <p title="Tải lại">Không có dữ liệu</p>;',
      "const d = 'plain English';",
    ].join('\n');
    expect(findVietnameseLiterals(src, 'x.tsx')).toEqual([
      { line: 1, text: 'Lỗi' },
      { line: 2, text: 'Đã quét ' },
      { line: 2, text: ' sản phẩm' },
      { line: 3, text: 'Tải lại' },
      { line: 3, text: 'Không có dữ liệu' },
    ]);
  });

  it('ignores comments and import paths', () => {
    const src = ["import x from './dữ-liệu';", '// Chú thích tiếng Việt', '/* Ghi chú */ const ok = 1;', '{/* JSX chú thích */}'].join('\n');
    expect(findVietnameseLiterals(src, 'x.tsx')).toEqual([]);
  });

  it('reads .ts files without JSX parsing', () => {
    expect(findVietnameseLiterals('const t = <string>"Mùa";', 'x.ts')).toEqual([{ line: 1, text: 'Mùa' }]);
  });
});

describe('findVietnameseLiterals, harder inputs', () => {
  it('finds decomposed (NFD) text and regex literals', () => {
    const nfd = 'Lỗi'.normalize('NFD');
    expect(findVietnameseLiterals(`const a = '${nfd}'; const r = /Mùa/;`, 'x.ts').map((h) => h.line)).toEqual([1, 1]);
  });
});
