import { ReactNode } from 'react';
export const Page = ({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) => (
  <main className="mx-auto max-w-5xl space-y-2.5 p-3.5 pb-12 lg:px-8 lg:pt-8">
    <header className="flex items-center gap-3 pb-2"><div className="min-w-0 flex-1"><h1 className="text-2xl font-bold leading-tight">{title}</h1>{sub && <p className="text-[15px] text-muted-foreground">{sub}</p>}</div>{action}</header>
    {children}
  </main>
);
