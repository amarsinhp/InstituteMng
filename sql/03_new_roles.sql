-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Adds three login types. Run this file ALONE, before 04. Safe to run twice.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'teacher';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'parent';
