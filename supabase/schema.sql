-- Invitación Enzo & Katherine — esquema Supabase
-- Ejecutar en: SQL Editor de tu proyecto Supabase

create extension if not exists "pgcrypto";

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  full_name text not null,
  sort_order int not null default 0
);

create table if not exists public.family_rsvps (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null unique references public.families(id) on delete cascade,
  will_attend boolean not null,
  dietary_notes text,
  submission_count int not null default 0,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.member_rsvps (
  id uuid primary key default gen_random_uuid(),
  family_rsvp_id uuid not null references public.family_rsvps(id) on delete cascade,
  member_id uuid not null references public.family_members(id) on delete cascade,
  attending boolean not null default false,
  sugar_restriction boolean,
  vegetarian boolean,
  unique (family_rsvp_id, member_id)
);

create index if not exists idx_family_members_family
  on public.family_members (family_id, sort_order);

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_rsvps enable row level security;
alter table public.member_rsvps enable row level security;

create policy "familias_lectura_publica"
  on public.families for select to anon using (true);

create policy "miembros_lectura_publica"
  on public.family_members for select to anon using (true);

create or replace function public.get_family_invitation(p_family_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family families%rowtype;
  v_members jsonb;
  v_rsvp jsonb;
begin
  select * into v_family
  from families
  where slug = p_family_slug;

  if v_family.id is null then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', fm.id,
      'full_name', fm.full_name,
      'sort_order', fm.sort_order
    ) order by fm.sort_order, fm.full_name
  ), '[]'::jsonb)
  into v_members
  from family_members fm
  where fm.family_id = v_family.id;

  select jsonb_build_object(
    'will_attend', fr.will_attend,
    'dietary_notes', fr.dietary_notes,
    'submission_count', fr.submission_count,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', mr.member_id,
        'attending', mr.attending,
        'sugar_restriction', mr.sugar_restriction,
        'vegetarian', mr.vegetarian
      ))
      from member_rsvps mr
      where mr.family_rsvp_id = fr.id
    ), '[]'::jsonb)
  )
  into v_rsvp
  from family_rsvps fr
  where fr.family_id = v_family.id;

  return jsonb_build_object(
    'family', jsonb_build_object(
      'id', v_family.id,
      'slug', v_family.slug,
      'name', v_family.name
    ),
    'members', v_members,
    'rsvp', v_rsvp
  );
end;
$$;

create or replace function public.submit_family_rsvp(
  p_family_slug text,
  p_will_attend boolean,
  p_dietary_notes text default null,
  p_members jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family_id uuid;
  v_rsvp_id uuid;
  v_member jsonb;
  v_member_id uuid;
  v_current_count int;
begin
  select id into v_family_id
  from families
  where slug = p_family_slug;

  if v_family_id is null then
    raise exception 'Familia no encontrada';
  end if;

  select submission_count into v_current_count
  from family_rsvps
  where family_id = v_family_id;

  if coalesce(v_current_count, 0) >= 2 then
    raise exception 'submission_limit_reached';
  end if;

  insert into family_rsvps (
    family_id,
    will_attend,
    dietary_notes,
    submission_count,
    updated_at
  ) values (
    v_family_id,
    p_will_attend,
    nullif(trim(p_dietary_notes), ''),
    1,
    now()
  )
  on conflict (family_id) do update set
    will_attend = excluded.will_attend,
    dietary_notes = excluded.dietary_notes,
    submission_count = family_rsvps.submission_count + 1,
    updated_at = now()
  returning id into v_rsvp_id;

  delete from member_rsvps where family_rsvp_id = v_rsvp_id;

  for v_member in select * from jsonb_array_elements(p_members)
  loop
    v_member_id := (v_member->>'member_id')::uuid;

    if not exists (
      select 1 from family_members fm
      where fm.id = v_member_id and fm.family_id = v_family_id
    ) then
      raise exception 'Miembro no pertenece a la familia';
    end if;

    insert into member_rsvps (
      family_rsvp_id,
      member_id,
      attending,
      sugar_restriction,
      vegetarian
    ) values (
      v_rsvp_id,
      v_member_id,
      coalesce((v_member->>'attending')::boolean, false),
      nullif(v_member->>'sugar_restriction', '')::boolean,
      nullif(v_member->>'vegetarian', '')::boolean
    );
  end loop;

  return jsonb_build_object(
    'ok', true,
    'submission_count', (
      select submission_count from family_rsvps where id = v_rsvp_id
    )
  );
end;
$$;

grant execute on function public.get_family_invitation(text) to anon;
grant execute on function public.submit_family_rsvp(text, boolean, text, jsonb) to anon;

-- Datos de ejemplo (elimina o edita según tus familias reales)
insert into public.families (slug, name) values
  ('perez', 'Familia Pérez'),
  ('gonzalez', 'Familia González')
on conflict (slug) do nothing;

insert into public.family_members (family_id, full_name, sort_order)
select f.id, m.full_name, m.sort_order
from public.families f
cross join (
  values
    ('Juan Pérez', 1),
    ('María Pérez', 2),
    ('Pedro Pérez', 3)
) as m(full_name, sort_order)
where f.slug = 'perez'
on conflict do nothing;

insert into public.family_members (family_id, full_name, sort_order)
select f.id, m.full_name, m.sort_order
from public.families f
cross join (
  values
    ('Ana González', 1),
    ('Carlos González', 2)
) as m(full_name, sort_order)
where f.slug = 'gonzalez'
on conflict do nothing;
