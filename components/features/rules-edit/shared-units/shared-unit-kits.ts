// What the editor needs of each of the 8 shared settings: its model (state ⇄ value) and the component that draws it. One table, so
// a ninth setting is one line here and one model; the editor itself knows no setting by name.

import type { ComponentType } from 'react';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { CollectionChildrenFields } from './collection-children-fields';
import { NamingFields } from './naming-fields';
import { OdooColumnsFields } from './odoo-columns-fields';
import { RecipientsFields } from './recipients-fields';
import { SeasonsFields } from './seasons-fields';
import { SHARED_MODELS, type UnitModel } from './shared-form-model';
import { SpellingFields } from './spelling-fields';
import { ThresholdsFields } from './thresholds-fields';
import { TitleKeywordsFields } from './title-keywords-fields';
import type { UnitFormProps } from './unit-form-types';
import type { DecisionForm } from '../profile/form-primitives';

/** Every shared setting's form has the decision of the whole group. */
export interface WithDecision {
  decision: DecisionForm;
}

/** The editor holds the form as an opaque value: only the kit's own model and component look inside. */
export interface UnitKit {
  model: UnitModel<unknown, WithDecision>;
  Form: ComponentType<UnitFormProps<WithDecision>>;
}

function kit<V, F extends WithDecision>(model: UnitModel<V, F>, Form: ComponentType<UnitFormProps<F>>): UnitKit {
  return { model, Form } as unknown as UnitKit;
}

export const SHARED_KITS: Record<SharedUnitName, UnitKit> = {
  thresholds: kit(SHARED_MODELS.thresholds, ThresholdsFields),
  'title-keywords': kit(SHARED_MODELS['title-keywords'], TitleKeywordsFields),
  naming: kit(SHARED_MODELS.naming, NamingFields),
  spelling: kit(SHARED_MODELS.spelling, SpellingFields),
  recipients: kit(SHARED_MODELS.recipients, RecipientsFields),
  'odoo-columns': kit(SHARED_MODELS['odoo-columns'], OdooColumnsFields),
  seasons: kit(SHARED_MODELS.seasons, SeasonsFields),
  'collection-children': kit(SHARED_MODELS['collection-children'], CollectionChildrenFields),
};
