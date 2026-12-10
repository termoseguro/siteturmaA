-- Correção: as tabelas criadas a partir de 2026-12-10 nasceram sem GRANT para os papéis da API
-- (os privilégios padrão do projeto não cobrem mais tabelas novas). Sem isso o RLS nem chega a
-- rodar e o aluno recebe "permission denied". O acesso de verdade continua decidido pelas policies.
grant select, insert, update, delete on table
  public.classifieds, public.classified_reports,
  public.posts, public.post_likes, public.post_comments, public.post_reports,
  public.demand_supports,
  public.funds, public.fund_participants, public.fund_expenses, public.fund_events,
  public.crush_profiles, public.crush_pokes, public.crush_blocks, public.crush_reports
to authenticated, service_role;
-- Contador interno do crush: só os triggers (security definer) mexem.
grant select, insert, update, delete on table public.crush_poke_counts to service_role;
