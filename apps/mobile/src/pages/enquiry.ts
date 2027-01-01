import { mobile10, todayIn } from '@shared/lib/format';
import { db } from '@shared/lib/rpc';

export interface Enquiry {
  id: string; personal_info: Record<string, string>; contact_info: { mobile?: string; address?: { city?: string } }; interested_in: string | null; notes: string | null;
  inquiry_date: string; status: string; next_follow_up_date: string | null; student_id: string | null;
}
export const COLUMNS = 'id,personal_info,contact_info,interested_in,notes,inquiry_date,status,next_follow_up_date,student_id';
export const CLOSED = ['admitted', 'not_interested', 'lost'];
export const nameOf = (e: Enquiry) => [e.personal_info?.first_name, e.personal_info?.last_name].filter(Boolean).join(' ');
export const inDays = (n: number) => { const d = new Date(`${todayIn()}T12:00:00+05:30`); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); };

// Saves the same columns as the enquiry form of the partner portal. The database gives the enquiry number.
export async function addEnquiry(org: string, user: string, f: { name: string; mobile: string; village: string; course: string; note: string; call_on: string }) {
  const [first, ...rest] = f.name.trim().split(/\s+/);
  const { error } = await db.from('inquiries').insert({
    organization_id: org, inquiry_number: '', personal_info: { first_name: first, last_name: rest.join(' ') }, contact_info: { mobile: mobile10(f.mobile), address: { city: f.village.trim() } }, family_info: {},
    source: 'walk_in', interested_in: f.course || null, priority: 'warm', notes: f.note.trim() || null, next_follow_up_date: f.call_on || null, created_by: user, inquiry_date: todayIn(),
  });
  if (error) throw error;
}
// After a call: what the person said, and when to call again.
export async function saveCall(org: string, user: string, e: Enquiry, c: { status: string; note: string; call_on: string }) {
  const { error } = await db.from('inquiry_follow_ups').insert({ inquiry_id: e.id, organization_id: org, follow_up_type: 'call', outcome: c.status, notes: c.note.trim() || null, next_follow_up_date: c.call_on || null, created_by: user });
  if (error) throw error;
  const r = await db.from('inquiries').update({ status: c.status, last_contact_date: new Date().toISOString(), next_follow_up_date: c.call_on || null }).eq('id', e.id).select('id');
  if (r.error || !r.data.length) throw r.error ?? new Error('Not saved');
}
