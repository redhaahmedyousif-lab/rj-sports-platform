-- =============================================================
-- الخطوة 9: مالك المنصة
-- إدارة المشرفين (إضافة/سحب) للمالك وحده. المشرفون الآخرون يديرون المحتوى فقط.
-- المالك = أول مشرف (أقدم حساب admin) — لا تُسحب صلاحيته.
-- =============================================================

alter table public.profiles add column if not exists is_owner boolean not null default false;

-- مالك واحد فقط
create unique index if not exists profiles_single_owner on public.profiles (is_owner) where is_owner;

-- تعيين أول مشرف مالكاً (مرة واحدة، إن لم يوجد مالك)
update public.profiles
   set is_owner = true
 where id = (select id from public.profiles where role = 'admin' order by created_at limit 1)
   and not exists (select 1 from public.profiles where is_owner);

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_owner);
$$;

-- القائمة تُظهر المالك (لكل المشرفين)
drop function if exists public.list_admins();
create function public.list_admins()
returns table (id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz, is_owner boolean)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.created_at, u.last_sign_in_at, p.is_owner
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.role = 'admin'
     order by p.is_owner desc, p.created_at;
end;
$$;

-- تغيير الصلاحيات: للمالك فقط، ولا يُسحب المالك
create or replace function public.set_user_role(p_email text, p_role user_role)
returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_id uuid;
begin
  if not public.is_owner() then
    raise exception 'owner_only' using errcode = '42501';
  end if;

  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_id is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if p_role = 'user' and exists (select 1 from public.profiles where id = v_id and is_owner) then
    raise exception 'cannot_demote_owner';
  end if;

  insert into public.profiles (id, role) values (v_id, p_role)
  on conflict (id) do update set role = excluded.role;

  return v_id;
end;
$$;

revoke execute on function public.is_owner() from public, anon;
revoke execute on function public.list_admins() from public, anon;
revoke execute on function public.set_user_role(text, user_role) from public, anon;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.list_admins() to authenticated;
grant execute on function public.set_user_role(text, user_role) to authenticated;
