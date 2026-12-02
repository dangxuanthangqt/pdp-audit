'use client';

import { useEffect, type RefObject } from 'react';

const FOCUSABLE = 'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * The field a link asked for: `?field=<template>` (rules-edit-routes.ts → ruleTargetHref), a template the form puts on a field as
 * `data-field`. The wrapper is compared with the value, never put in a selector, so nothing in the URL is ever run. A template
 * that names a part with no control of its own (`price`: the `display: contents` box under the section heading) lands on the
 * first field inside it (`price.method`). Folded `<details>` around the field are opened, then the field scrolls into view and
 * its first control takes the focus. A template the form does not have changes nothing.
 *
 * The URL is read from the window once, when the form first shows: the page is built for that URL (the form is made again
 * when the page is opened again), and the tests of the form need no router for it.
 */
export function useFocusFieldFromUrl(form: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('field');
    if (!wanted || !form.current) return;
    const boxes = [...form.current.querySelectorAll<HTMLElement>('[data-field]')];
    const box = boxes.find((el) => el.dataset.field === wanted && !el.classList.contains('contents')) ?? boxes.find((el) => el.dataset.field?.startsWith(`${wanted}.`));
    if (!box) return;
    for (let folded = box.closest('details'); folded; folded = folded.parentElement?.closest('details') ?? null) folded.open = true;
    const control = box.matches(FOCUSABLE) ? box : (box.querySelector<HTMLElement>(FOCUSABLE) ?? box);
    if (control === box && !box.matches(FOCUSABLE)) box.tabIndex = -1;
    box.scrollIntoView({ block: 'center' });
    control.focus({ preventScroll: true });
  }, [form]);
}
