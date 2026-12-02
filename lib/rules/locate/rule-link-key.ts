// The two things the browser needs about the links of a result page, kept apart from the resolver (which reads the catalog and
// must stay on the server): the key a row looks its links up by, and which row statuses have a link at all.

const WITH_LINK: ReadonlySet<string> = new Set(['FAIL', 'MANUAL', 'NO_REFERENCE']);

/** A row is worth a link only when a person would act on it; PASS and SKIPPED rows stay without one so the tables stay short. */
export const hasRuleLink = (status: string): boolean => WITH_LINK.has(status);

export const ruleLinkKey = (configuration: string, item: string): string => `${item}|${configuration}`;
