-- Módulos 13 (Faltômetro) e 14 (Horários e salas).
--
-- 1. Cor da matéria: o delegado escolhe uma cor de uma paleta fixa (tokens do app,
--    ver --subject-* em src/app/globals.css). Nula = o app escolhe pela matéria.
--    Guardamos o NOME do tom, nunca um código de cor, para o tema claro/escuro decidir o tom.
--
-- 2. Faltas são privadas do aluno. A policy "absences: staff read" do init deixava o
--    delegado/admin ler as faltas de todo mundo pelo navegador; o faltômetro promete
--    "só você vê". Removida: agora só o próprio aluno lê e escreve as suas.
--    (Backend com service role continua podendo, para relatórios agregados futuros.)

alter table public.subjects
  add column color text
    check (color in ('violet', 'coral', 'blue', 'green', 'pink', 'amber', 'teal', 'slate'));

comment on column public.subjects.color is
  'Tom da matéria na paleta do app (violet, coral, blue, green, pink, amber, teal, slate). Nulo = automático.';

drop policy if exists "absences: staff read" on public.absences;
