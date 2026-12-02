// The reverse of a change set as a draft (kind `undo`), made from the images an applied draft kept: every touched unit
// goes back to how it was before (a product type that did not exist is removed). The draft then goes through the same
// pipeline and the same apply as any change (backup, reason, one `undo` change set), so an undo is itself undoable.
//
// Refused, nothing stored:
//   UNDO_NOT_POSSIBLE  the change set was not written through a draft (seed, sync, upgrade, unknown id), or the images are unreadable
//   UNDO_BLOCKED       a unit is no longer as the change left it AND a LATER change set (of any source, an upgrade
//                      included) touched it: undoing would silently drop that change; `blockedBy` names those sets and
//                      lists only the drifted units they touched. A unit a later set touched but left as this change
//                      wrote it (the later set was itself undone) does not block, so undoing newest first works.
//   UNDO_DRIFT         a unit is no longer as the change left it and no change set explains it (edited outside the
//                      app): `units` lists them

import type { DbHandle } from '@/lib/db/client';
import { sharedUnitKey } from '../rule-issue';
import { DEFAULT_RULE_SCHEMA } from '../history/rule-rows-mapping';
import { type RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { upgradePayload } from '../schema-upgrades/upgrade-rule-payload';
import { isSharedUnitName } from '../standard/schemas-shared';
import { createRuleDraft, type DraftOutcome } from './create-rule-draft';
import type { EditDeps } from './read-rules-base';
import { RuleDraftError } from './rule-draft-errors';
import { findAppliedDraftBySet } from './rule-drafts-store';
import { readUnitImages, sameImage, type UnitImage } from './touched-unit-images';
import type { ChangedUnit } from './parse-changed-units';

type Handle = Pick<DbHandle, 'db' | 'sqlite' | 'file'>;

export interface BlockingChangeSet {
  readonly id: number;
  readonly at: string;
  readonly actor: string;
  readonly source: string;
  readonly units: readonly string[];
}

const SHARED = sharedUnitKey('');
const PRODUCT_TYPES = 'product-types/';

/** Change sets after `changeSetId` that touched any of `units`, oldest first. */
function laterSetsTouching(h: Pick<DbHandle, 'sqlite'>, changeSetId: number, units: readonly string[]): BlockingChangeSet[] {
  const rows = h.sqlite
    .prepare(
      `SELECT cs.id AS id, cs.at AS at, cs.actor AS actor, cs.source AS source, group_concat(DISTINCT rc.unit) AS units
         FROM rule_change_sets cs JOIN rule_changes rc ON rc.change_set_id = cs.id
        WHERE cs.id > ? AND rc.unit IN (${units.map(() => '?').join(', ')})
        GROUP BY cs.id ORDER BY cs.id`,
    )
    .all(changeSetId, ...units) as { id: number; at: string; actor: string; source: string; units: string }[];
  return rows.map((r) => ({ ...r, units: r.units.split(',').sort() }));
}

function kindOf(unit: string): RuleUnitKind | null {
  if (unit.startsWith(PRODUCT_TYPES)) return 'product-type';
  const name = unit.startsWith(SHARED) ? unit.slice(SHARED.length) : '';
  return isSharedUnitName(name) ? name : null;
}

/** The value to put back: the stored image brought to the current shape; null removes a product type. */
function valueOf(unit: string, image: UnitImage | null, deps: EditDeps): unknown {
  if (image === null) return null;
  const kind = kindOf(unit);
  const schema = deps.schema ?? DEFAULT_RULE_SCHEMA;
  const up = kind && upgradePayload(kind, image.schemaVersion, image.payload, schema.steps, { currentVersion: schema.versions[kind], unit });
  if (!up || 'issues' in up) throw new RuleDraftError('UNDO_NOT_POSSIBLE', `the earlier form of ${unit} cannot be brought to the current shape`);
  return up.payload;
}

export function createUndoDraft(h: Handle, changeSetId: number, actor: string, deps: EditDeps & { now?: string } = {}): DraftOutcome {
  const applied = findAppliedDraftBySet(h, changeSetId);
  if (!applied || !applied.beforeUnits || !applied.afterUnits) {
    throw new RuleDraftError('UNDO_NOT_POSSIBLE', `change set ${changeSetId} was not made by an import, an edit on screen or an undo, so it cannot be undone`);
  }
  const { beforeUnits, afterUnits } = applied;
  const units = Object.keys(beforeUnits);
  const now = readUnitImages(h, units);
  const drifted = units.filter((u) => !sameImage(now[u], afterUnits[u]));
  if (drifted.length) {
    // A later set only matters for a unit that is no longer as this change left it: a unit that is back to that image
    // (a later set was itself undone) loses nothing when the before image is put back.
    const blockedBy = laterSetsTouching(h, changeSetId, drifted);
    if (blockedBy.length) {
      throw new RuleDraftError('UNDO_BLOCKED', `change set ${changeSetId} cannot be undone: a later change set touched units that no longer match what it wrote (${blockedBy.map((b) => b.id).join(', ')})`, { blockedBy });
    }
    throw new RuleDraftError('UNDO_DRIFT', `${drifted.join(', ')} no longer match what change set ${changeSetId} wrote`, { units: drifted });
  }
  const change: ChangedUnit[] = units.map((unit) => ({ unit, value: valueOf(unit, beforeUnits[unit]!, deps) }));
  return createRuleDraft(h, { change: { kind: 'units', units: change }, kind: 'undo', actor, undoOfSetId: changeSetId }, deps);
}
