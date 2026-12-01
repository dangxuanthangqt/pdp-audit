import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/**
 * "Open a collection by URL or handle", in the shell's top bar on every page (DESIGN.md: a rounded search-style bar).
 * Still a plain GET form to /open, which redirects, so it works before any script loads; `required` is the only check.
 * The pill is the input frame: the Input primitive sits borderless inside it, the frame takes the focus ring.
 */
export function OpenCollectionBar() {
  return (
    <form action="/open" method="get" role="search" aria-label="Mở collection theo URL hoặc handle" className="flex w-full flex-col gap-1 sm:w-[26rem]">
      <label htmlFor="open-ref" className="px-4 text-xs font-medium text-muted-foreground">
        Mở collection theo URL hoặc handle
      </label>
      <div className="flex min-h-13 items-center gap-2 rounded-full border border-border-control bg-surface py-1 pr-1 pl-4 transition-colors focus-within:border-focus focus-within:ring-2 focus-within:ring-focus md:min-h-10 md:py-0">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <Input
          id="open-ref"
          name="ref"
          required
          placeholder="https://www.lovepop.com/collections/… hoặc handle"
          autoComplete="off"
          className="h-auto min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 focus:ring-0"
        />
        <Button type="submit" variant="secondary" size="sm" className="md:min-h-8">
          Mở
        </Button>
      </div>
    </form>
  );
}
