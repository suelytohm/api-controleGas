create table distribuidoras (
  id bigint generated always as identity primary key,
  nome text not null,
  cnpj text not null,
  cidade text not null,
  estado text not null,
  whatsapp text not null,
  whatsapp_link text not null,
  created_at timestamptz not null default now()
);
