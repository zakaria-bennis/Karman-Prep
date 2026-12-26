-- Undoes 20261222205000_admin_activity.sql. Loses the list of what the founder settled; anything
-- marked done on Today that is still inside its window shows there again.
DROP TABLE IF EXISTS public.admin_activity;
