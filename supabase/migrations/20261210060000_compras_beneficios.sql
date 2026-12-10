-- =====================================================================
-- Compras coletivas (board_posts kind = 'compra_coletiva') e clube de benefícios.
-- O portal só organiza: não recebe nem guarda pagamento.
-- =====================================================================
alter table public.board_posts
  add column options      text[] not null default '{}' check (cardinality(options) <= 20),
  add column pickup_info  text check (pickup_info is null or char_length(pickup_info) <= 300),
  add column payment_info text check (payment_info is null or char_length(payment_info) <= 300),
  add column photo_path   text;
alter table public.board_posts add constraint board_title_len check (char_length(title) between 3 and 100);
alter table public.board_posts add constraint board_description_len check (description is null or char_length(description) <= 2000);

alter table public.board_interests
  add column option text check (option is null or char_length(option) <= 40);
alter table public.board_interests add constraint board_interests_quantity_max check (quantity <= 50);
alter table public.board_interests add constraint board_interests_note_len check (note is null or char_length(note) <= 200);

-- Só entra (ou muda o pedido) em lote aberto e dentro do prazo.
create or replace function public.board_interests_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  if not exists (
    select 1 from public.board_posts p
    where p.id = new.post_id and p.status = 'open' and (p.deadline is null or p.deadline > now())
  ) then
    raise exception 'Lote encerrado';
  end if;
  return new;
end $$;
create trigger board_interests_guard before insert or update on public.board_interests
  for each row execute function public.board_interests_guard();
revoke execute on function public.board_interests_guard() from public, anon, authenticated;

alter table public.partners
  add column how_to_use text check (how_to_use is null or char_length(how_to_use) <= 500),
  add column sort_order smallint not null default 0;

-- Fotos dos lotes: mesmo esquema dos outros buckets (pasta do aluno, aprovados leem).
insert into storage.buckets (id, name, public) values ('board', 'board', false) on conflict (id) do nothing;
create policy "board: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'board' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "board: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'board' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy "board: approved read" on storage.objects for select to authenticated
  using (bucket_id = 'board' and public.is_approved());
-- Logos de parceiros: bucket público 'partners' já existe; faltava a equipe poder trocar/apagar.
create policy "partners: staff update" on storage.objects for update to authenticated
  using (bucket_id = 'partners' and public.is_staff());
create policy "partners: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'partners' and public.is_staff());
