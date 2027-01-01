-- Undo 20270102020000_ai_active_students.sql. The AI's daily stop then stays at its lowest, $20.
drop function if exists public.count_active_students();
drop table if exists public.ai_active_students;
