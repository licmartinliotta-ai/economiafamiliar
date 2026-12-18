-- Comprobantes: bucket privado. Rutas:
--   <hogar>/familiar/<archivo>            -> lo leen y escriben los dos miembros del hogar
--   <hogar>/individual/<usuario>/<archivo> -> solo su dueño (además el archivo va cifrado)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','application/pdf','application/octet-stream'])
on conflict (id) do nothing;

create or replace function private.puede_comprobante(p_nombre text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.aal2()
     and (storage.foldername(p_nombre))[1] = private.mi_hogar()::text
     and (
       (storage.foldername(p_nombre))[2] = 'familiar'
       or ((storage.foldername(p_nombre))[2] = 'individual'
           and (storage.foldername(p_nombre))[3] = auth.uid()::text)
     )
$$;

create policy comprobantes_lectura on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and private.puede_comprobante(name));
create policy comprobantes_alta on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and private.puede_comprobante(name));

-- Telegram: códigos de un solo uso para vincular el chat privado con el perfil (D13).
create table public.vinculos_telegram (
  codigo text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  perfil_id uuid not null references public.perfiles(id) on delete cascade,
  vence_en timestamptz not null default now() + interval '15 minutes',
  usado_en timestamptz,
  creado_en timestamptz not null default now()
);
alter table public.vinculos_telegram enable row level security;
-- Sin políticas: solo se accede por las funciones de abajo y por el bot (service role).

create or replace function public.crear_vinculo_telegram()
returns text language plpgsql security definer set search_path = '' as $$
declare v_codigo text;
begin
  if auth.uid() is null or not private.aal2() then raise exception 'Se requiere sesión con doble factor'; end if;
  delete from public.vinculos_telegram where perfil_id = auth.uid() and usado_en is null;
  insert into public.vinculos_telegram (perfil_id) values (auth.uid()) returning codigo into v_codigo;
  return v_codigo;
end $$;

create or replace function public.desvincular_telegram()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.aal2() then raise exception 'Se requiere sesión con doble factor'; end if;
  update public.perfiles set telegram_chat_id = null where id = auth.uid();
end $$;

revoke all on function public.crear_vinculo_telegram() from public, anon;
revoke all on function public.desvincular_telegram() from public, anon;
grant execute on function public.crear_vinculo_telegram() to authenticated;
grant execute on function public.desvincular_telegram() to authenticated;

-- Clave pública de los miembros del hogar (para que el bot y la web cifren para su dueño).
create or replace function public.claves_publicas_hogar()
returns table (id uuid, clave_publica bytea) language sql stable security definer set search_path = '' as $$
  select p.id, p.clave_publica from public.perfiles p
  where p.hogar_id = private.mi_hogar() and private.aal2()
$$;
revoke all on function public.claves_publicas_hogar() from public, anon;
grant execute on function public.claves_publicas_hogar() to authenticated;

-- Borradores del bot: el gasto nace individual (privado) hasta que su dueño dice "Hogar".
-- Mientras tanto el bot guarda acá los datos en claro para poder pasarlo a familiar; se borran al resolverse.
create table public.pendientes_telegram (
  gasto_id uuid primary key references public.gastos(id),
  perfil_id uuid not null references public.perfiles(id) on delete cascade,
  datos jsonb not null,
  creado_en timestamptz not null default now()
);
alter table public.pendientes_telegram enable row level security;
-- Sin políticas: solo el bot (service role).
