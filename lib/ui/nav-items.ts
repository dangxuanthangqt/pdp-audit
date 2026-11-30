import {
  Database,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  CalendarDays,
  GitCompareArrows,
  ListChecks,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

// Top-level pages from the blueprint "Màn hình và chỗ nhập input". Collection detail
// (/collections/[handle]) and product detail (/products/[handle]) are child routes, not nav items.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/collections', label: 'Collections', icon: Library },
  { href: '/season', label: 'Season', icon: CalendarDays },
  { href: '/mismatches', label: 'Sản phẩm lệch nguồn', icon: GitCompareArrows },
  { href: '/sources', label: 'Nguồn dữ liệu · Jobs', icon: Database },
  { href: '/image-check', label: 'Kiểm tra ảnh', icon: ImageIcon },
  { href: '/rules', label: 'Quy tắc', icon: ListChecks },
  { href: '/reports', label: 'Báo cáo', icon: FileSpreadsheet },
  { href: '/settings', label: 'Cài đặt', icon: Settings },
];

/** Section labels for child routes that have no nav item of their own. */
const CHILD_SECTIONS: Record<string, { label: string; href: string }> = {
  products: { label: 'Sản phẩm', href: '/collections' },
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
export function breadcrumbsForPath(pathname: string): Crumb[] {
  const segments = pathname.split('/').filter(Boolean);
  const home: Crumb = { label: NAV_ITEMS[0]!.label, href: '/' };
  if (segments.length === 0) return [{ label: home.label }];
  const crumbs: Crumb[] = [home];
  const first = `/${segments[0]}`;
  const section = NAV_ITEMS.find((item) => item.href === first) ?? CHILD_SECTIONS[segments[0]!];
  crumbs.push({ label: section?.label ?? safeDecode(segments[0]!), href: first });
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
export function detailCrumbs(section: { label: string; href: string }, name: string): Crumb[] {
  return [{ label: NAV_ITEMS[0]!.label, href: '/' }, section, { label: name }];
}
