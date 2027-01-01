import { ReactNode } from 'react';
import { Sheet as Base, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@shared/components/ui/sheet';
import { cn } from '@shared/lib/utils';

// Phone: opens from the bottom, inside thumb reach. Laptop: a full-height panel at the right, so the list stays in view.
export function Sheet({ open, onClose, title, text, size, children }: { open: boolean; onClose: () => void; title: string; text?: string; size?: 'big'; children: ReactNode }) {
  return (
    <Base open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className={cn('mx-auto max-h-[92dvh] max-w-xl overflow-y-auto rounded-t-[1.75rem] border-0 bg-card px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-5 md:bottom-6 md:rounded-[1.75rem]',
        'lg:inset-y-3 lg:left-auto lg:right-3 lg:mx-0 lg:max-h-none lg:max-w-none lg:p-7 lg:data-[state=closed]:slide-out-to-right lg:data-[state=open]:slide-in-from-right lg:data-[state=closed]:[--tw-exit-translate-y:0] lg:data-[state=open]:[--tw-enter-translate-y:0]', size === 'big' ? 'lg:w-[56rem]' : 'lg:w-[30rem]')}>
        <SheetHeader className="mb-4 pr-10 text-left">
          <SheetTitle className="text-xl font-bold">{title}</SheetTitle>
          <SheetDescription className={text ? 'text-[15px]' : 'sr-only'}>{text || title}</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Base>
  );
}
