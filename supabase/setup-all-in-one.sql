-- =============================================================
-- GoalMood plus — إعداد قاعدة البيانات كاملة في خطوة واحدة
-- مولَّد تلقائياً من supabase/migrations/ عبر scripts/bundle-sql.sh — لا تعدّله يدوياً
-- الاستخدام: Supabase → SQL Editor → New query → الصق الملف كاملاً → Run
-- يُشغَّل مرة واحدة فقط على مشروع جديد
-- =============================================================

-- >>>>>>>>>> 0001_init.sql

-- =============================================================
-- GoalMood plus — المخطط الأساسي لقاعدة البيانات
-- شغّل هذا الملف في Supabase → SQL Editor (أو عبر supabase db push)
-- =============================================================

-- ---------- الأنواع ----------
create type match_status as enum (
  'scheduled',  -- لم تبدأ
  'live',       -- جارية
  'halftime',   -- بين الشوطين
  'finished',   -- انتهت
  'postponed',  -- مؤجلة
  'cancelled'   -- ملغاة
);

create type user_role as enum ('user', 'admin');

-- ---------- الدوريات ----------
create table public.leagues (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  country     text,
  logo_url    text,
  priority    int  not null default 100, -- الأقل يظهر أولاً
  created_at  timestamptz not null default now()
);

-- ---------- الفرق ----------
create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  short_name  text,
  logo_url    text,
  country     text,
  created_at  timestamptz not null default now()
);

-- ---------- المباريات ----------
create table public.matches (
  id            uuid primary key default gen_random_uuid(),
  league_id     uuid not null references public.leagues(id) on delete cascade,
  home_team_id  uuid not null references public.teams(id),
  away_team_id  uuid not null references public.teams(id),
  kickoff_at    timestamptz not null,
  status        match_status not null default 'scheduled',
  minute        int,
  home_score    int not null default 0,
  away_score    int not null default 0,
  venue         text,
  round         text,
  stream_url    text,                 -- رابط البث (HLS .m3u8 أو embed)
  is_featured   boolean not null default false,
  stats         jsonb not null default '{}'::jsonb, -- إحصائيات المباراة
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint different_teams check (home_team_id <> away_team_id)
);

create index matches_kickoff_idx on public.matches (kickoff_at);
create index matches_status_idx  on public.matches (status);

-- ---------- الأخبار ----------
create table public.news (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  slug          text not null unique,
  excerpt       text,
  body          text,
  image_url     text,
  published_at  timestamptz default now(),
  created_at    timestamptz not null default now()
);

-- ---------- ملفات المستخدمين ----------
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  full_name      text,
  avatar_url     text,
  role           user_role not null default 'user',
  is_premium     boolean not null default false,
  premium_until  timestamptz,
  created_at     timestamptz not null default now()
);

-- إنشاء profile تلقائياً عند تسجيل مستخدم جديد
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- تحديث updated_at تلقائياً
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger matches_touch before update on public.matches
  for each row execute function public.touch_updated_at();

-- ---------- الصلاحيات (RLS) ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.leagues  enable row level security;
alter table public.teams    enable row level security;
alter table public.matches  enable row level security;
alter table public.news     enable row level security;
alter table public.profiles enable row level security;

-- قراءة عامة للمحتوى
create policy "public read leagues" on public.leagues for select using (true);
create policy "public read teams"   on public.teams   for select using (true);
create policy "public read matches" on public.matches for select using (true);
create policy "public read news"    on public.news    for select using (published_at <= now());

-- الكتابة للمشرفين فقط
create policy "admin write leagues" on public.leagues for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write teams"   on public.teams   for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write matches" on public.matches for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write news"    on public.news    for all using (public.is_admin()) with check (public.is_admin());

-- كل مستخدم يقرأ ملفه فقط (التعديل على is_premium/role يتم من الخادم عبر service role)
create policy "own profile read" on public.profiles for select using (auth.uid() = id or public.is_admin());

-- تفعيل التحديث اللحظي (Realtime) لجدول المباريات
alter publication supabase_realtime add table public.matches;

-- >>>>>>>>>> 0002_match_details.sql

-- =============================================================
-- الخطوة 2: أحداث المباراة + التشكيلات
-- =============================================================

create type match_event_type as enum (
  'goal', 'own_goal', 'penalty_goal', 'penalty_missed',
  'yellow_card', 'second_yellow', 'red_card', 'substitution', 'var'
);

create type team_side as enum ('home', 'away');

