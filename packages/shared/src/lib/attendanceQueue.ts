import { rpc, AppError } from '@shared/lib/rpc';

// Attendance marked without internet waits here and is sent when the internet is back.
// Only record numbers are kept, no student name. Sending twice is safe: the database keeps one entry.
export interface Mark { id: string; status: string }
interface Item { user: string; batch: string; date: string; rows: Mark[] }
const KEY = 'attendance_waiting';
const EVENT = 'attendance-waiting';

const read = (): Item[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (items: Item[]) => { localStorage.setItem(KEY, JSON.stringify(items)); window.dispatchEvent(new Event(EVENT)); };

export const waitingCount = (user: string) => read().filter((i) => i.user === user).length;
export const waitingFor = (user: string, batch: string, date: string) => read().find((i) => i.user === user && i.batch === batch && i.date === date);
export const onWaitingChange = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };

export async function saveAttendance(user: string, batch: string, date: string, rows: Mark[]): Promise<'saved' | 'waiting'> {
  const others = read().filter((i) => !(i.user === user && i.batch === batch && i.date === date));
  try {
    await rpc('save_attendance', { _batch: batch, _date: date, _rows: rows });
    write(others);
    return 'saved';
  } catch (e) {
    if (!(e instanceof AppError) || !e.offline) throw e;
    write([...others, { user, batch, date, rows }]);
    return 'waiting';
  }
}

let sending = false;
// Returns how many were sent, and the messages of any that the database refused. A refused one stays saved.
export async function sendWaiting(user: string): Promise<{ sent: number; refused: string[] }> {
  if (sending || !navigator.onLine) return { sent: 0, refused: [] };
  sending = true;
  let sent = 0;
  const refused: string[] = [];
  try {
    for (const item of read().filter((i) => i.user === user)) {
      try {
        await rpc('save_attendance', { _batch: item.batch, _date: item.date, _rows: item.rows });
        // Remove only this exact entry: a newer one may have been saved meanwhile.
        write(read().filter((i) => JSON.stringify(i) !== JSON.stringify(item)));
        sent++;
      } catch (e) {
        if (e instanceof AppError && e.offline) break;
        refused.push((e as Error).message);
      }
    }
  } finally { sending = false; }
  return { sent, refused };
}
