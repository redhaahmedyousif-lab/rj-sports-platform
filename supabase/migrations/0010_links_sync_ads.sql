-- =============================================================
-- الخطوة 10: روابط القنوات والشركاء + بنية المزامنة التلقائية + أماكن الإعلانات
-- كل التغييرات إضافية. لا تُعدَّل صلاحيات المالك/المشرفين (0008/0009).
-- =============================================================

-- ---------- روابط القنوات والشركاء ----------
create table public.site_links (
  id           uuid primary key default gen_random_uuid(),
  platform     text not null check (platform in ('telegram', 'whatsapp', 'x', 'instagram', 'youtube', 'tiktok', 'facebook', 'snapchat', 'website', 'partner')),
  label        text not null,
  description  text,
  url          text not null check (url ~ '^https://'),
  placement    text not null default 'partners' check (placement in ('partners', 'footer', 'header')),
  sort         int  not null default 100 check (sort between 1 and 999),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index site_links_placement_idx on public.site_links (placement, sort) where is_active;

create trigger site_links_touch before update on public.site_links
  for each row execute function public.touch_updated_at();

alter table public.site_links enable row level security;
create policy "public read site links" on public.site_links for select using (is_active);
create policy "admin write site links" on public.site_links for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- المزامنة التلقائية ----------
-- البطولة: معرّفها لدى المزود + تفعيل المزامنة (معطّلة افتراضياً — لا شيء يتغير حتى يفعّلها المشرف)
alter table public.leagues
  add column if not exists sync_provider     text check (sync_provider is null or sync_provider in ('api-football')),
  add column if not exists sync_external_id  text,
  add column if not exists sync_enabled      boolean not null default false,
  add column if not exists sync_create_teams boolean not null default false,
  add column if not exists synced_at         timestamptz;

-- الفريق/المباراة: مرجع المزود «api-football:123»
alter table public.teams add column if not exists external_ref text;
create unique index if not exists teams_external_ref_key on public.teams (external_ref);

alter table public.matches
  add column if not exists external_ref text,
  add column if not exists manual_lock  boolean not null default false,
  add column if not exists synced_at    timestamptz;
create unique index if not exists matches_external_ref_key on public.matches (external_ref);

-- قاعدة الحماية الذكية: أي تعديل من مشرف (جلسة مستخدم) على الحالة/الدقيقة/النتيجة/الموعد
-- يقفل المباراة تلقائياً عن المزامنة. المزامنة تعمل بمفتاح الخادم (auth.uid() = null) فلا تقفل شيئاً.
-- يمكن للمشرف فك القفل صراحةً (تغيير manual_lock نفسه لا يُعاد قفله).
create or replace function public.matches_manual_lock()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and new.manual_lock is not distinct from old.manual_lock
     and (new.status, new.minute, new.home_score, new.away_score, new.kickoff_at)
         is distinct from (old.status, old.minute, old.home_score, old.away_score, old.kickoff_at) then
    new.manual_lock := true;
  end if;
  return new;
end;
$$;

create trigger matches_manual_lock before update on public.matches
  for each row execute function public.matches_manual_lock();

-- احترام التعديلات اليدوية السابقة: كل مباراة عُدّلت بعد إنشائها تُقفل
update public.matches set manual_lock = true where updated_at > created_at + interval '1 minute';

-- سجل عمليات المزامنة (قراءة للمشرفين؛ الكتابة من الخادم بمفتاح service_role فقط)
create table public.sync_runs (
  id           uuid primary key default gen_random_uuid(),
  trigger      text not null check (trigger in ('cron', 'manual')),
  status       text not null default 'running' check (status in ('running', 'ok', 'partial', 'error', 'skipped')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  stats        jsonb not null default '{}'::jsonb,
  error        text
);
create index sync_runs_started_idx on public.sync_runs (started_at desc);

alter table public.sync_runs enable row level security;
create policy "admin read sync runs" on public.sync_runs for select using (public.is_admin());

-- ---------- أماكن الإعلانات ----------
-- لكل مكان: house (بانرات اللوحة) أو adsense (وحدة AdSense) أو off (لا شيء)
create table public.ad_placements (
  slot          text primary key check (slot in ('home-top', 'home-inline', 'home-sidebar', 'match-top', 'match-sidebar', 'news', 'player')),
  mode          text not null default 'house' check (mode in ('house', 'adsense', 'off')),
  adsense_slot  text check (adsense_slot is null or adsense_slot ~ '^[0-9]{6,20}$'),
  updated_at    timestamptz not null default now()
);

insert into public.ad_placements (slot) values
  ('home-top'), ('home-inline'), ('home-sidebar'), ('match-top'), ('match-sidebar'), ('news'), ('player')
on conflict (slot) do nothing;

create trigger ad_placements_touch before update on public.ad_placements
  for each row execute function public.touch_updated_at();

alter table public.ad_placements enable row level security;
create policy "public read ad placements" on public.ad_placements for select using (true);
create policy "admin write ad placements" on public.ad_placements for all
  using (public.is_admin()) with check (public.is_admin());