create table public.match_events (
  id                uuid primary key default gen_random_uuid(),
  match_id          uuid not null references public.matches(id) on delete cascade,
  minute            int  not null check (minute between 0 and 130),
  extra_minute      int  check (extra_minute between 1 and 30),
  type              match_event_type not null,
  team              team_side not null,
  player            text not null,
  secondary_player  text,   -- صانع الهدف / اللاعب الخارج في التبديل
  detail            text,
  created_at        timestamptz not null default now()
);

create index match_events_match_idx on public.match_events (match_id, minute);

-- التشكيلات: { "home": {formation, coach, starting[], substitutes[]}, "away": {...} }
alter table public.matches add column lineups jsonb;

alter table public.match_events enable row level security;
create policy "public read events" on public.match_events for select using (true);
create policy "admin write events" on public.match_events for all
  using (public.is_admin()) with check (public.is_admin());

alter publication supabase_realtime add table public.match_events;

-- >>>>>>>>>> 0003_subscriptions.sql

-- =============================================================
-- الخطوة 3: الاشتراكات (Paddle Billing)
-- الكتابة على هذه الجداول تتم من الخادم فقط (webhook بمفتاح service_role)
-- =============================================================

alter table public.profiles
  add column paddle_customer_id text unique;

-- اشتراكات Paddle — صف لكل اشتراك (sub_...)
create table public.subscriptions (
  id                    text primary key,              -- Paddle subscription id
  user_id               uuid not null references public.profiles(id) on delete cascade,
  customer_id           text not null,                 -- Paddle customer id (ctm_...)
  status                text not null check (status in ('active', 'trialing', 'past_due', 'paused', 'canceled')),
  price_id              text,
  current_period_start  timestamptz,
  current_period_end    timestamptz,
  cancel_at_period_end  boolean not null default false, -- إلغاء مجدول بنهاية الفترة
  canceled_at           timestamptz,
  last_event_at         timestamptz not null,          -- لتجاهل الأحداث القديمة التي تصل متأخرة
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id);
create index subscriptions_customer_idx on public.subscriptions (customer_id);

create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

-- سجل أحداث Webhook المعالَجة (منع المعالجة المكررة — Paddle قد يرسل الحدث أكثر من مرة)
create table public.paddle_events (
  event_id      text primary key,
  event_type    text not null,
  occurred_at   timestamptz not null,
  processed_at  timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
alter table public.paddle_events enable row level security;

-- المستخدم يرى اشتراكاته فقط؛ لا توجد سياسات كتابة (service_role يتجاوز RLS)
create policy "own subscriptions read" on public.subscriptions
  for select using (auth.uid() = user_id or public.is_admin());

-- لا سياسات على paddle_events: غير مرئية إلا للخادم

-- >>>>>>>>>> 0004_admin.sql

-- =============================================================
-- الخطوة 4: لوحة التحكم
-- إضافة/حذف الأحداث مع تحديث النتيجة في معاملة واحدة (transaction)
-- الدوال تعمل بصلاحيات المستدعي (security invoker) → سياسات RLS تبقى مطبّقة،
-- ومعها فحص صريح is_admin() كطبقة حماية إضافية.
-- =============================================================

create or replace function public.add_match_event(
  p_match_id uuid,
  p_type match_event_type,
  p_team team_side,
  p_minute int,
  p_extra_minute int default null,
  p_player text default null,
  p_secondary_player text default null,
  p_detail text default null
) returns public.match_events
language plpgsql security invoker set search_path = public as $$
declare
  v_event public.match_events;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.match_events (match_id, minute, extra_minute, type, team, player, secondary_player, detail)
  values (p_match_id, p_minute, p_extra_minute, p_type, p_team, coalesce(nullif(trim(p_player), ''), '—'),
          nullif(trim(p_secondary_player), ''), nullif(trim(p_detail), ''))
  returning * into v_event;

  -- الهدف (ومنه العكسي) يُحسب للفريق المحدد في الحدث
  if p_type in ('goal', 'own_goal', 'penalty_goal') then
    update public.matches
       set home_score = home_score + (p_team = 'home')::int,
           away_score = away_score + (p_team = 'away')::int
     where id = p_match_id;
  end if;

  return v_event;
end;
$$;

create or replace function public.delete_match_event(p_event_id uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_event public.match_events;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  delete from public.match_events where id = p_event_id returning * into v_event;
  if v_event.id is null then
    return;
  end if;

  if v_event.type in ('goal', 'own_goal', 'penalty_goal') then
    update public.matches
       set home_score = greatest(0, home_score - (v_event.team = 'home')::int),
           away_score = greatest(0, away_score - (v_event.team = 'away')::int)
     where id = v_event.match_id;
  end if;
end;
$$;

revoke execute on function public.add_match_event from anon;
revoke execute on function public.delete_match_event from anon;

-- قيود سلامة البيانات
alter table public.matches
  add constraint matches_minute_range check (minute is null or minute between 0 and 130),
  add constraint matches_scores_positive check (home_score >= 0 and away_score >= 0);

create index if not exists profiles_premium_idx on public.profiles (is_premium) where is_premium;

-- لوحة التحكم تتحدث لحظياً عند اشتراك/إلغاء مستخدم (القراءة للمشرف فقط عبر RLS)
alter publication supabase_realtime add table public.subscriptions;

-- >>>>>>>>>> 0005_reviews.sql

-- =============================================================
-- تقييمات المستخدمين والتفاعلات
-- القراءة والكتابة تتم من الخادم فقط (service_role) بعد التحقق وتحديد معدل الإرسال،
-- لذلك RLS مفعّل بدون أي سياسات: لا يمكن للمتصفح قراءة الجداول أو الكتابة فيها مباشرة،
-- ولا تُكشف معرّفات المرسلين (reviewer_id / ip_hash) أبداً.
-- =============================================================

create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 40),
  rating       smallint not null check (rating between 1 and 5),
  body         text not null check (char_length(body) between 5 and 600),
  badge        text not null default 'guest' check (badge in ('guest', 'member', 'premium')),
  user_id      uuid references auth.users(id) on delete set null,
  reviewer_id  text not null,          -- معرّف مجهول من كوكي المتصفح
  ip_hash      text,                   -- SHA-256 لعنوان IP (لا يُخزن العنوان نفسه)
  is_hidden    boolean not null default false,
  created_at   timestamptz not null default now()
);

