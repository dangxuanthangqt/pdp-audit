import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** "Open a collection by URL or handle": a plain GET form to /open, which redirects, so it works before any script loads. */
export function OpenCollectionForm() {
  return (
    <form action="/open" method="get" role="search" aria-label="Mở collection theo URL hoặc handle" className="flex flex-wrap items-end gap-2">
      <div className="flex min-w-64 flex-1 flex-col gap-1 sm:max-w-md">
        <label htmlFor="open-ref" className="text-xs font-semibold text-foreground">
          Mở collection theo URL hoặc handle
        </label>
        <Input id="open-ref" name="ref" required placeholder="https://www.lovepop.com/collections/… hoặc handle" autoComplete="off" />
      </div>
      <Button type="submit" variant="secondary">
        <Search aria-hidden="true" />
        Mở
      </Button>
    </form>
  );
}
