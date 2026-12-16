-- Migration: adiciona nome_fantasia a contatos_cnpj (tabela já existente em produção)
-- Rodar manualmente no SQL Editor do Supabase.
alter table contatos_cnpj add column if not exists nome_fantasia text;
