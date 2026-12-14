-- =====================================================================
-- Remove o antigo banco de "Materiais" (trocado por Matéria das provas em 20261214100000).
-- A tabela estava vazia quando a troca foi feita (conferido em 2026-12-14).
-- Aplicar SÓ depois do deploy do código novo (o código antigo ainda lê public.materials).
-- O bucket 'materials' fica (vazio); apagar bucket pelo SQL não é permitido no Supabase.
-- =====================================================================

drop policy if exists "materials: owner write"           on storage.objects;
drop policy if exists "materials: owner or staff delete" on storage.objects;
drop policy if exists "materials: read"                  on storage.objects;

drop table if exists public.materials;
drop function if exists public.materials_upload_guard();
