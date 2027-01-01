import { supabase } from '@shared/integrations/supabase/client';
import type { Faq, Point } from '@shared/lib/site';
import type { Two } from '@shared/lib/ready';

export interface Setup {
  taglines: Two[]; abouts: Two[]; services: Two[]; faqs: Faq[];
  institute?: Partial<Record<'name' | 'owner_name' | 'street' | 'city' | 'taluka' | 'district' | 'pincode' | 'phone' | 'email', string>>;
  short_name?: string; courses?: string[]; other_courses?: { name: string; name_mr: string; description: string; description_mr: string }[]; points?: Point[]; hours?: Two | null; ask?: string[];
}
// Asks the AI for website words. It only suggests; the person chooses and saves.
export async function askSetup(body: { text?: string; facts: unknown; only?: 'tagline' | 'about' | 'services' | 'faqs'; wish?: string; current?: string; lang: string }): Promise<{ data?: Setup; problem?: 'ai_limit_setup' | 'ai_not_ready_setup' }> {
  const { data, error } = await supabase.functions.invoke('ai-helper', { body: { action: 'setup', ...body } });
  if (error || !data?.taglines) return { problem: data?.error === 'limit' ? 'ai_limit_setup' : 'ai_not_ready_setup' };
  return { data };
}
