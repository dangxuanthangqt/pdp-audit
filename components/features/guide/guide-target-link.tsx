import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import type { GuideTarget } from './guide-sections';

/** `<b>` in guide.json: a UI name inside a sentence (button, page, label), shown in the body colour so it stands out. */
export const boldName = (chunks: ReactNode) => <strong className="font-semibold text-foreground">{chunks}</strong>;

// `button`: the next step of the daily workflow (secondary pill, as EmptyState actions, §9.2). `text`: a link inside a
// reference list (labels, problems), underlined like prose links so 12 pills do not break the list; 24px hit area.
const LOOK = {
  button: cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'w-fit'),
  text: 'inline-flex min-h-6 w-fit items-center gap-1 font-medium text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground [&_svg]:size-3.5',
} as const;

/**
 * "Go there" link of a guide item. Its text is the target page's own name in the UI ("Nguồn dữ liệu · Jobs",
 * "Quy tắc › Lịch sử"), so the reader learns the name they will see in the menu.
 */
export async function GuideTargetLink({ to, look = 'button' }: { to: GuideTarget; look?: keyof typeof LOOK }) {
  const sections = await getTranslations('shell.sections');
  const rules = await getTranslations('rules.tabs');
  const label = to.tab ? `${sections(to.section)} › ${rules(to.tab)}` : sections(to.section);
  return <GuideLink href={to.href} label={label} look={look} />;
}

/** The same link with a text of its own (the per-screen guide pages name a guide page or one of its sections). */
export function GuideLink({ href, label, look = 'button' }: { href: string; label: string; look?: keyof typeof LOOK }) {
  return (
    <Link href={href} className={LOOK[look]}>
      {label}
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}
