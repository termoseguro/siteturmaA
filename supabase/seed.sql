-- Dados iniciais. Ajuste as datas do semestre antes de rodar em produção.
insert into public.semesters (code, label, starts_on, ends_on, is_active)
values ('1a', '1º semestre — 2027.1', '2027-02-01', '2027-07-15', true)
on conflict (code) do nothing;

insert into public.practical_groups (semester_id, name, sort_order)
select s.id, g.name, g.sort_order
from public.semesters s
cross join (values ('Grupo 1', 1), ('Grupo 2', 2)) as g(name, sort_order)
where s.code = '1a'
on conflict (semester_id, name) do nothing;

insert into public.poll_topics (key, label, category, cooldown_minutes, default_duration_min, default_alert_votes) values
  ('ar_condicionado', 'Ar-condicionado',          'clima_sala',        120,   20, 20),
  ('microfone',       'Microfone / som',          'clima_sala',         60,   15, 15),
  ('iluminacao',      'Iluminação / projetor',    'clima_sala',         60,   15, 15),
  ('data_prova',      'Data de prova',            'oficial_academica',   0, 1440, null),
  ('revisao',         'Aula de revisão',          'oficial_academica',   0, 1440, null),
  ('uniforme',        'Uniforme / jaleco',        'oficial_academica',   0, 1440, null),
  ('pauta_coord',     'Pauta para a coordenação', 'oficial_academica',   0, 2880, null)
on conflict (key) do nothing;

insert into public.app_settings (key, value) values
  ('bot_enabled',        'true'),
  ('default_quorum_pct', '50'),
  ('birthday_template',  '"🎉 Hoje é aniversário de {nomes}! Parabéns da turma!"')
on conflict (key) do nothing;