create index reviews_visible_idx on public.reviews (created_at desc, id desc) where not is_hidden;
create index reviews_reviewer_idx on public.reviews (reviewer_id, created_at desc);
create index reviews_ip_idx on public.reviews (ip_hash, created_at desc);

create table public.review_reactions (
  review_id   uuid not null references public.reviews(id) on delete cascade,
  emoji       text not null check (emoji in ('👍', '❤️', '🔥', '😮', '😂')),
  reactor_id  text not null,
  created_at  timestamptz not null default now(),
  primary key (review_id, emoji, reactor_id)
);

alter table public.reviews enable row level security;
alter table public.review_reactions enable row level security;

-- ملخص التقييمات (المخفية مستثناة)
create or replace function public.review_summary()
returns table (total bigint, average numeric, r5 bigint, r4 bigint, r3 bigint, r2 bigint, r1 bigint)
language sql stable set search_path = public as $$
  select count(*),
         coalesce(round(avg(rating)::numeric, 1), 0),
         count(*) filter (where rating = 5),
         count(*) filter (where rating = 4),
         count(*) filter (where rating = 3),
         count(*) filter (where rating = 2),
         count(*) filter (where rating = 1)
  from public.reviews where not is_hidden;
$$;

-- عدد كل تفاعل لكل تقييم + هل تفاعل به الزائر الحالي
create or replace function public.review_reaction_counts(p_review_ids uuid[], p_reactor text)
returns table (review_id uuid, emoji text, total bigint, mine boolean)
language sql stable set search_path = public as $$
  select review_id, emoji, count(*), bool_or(reactor_id = p_reactor)
  from public.review_reactions
  where review_id = any (p_review_ids)
  group by review_id, emoji;
$$;

-- تبديل التفاعل (إضافة أو إزالة) في معاملة واحدة
create or replace function public.toggle_review_reaction(p_review_id uuid, p_emoji text, p_reactor text)
returns boolean
language plpgsql set search_path = public as $$
declare
  v_deleted int;
begin
  if not exists (select 1 from public.reviews where id = p_review_id and not is_hidden) then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  delete from public.review_reactions
   where review_id = p_review_id and emoji = p_emoji and reactor_id = p_reactor;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    insert into public.review_reactions (review_id, emoji, reactor_id) values (p_review_id, p_emoji, p_reactor);
    return true;
  end if;
  return false;
end;
$$;

-- الدوال للخادم فقط
revoke execute on function public.review_summary from public, anon, authenticated;
revoke execute on function public.review_reaction_counts from public, anon, authenticated;
revoke execute on function public.toggle_review_reaction from public, anon, authenticated;
grant execute on function public.review_summary to service_role;
grant execute on function public.review_reaction_counts to service_role;
grant execute on function public.toggle_review_reaction to service_role;
