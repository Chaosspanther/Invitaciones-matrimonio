-- Invitados reales Enzo & Katherine
-- Ejecutar en Supabase → SQL Editor
-- ATENCIÓN: borra familias y confirmaciones anteriores

alter table public.families
  add column if not exists side text
    check (side in ('novia', 'novio')),
  add column if not exists sort_order int not null default 0;

-- Limpiar datos de prueba / previos
truncate table public.families restart identity cascade;

insert into public.families (slug, name, side, sort_order) values
  ('novia-ponce-manuel', 'Familia Ponce — Manuel', 'novia', 1),
  ('novia-ponce-adriana', 'Familia Ponce — Adriana & Mariano', 'novia', 2),
  ('novia-ponce-leonor', 'Familia Ponce — Leonor', 'novia', 3),
  ('novia-sepulveda', 'Familia Sepúlveda', 'novia', 4),
  ('novia-zamorano', 'Familia Zamorano', 'novia', 5),
  ('novia-andahur', 'Familia Andahur', 'novia', 6),
  ('novia-alveal', 'Familia Alveal', 'novia', 7),
  ('novia-aravena', 'Familia Aravena', 'novia', 8),
  ('novia-riascos', 'Familia Riascos', 'novia', 9),
  ('novio-marcela-patricio', 'Marcela del Rosario & Patricio Torres', 'novio', 10),
  ('novio-jason-erika', 'Jason Torres & Érika González', 'novio', 11),
  ('novio-raul-torres', 'Raúl Torres', 'novio', 12),
  ('novio-cristian-torres', 'Cristian Torres', 'novio', 13),
  ('novio-marcos-torres', 'Familia Torres — Marcos', 'novio', 14),
  ('novio-cinthya-diaz', 'Cinthya Díaz Padilla', 'novio', 15),
  ('novio-mami-rosa', 'Mami Rosa', 'novio', 16),
  ('novio-abuela-sonia', 'Abuelita Sonia Ramírez', 'novio', 17),
  ('novio-manu', 'Manu', 'novio', 18),
  ('novio-seba', 'Seba', 'novio', 19),
  ('novio-esteban', 'Esteban', 'novio', 20),
  ('novio-cristian-diaz', 'Cristian Díaz', 'novio', 21),
  ('novio-rodriguez-ramirez', 'Familia Rodríguez Ramírez', 'novio', 22);

insert into public.family_members (family_id, full_name, sort_order)
select f.id, m.full_name, m.sort_order
from public.families f
join (
  values
    ('novia-ponce-manuel', 'Manuel Ponce', 1),
    ('novia-ponce-manuel', 'Rosa Miriam Ponce Solís', 2),
    ('novia-ponce-adriana', 'Adriana Ponce', 1),
    ('novia-ponce-adriana', 'Mariano Fonseca', 2),
    ('novia-ponce-leonor', 'Leonor Ponce', 1),
    ('novia-ponce-leonor', 'Natalia Nahuelpi', 2),
    ('novia-ponce-leonor', 'Fabián Ibarra', 3),
    ('novia-sepulveda', 'Adriana Ponce Solís', 1),
    ('novia-sepulveda', 'Juan Carlos Sepúlveda', 2),
    ('novia-sepulveda', 'Karina Sepúlveda', 3),
    ('novia-sepulveda', 'Hijos de Karina Sepúlveda', 4),
    ('novia-zamorano', 'Roberto Zamorano (tío)', 1),
    ('novia-zamorano', 'Roberto Zamorano (primo)', 2),
    ('novia-zamorano', 'Cristina Gaete', 3),
    ('novia-andahur', 'Thyara Andahur', 1),
    ('novia-alveal', 'Ángela Alveal', 1),
    ('novia-aravena', 'Estrella Aravena', 1),
    ('novia-riascos', 'Karol Riascos', 1),
    ('novio-marcela-patricio', 'Marcela del Rosario', 1),
    ('novio-marcela-patricio', 'Patricio Torres', 2),
    ('novio-jason-erika', 'Jason Torres', 1),
    ('novio-jason-erika', 'Érika González', 2),
    ('novio-raul-torres', 'Raúl Torres', 1),
    ('novio-raul-torres', 'Eliana Namor', 2),
    ('novio-cristian-torres', 'Cristian Torres', 1),
    ('novio-cristian-torres', 'Angélica Pinilla', 2),
    ('novio-marcos-torres', 'Marcos Torres (tío)', 1),
    ('novio-marcos-torres', 'Cristina Olmos', 2),
    ('novio-marcos-torres', 'Marcos Torres (primo)', 3),
    ('novio-marcos-torres', 'Jocelyn Torres', 4),
    ('novio-cinthya-diaz', 'Cinthya Díaz Padilla', 1),
    ('novio-cinthya-diaz', 'Martín Díaz', 2),
    ('novio-cinthya-diaz', 'Tania Díaz', 3),
    ('novio-mami-rosa', 'Mami Rosa', 1),
    ('novio-abuela-sonia', 'Abuelita Sonia Ramírez', 1),
    ('novio-abuela-sonia', 'Juan Droguett', 2),
    ('novio-manu', 'Manu', 1),
    ('novio-manu', 'Esposa de Manu', 2),
    ('novio-seba', 'Seba', 1),
    ('novio-seba', 'Esposa de Seba', 2),
    ('novio-esteban', 'Esteban', 1),
    ('novio-esteban', 'Esposa de Esteban', 2),
    ('novio-cristian-diaz', 'Cristian Díaz', 1),
    ('novio-cristian-diaz', 'Esposa de Cristian Díaz', 2),
    ('novio-rodriguez-ramirez', 'Tía Clara Rodríguez Ramírez', 1),
    ('novio-rodriguez-ramirez', 'Padrino Dites Rodríguez Ramírez', 2)
) as m(slug, full_name, sort_order)
  on f.slug = m.slug;

