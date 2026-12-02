'use client';

import { useTranslations } from 'next-intl';
import type { Choice } from '../fields/enum-select';

/** What the form takes from the schema's descriptors (lib/rules/edit/form-field-descriptors.ts), as plain data the server page can pass: the path, whether it is required, the allowed values. */
export interface FieldInfo {
  path: string;
  required: boolean;
  enum?: readonly string[];
}

/** The templates the schema requires (each gets "(bắt buộc)"). */
export const requiredTemplates = (info: readonly FieldInfo[]): ReadonlySet<string> => new Set(info.filter((d) => d.required).map((d) => d.path));

/** Every path the schema names: the fields the form must have (an issue at or below one of them lands there). */
export const knownTemplates = (info: readonly FieldInfo[]): ReadonlySet<string> => new Set(info.map((d) => d.path));

/** The allowed values of a field, in the schema's order (the form offers exactly what a file may hold). */
export const enumOf = (info: readonly FieldInfo[], path: string): readonly string[] => info.find((d) => d.path === path && d.enum)?.enum ?? [];

/** `t(key)` for keys built at run time (the key's last part is a value of the schema's enum, which the typed `t` cannot know). */
export function useLooseTranslations(namespace: 'rules.labels'): (key: string) => string {
  return useTranslations(namespace) as unknown as (key: string) => string;
}

/** The allowed values of `path`, each with its words from `rules.labels.<labelPath>.<value>`. */
export function useChoices(info: readonly FieldInfo[], path: string, labelPath: string): Choice[] {
  const t = useLooseTranslations('rules.labels');
  return enumOf(info, path).map((value) => ({ value, label: t(`${labelPath}.${value}`) }));
}
