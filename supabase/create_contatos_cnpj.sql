-- Contatos (telefone/email) de CNPJs, obtidos de serviços externos de consulta
-- (cnpj.ws e ReceitaWS), usados para enriquecer os revendedores importados da ANP
create table contatos_cnpj (
  id bigint generated always as identity primary key,
  cnpj text not null unique,
  telefone text,
  email text,
  nome_fantasia text,
  fonte text not null check (fonte in ('cnpjws', 'receitaws')),
  status text not null check (status in ('ok', 'nao_encontrado', 'erro')),
  consultado_em timestamptz not null default now()
);