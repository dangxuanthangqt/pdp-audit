import ts from 'typescript';

// Finds Vietnamese text written straight into code (it belongs in messages/). Walks the TypeScript AST, so comments,
// which are full of Vietnamese and fine, are never seen; import paths are skipped. Plain `grep` cannot tell those apart.
// Blind spots: Vietnamese written without diacritics, and HTML entities in JSX (`&ugrave;`).

/** Any Vietnamese letter that plain ASCII/Latin-1 English text never has. */
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

export interface VietnameseLiteral {
  line: number;
  text: string;
}

function textOf(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isRegularExpressionLiteral(node)) return node.text;
  if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) return node.text;
  if (ts.isJsxText(node)) return node.text.trim();
  return null;
}

export function findVietnameseLiterals(source: string, fileName = 'file.tsx'): VietnameseLiteral[] {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const found: VietnameseLiteral[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    const text = textOf(node);
    // NFC first: text typed or pasted in decomposed form (NFD) carries the marks as separate code points.
    if (text && VIETNAMESE.test(text.normalize('NFC'))) {
      found.push({ line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, text: text.replace(/\s+/g, ' ') });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}
