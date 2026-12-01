// View model of /rules/shared (plan 261201-1055 phase 07): the 8 shared units in fixed order with unique anchors, every
// schema key with its anchor and label key (set or not), lists in STORED order, decisions next to their value, issues
// on the cell of their unit + path, the latest changes of each unit with its filtered history link.
import { describe, expect, it } from 'vitest';
import { sharedUnitsView } from '@/components/features/rules-reports/shared-units-view-model';
import type { SharedValueView } from '@/components/features/rules-reports/shared-value-view';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import type { RecentUnitChange } from '@/lib/views/rule-history-read-model';
import { brokenThresholdsSource, importedModel, withSharedSource } from '../../fixtures/rules-standard/broken-unit';

const view = (loaded = loadAllRules(), recent = new Map<string, RecentUnitChange[]>()) => sharedUnitsView({ loaded, recent });
const unit = (v: ReturnType<typeof view>, name: string) => v.units.find((u) => u.name === name)!;
const field = (v: ReturnType<typeof view>, name: string, key: string) => unit(v, name).fields.find((f) => f.key === key)!;
const table = (value: SharedValueView) => {
  if (value.kind !== 'table') throw new Error(`expected a table, got ${value.kind}`);
  return value;
};
const list = (value: SharedValueView) => {
  if (value.kind !== 'list') throw new Error(`expected a list, got ${value.kind}`);
  return value;
};

describe('/rules/shared', () => {
  it('8 units in fixed order, anchors shared-<unit> and shared-<unit>--<key> unique, label keys, every schema key', () => {
    const v = view();
    expect(v.units.map((u) => u.name)).toEqual([...SHARED_UNIT_NAMES]);
    const anchors = v.units.flatMap((u) => [u.anchorId, ...u.fields.map((f) => f.anchorId)]);
    expect(new Set(anchors).size).toBe(anchors.length);
    expect(unit(v, 'seasons')).toMatchObject({ unit: 'shared/seasons', anchorId: 'shared-seasons', labelKey: 'shared.seasons', loaded: true, historyHref: '/rules/history?unit=shared%2Fseasons' });
    expect(unit(v, 'seasons').fields.map((f) => [f.key, f.anchorId, f.labelKey])).toEqual(
      ['lookahead_days', 'membership_max_age_hours', 'calendar_max_age_days', 'occasions', 'excluded'].map((k) => [k, `shared-seasons--${k}`, `shared.seasons.${k}`]),
    );
    expect(field(v, 'thresholds', 'old_sku_max').value).toEqual({ kind: 'scalar', value: 5000 });
  });

  it('lists keep the stored order; keyed lists are tables with their natural key, path and decision', () => {
    const model = importedModel();
    const v = view();
    const occasions = table(field(v, 'seasons', 'occasions').value);
    expect(occasions.rows.map((r) => r.key)).toEqual(model.shared.seasons.occasions.map((o) => o.occasion));
    expect(occasions.rows[3]!.path).toBe('occasions[occasion=Kwanzaa]');
    expect(occasions.columns[0]).toEqual({ key: 'occasion', labelKey: 'shared.seasons.occasions.occasion' });
    expect(list(field(v, 'seasons', 'excluded').value).items.map((i) => i.value)).toEqual(model.shared.seasons.excluded!.map((w) => (typeof w === 'string' ? w : w.value)));
    const edge = table(field(v, 'title-keywords', 'title_edge_cases').value).rows[0]!;
    expect(edge).toMatchObject({ key: 'OK Go', path: 'title_edge_cases[keyword=OK Go]', decision: { decided_by: 'Vi', decided_on: '2026-11-12' } });
    expect(edge.cells.status).toEqual({ kind: 'scalar', value: 'MANUAL' });
    expect(unit(v, 'thresholds').decision).toMatchObject({ decided_by: 'Vi', source: 'settings.yaml (Python)' });
    const sets = table(field(v, 'naming', 'pattern_sets').value);
    expect(sets.rows.map((r) => r.key)).toEqual(['sentiment', 'pack', 'bundle']);
    expect(sets.rows[1]!.cells.patterns!.kind).toBe('list');
  });

  it('a reordered list is shown in its new stored order', () => {
    const model = importedModel();
    const seasons = { ...model.shared.seasons, excluded: [...(model.shared.seasons.excluded ?? [])].reverse() };
    const v = view(loadAllRules({ source: withSharedSource('seasons', seasons) }));
    expect(list(field(v, 'seasons', 'excluded').value).items.map((i) => i.value)).toEqual(seasons.excluded.map((w) => (typeof w === 'string' ? w : w.value)));
  });

  it('an issue sits on the item of its unit + path; the unit keeps what no cell took', () => {
    const model = importedModel();
    const seasons = { ...model.shared.seasons, excluded: [...(model.shared.seasons.excluded ?? []), 'Christmas'] };
    const v = view(loadAllRules({ source: withSharedSource('seasons', seasons) }));
    const items = list(field(v, 'seasons', 'excluded').value).items;
    const christmas = items.find((i) => i.value === 'Christmas')!;
    expect(christmas.path).toBe('excluded[=Christmas]');
    expect(christmas.issues.map((i) => [i.code, i.unit, i.href])).toEqual([['SEASON_OCCASION_ALSO_EXCLUDED', 'shared/seasons', '/rules/shared#shared-seasons']]);
    expect(items.filter((i) => i !== christmas).every((i) => i.issues.length === 0)).toBe(true);
    expect(unit(v, 'seasons').issueCounts.warnings).toBe(1);
    expect(unit(v, 'seasons').issues).toEqual([]);
  });

  it('a unit that does not load: every key absent, its issues on the key cell', () => {
    const v = view(loadAllRules({ source: brokenThresholdsSource() }));
    const t = unit(v, 'thresholds');
    expect(t.loaded).toBe(false);
    expect(t.fields.every((f) => f.value.kind === 'absent')).toBe(true);
    expect(t.fields.find((f) => f.key === 'old_sku_max')!.issues.map((i) => i.code)).toEqual(['UNIT_SCHEMA_INVALID']);
    expect(unit(v, 'seasons').loaded).toBe(true);
  });

  it('the latest changes of each unit come along', () => {
    const change = { id: 9, changeSetId: 2, unit: 'shared/thresholds', path: 'old_sku_max', oldJson: '5000', newJson: '5100', oldSchemaVersion: 1, newSchemaVersion: 1, oldPosition: null, newPosition: null, at: '2026-12-01T10:00:00', actor: 'Vi', source: 'python-sync', reason: null };
    const v = view(loadAllRules(), new Map([['shared/thresholds', [change]]]));
    expect(unit(v, 'thresholds').recentChanges).toEqual([change]);
    expect(unit(v, 'naming').recentChanges).toEqual([]);
  });
});
