-- New organizations receive three calendar months of trial access.
-- Existing subscription rows and their trial end dates are preserved.
ALTER TABLE public.organization_subscriptions
  ALTER COLUMN trial_ends_at SET DEFAULT (now() + interval '3 months');

NOTIFY pgrst, 'reload schema';
