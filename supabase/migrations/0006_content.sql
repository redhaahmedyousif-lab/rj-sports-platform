-- =============================================================
-- الخطوة 6: إدارة المحتوى
--   • البطولات: slug / الموسم / النوع / مفعّلة
--   • الفرق: البطولة الأساسية (لتصفية الفرق في لوحة التحكم)
--   • الأخبار: ربط بالبطولة/المباراة + مسودات + تثبيت
--   • جدول الترتيب: يدوي (standings) + محسوب تلقائياً من النتائج (computed_standings)
--   • البانرات الإعلانية
-- كل التغييرات إضافية (لا تحذف بيانات موجودة).
-- =============================================================

-- ---------- البطولات ----------
alter table public.leagues
  add column if not exists slug      text,
  add column if not exists season    text,
  add column if not exists kind      text not null default 'league',
  add column if not exists is_active boolean not null default true;

alter table public.leagues
  add constraint leagues_slug_format check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add constraint leagues_kind_check check (kind in ('league', 'cup', 'continental', 'international'));
create unique index if not exists leagues_slug_key on public.leagues (slug);

-- ---------- الفرق ----------
alter table public.teams
  add column if not exists league_id uuid references public.leagues(id) on delete set null;
create index if not exists teams_league_idx on public.teams (league_id);

-- فهارس لتصفية المباريات حسب البطولة (صفحة البطولة + لوحة التحكم)
create index if not exists matches_league_kickoff_idx on public.matches (league_id, kickoff_at);
create index if not exists matches_home_team_idx on public.matches (home_team_id);
create index if not exists matches_away_team_idx on public.matches (away_team_id);

-- ---------- الأخبار ----------
alter table public.news
  add column if not exists league_id    uuid references public.leagues(id) on delete set null,
  add column if not exists match_id     uuid references public.matches(id) on delete set null,
  add column if not exists author_name  text,
  add column if not exists is_published boolean not null default true,
  add column if not exists is_pinned    boolean not null default false,
  add column if not exists updated_at   timestamptz not null default now();

create index if not exists news_published_idx on public.news (published_at desc) where is_published;
create index if not exists news_league_idx on public.news (league_id, published_at desc);

create trigger news_touch before update on public.news
  for each row execute function public.touch_updated_at();

-- القراءة العامة للأخبار المنشورة فقط (المسودات للمشرف عبر "admin write news")
drop policy if exists "public read news" on public.news;
create policy "public read news" on public.news for select
  using (is_published and published_at <= now());

-- ---------- جدول الترتيب اليدوي ----------
-- يُستخدم عندما لا تكون كل مباريات الموسم مسجّلة في المنصة (الحالة الغالبة منتصف الموسم).
create table public.standings (
  league_id      uuid not null references public.leagues(id) on delete cascade,
  team_id        uuid not null references public.teams(id) on delete cascade,
  position       int  not null check (position between 1 and 99),
  played         int  not null default 0 check (played >= 0),
  won            int  not null default 0 check (won >= 0),
  drawn          int  not null default 0 check (drawn >= 0),
  lost           int  not null default 0 check (lost >= 0),
  goals_for      int  not null default 0 check (goals_for >= 0),
  goals_against  int  not null default 0 check (goals_against >= 0),
  points         int  not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (league_id, team_id)
);

create trigger standings_touch before update on public.standings
  for each row execute function public.touch_updated_at();

alter table public.standings enable row level security;
create policy "public read standings" on public.standings for select using (true);
create policy "admin write standings" on public.standings for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- الترتيب المحسوب من المباريات المنتهية ----------
create or replace view public.computed_standings
with (security_invoker = true) as
with results as (
  select league_id, home_team_id as team_id, home_score as gf, away_score as ga
    from public.matches where status = 'finished'
  union all
  select league_id, away_team_id, away_score, home_score
    from public.matches where status = 'finished'
)
select
  league_id,
  team_id,
  count(*)::int                              as played,
  count(*) filter (where gf > ga)::int       as won,
  count(*) filter (where gf = ga)::int       as drawn,
  count(*) filter (where gf < ga)::int       as lost,
  coalesce(sum(gf), 0)::int                  as goals_for,
  coalesce(sum(ga), 0)::int                  as goals_against,
  (3 * count(*) filter (where gf > ga) + count(*) filter (where gf = ga))::int as points
from results
group by league_id, team_id;

grant select on public.computed_standings to anon, authenticated;

-- ---------- البانرات الإعلانية ----------
create table public.banners (
  id          uuid primary key default gen_random_uuid(),
  slot        text not null check (slot in ('home-top', 'home-inline', 'home-sidebar', 'match-top', 'match-sidebar', 'news')),
  title       text not null,
  image_url   text not null check (image_url ~ '^https://'),
  link_url    text check (link_url is null or link_url ~ '^https://'),
  priority    int  not null default 100,
  is_active   boolean not null default true,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint banners_dates check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index banners_slot_idx on public.banners (slot, priority) where is_active;

create trigger banners_touch before update on public.banners
  for each row execute function public.touch_updated_at();

alter table public.banners enable row level security;
create policy "public read banners" on public.banners for select
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "admin write banners" on public.banners for all
  using (public.is_admin()) with check (public.is_admin());
