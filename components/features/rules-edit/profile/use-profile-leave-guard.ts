'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { discardDraftOnLeave } from '../review/draft-api-client';

interface Options {
  /** The form holds edits that were not saved. */
  dirty: boolean;
  /** The draft the review step holds (null: none); it is dropped on the server when the person leaves. */
  draftId: number | null;
  /** The change was applied: nothing is stopped and the draft is the History's now. */
  finished: boolean;
}

export interface LeaveGuard {
  /** The link the person pressed and was stopped on (the form shows its question), or null. */
  pendingHref: string | null;
  stay: () => void;
  leave: () => void;
}

/** The click that leaves this page by an inside link, or null (a new tab, a download, another site, a place on this page, a click with a modifier key). */
function insideLink(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!anchor || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Three things when a person leaves the edit page. (a) A click on an inside link with unsaved edits is stopped before the
 * router gets it (the App Router has no way to block a navigation, so the click is caught in the capture phase) and the form
 * asks. (b) Closing or reloading the tab asks the browser. (c) A draft that was not applied is dropped on the server. The
 * Back button is not stopped (that needs a fake entry in the browser history). Once the change is saved nothing is stopped.
 */
export function useProfileLeaveGuard({ dirty, draftId, finished }: Options): LeaveGuard {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const live = useRef({ dirty, draftId, finished });
  const allowed = useRef(false);
  useEffect(() => {
    live.current = { dirty, draftId, finished };
  });

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!live.current.dirty || live.current.finished || allowed.current) return;
      const href = insideLink(event);
      if (href === null) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!live.current.dirty || live.current.finished) return;
      event.preventDefault();
      event.returnValue = '';
    };
    let dropped = false;
    const drop = () => {
      const { draftId: id, finished: done } = live.current;
      if (dropped || id === null || done) return;
      dropped = true;
      discardDraftOnLeave(id);
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', drop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', drop);
      drop();
    };
  }, []);

  const stay = useCallback(() => setPendingHref(null), []);
  const leave = useCallback(() => {
    allowed.current = true;
    if (pendingHref !== null) router.push(pendingHref);
    setPendingHref(null);
  }, [pendingHref, router]);
  return { pendingHref, stay, leave };
}
