-- =============================================================
-- الخطوة 8: إدارة المشرفين من لوحة التحكم
-- دوال security definer (تقرأ auth.users للبحث بالإيميل) مع فحص is_admin() صريح.
-- ضمانات: لا يسحب المشرف صلاحيته بنفسه، ولا يُسحب آخر مشرف.
-- =============================================================

-- قائمة المشرفين مع الإيميل وآخر دخول
create or replace function public.list_admins()
returns table (id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.created_at, u.last_sign_in_at
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.role = 'admin'
     order by p.created_at;
end;
$$;

-- ترقية/سحب صلاحية بالإيميل
create or replace function public.set_user_role(p_email text, p_role user_role)
returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_id uuid;
  v_admins int;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_id is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if p_role = 'user' then
    if v_id = auth.uid() then
      raise exception 'cannot_demote_self';
    end if;
    select count(*) into v_admins from public.profiles where role = 'admin';
    if v_admins <= 1 then
      raise exception 'last_admin';
    end if;
  end if;

  -- الملف يُنشأ تلقائياً عند التسجيل؛ احتياطاً لو كان مفقوداً
  insert into public.profiles (id, role) values (v_id, p_role)
  on conflict (id) do update set role = excluded.role;

  return v_id;
end;
$$;

revoke execute on function public.list_admins() from public, anon;
revoke execute on function public.set_user_role(text, user_role) from public, anon;
grant execute on function public.list_admins() to authenticated;
grant execute on function public.set_user_role(text, user_role) to authenticated;
