import { ReactNode } from 'react';
import { Sheet as Base, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

// Opens from the bottom, inside thumb reach. On a computer it stays narrow and centred.
export function Sheet({ open, onClose, title, text, children }: { open: boolean; onClose: () => void; title: string; text?: string; children: ReactNode }) {
  return (
    <Base open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-xl overflow-y-auto rounded-t-[1.75rem] border-0 bg-card px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-5 md:bottom-6 md:rounded-[1.75rem]">
        <SheetHeader className="mb-4 pr-10 text-left">
          <SheetTitle className="text-xl font-bold">{title}</SheetTitle>
          <SheetDescription className={text ? 'text-[15px]' : 'sr-only'}>{text || title}</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Base>
  );
}
