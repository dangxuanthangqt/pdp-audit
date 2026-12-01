'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { useToast } from '@/components/ui/toast';
import { DemoCard } from './design-system-section';

// Phase 02 preview: the real Drawer and the three toast kinds, opened by real buttons so the probe can capture them open.
// Texts are taken from existing app strings (no new copy).
export function DrawerAndToastDemo() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  return (
    <DemoCard title="Drawer và toast">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Chi tiết
        </Button>
        <Button variant="secondary" onClick={() => toast({ title: 'Đã lưu review', variant: 'success' })}>
          Đã lưu review
        </Button>
        <Button variant="secondary" onClick={() => toast({ title: 'Đã xếp job quét #12: holiday-card-packs', variant: 'info' })}>
          Đã xếp job quét
        </Button>
        <Button variant="secondary" onClick={() => toast({ title: 'Không lưu được', description: 'API 500', variant: 'error' })}>
          Không lưu được
        </Button>
      </div>
      <Drawer open={open} onOpenChange={setOpen} title="Chi tiết check" description="Price">
        <p className="text-sm text-pretty">Peer mode · Assorted Pack · 12-pack · non-license</p>
      </Drawer>
    </DemoCard>
  );
}
