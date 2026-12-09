-- Cadastro: cidade onde mora (fronteira) + interesse em carona para atravessar a ponte.
-- O "bairro" continua existindo, mas sai do cadastro.
alter table public.profiles
  add column city    text check (city in ('ciudad_del_este', 'foz_do_iguacu', 'presidente_franco', 'hernandarias', 'minga_guazu', 'outra')),
  add column carpool boolean not null default false;

create index profiles_city_idx on public.profiles (city);
