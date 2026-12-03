import type { ReactNode } from 'react';

/** `<b>` in a message: the name of a button, page or label inside a sentence, in the body colour so it stands out. Pass as `{ b: richBold }`. */
export const richBold = (chunks: ReactNode) => <strong className="font-semibold text-foreground">{chunks}</strong>;
