import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@shared/integrations/supabase/client';

// The generated types file does not know the new tables and functions yet.
export const db = supabase as unknown as SupabaseClient;

export class AppError extends Error {
  constructor(message: string, public offline = false) { super(message); }
}

// Runs one database function. `offline: true` sends a GET request, so the saved copy opens without internet.
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}, opts: { offline?: boolean } = {}): Promise<T> {
  const { data, error } = await db.rpc(fn, args, opts.offline ? { get: true } : {});
  if (error) {
    const offline = !navigator.onLine || /fetch|network/i.test(error.message);
    throw new AppError(error.message, offline);
  }
  return data as T;
}
