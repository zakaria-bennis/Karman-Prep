-- Undoes 20261230220000_class_day_news.sql. Moved and called-off days stay as they are; only when is forgotten.
alter table public.sessions drop column if exists moved_from;
alter table public.sessions drop column if exists moved_at;
alter table public.sessions drop column if exists called_off_at;
