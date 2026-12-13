-- =====================================================================
-- Valores da faculdade para a tela "Câmbio e ponte".
-- A representação cadastra (mensalidade, recuperação, prova final...) e os
-- alunos usam como botões no conversor/calculadora. Só leitura para alunos.
-- =====================================================================

create table public.fee_presets (
  id          uuid primary key default gen_random_uuid(),
  label       text not null check (char_length(label) between 2 and 60),
  amount      numeric(14, 2) not null check (amount > 0 and amount < 1000000000),
  currency    text not null default 'PYG' check (currency in ('BRL', 'PYG', 'USD')),
  note        text check (note is null or char_length(note) <= 200),
  sort_order  integer not null default 0,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index fee_presets_order_idx on public.fee_presets (sort_order, created_at);
create index fee_presets_created_by_idx on public.fee_presets (created_by);
create trigger fee_presets_updated_at before update on public.fee_presets
  for each row execute function public.set_updated_at();

alter table public.fee_presets enable row level security;
create policy "fee_presets: read"  on public.fee_presets for select to authenticated using (public.is_approved());
create policy "fee_presets: staff" on public.fee_presets for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- Neste projeto tabela nova não recebe GRANT automático.
grant select, insert, update, delete on public.fee_presets to authenticated, service_role;

-- Ponto de partida: mensalidade do 2º semestre pela tabela 2026 da UCP (Drive da turma,
-- "TEMAS IMPORTANTES/Mensalidades"). A representação confere e ajusta no admin.
insert into public.fee_presets (label, amount, currency, note, sort_order) values
  ('Mensalidade (2º sem.)', 2290000, 'PYG', 'Tabela UCP 2026, sem desconto', 1),
  ('Mensalidade com desconto (2º sem.)', 2070000, 'PYG', 'Tabela UCP 2026, com desconto', 2);
