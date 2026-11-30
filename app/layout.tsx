import type { ReactNode } from 'react';

export const metadata = { title: 'PDP Audit' };

// Stub: phase 07 replaces this with the real shell, theme and design tokens.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
