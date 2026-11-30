import { readFileSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const TOKENS_FILE = path.join(ROOT, 'styles/tokens.css');

type Vars = Record<string, string>;

function declarations(block: string): Vars {
  const out: Vars = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

/** Body of the first `{ ... }` that follows `marker` (tokens.css has no nested braces inside a rule body). */
function blockAfter(css: string, marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`tokens.css: ${marker} not found`);
  const open = css.indexOf('{', start);
  return css.slice(open + 1, css.indexOf('}', open));
}

export interface ThemeVars {
  light: Vars;
  /** prefers-color-scheme: dark, applied when no data-theme="light" */
  darkMedia: Vars;
  /** explicit data-theme="dark" */
  darkAttr: Vars;
}

export function readThemes(css = readFileSync(TOKENS_FILE, 'utf8')): ThemeVars {
  const light = declarations(blockAfter(css, ':root {'));
  const mediaAt = css.indexOf('@media (prefers-color-scheme: dark)');
  const darkMedia = declarations(blockAfter(css.slice(mediaAt), ':root:not([data-theme="light"])'));
  const darkAttr = declarations(blockAfter(css, ':root[data-theme="dark"]'));
  return { light, darkMedia, darkAttr };
}

/** Resolve var(--x) chains to a final #hex using the merged theme. */
export function resolve(name: string, vars: Vars, depth = 0): string {
  const raw = vars[name];
  if (raw === undefined) throw new Error(`token ${name} is not defined`);
  const ref = raw.match(/^var\((--[\w-]+)\)$/);
  if (!ref) return raw;
  if (depth > 8) throw new Error(`token ${name}: reference cycle`);
  return resolve(ref[1]!, vars, depth + 1);
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}
