import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';
import vi from '@/messages/vi/index.ts';

// A UI name written inside a guide sentence (`<b>Kiểm tra lại collection</b>` in guide.json, a guide-screen-*.json or guide-rule-file.json) must be
// a name the app really shows, character for character (plan 261201-2156 phase 06 §5): renaming a button in its own
// catalog then fails here instead of leaving the guide behind. Names at the start of a guide row are rendered from the UI
// key itself and need no check. What counts as a UI name:
// - a whole UI message, with any text in place of its ICU arguments (a number for a count; each plural branch on its own):
//   "Review: Ổn (5 dòng)";
// - the fixed part of a message with arguments, or one of its sentences, first letter in either case: "Done mọi sản phẩm
//   PASS" (from "… PASS ({shown})"), "(đã cũ)";
// - a name with "…" where text is left out: "Không kết nối được tới máy chủ…";
// - "A › B" when each part counts, and the screen names the guide gives itself (`guideScreen*.name`, "Một collection").
// A step title of the daily workflow ("Bước 1 · …") is a heading, not a UI name.

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix: string): [string, string][] =>
  Object.entries(tree).flatMap(([k, v]): [string, string][] => (typeof v === 'string' ? [[`${prefix}.${k}`, v]] : flatten(v, `${prefix}.${k}`)));

const catalog = vi as unknown as Record<string, Tree>;
const isGuide = (ns: string) => ns === 'guide' || ns.startsWith('guideScreen') || ns === 'guideRuleFile';
const guideTexts = Object.keys(catalog).filter(isGuide).flatMap((ns) => flatten(catalog[ns]!, ns));
const uiTexts = Object.keys(catalog).filter((ns) => !ns.startsWith('guide')).flatMap((ns) => flatten(catalog[ns]!, ns));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Regex source of a UI message: literals as they are, tags as their content, any argument as "some text". */
function toPattern(elements: MessageFormatElement[]): string {
  return elements
    .map((el) => {
      if (el.type === TYPE.literal) return escape(el.value);
      if (el.type === TYPE.tag) return toPattern(el.children);
      if (el.type === TYPE.plural || el.type === TYPE.select) return `(?:${Object.values(el.options).map((o) => toPattern(o.value)).join('|')})`;
      // A count (`{shown}`, `{n}`, `{gridN}`…) is a number in the UI, so "{shown} collection" does not match any "… collection".
      return 'value' in el && /^(shown|n|\w+N)$/.test(el.value) ? '(?:[\\d.,]+|…)' : '.+';
    })
    .join('');
}

/** Whole-text patterns of every UI message that has some fixed text (a message that is only "{name}" would match anything). */
const UI_PATTERNS = uiTexts.flatMap(([, text]) => {
  const source = toPattern(parse(text));
  return /[\p{L}\p{N}]/u.test(source.replace(/\.\+/g, '')) ? [new RegExp(`^${source}$`, 'u')] : [];
});
/** Fixed parts of the messages: the text between arguments and tags, cut into sentences, first letter lowered. */
const lowerFirst = (s: string) => s.charAt(0).toLocaleLowerCase('vi') + s.slice(1);
function literalRuns(elements: MessageFormatElement[]): string[] {
  const runs: string[] = [];
  let run = '';
  for (const el of elements) {
    if (el.type === TYPE.literal) run += el.value;
    else {
      runs.push(run);
      run = '';
      if (el.type === TYPE.tag) runs.push(...literalRuns(el.children));
      if (el.type === TYPE.plural || el.type === TYPE.select) for (const o of Object.values(el.options)) runs.push(...literalRuns(o.value));
    }
  }
  return [...runs, run];
}
const FRAGMENTS = new Set(
  uiTexts
    .flatMap(([, text]) => literalRuns(parse(text)))
    .flatMap((run) => run.split(/(?<=[.!?])\s+/))
    .map((part) => lowerFirst(part.replace(/^[\s:·)]+|[\s:·(]+$/g, '')))
    .filter((part) => /\p{L}/u.test(part)),
);
/** UI messages as plain text (tags dropped, arguments kept as {name}) for names that leave text out with "…". */
const UI_PLAIN = uiTexts.map(([, text]) => text.replace(/<\/?\w+>/g, ''));

const SCREEN_NAMES = new Set(guideTexts.filter(([key]) => /^guideScreen\w+\.name$/.test(key)).map(([, text]) => text));

/** The texts of every `<b>` of a message (arguments shown as {name}, which never matches a UI name: no argument in a name). */
function boldTexts(elements: MessageFormatElement[]): string[] {
  return elements.flatMap((el) => {
    if (el.type === TYPE.tag && el.value === 'b') return [el.children.map((c) => (c.type === TYPE.literal ? c.value : `{${'value' in c ? c.value : ''}}`)).join('')];
    if (el.type === TYPE.tag) return boldTexts(el.children);
    if (el.type === TYPE.plural || el.type === TYPE.select) return Object.values(el.options).flatMap((o) => boldTexts(o.value));
    return [];
  });
}

function hasLeftOutText(text: string): boolean {
  if (!text.includes('…')) return false;
  const re = new RegExp(`^${text.split('…').map(escape).join('.*')}$`, 'u');
  return UI_PLAIN.some((plain) => re.test(plain));
}
const isUiName = (text: string): boolean =>
  SCREEN_NAMES.has(text) ||
  UI_PATTERNS.some((re) => re.test(text)) ||
  FRAGMENTS.has(lowerFirst(text)) ||
  hasLeftOutText(text) ||
  (text.includes(' › ') && text.split(' › ').every(isUiName));
const isStepTitle = (key: string, text: string) => /^guide\.workflow\.step\d$/.test(key) && /^Bước \d · /.test(text);

describe('guide: names in bold are names the app shows', () => {
  it('covers /guide, the 12 per-screen guide pages and the rules-file guide', () => {
    expect(new Set(guideTexts.map(([key]) => key.split('.')[0])).size).toBe(14);
    expect(guideTexts.filter(([, text]) => text.includes('<b>')).length).toBeGreaterThan(200);
  });

  it('every <b>…</b> in the Vietnamese guide texts matches a UI message', () => {
    const wrong = guideTexts.flatMap(([key, text]) =>
      boldTexts(parse(text))
        .filter((bold) => !isStepTitle(key, bold) && !isUiName(bold))
        .map((bold) => `${key}: <b>${bold}</b>`),
    );
    expect(wrong).toEqual([]);
  });

  it('the matcher itself: arguments, plural branches, "A › B", and a renamed button', () => {
    expect(isUiName('Review: Ổn (5 dòng)')).toBe(true); // listing.table.reviewAction, plural with {status} and {shown}
    expect(isUiName('Quy tắc › Danh mục quy tắc')).toBe(true); // section name › tab name
    expect(isUiName('Một collection')).toBe(true); // the guide's own screen name
    expect(isUiName('Kiểm tra lại collection')).toBe(true);
    expect(isUiName('Kiểm tra lại bộ sưu tập')).toBe(false);
    expect(isUiName('Kiểm tra lại collection 2')).toBe(false); // "{shown} collection" needs a number before the word
    expect(isUiName('{shown}')).toBe(false);
    expect(isUiName('Done mọi sản phẩm PASS')).toBe(true); // fixed part of "Done mọi sản phẩm PASS ({shown})"
    expect(isUiName('Không kết nối được tới máy chủ…')).toBe(true); // "…" = rest of the message left out
    expect(isUiName('Không kết nối được tới máy khách…')).toBe(false);
  });
});
