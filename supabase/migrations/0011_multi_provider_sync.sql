-- =============================================================
-- الخطوة 11: مزامنة متعددة المزوّدين (API-Football + API Ninjas)
-- كل التغييرات إضافية: لا تُعدَّل صلاحيات المالك/المشرفين (0008/0009)، ولا سيرفرات البث،
-- ولا المباريات المقفلة يدوياً، ولا تُحذف أي بيانات.
-- =============================================================

-- 1) كل بطولة تُزامَن من مزوّد واحد فقط (لا تعارض): api-football أو api-ninjas
alter table public.leagues drop constraint if exists leagues_sync_provider_check;
alter table public.leagues
  add constraint leagues_sync_provider_check
  check (sync_provider is null or sync_provider in ('api-football', 'api-ninjas'));

-- 2) مزامنة جدول الترتيب اختيارية لكل بطولة (معطّلة افتراضياً — لا تستبدل جدولاً أدخله مشرف)
alter table public.leagues
  add column if not exists sync_standings boolean not null default false;

-- 3) معرّفات إضافية للفريق لدى المزوّدين: الفريق نفسه قد يظهر في دوري (API-Football)
--    وفي بطولة قارية (API Ninjas) — نربط المعرّفين بنفس الفريق بدل تكراره.
--    teams.external_ref يبقى المعرّف الأساسي، وهذا الجدول للمعرّفات الإضافية.
create table if not exists public.team_refs (
  ref         text primary key check (ref ~ '^(api-football|api-ninjas):[A-Za-z0-9_.-]{1,80}$'),
  team_id     uuid not null references public.teams(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists team_refs_team_idx on public.team_refs (team_id);

alter table public.team_refs enable row level security;
create policy "admin read team refs" on public.team_refs for select using (public.is_admin());
create policy "admin write team refs" on public.team_refs for all
  using (public.is_admin()) with check (public.is_admin());
