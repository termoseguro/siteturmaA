-- Delegada x admin.
-- Até aqui delegate e admin tinham o mesmo acesso (is_staff). Agora:
--   * is_staff()  = delegado(a) ou admin (continua valendo para quase tudo);
--   * is_admin()  = só o admin máximo.
-- Só o admin pode: trocar o papel de alguém (dar/tirar delegado), mexer no
-- cadastro de outro admin, configurar o robô do WhatsApp (ligar/desligar,
-- grupos vinculados, disparos automáticos, IA ligada) e criar/ativar
-- semestres e grupos práticos.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved' and p.role = 'admin'
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Papel e status: delegado(a) aprova/suspende alunos, mas não troca papel
-- de ninguém nem mexe no cadastro de um admin.
create or replace function public.protect_profile_privileged_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null
     or coalesce(current_setting('app.teacher_signup', true), '') = 'on'
     or public.is_admin() then
    return new;
  end if;

  if not public.is_staff() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by then
      raise exception 'Somente o delegado pode alterar papel ou status';
    end if;
    return new;
  end if;

  -- Delegado(a), sem ser admin.
  if new.role is distinct from old.role then
    raise exception 'Só o admin pode trocar o papel de alguém';
  end if;
  if old.role = 'admin' and old.id <> auth.uid() and (
       new.status is distinct from old.status
       or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by) then
    raise exception 'Só o admin pode mexer no cadastro de outro admin';
  end if;
  return new;
end $$;
revoke execute on function public.protect_profile_privileged_columns() from public, anon, authenticated;

-- Configuração do robô: todos da representação leem, só o admin altera.
drop policy if exists "settings: staff" on public.app_settings;
create policy "settings: staff read" on public.app_settings for select to authenticated using (public.is_staff());
create policy "settings: admin write" on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "wa_groups: staff" on public.whatsapp_groups;
create policy "wa_groups: staff read" on public.whatsapp_groups for select to authenticated using (public.is_staff());
create policy "wa_groups: admin write" on public.whatsapp_groups for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Semestres e grupos práticos: todos leem (políticas existentes), só o admin cria/altera.
drop policy if exists "semesters: staff" on public.semesters;
create policy "semesters: admin write" on public.semesters for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "groups: staff" on public.practical_groups;
create policy "groups: admin write" on public.practical_groups for all to authenticated using (public.is_admin()) with check (public.is_admin());
