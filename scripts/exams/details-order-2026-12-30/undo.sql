-- UNDO of apply.sql: puts the 16 questions back where they were.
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
      (5, 'module1', 10, 13, 'f1c8a75c38eaee2c89c5a955fca4507c', '908b19597a1050b1c4bd02e11ae852cd'),
      (17, 'easier', 10, 14, 'cad52ffe0e8569e3f00a2e1392f8c593', '128eb1b285448df964341af49d70cb63'),
      (19, 'module1', 12, 16, 'eee7693f124462d988ac8ba30c3ac7ee', 'cc23d933a0daa50b09c3cf92c3d61608'),
      (1, 'easier', 11, 14, '204cd5da26f9c2c503ff302ed3aff331', 'f75eee4b396f0a213999a9492d513aad'),
      (12, 'easier', 10, 13, '15688cdf260af4d560dca582b22181c3', '337372a417b8b96bbbab4a3402606ac5'),
      (4, 'module1', 9, 12, '235237543628e8df3ea556c259679c21', '4faf420d24d5c14fed0bc0140b8ce31e'),
      (20, 'module1', 10, 13, '4962eed73f4e89ba97f7d924d9d4420f', 'c06a108e65fd6e691f7ca9c000252e1a'),
      (10, 'easier', 9, 13, '516906127c9d4afde5f186ddbc871673', '921e216782dc3637f5c372c1ae1a7293'),
      (10, 'module1', 9, 13, '07a68cd207ac09f60f04a5ff8a1a3f44', '87fe946f21b48fd26429b57c187f3c6f'),
      (2, 'easier', 9, 12, '45e875ffd78fc8b62cd14a8ebb8833a0', 'e8ad7ea96a71e4d53def178616779b6f'),
      (2, 'harder', 9, 15, '5e7f4c4de3a6ef85862ec94e1f3c75cd', '6c4ca7560b9fd1db0c31e421e7bb0f5a'),
      (2, 'module1', 11, 14, '13d8c730315f79e973e93cc88bdc34dd', 'a3507c68c218c79dbbb7fbedc840f74b'),
      (6, 'harder', 9, 15, 'c1c3201b319ab7db6e9e24df31679d2c', '642e38455f6a456391b80b5087fe1b54'),
      (18, 'easier', 11, 14, '861b4b5cf8195f8e51bb867e8ff39612', '8fbdd562af434a32e07debc6be60d335'),
      (18, 'harder', 8, 14, 'b821f4c31780b3776721c79783cdd894', '74d67497579a76c2435ba36a778660b3'),
      (99, 'harder', 7, 12, '3156bc42362b02008e6f8250658e33da', '552c3da31711cff71b06c80a7eb4c1a3')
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
