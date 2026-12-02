// Who made a rules change: the web app says `PDP_APP_USER`, the CLI says `PDP_RULES_ACTOR`; without them both fall back
// to the name of the person logged in to the machine, else "cli".
import { describe, expect, it } from 'vitest';
import { cliActor, webActor } from '@/lib/rules/edit/rule-actor';

describe('webActor', () => {
  it('PDP_APP_USER, trimmed; the machine user when it is unset or blank; "cli" when there is none', () => {
    expect(webActor({ PDP_APP_USER: '  Linh ' }, () => 'mac-user')).toBe('Linh');
    expect(webActor({}, () => 'mac-user')).toBe('mac-user');
    expect(webActor({ PDP_APP_USER: '   ' }, () => 'mac-user')).toBe('mac-user');
    expect(webActor({}, () => '')).toBe('cli');
    expect(webActor({}, () => { throw new Error('no user'); })).toBe('cli');
  });

  it('control characters are dropped and the name is cut at 80 characters', () => {
    expect(webActor({ PDP_APP_USER: 'Li\u0000n\nh' })).toBe('Linh');
    expect(webActor({ PDP_APP_USER: 'x'.repeat(200) })).toHaveLength(80);
    expect(webActor({ PDP_APP_USER: '\u0007\u0008' }, () => 'mac-user')).toBe('mac-user');
  });
});

describe('cliActor', () => {
  it('PDP_RULES_ACTOR first, then the machine user, then "cli"', () => {
    expect(cliActor({ PDP_RULES_ACTOR: 'dev-a' }, () => 'mac-user')).toBe('dev-a');
    expect(cliActor({}, () => 'mac-user')).toBe('mac-user');
    expect(cliActor({ PDP_RULES_ACTOR: ' ' }, () => ' mac-user ')).toBe('mac-user');
    expect(cliActor({}, () => '')).toBe('cli');
    expect(cliActor({}, () => { throw new Error('no user'); })).toBe('cli');
  });
});
