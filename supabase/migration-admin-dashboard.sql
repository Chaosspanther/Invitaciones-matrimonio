-- Panel admin RSVP — ejecutar en Supabase SQL Editor
-- IMPORTANTE: cambia el token por uno largo y secreto solo para ti

create table if not exists public.admin_config (
  id smallint primary key default 1 check (id = 1),
  dashboard_token text not null
);

alter table public.admin_config enable row level security;

insert into public.admin_config (dashboard_token)
values ('enzo-kathy-admin-2026-Xk9mP2vL7nQw')
on conflict (id) do update set
  dashboard_token = excluded.dashboard_token;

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
        select count(*)::int
        from family_rsvps
        where will_attend = true
      ),
      'declined', (
        select count(*)::int
        from family_rsvps
        where will_attend = false
      ),
      'pending', (
        select count(*)::int
        from families f
        where not exists (
          select 1
          from family_rsvps fr
          where fr.family_id = f.id
        )
      ),
      'attending_members', (
        select count(*)::int
        from member_rsvps mr
        join family_rsvps fr on fr.id = mr.family_rsvp_id
        where mr.attending = true
          and fr.will_attend = true
      )
    ),
    'families', coalesce((
      select jsonb_agg(family_data order by family_name)
      from (
        select
          f.name as family_name,
          jsonb_build_object(
            'slug', f.slug,
            'name', f.name,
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

revoke all on function public.get_admin_rsvp_dashboard(text)
  from public;

grant execute on function public.get_admin_rsvp_dashboard(text) to anon;
