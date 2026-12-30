-- Read only. Where each of the 16 modules stands: 'before' (apply.sql can run), 'after' (it has run), or 'other'.
select t.form, t.module, count(*) as questions,
  case md5(string_agg(i.question_id::text || ':' || case when i.trial then 't' else 'f' end, ',' order by i.position))
    when t.before_move then 'before' when t.after_move then 'after' else 'other' end as state
  from (values
    (5, 'module1', '908b19597a1050b1c4bd02e11ae852cd', '92e38010121701d69c5913a7082d0da1'),
    (17, 'easier', '128eb1b285448df964341af49d70cb63', 'cad52ffe0e8569e3f00a2e1392f8c593'),
    (19, 'module1', 'cc23d933a0daa50b09c3cf92c3d61608', '7c394c2294d28be34d227c088a86a400'),
    (1, 'easier', 'f75eee4b396f0a213999a9492d513aad', '204cd5da26f9c2c503ff302ed3aff331'),
    (12, 'easier', '337372a417b8b96bbbab4a3402606ac5', '81fda834d79c3771db96a5d5daf8b8fe'),
    (4, 'module1', '4faf420d24d5c14fed0bc0140b8ce31e', '235237543628e8df3ea556c259679c21'),
    (20, 'module1', 'c06a108e65fd6e691f7ca9c000252e1a', '4962eed73f4e89ba97f7d924d9d4420f'),
    (10, 'easier', '921e216782dc3637f5c372c1ae1a7293', '516906127c9d4afde5f186ddbc871673'),
    (10, 'module1', '87fe946f21b48fd26429b57c187f3c6f', '07a68cd207ac09f60f04a5ff8a1a3f44'),
    (2, 'easier', 'e8ad7ea96a71e4d53def178616779b6f', 'ee7cb6d15a9cb10e27a1ab1188df8e11'),
    (2, 'harder', '6c4ca7560b9fd1db0c31e421e7bb0f5a', '5e7f4c4de3a6ef85862ec94e1f3c75cd'),
    (2, 'module1', 'a3507c68c218c79dbbb7fbedc840f74b', '13d8c730315f79e973e93cc88bdc34dd'),
    (6, 'harder', '642e38455f6a456391b80b5087fe1b54', 'c1c3201b319ab7db6e9e24df31679d2c'),
    (18, 'easier', '8fbdd562af434a32e07debc6be60d335', '3d6d1f6239372355c7923bd0e9ed7819'),
    (18, 'harder', '74d67497579a76c2435ba36a778660b3', 'b821f4c31780b3776721c79783cdd894'),
    (99, 'harder', '552c3da31711cff71b06c80a7eb4c1a3', 'ed3f3229e99cfa89f8f3566ebdc04707')
  ) as t(form, module, before_move, after_move)
  join public.exam_form_items i on i.form = t.form and i.section = 'reading' and i.module = t.module
 group by t.form, t.module, t.before_move, t.after_move
 order by t.form, t.module;
