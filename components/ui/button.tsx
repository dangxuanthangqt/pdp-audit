import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

// evon:ui-ux button (components/button.md, I1). Project variant names kept, mapped to the skill's forms:
//   default     -> `primary`, Vivid (P17): gradient --primary -> --accent-to, the ONE main action of an area. Gradients do not
//                  transition (P9), so hover is a filter: brightness-90 (110 would drop white text to 4.26:1 at the green end)
//   secondary   -> `outline` / mock .btn-soft: white, mint hairline, forest-green text, hover = mint tint (fill only)
//   ghost       -> `ghost`: in-row secondary action, transparent until hover
//   destructive -> danger (I4): rose 10% fill + rose text + thin rose border, always visible; NOT the FAIL red (M30)
// Mint sương: every button is a full pill (rounded-full). 44px on touch screens, 40px from md (budgets.md). Labels may wrap
// (T15), never overflow.
// Disabled or busy buttons never react to hover (reviewer S1): `not-disabled:not-aria-busy:hover:`. Not `enabled:`, which
// never matches the <a> links that reuse these classes (ExcelDownloadLink, asChild).
// Focus: one neutral ring here (I14, the project needs WCAG AA) instead of the global outline.
const buttonVariants = cva(
  [
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors',
    'max-w-full text-center leading-tight [overflow-wrap:anywhere]',
    'outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:cursor-not-allowed disabled:not-aria-busy:opacity-50 aria-busy:cursor-progress',
    '[&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default: 'bg-primary bg-linear-to-br from-primary to-accent-to text-primary-foreground shadow-primary transition-[filter] not-disabled:not-aria-busy:hover:brightness-90',
        // Green hairline (not the pale mint --border): the button stays visible on the mint page and inside white cards.
        secondary: 'border border-primary/40 bg-surface text-heading shadow-xs not-disabled:not-aria-busy:hover:bg-button-hover',
        // `emphasis`: the key action of an area that is not THE primary action (refresh the catalog, mark all PASS).
        emphasis: 'border border-primary/60 bg-emphasis font-semibold text-heading shadow-xs not-disabled:not-aria-busy:hover:bg-emphasis-hover',
        // `warning`: stops something that is running (Cancel task): amber, so it reads as "careful" and not as delete (rose).
        warning: 'border border-warning-button-border bg-warning-button font-semibold text-warning-button-fg not-disabled:not-aria-busy:hover:bg-warning-button-hover',
        ghost: 'bg-transparent text-muted-foreground not-disabled:not-aria-busy:hover:bg-item-hover not-disabled:not-aria-busy:hover:text-foreground',
        destructive: 'border border-danger/30 bg-danger-bg text-danger not-disabled:not-aria-busy:hover:bg-danger-bg-hover',
      },
      size: {
        default: 'min-h-11 px-4 py-2 md:min-h-10',
        sm: 'min-h-11 px-3 py-1.5 md:min-h-8',
        icon: 'size-11 md:size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner, disables the button and sets aria-busy while an async action runs (behaviour contract kept). */
  loading?: boolean;
}

export function Button({ className, variant, size, asChild = false, loading = false, disabled, children, type, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  // Busy keeps the existing contract (disabled + aria-busy); `disabled:not-aria-busy:opacity-50` keeps it unfaded (button.md).
  return (
    <button type={type ?? 'button'} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
