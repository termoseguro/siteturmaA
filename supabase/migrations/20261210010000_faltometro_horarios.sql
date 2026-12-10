-- Módulos 13 (Faltômetro) e 14 (Horários e salas).
--
-- 1. Cor da matéria: o delegado escolhe uma cor de uma paleta fixa (tokens do app,
--    ver --subject-* em src/app/globals.css). Nula = o app escolhe pela matéria.
--    Guardamos o NOME do tom, nunca um código de cor, para o tema claro/escuro decidir o tom.
--
-- 2. Faltas: o delegado/admin mantém a leitura (policy "absences: staff read" do init).

alter table public.subjects
  add column color text
    check (color in ('violet', 'coral', 'blue', 'green', 'pink', 'amber', 'teal', 'slate'));

comment on column public.subjects.color is
  'Tom da matéria na paleta do app (violet, coral, blue, green, pink, amber, teal, slate). Nulo = automático.';

-- Decisão (Rafael, 2026-12-10): delegado/admin mantêm leitura das faltas ("absences: staff read").
