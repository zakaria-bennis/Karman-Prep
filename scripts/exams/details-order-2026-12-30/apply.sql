-- Sixteen Reading and Writing questions that ask what a text says, suggests or supports move up inside their own
-- module, to their place among its other details questions (easiest first), before its first evidence question, where
-- the real SAT asks them.
--
-- One statement, so all of it or none of it. It refuses, and changes nothing, unless every module is exactly as
-- expected (a fingerprint of its question ids, in order). Only exam_form_items.position changes: no question joins or
-- leaves a module, and no answer, score, rating, sitting or saved result is touched. `form` is the stored number,
-- not the one shown to students. Not a migration: run by hand, after the founder's yes (README.md).
do $$
declare
  m record;
  v_now text;
  p integer;
begin
  perform 1 from public.exam_forms order by form for update;
  for m in
    select * from (values
      (5, 'module1', 13, 8, '908b19597a1050b1c4bd02e11ae852cd', '92e38010121701d69c5913a7082d0da1'),
      (17, 'easier', 14, 10, '128eb1b285448df964341af49d70cb63', 'cad52ffe0e8569e3f00a2e1392f8c593'),
      (19, 'module1', 16, 11, 'cc23d933a0daa50b09c3cf92c3d61608', '7c394c2294d28be34d227c088a86a400'),
      (1, 'easier', 14, 11, 'f75eee4b396f0a213999a9492d513aad', '204cd5da26f9c2c503ff302ed3aff331'),
      (12, 'easier', 13, 9, '337372a417b8b96bbbab4a3402606ac5', '81fda834d79c3771db96a5d5daf8b8fe'),
      (4, 'module1', 12, 9, '4faf420d24d5c14fed0bc0140b8ce31e', '235237543628e8df3ea556c259679c21'),
      (20, 'module1', 13, 10, 'c06a108e65fd6e691f7ca9c000252e1a', '4962eed73f4e89ba97f7d924d9d4420f'),
      (10, 'easier', 13, 9, '921e216782dc3637f5c372c1ae1a7293', '516906127c9d4afde5f186ddbc871673'),
      (10, 'module1', 13, 9, '87fe946f21b48fd26429b57c187f3c6f', '07a68cd207ac09f60f04a5ff8a1a3f44'),
      (2, 'easier', 12, 8, 'e8ad7ea96a71e4d53def178616779b6f', 'ee7cb6d15a9cb10e27a1ab1188df8e11'),
      (2, 'harder', 15, 9, '6c4ca7560b9fd1db0c31e421e7bb0f5a', '5e7f4c4de3a6ef85862ec94e1f3c75cd'),
      (2, 'module1', 14, 11, 'a3507c68c218c79dbbb7fbedc840f74b', '13d8c730315f79e973e93cc88bdc34dd'),
      (6, 'harder', 15, 9, '642e38455f6a456391b80b5087fe1b54', 'c1c3201b319ab7db6e9e24df31679d2c'),
      (18, 'easier', 14, 9, '8fbdd562af434a32e07debc6be60d335', '3d6d1f6239372355c7923bd0e9ed7819'),
      (18, 'harder', 14, 8, '74d67497579a76c2435ba36a778660b3', 'b821f4c31780b3776721c79783cdd894'),
      (99, 'harder', 12, 6, '552c3da31711cff71b06c80a7eb4c1a3', 'ed3f3229e99cfa89f8f3566ebdc04707')
    ) as t(form, module, old_number, new_number, expected, wanted)
  loop
    select md5(string_agg(question_id::text || ':' || case when trial then 't' else 'f' end, ',' order by position))
      into v_now from public.exam_form_items
     where form = m.form and section = 'reading' and module = m.module;
    if v_now is distinct from m.expected then
      raise exception 'form % reading %: not in the expected order%; nothing was changed', m.form, m.module,
        case when v_now = m.wanted then ' (already done)' else '' end;
    end if;
    -- 39 is free: a module has 27 questions, at positions 0 to 26
    update public.exam_form_items set position = 39
     where form = m.form and section = 'reading' and module = m.module and position = m.old_number - 1;
    p := m.old_number - 1;
    while p <> m.new_number - 1 loop
      p := p + sign(m.new_number - m.old_number)::integer;
      update public.exam_form_items set position = p - sign(m.new_number - m.old_number)::integer
       where form = m.form and section = 'reading' and module = m.module and position = p;
    end loop;
    update public.exam_form_items set position = m.new_number - 1
     where form = m.form and section = 'reading' and module = m.module and position = 39;
    select md5(string_agg(question_id::text || ':' || case when trial then 't' else 'f' end, ',' order by position))
      into v_now from public.exam_form_items
     where form = m.form and section = 'reading' and module = m.module;
    if v_now is distinct from m.wanted then
      raise exception 'form % reading %: the new order is not the one wanted; nothing was changed', m.form, m.module;
    end if;
  end loop;
end
$$;
