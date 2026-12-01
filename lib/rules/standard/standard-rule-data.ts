// The parsed standard model: what a rule source returns (phase 03), what the rule file holds (phase 04), what the
// cross-unit checks (phase 05) and the compiler take. Product types in any order (the compiler sorts by slug); the 8
// shared units always present.

import type { ProductType } from './schemas-product-type';
import type { SharedParams } from './schemas-shared';

export interface StandardRuleData {
  productTypes: ProductType[];
  shared: SharedParams;
}
