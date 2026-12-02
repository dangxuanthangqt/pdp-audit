// GET /api/rules?name=<anything> never reads a file (reviewer W8). Since the cutover the route serves no rule file at
// all: whatever `name` holds — a file name, a `..` path in either separator, a drive letter, a UNC path, a
// percent-encoded separator, a NUL byte — the answer is the rules of the database, the same as without it.
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as rulesGet } from '@/app/api/rules/route';
import { tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());

const BASE = 'http://127.0.0.1:3000';
const get = (query: string) => rulesGet(new Request(`${BASE}/api/rules${query}`), { params: Promise.resolve({}) });

describe('GET /api/rules?name=', () => {
  it.each([
    'settings.yaml', '..\\package.json', 'rules\\retail_prices.yaml', '../package.json', 'rules/../config/settings.yaml',
    'C:\\Windows\\win.ini', '\\\\server\\share\\x.yaml', '/etc/passwd', '%2e%2e%2fpackage.json', 'settings.yaml\0.txt', '',
  ])('%j: the rules of the database, no file text', async (name) => {
    const plain = (await (await get('')).json()) as Record<string, unknown>;
    const res = await get(`?name=${encodeURIComponent(name)}`);
    const body = (await res.json()) as Record<string, unknown>;
    expect([res.status, body, 'text' in body]).toEqual([200, plain, false]);
  });
});
