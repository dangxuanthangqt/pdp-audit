import { readFileSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const TOKENS_FILE = path.join(ROOT, 'styles/tokens.css');

type Vars = Record<string, string>;

function declarations(block: string): Vars {
  const out: Vars = {};
  const code = block.replace(/\/\*[\s\S]*?\*\//g, ''); // comments may mention `--x:` and must not swallow declarations
  for (const m of code.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

/** Body of the first `{ ... }` that follows `marker` (tokens.css has no nested braces inside a rule body). */
function blockAfter(css: string, marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`tokens.css: ${marker} not found`);
  const open = css.indexOf('{', start);
  return css.slice(open + 1, css.indexOf('}', open));
}

/** The app is light only: the single `:root { … }` block of tokens.css. */
export function readTokens(css = readFileSync(TOKENS_FILE, 'utf8')): Vars {
  return declarations(blockAfter(css, ':root {'));
}

/** Resolve var(--x) chains to a final colour value. */
export function resolve(name: string, vars: Vars, depth = 0): string {
  const raw = vars[name];
  if (raw === undefined) throw new Error(`token ${name} is not defined`);
  const ref = raw.match(/^var\((--[\w-]+)\)$/);
  if (!ref) return raw;
  if (depth > 8) throw new Error(`token ${name}: reference cycle`);
  return resolve(ref[1]!, vars, depth + 1);
}

type Rgba = [number, number, number, number];

/** Hex (3, 6 or 8 digits) and the rgb / rgba functional notations, space or comma separated, optional alpha. */
export function parseColour(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const h = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return [r!, g!, b!, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const fn = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i);
  if (!fn) throw new Error(`cannot parse colour ${value}`);
  const alpha = fn[4] === undefined ? 1 : fn[4].endsWith('%') ? parseFloat(fn[4]) / 100 : parseFloat(fn[4]);
  return [Number(fn[1]), Number(fn[2]), Number(fn[3]), alpha];
}

/** Paint a (possibly translucent) colour over an opaque backdrop. */
function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
}

/** WCAG contrast of `fg` on `bg`; translucent colours are composited (bg over `backdrop`, default the white card, fg over that). */
export function contrast(fg: string, bg: string, backdrop = resolve('--surface', readTokens())): number {
  const base = over(parseColour(bg), parseColour(backdrop));
  const top = over(parseColour(fg), base);
  const [a, b] = [luminance(top), luminance(base)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}
