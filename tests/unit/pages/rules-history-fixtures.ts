// Change sets written by people, for the history and undo page tests: put straight into the tables of the database in
// PDP_DATA_DIR (real rows, real drafts), so the pages read them through the real read models. Not a test file.
import { getDbHandle } from '@/lib/db/client';

export const SHA = 'abcdef0123456789'.repeat(4);

/** Four sets written by people: an import by Linh, a hand edit by Vi, an undo of the import by Vi, an undo of that undo by Linh. */
export function writePeopleSets(): { appId: number; importId: number; editId: number; undoId: number; redoId: number } {
  const { sqlite } = getDbHandle();
  const set = sqlite.prepare('insert into rule_change_sets(at, actor, source, reason, source_ref) values (?, ?, ?, ?, ?)');
  const leaf = sqlite.prepare("insert into rule_changes(change_set_id, unit, path, old_json, new_json) values (?, 'shared/thresholds', 'old_sku_max', '1', '2')");
  const draft = sqlite.prepare("insert into rule_drafts(created_at, kind, actor, base_version, candidate_json, status, applied_change_set_id, undo_of_set_id) values ('t', ?, 'x', 1, '{}', 'applied', ?, ?)");
  const add = (at: string, actor: string, source: string, ref: string | null, kind: string, of: number | null) => {
    const id = Number(set.run(at, actor, source, `reason of ${actor}`, ref).lastInsertRowid);
    leaf.run(id);
    draft.run(kind, id, of);
    return id;
  };
  const appId = Number(set.run('2026-12-01T09:00:00', 'app-startup', 'python-sync', null, SHA).lastInsertRowid);
  leaf.run(appId);
  const importId = add('2026-12-02T08:00:00', 'Linh', 'import', `file:rules-72.json;sha256:${SHA}`, 'import', null);
  const editId = add('2026-12-02T09:00:00', 'Vi', 'ui', null, 'ui', null);
  const undoId = add('2026-12-02T10:00:00', 'Vi', 'undo', `undo:${importId}`, 'undo', importId);
  const redoId = add('2026-12-02T11:00:00', 'Linh', 'undo', `undo:${undoId}`, 'undo', undoId);
  return { appId, importId, editId, undoId, redoId };
}
