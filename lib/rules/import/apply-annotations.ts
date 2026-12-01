// Apply rules-sync/annotations.yaml to the raw model built from the Python copies (mutates it; the caller passes its
// own clone). Every annotation must land: a configuration, unit, item or column it names that does not exist is an
// error saying what to change in the annotations file. Order: groups, not-sold prices, decisions, column notes, then
// the default decision on every unit still without one.

import { PROFILE_UNGROUPED, productTypeUnitKey, sharedUnitKey, type RuleIssue } from '../rule-issue';
import { NOT_SOLD, UNKNOWN_PRICE } from '../standard/price-token';
import { productTypeSlug } from '../standard/product-type-slug';
import { SHARED_UNIT_NAMES, type SharedUnitName } from '../standard/schemas-shared';
import { annotationTargets, setDecision } from './annotation-targets';
import { ANNOTATION_INVALID, importError } from './import-issues';
import { ANNOTATED_GROUPS, type Annotations } from './read-annotations';
import { ANNOTATIONS_FILE } from './read-python-copies';

type Obj = Record<string, unknown>;

export interface RawModel {
  productTypes: Obj[];
  shared: Record<SharedUnitName, Obj>;
}

/** What every step needs: the model, its product types by configuration, and where problems go. */
interface Ctx {
  model: RawModel;
  byName: Map<string, Obj>;
  fail: (where: string, message: string) => void;
  issues: RuleIssue[];
}

/** The product type of `cfg`, or an error at `where` when the Python copies have no such configuration. */
function typeOf(ctx: Ctx, where: string, cfg: string): Obj | undefined {
  const p = ctx.byName.get(cfg);
  if (!p) ctx.fail(where, `${JSON.stringify(cfg)} is not a configuration of the source files: fix the name or remove the entry`);
  return p;
}

function applyGroups(ctx: Ctx, groups: Annotations['groups']): void {
  const grouped = new Map<string, string>();
  for (const group of ANNOTATED_GROUPS) {
    for (const cfg of groups?.[group] ?? []) {
      const where = `groups.${group}`;
      const p = typeOf(ctx, where, cfg);
      if (!p) continue;
      if (grouped.has(cfg)) ctx.fail(where, `${JSON.stringify(cfg)} is also in groups.${grouped.get(cfg)}: keep one`);
      else if (p.audited === false) ctx.fail(where, `${JSON.stringify(cfg)} is not audited: its group is not-audited, remove it here`);
      else {
        p.group = group;
        grouped.set(cfg, group);
      }
    }
  }
  for (const p of ctx.model.productTypes) {
    const cfg = p.configuration as string;
    if (p.audited === false) p.group = 'not-audited';
    else if (!grouped.has(cfg)) {
      p.group = 'ungrouped';
      const message = `new configuration without a display group: add it to one group in ${ANNOTATIONS_FILE}`;
      ctx.issues.push({ severity: 'warning', code: PROFILE_UNGROUPED, unit: productTypeUnitKey(productTypeSlug(cfg)), path: 'group', message });
    }
  }
}

function applyNotSold(ctx: Ctx, notSold: Annotations['not_sold']): void {
  for (const [cfg, paths] of Object.entries(notSold ?? {})) {
    const p = typeOf(ctx, 'not_sold', cfg);
    if (!p) continue;
    for (const path of paths) {
      const targets = annotationTargets(p, path, { wildcard: true });
      const where = `not_sold.${cfg}`;
      if (typeof targets === 'string') ctx.fail(where, `${path}: ${targets}`);
      else if (targets.some((t) => t.value !== UNKNOWN_PRICE)) ctx.fail(where, `${path}: only a price that is null in the source file can be not-sold`);
      else for (const t of targets) (t.container as Obj)[t.key] = NOT_SOLD;
    }
  }
}

function applyDecisions(ctx: Ctx, decisions: Annotations['decisions']): void {
  const decide = (unit: Obj, where: string, byPath: Readonly<Record<string, unknown>>) => {
    for (const [path, decision] of Object.entries(byPath)) {
      const targets = annotationTargets(unit, path, { wildcard: false });
      const why = typeof targets === 'string' ? targets : setDecision(targets[0]!, decision);
      if (why) ctx.fail(where, `${path || '(the unit)'}: ${why}`);
    }
  };
  for (const [cfg, byPath] of Object.entries(decisions?.product_types ?? {})) {
    const p = typeOf(ctx, 'decisions.product_types', cfg);
    if (p) decide(p, `decisions.product_types.${cfg}`, byPath);
  }
  for (const name of SHARED_UNIT_NAMES) decide(ctx.model.shared[name], `decisions.shared.${name}`, decisions?.shared?.[name] ?? {});
}

function applyColumnNotes(ctx: Ctx, notes: Annotations['odoo_column_notes']): void {
  const columns = ctx.model.shared['odoo-columns'].columns as Obj[];
  for (const [field, note] of Object.entries(notes ?? {})) {
    const column = columns.find((c) => c.field === field);
    if (column) column.note = note;
    else ctx.fail('odoo_column_notes', `${JSON.stringify(field)} is not a field of ${sharedUnitKey('odoo-columns')}: fix the name or remove the note`);
  }
}

export function applyAnnotations(model: RawModel, ann: Annotations, issues: RuleIssue[]): void {
  const fail = (where: string, message: string) => issues.push(importError(ANNOTATION_INVALID, ANNOTATIONS_FILE, where, `${message} (edit ${ANNOTATIONS_FILE})`));
  const ctx: Ctx = { model, byName: new Map(model.productTypes.map((p) => [p.configuration as string, p])), fail, issues };
  applyGroups(ctx, ann.groups);
  applyNotSold(ctx, ann.not_sold);
  applyDecisions(ctx, ann.decisions);
  applyColumnNotes(ctx, ann.odoo_column_notes);
  for (const unit of [...model.productTypes, ...Object.values(model.shared)]) unit.decision ??= structuredClone(ann.default_decision);
}
