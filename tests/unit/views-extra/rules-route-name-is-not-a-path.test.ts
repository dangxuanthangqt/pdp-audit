// GET /api/rules?name=<file name> is looked up in the fixed list of rule files and never used as a path (reviewer W8).
// The Windows spellings count too: a backslash path, a `..` segment in either separator, a drive letter, a UNC path,
// a percent-encoded separator, a NUL byte and the rule's relative path instead of its file name are all a 404.
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as rulesGet } from '@/app/api/rules/route';
import { tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());

const BASE = 'http://127.0.0.1:3000';
const byName = (name: string) => rulesGet(new Request(`${BASE}/api/rules?name=${encodeURIComponent(name)}`), { params: Promise.resolve({}) });

describe('GET /api/rules?name=', () => {
  it.each([
    '..\\package.json', '..\\..\\config\\settings.yaml', 'rules\\retail_prices.yaml', 'config\\settings.yaml',
    '../package.json', 'rules/../config/settings.yaml', 'rules/retail_prices.yaml', './settings.yaml', 'settings.yaml/',
    'C:\\Windows\\win.ini', 'C:/Windows/win.ini', '\\\\server\\share\\x.yaml', '/etc/passwd', '%2e%2e%2fpackage.json',
    'settings.yaml\0.txt', 'SETTINGS.YAML', '',
  ])('refuses %j with 404 and reads no file', async (name) => {
    const res = await byName(name);
    expect([res.status, ((await res.json()) as { error: string }).error]).toEqual([404, 'Unknown rule file.']);
  });

  it('still serves a listed rule file by its plain name', async () => {
    const res = await byName('settings.yaml');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ name: 'settings.yaml', file: 'config/settings.yaml', text: expect.any(String) });
  });
});
