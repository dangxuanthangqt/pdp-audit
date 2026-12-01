// Lint canary (reviewer S5): package.json `overrides` force eslint-plugin-import, -jsx-a11y and -react onto eslint 10,
// which they do not declare as a peer yet. A plugin that loads but silently stops reporting would leave `npm run lint`
// green; this lints code with one known violation per plugin through the project's own eslint.config.mjs.
import path from 'node:path';
import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

const CANARY_TSX = `import { useEffect } from 'react';
export function Canary({ items, on }: { items: string[]; on: boolean }) {
  if (on) useEffect(() => {}, []);
  return (
    <ul>
      <img src="/x.png" />
      {items.map((i) => <li>{i}</li>)}
      <div aria-foo="x" />
    </ul>
  );
}
`;

it('the plugins forced onto eslint 10 still report their rules (jsx-a11y, react, import, react-hooks)', async () => {
  const eslint = new ESLint({ cwd: process.cwd() });
  const results = [
    ...(await eslint.lintText(CANARY_TSX, { filePath: path.join(process.cwd(), 'components', 'lint-canary.tsx') })),
    ...(await eslint.lintText('export default { a: 1 };\n', { filePath: path.join(process.cwd(), 'lib', 'lint-canary.ts') })),
  ];
  const rules = new Set(results.flatMap((r) => r.messages.map((m) => m.ruleId)));
  for (const rule of ['jsx-a11y/alt-text', 'jsx-a11y/aria-props', 'react/jsx-key', 'import/no-anonymous-default-export', 'react-hooks/rules-of-hooks']) {
    expect(rules, `${rule} no longer reports`).toContain(rule);
  }
});
