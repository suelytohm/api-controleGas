-- Controle de exibição dos revendedores no aplicativo.
-- Por padrão todos aparecem (sem registro aqui = exibir_no_app = true);
-- quem não quiser aparecer tem uma linha com exibir_no_app = false.
create table visibilidade_app (
  cnpj text primary key,
  exibir_no_app boolean not null default true,
  atualizado_em timestamptz not null default now()
);
