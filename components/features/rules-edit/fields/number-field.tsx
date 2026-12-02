'use client';

import type { ReactNode } from 'react';
import { TextField } from './text-field';

interface NumberFieldProps {
  template: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  /** A whole number (a pack size) or a price with decimals. */
  integer?: boolean;
  className?: string;
}

/**
 * A number typed as text (keypad on a phone, "12.99" and "12,99" both read). There is no check here: what is typed goes to
 * the server as typed and the server's sentence appears under the box (one source of truth for what is valid).
 */
export function NumberField({ integer = false, ...props }: NumberFieldProps) {
  return <TextField {...props} inputMode={integer ? 'numeric' : 'decimal'} />;
}
