-- Revendedores de GLP (gás de cozinha) importados da API pública da ANP
-- https://revendedoresapi.anp.gov.br/v1/glp
create table anp_revendedores_glp (
  id bigint generated always as identity primary key,
  codigo_simp text not null unique,
  autorizacao text,
  data_publicacao date,
  razao_social text not null,
  cnpj text not null,
  endereco text,
  complemento text,
  bairro text,
  cep text,
  uf text not null,
  municipio text not null,
  distribuidora text,
  data_vinculacao date,
  classe text,
  status_sigaf text,
  opera_modalidade_autosservico text,
  modalidade_autosservico text,
  importado_em timestamptz not null default now()
);

create index anp_revendedores_glp_uf_municipio_idx on anp_revendedores_glp (uf, municipio);
create index anp_revendedores_glp_cnpj_idx on anp_revendedores_glp (cnpj);
