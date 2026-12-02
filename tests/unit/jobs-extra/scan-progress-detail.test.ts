import { describe, expect, it } from 'vitest';
import { parseProgressDetail, type ScanProgressDetail } from '@/lib/jobs/scan-progress-detail';

const FULL: ScanProgressDetail = {
  v: 1, handle: 'woodland-pack', sku: 'VB2', title: 'Woodland Pack', source: 'network', outcome: 'flash_sale',
  done: 12, errors: 1, flash_sale: 3, not_in_odoo: 2,
};
const MIN = { v: 1, handle: 'a', outcome: 'ok', done: 1, errors: 0, flash_sale: 0, not_in_odoo: 0 };

describe('parseProgressDetail', () => {
  it('accepts text of exactly 300 characters', () => {
    const edge = { ...MIN, handle: 'h'.repeat(300), sku: 's'.repeat(300), title: 't'.repeat(300) };
    expect(parseProgressDetail(JSON.stringify(edge))).toEqual(edge);
  });

  it('returns the detail of a valid v1 JSON message', () => {
    expect(parseProgressDetail(JSON.stringify(FULL))).toEqual(FULL);
  });

  it('accepts the message without the optional sku, title and source', () => {
    expect(parseProgressDetail(JSON.stringify(MIN))).toEqual(MIN);
  });

  it.each([
    ['a plain progress line', '  [3/40] woodland-pack'],
    ['an empty string', ''],
    ['null', null],
    ['undefined', undefined],
  ])('is null for %s', (_label, message) => {
    expect(parseProgressDetail(message)).toBeNull();
  });

  it.each([
    ['broken JSON', '{"v":1,"handle":"a",'],
    ['a JSON array', '[1,2]'],
    ['JSON that is not an object', '"text"'],
    ['an unknown version', JSON.stringify({ ...MIN, v: 2 })],
    ['a missing required field', JSON.stringify({ v: 1, handle: 'a', outcome: 'ok' })],
    ['an unknown outcome', JSON.stringify({ ...MIN, outcome: 'exploded' })],
    ['an unknown source', JSON.stringify({ ...MIN, source: 'disk' })],
    ['a negative counter', JSON.stringify({ ...MIN, done: -1 })],
    ['a handle over 300 characters', JSON.stringify({ ...MIN, handle: 'h'.repeat(301) })],
    ['a sku over 300 characters', JSON.stringify({ ...MIN, sku: 's'.repeat(301) })],
    ['a title over 300 characters', JSON.stringify({ ...MIN, title: 't'.repeat(301) })],
  ])('is null for %s', (_label, message) => {
    expect(parseProgressDetail(message)).toBeNull();
  });
});
