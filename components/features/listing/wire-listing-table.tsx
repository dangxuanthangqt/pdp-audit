'use client';

import { useMemo, type ReactNode } from 'react';
import { decodeListing, type ListingWire } from '@/lib/ui/listing-wire';
import { ListingTable } from './listing-table';

interface WireListingTableProps {
  listing: ListingWire;
  showDone: boolean;
  label: string;
  toolbarStart?: ReactNode;
  toolbarEnd?: ReactNode;
  emptyWhenUnfiltered?: { title: string; description: string };
}

/**
 * The product table fed from the compact page payload (lib/ui/listing-wire.ts). Decoded once per payload: a refresh
 * sends a new one, which also resets the table's local edits (useListingState keys on the products array).
 */
export function WireListingTable({ listing, showDone, label, toolbarStart, toolbarEnd, emptyWhenUnfiltered }: WireListingTableProps) {
  const products = useMemo(() => decodeListing(listing), [listing]);
  return <ListingTable products={products} showDone={showDone} label={label} toolbarStart={toolbarStart} toolbarEnd={toolbarEnd} emptyWhenUnfiltered={emptyWhenUnfiltered} />;
}
