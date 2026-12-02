// @vitest-environment jsdom
// "Fix this" from a result opens the edit screen with `?field=<template>`: the form scrolls to that field, opens the folded group
// that holds it and puts the focus in it. A template the form does not have changes nothing (the page opens at the top).
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';
import { showUnit } from './shared-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const openAt = (query: string) => window.history.replaceState(null, '', `/rules/edit${query}`);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  openAt('');
});

const fieldBox = (container: HTMLElement, template: string): HTMLElement => container.querySelector<HTMLElement>(`[data-field="${template}"]`)!;

describe('the profile form opened with ?field=', () => {
  it('focuses a control inside the list the field names', () => {
    serve();
    openAt('?field=price.packs');
    const { container } = showEditor(propsFor(profileOf('Bookmark Card Pack')));
    expect(fieldBox(container, 'price.packs').contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('a section (`price`, a part with no control of its own) lands on the first field inside it', () => {
    serve();
    openAt('?field=price');
    const { container } = showEditor(propsFor(profileOf('Bookmark Card Pack')));
    expect(fieldBox(container, 'price.method').contains(document.activeElement)).toBe(true);
  });

  it('an unknown field, or none, throws nothing and leaves the focus alone', () => {
    serve();
    openAt('?field=no.such.field');
    const { container } = showEditor(propsFor(profileOf('Bookmark Card Pack')));
    expect(document.activeElement).toBe(document.body);
    expect(container.querySelector('form')).not.toBeNull();
    cleanup();
    openAt('');
    showEditor(propsFor(profileOf('Bookmark Card Pack')));
    expect(document.activeElement).toBe(document.body);
  });

  it('a value that looks like a selector is only compared, never run', () => {
    serve();
    openAt(`?field=${encodeURIComponent('"]),body *[x="')}`);
    expect(() => showEditor(propsFor(profileOf('Bookmark Card Pack')))).not.toThrow();
    expect(document.activeElement).toBe(document.body);
  });
});

describe('the shared group form opened with ?field=', () => {
  it('focuses the field of the group', () => {
    openAt('?field=wreath_new_min');
    showUnit('thresholds');
    expect(document.activeElement?.closest('[data-field]')?.getAttribute('data-field')).toBe('wreath_new_min');
  });

  it('opens the folded group that holds the field', () => {
    serve();
    openAt('?field=notes');
    const { container } = showUnit('odoo-columns');
    const details = fieldBox(container, 'notes').closest('details')!;
    expect(details.open).toBe(true);
    expect(fieldBox(container, 'notes').contains(document.activeElement)).toBe(true);
  });
});
