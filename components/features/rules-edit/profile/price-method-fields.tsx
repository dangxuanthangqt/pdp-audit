'use client';

import type { ReactNode } from 'react';
import { PriceFieldsPack } from './price-fields-bundles';
import { PriceFieldsFixed, type PriceFieldsProps } from './price-fields-fixed';
import { PriceFieldsByKeyword, PriceFieldsVariants, PriceFieldsWreath } from './price-fields-maps';
import { PriceFieldsNesting } from './price-fields-nesting';
import { PriceFieldsBySize, PriceFieldsPeer } from './price-fields-packs';

const BY_METHOD: Record<string, (props: PriceFieldsProps) => ReactNode> = {
  fixed: PriceFieldsFixed,
  variants: PriceFieldsVariants,
  wreath_age: PriceFieldsWreath,
  nesting: PriceFieldsNesting,
  peer_mode: PriceFieldsPeer,
  by_pack_size: PriceFieldsBySize,
  by_variant_keyword: PriceFieldsByKeyword,
  pack: PriceFieldsPack,
};

/** The boxes of the chosen price method (each method has its own block; none for "no price rule"). */
export function PriceMethodFields({ price, onChange }: PriceFieldsProps) {
  const Fields = BY_METHOD[price.method];
  return Fields ? <Fields price={price} onChange={onChange} /> : null;
}
