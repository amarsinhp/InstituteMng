import { ReactNode, useId, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react';
import { Input } from '@shared/components/ui/input';
import { cn } from '@shared/lib/utils';

interface Base { label: string; hint?: string; error?: string; className?: string }

function Wrap({ label, hint, error, className, id, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-[15px] font-semibold">{label}</label>
      {children}
      {error ? <p id={`${id}-m`} className="text-sm font-medium text-destructive">{error}</p> : hint && <p id={`${id}-m`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
const box = 'w-full rounded-xl border border-input bg-card px-3.5 text-base text-foreground';

export function TextField({ label, hint, error, className, ...p }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Wrap {...{ label, hint, error, className, id }}><Input id={id} aria-invalid={!!error} aria-describedby={hint || error ? `${id}-m` : undefined} {...p} /></Wrap>;
}
export function AreaField({ label, hint, error, className, ...p }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Wrap {...{ label, hint, error, className, id }}><textarea id={id} rows={3} className={cn(box, 'py-2.5')} {...p} /></Wrap>;
}
export function PickField({ label, hint, error, className, children, ...p }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <Wrap {...{ label, hint, error, className, id }}><select id={id} className={cn(box, 'h-12')} {...p}>{children}</select></Wrap>;
}
export function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-background p-3.5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-[hsl(var(--primary))]" />
      <span><span className="block text-[15px] font-semibold">{label}</span>{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</span>
    </label>
  );
}
// Big buttons in a row, one can be chosen.
export function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: NoInfer<T>) => void; options: { value: NoInfer<T>; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('min-h-[44px] rounded-2xl px-4 text-[15px] font-semibold', value === o.value ? 'bg-foreground text-background' : 'bg-card')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
