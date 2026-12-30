-- Undoes 20261230110000_school_class_meeting.sql. Only once the site no longer reads the column: the Zoom
-- links teachers pasted are lost.

ALTER TABLE public.school_classes DROP COLUMN IF EXISTS meeting;
