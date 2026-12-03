/**
 * For a grid whose direct children are fields (`FieldShell`: label, box, hint). The fields of one grid row share three
 * rows (subgrid), so when one label wraps to a second line (Vietnamese runs longer than English) the boxes of its
 * neighbours move down with it instead of ending up uneven. Plain fields only: a `group` field has a `legend`.
 */
export const ALIGNED_FIELD_ROWS = '[&>[data-field]]:row-span-3 [&>[data-field]]:grid [&>[data-field]]:grid-rows-subgrid [&>[data-field]]:gap-y-1.5';