create or replace function public.get_admin_rsvp_dashboard(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if p_token is null or trim(p_token) = '' then
    raise exception 'unauthorized';
  end if;

  if not exists (
    select 1
    from public.admin_config
    where dashboard_token = trim(p_token)
  ) then
    raise exception 'unauthorized';
  end if;

  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_families', (select count(*)::int from families),
      'confirmed', (
        select count(*)::int from family_rsvps where will_attend = true
      ),
      'declined', (
        select count(*)::int from family_rsvps where will_attend = false
      ),
      'pending', (
        select count(*)::int
        from families f
        where not exists (
          select 1 from family_rsvps fr where fr.family_id = f.id
        )
      ),
      'attending_members', (
        select count(*)::int
        from member_rsvps mr
        join family_rsvps fr on fr.id = mr.family_rsvp_id
        where mr.attending = true and fr.will_attend = true
      ),
      'novia', (
        select jsonb_build_object(
          'families', count(*)::int,
          'confirmed', count(*) filter (
            where fr.will_attend = true
          )::int,
          'declined', count(*) filter (
            where fr.will_attend = false
          )::int,
          'pending', count(*) filter (
            where fr.id is null
          )::int,
          'attending_members', coalesce((
            select count(*)::int
            from member_rsvps mr
            join family_rsvps fr2 on fr2.id = mr.family_rsvp_id
            join families f2 on f2.id = fr2.family_id
            where f2.side = 'novia'
              and mr.attending = true
              and fr2.will_attend = true
          ), 0)
        )
        from families f
        left join family_rsvps fr on fr.family_id = f.id
        where f.side = 'novia'
      ),
      'novio', (
        select jsonb_build_object(
          'families', count(*)::int,
          'confirmed', count(*) filter (
            where fr.will_attend = true
          )::int,
          'declined', count(*) filter (
            where fr.will_attend = false
          )::int,
          'pending', count(*) filter (
            where fr.id is null
          )::int,
          'attending_members', coalesce((
            select count(*)::int
            from member_rsvps mr
            join family_rsvps fr2 on fr2.id = mr.family_rsvp_id
            join families f2 on f2.id = fr2.family_id
            where f2.side = 'novio'
              and mr.attending = true
              and fr2.will_attend = true
          ), 0)
        )
        from families f
        left join family_rsvps fr on fr.family_id = f.id
        where f.side = 'novio'
      )
    ),
    'families', coalesce((
      select jsonb_agg(family_data order by side_order, family_sort, family_name)
      from (
        select
          f.name as family_name,
          f.sort_order as family_sort,
          case f.side when 'novia' then 1 else 2 end as side_order,
          jsonb_build_object(
            'slug', f.slug,
            'name', f.name,
            'side', f.side,
            'sort_order', f.sort_order,
            'rsvp', case
              when fr.id is null then null
              else jsonb_build_object(
                'will_attend', fr.will_attend,
                'dietary_notes', fr.dietary_notes,
                'submission_count', fr.submission_count,
                'updated_at', fr.updated_at
              )
            end,
            'members', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'full_name', fm.full_name,
                  'attending', coalesce(mr.attending, false),
                  'sugar_restriction', mr.sugar_restriction,
                  'vegetarian', mr.vegetarian
                )
                order by fm.sort_order, fm.full_name
              )
              from family_members fm
              left join member_rsvps mr
                on mr.member_id = fm.id
               and mr.family_rsvp_id = fr.id
              where fm.family_id = f.id
            ), '[]'::jsonb)
          ) as family_data
        from families f
        left join family_rsvps fr on fr.family_id = f.id
      ) sub
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_admin_rsvp_dashboard(text) from public;
grant execute on function public.get_admin_rsvp_dashboard(text) to anon;
