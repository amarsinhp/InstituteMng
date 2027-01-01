import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Screen } from '@/components/app/Screen';
import { LoginMade } from '@shared/components/app/LoginMade';
import { Sheet } from '@shared/components/app/Sheet';
import { Choice, TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';
import { db, rpc } from '@shared/lib/rpc';

type TeamRole = 'manager' | 'staff' | 'teacher';
interface Member { id: string; name: string | null; role: TeamRole | 'org_admin'; email: string | null }

const Team = () => {
  const { t } = useLang();
  const { user } = useAuth();
  const { me, links } = useInstitute();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', email: '', role: 'staff' as TeamRole });
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ email: string; password: string | null } | null>(null);
  const [reset, setReset] = useState<Member | null>(null);
  const [remove, setRemove] = useState<Member | null>(null);
  const team = useQuery({ queryKey: ['team'], refetchOnMount: 'always', queryFn: () => rpc<Member[]>('team_list') });
  const label = (r: Member['role']) => t(`role_${r}`);

  const add = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('team-member', { body: { ...f, organization_id: me!.org_id } });
    setBusy(false);
    if (error || !data?.ok) { toast.error(data?.error || t('team_not_ready')); return; }
    setOpen(false); setMade({ email: f.email, password: data.password }); setF({ name: '', email: '', role: 'staff' });
    qc.invalidateQueries({ queryKey: ['team'] });
  };
  const newPassword = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('team-member', { body: { action: 'reset', user_id: reset!.id, organization_id: me!.org_id } });
    setBusy(false);
    if (error || !data?.ok) { toast.error(data?.error || t('team_not_ready')); return; }
    setMade({ email: reset!.email ?? '', password: data.password }); setReset(null);
  };
  const takeOff = async () => {
    const { error } = await db.from('user_roles').delete().eq('user_id', remove!.id).eq('organization_id', me!.org_id).eq('role', remove!.role);
    if (error) { toast.error(error.message); return; }
    toast.success(t('access_removed')); setRemove(null); qc.invalidateQueries({ queryKey: ['team'] });
  };

  return (
    <Screen title={t('nav_team')} sub={t('team_sub')} action={<Button onClick={() => setOpen(true)}>{t('add')}</Button>}>
      {team.isLoading ? <Loading /> : team.error ? <Problem error={team.error} retry={team.refetch} /> : !team.data?.length ? <Empty title={t('nothing_found')} /> : <div className="rows">{team.data.map((m) => (
        <article key={m.id + m.role} className="flex flex-wrap items-center gap-x-3 gap-y-2 row-card p-4 lg:px-5">
          <div className="min-w-[14rem] flex-1"><h2 className="truncate text-base font-semibold">{m.name || m.email}</h2><p className="truncate text-sm text-muted-foreground">{label(m.role)}, {m.email}</p></div>
          {m.role !== 'org_admin' && m.id !== user?.id && <div className="flex flex-wrap justify-end gap-1.5"><Button variant="secondary" size="sm" onClick={() => setReset(m)}>{t('make_new_password')}</Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRemove(m)}>{t('remove')}</Button></div>}
        </article>
      ))}</div>}
      {open && <Sheet open onClose={() => setOpen(false)} title={t('add_member')}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) add(); }}>
          <TextField label={t('full_name')} required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField label={t('email')} type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <div className="space-y-1.5 [&_button[aria-checked=false]]:bg-background"><p className="text-[15px] font-semibold">{t('work')}</p><Choice label={t('work')} value={f.role} onChange={(role) => setF({ ...f, role })} options={(['staff', 'teacher', 'manager'] as const).map((r) => ({ value: r, label: label(r) }))} /><p className="text-sm text-muted-foreground">{t(`role_${f.role}_text`)}</p></div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Spin />}{t('make_login')}</Button>
        </form>
      </Sheet>}
      {made && <LoginMade {...made} link={links.portal} onClose={() => setMade(null)} />}
      {reset && <Sheet open onClose={() => setReset(null)} title={t('make_new_password')} text={t('new_password_for', { name: reset.name || reset.email || '' })}><Button size="lg" className="w-full" disabled={busy} onClick={newPassword}>{busy && <Spin />}{t('make_new_password')}</Button></Sheet>}
      {remove && <Sheet open onClose={() => setRemove(null)} title={t('remove_member', { name: remove.name ?? '' })} text={t('remove_member_text')}><Button variant="destructive" size="lg" className="w-full" onClick={takeOff}>{t('remove')}</Button></Sheet>}
    </Screen>
  );
};
export default Team;
