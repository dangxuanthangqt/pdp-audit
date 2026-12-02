// The 8 shared settings as forms (plan 261202-0025 phase 06): for each, `toForm` turns the rules' value into the state of the form
// and `toValue` turns it back into what the server checks. A round trip loses nothing: the 8 real units come back exactly
// (tests/unit/rules-edit-ui/shared-form-model.test.ts). `rows` says which row id each row of each list has now, so an issue the
// server found lands under its row (issue-field-map.ts). The form never decides what is valid: the server answers with sentences.

import type { SharedParams, SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import type { RowIndex } from '../profile/issue-field-map';
import { collectionChildrenToForm, collectionChildrenToValue, collectionChildrenRows } from './collection-children-model';
import { namingRows, namingToForm, namingToValue, setNamesRepeat } from './naming-model';
import { odooColumnsRows, odooColumnsToForm, odooColumnsToValue } from './odoo-columns-model';
import { recipientsRows, recipientsToForm, recipientsToValue } from './recipients-model';
import { seasonsRows, seasonsToForm, seasonsToValue } from './seasons-model';
import { noRows } from './shared-form-parts';
import { spellingRows, spellingToForm, spellingToValue } from './spelling-model';
import { thresholdsToForm, thresholdsToValue } from './thresholds-model';
import { titleKeywordsRows, titleKeywordsToForm, titleKeywordsToValue } from './title-keywords-model';

export interface UnitModel<V, F> {
  toForm: (value: V) => F;
  toValue: (form: F) => Record<string, unknown>;
  rows: (form: F) => RowIndex;
  /** The form holds something JSON cannot carry to the server (a repeated map key): Review the changes stays locked. */
  hasRepeatedKeys?: (form: F) => boolean;
}

const define = <V, F>(model: UnitModel<V, F>): UnitModel<V, F> => model;

export const SHARED_MODELS = {
  thresholds: define({ toForm: thresholdsToForm, toValue: thresholdsToValue, rows: () => noRows }),
  'title-keywords': define({ toForm: titleKeywordsToForm, toValue: titleKeywordsToValue, rows: titleKeywordsRows }),
  naming: define({ toForm: namingToForm, toValue: namingToValue, rows: namingRows, hasRepeatedKeys: (f) => setNamesRepeat(f).size > 0 }),
  spelling: define({ toForm: spellingToForm, toValue: spellingToValue, rows: spellingRows }),
  recipients: define({ toForm: recipientsToForm, toValue: recipientsToValue, rows: recipientsRows }),
  'odoo-columns': define({ toForm: odooColumnsToForm, toValue: odooColumnsToValue, rows: odooColumnsRows }),
  seasons: define({ toForm: seasonsToForm, toValue: seasonsToValue, rows: seasonsRows }),
  'collection-children': define({ toForm: collectionChildrenToForm, toValue: collectionChildrenToValue, rows: collectionChildrenRows }),
} as const satisfies { [N in SharedUnitName]: { toForm: (value: SharedParams[N]) => unknown } };
