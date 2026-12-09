-- Endurecimento apontado pelo Security Advisor do Supabase.

-- 1. search_path fixo nas funções de trigger simples
alter function public.set_updated_at()     set search_path = '';
alter function public.bump_ics_sequence()  set search_path = '';

-- 2. Ninguém sem login executa funções SECURITY DEFINER
revoke execute on function public.is_staff()                             from public, anon;
revoke execute on function public.is_approved()                          from public, anon;
revoke execute on function public.active_semester_id()                   from public, anon;
revoke execute on function public.get_directory(uuid)                    from public, anon;
revoke execute on function public.get_decisions(uuid)                    from public, anon;
revoke execute on function public.handle_new_user()                      from public, anon, authenticated;
revoke execute on function public.protect_profile_privileged_columns()   from public, anon, authenticated;
revoke execute on function public.feedback_rate_limit()                  from public, anon, authenticated;

-- 3. O que o aluno logado precisa (as policies de RLS chamam is_staff/is_approved)
grant execute on function public.is_staff()            to authenticated;
grant execute on function public.is_approved()         to authenticated;
grant execute on function public.active_semester_id()  to authenticated;
grant execute on function public.get_directory(uuid)   to authenticated;
grant execute on function public.get_decisions(uuid)   to authenticated;
