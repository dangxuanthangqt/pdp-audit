import {
  BookOpen,
  Database,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  CalendarDays,
  GitCompareArrows,
  ListChecks,
  Settings,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

/** Top-level sections; the label is `shell.sections.<key>` (messages/{vi,en}/shell.json). */
export type NavKey = 'dashboard' | 'collections' | 'season' | 'mismatches' | 'sources' | 'imageCheck' | 'rules' | 'reports' | 'settings' | 'howItWorks' | 'guide';
/** A nav section, or a child route's section that has no nav item of its own. */
export type SectionKey = NavKey | 'products';
/** Looks up the label of a section in the UI language (components pass `useTranslations('shell.sections')`). */
export type SectionLabel = (key: SectionKey) => string;

export interface NavItem {
  href: string;
  key: NavKey;
  icon: LucideIcon;
}

// Top-level pages from the blueprint "Màn hình và chỗ nhập input". Collection detail
// (/collections/[handle]) and product detail (/products/[handle]) are child routes, not nav items.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', key: 'dashboard', icon: LayoutDashboard },
  { href: '/collections', key: 'collections', icon: Library },
  { href: '/season', key: 'season', icon: CalendarDays },
  { href: '/mismatches', key: 'mismatches', icon: GitCompareArrows },
  { href: '/sources', key: 'sources', icon: Database },
  { href: '/image-check', key: 'imageCheck', icon: ImageIcon },
  { href: '/rules', key: 'rules', icon: ListChecks },
  { href: '/reports', key: 'reports', icon: FileSpreadsheet },
  { href: '/settings', key: 'settings', icon: Settings },
  { href: '/how-it-works', key: 'howItWorks', icon: Workflow },
  { href: '/guide', key: 'guide', icon: BookOpen },
];

/** Sections of child routes that have no nav item of their own. */
const CHILD_SECTIONS: Record<string, { key: SectionKey; href: string }> = {
  products: { key: 'products', href: '/collections' },
};

export interface Crumb {
  label: string;
  href?: string;
}

export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Breadcrumb trail for a pathname: Dashboard › Collections › <handle>. The last crumb has no href. */
export function breadcrumbsForPath(pathname: string, sectionLabel: SectionLabel): Crumb[] {
  const segments = pathname.split('/').filter(Boolean);
  const home: Crumb = { label: sectionLabel('dashboard'), href: '/' };
  if (segments.length === 0) return [{ label: home.label }];
  const crumbs: Crumb[] = [home];
  const first = `/${segments[0]}`;
  const section = NAV_ITEMS.find((item) => item.href === first) ?? CHILD_SECTIONS[segments[0]!];
  crumbs.push({ label: section ? sectionLabel(section.key) : safeDecode(segments[0]!), href: first });
  let href = first;
  for (const seg of segments.slice(1)) {
    href += `/${seg}`;
    crumbs.push({ label: safeDecode(seg), href });
  }
  const last = crumbs[crumbs.length - 1]!;
  crumbs[crumbs.length - 1] = { label: last.label };
  return crumbs;
}

/** Trail for a detail page that shows the name of the item instead of its handle: Dashboard > section > name. */
export function detailCrumbs(section: { label: string; href: string }, name: string, sectionLabel: SectionLabel): Crumb[] {
  return [{ label: sectionLabel('dashboard'), href: '/' }, section, { label: name }];
}
