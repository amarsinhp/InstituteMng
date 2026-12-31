import { useStudentPhoto } from '@/lib/photo';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

export function StudentPhoto({ url, name, className }: { url: string | null | undefined; name: string; className?: string }) {
  const src = useStudentPhoto(url);
  return src
    ? <img src={src} alt="" loading="lazy" className={cn('h-12 w-12 shrink-0 rounded-full object-cover', className)} />
    : <span aria-hidden className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tile-sky text-base font-bold', className)}>{initials(name)}</span>;
}
