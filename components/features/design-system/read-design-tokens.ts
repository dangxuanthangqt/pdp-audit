import { readFileSync } from 'node:fs';
import path from 'node:path';

// Reads styles/tokens.css at request time so the review page shows the real values (no colour is copied into this code).
// Temporary page helper: phase 11 deletes it with the page.

export type TokenMap = Record<string, string>;

export function readDesignTokens(): TokenMap {
  const css = readFileSync(path.join(process.cwd(), 'styles/tokens.css'), 'utf8');
  const start = css.indexOf(':root {');
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start)).replace(/\/\*[\s\S]*?\*\//g, '');
  const out: TokenMap = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

export function resolveToken(name: string, tokens: TokenMap, depth = 0): string {
  const raw = tokens[name] ?? '';
  const ref = /^var\((--[\w-]+)\)$/.exec(raw);
  return ref && depth < 8 ? resolveToken(ref[1]!, tokens, depth + 1) : raw;
}

type Rgba = [number, number, number, number];

function parse(value: string): Rgba | null {
  const hex = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value)?.[1];
  if (hex) {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return [r!, g!, b!, hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1];
  }
  const fn = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+)\s*)?\)$/i.exec(value);
  return fn ? [Number(fn[1]), Number(fn[2]), Number(fn[3]), fn[4] === undefined ? 1 : Number(fn[4])] : null;
}

const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];

function luminance([r, g, b]: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
}

/** WCAG ratio of two token colours; translucent fills are painted over the white card first. Null when unparsable. */
export function tokenContrast(fg: string, bg: string, tokens: TokenMap): number | null {
  const [f, b, card] = [resolveToken(fg, tokens), resolveToken(bg, tokens), resolveToken('--surface', tokens)].map(parse);
  if (!f || !b || !card) return null;
  const base = over(b, card);
  const [hi, lo] = [luminance(over(f, base)), luminance(base)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
