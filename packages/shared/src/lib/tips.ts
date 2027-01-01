import type { Key, Lang } from '@shared/hooks/useLang';
import { rupees, dateText } from '@shared/lib/format';

export interface Tip { kind: 'absent' | 'enquiry' | 'due'; id: string; name: string; mobile: string | null; due?: number; days?: number; course?: string | null; since?: string }
export interface HomeSummary {
  batches: { id: string; name: string; course: string; room: string | null; start: string | null; count: number; marked: boolean }[];
  collected_today: number; new_enquiries: number; follow_ups: number; overdue: number; students: number; tips: Tip[];
}
type T = (key: Key, vars?: Record<string, string | number>) => string;

// Each suggestion shows its reason.
export function tipText(x: Tip, t: T, lang: Lang) {
  if (x.kind === 'absent') return { title: t('tip_absent', { name: x.name }), why: x.due ? t('tip_absent_due', { due: rupees(x.due) }) : t('tip_absent_why') };
  if (x.kind === 'enquiry') return { title: t('tip_enquiry', { name: x.name }), why: t(x.course ? 'tip_enquiry_course' : 'tip_enquiry_why', { days: x.days ?? 1, course: x.course ?? '' }) };
  return { title: t('tip_due', { name: x.name }), why: t('tip_due_why', { due: rupees(x.due), date: dateText(x.since, lang) }) };
}
export function tipMessage(x: Tip, t: T, institute: string) {
  if (x.kind === 'absent') return t('msg_absent_days', { name: x.name, institute });
  if (x.kind === 'enquiry') return t('msg_enquiry', { name: x.name, institute });
  return t('msg_due', { name: x.name, due: rupees(x.due), institute });
}
