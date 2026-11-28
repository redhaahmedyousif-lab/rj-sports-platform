-- =============================================================
-- الخطوة 7: تعدد السيرفرات + بطاقة المباراة بثلاث حالات + الراعي داخل المشغّل
-- (دليل الهوية — 06 و 07). كل التغييرات إضافية.
-- =============================================================

-- ركلات الترجيح: حالة مستقلة (لا يُعرض فيها أي محتوى تجاري)
alter type match_status add value if not exists 'penalties' after 'halftime';

-- بطاقة المنتهية: سطر الملخص + روابط الملخص والإعادة الكاملة
alter table public.matches
  add column if not exists summary         text,
  add column if not exists highlights_url  text,
  add column if not exists replay_url      text;

alter table public.matches
  add constraint matches_highlights_https check (highlights_url is null or highlights_url ~ '^https://'),
  add constraint matches_replay_https check (replay_url is null or replay_url ~ '^https://');

-- ---------- سيرفرات البث ----------
-- كل مباراة يمكن أن تُبث من عدة سيرفرات. المشاهد يرى الجودة وزمن الاستجابة (يُقاس في متصفحه)
-- ولغة التعليق والحالة: stable مستقر · busy مزدحم · down متوقف.
create table public.stream_servers (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references public.matches(id) on delete cascade,
  label         text not null,                                   -- «سيرفر 1 · الرئيسي»
  url           text not null check (url ~ '^https://' or url ~ '^http://(localhost|127\.0\.0\.1)(:|/)'),
  quality       text not null default 'HD' check (quality in ('FHD', 'HD', 'SD')),
  commentary    text,                                            -- «تعليق عربي»
  note          text,                                            -- «مناسب للبيانات المحدودة»
  status        text not null default 'stable' check (status in ('stable', 'busy', 'down')),
  priority      int  not null default 1 check (priority between 1 and 99),
  premium_only  boolean not null default false,                  -- أولوية سيرفرات FHD لمشتركي plus
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index stream_servers_match_idx on public.stream_servers (match_id, priority);

create trigger stream_servers_touch before update on public.stream_servers
  for each row execute function public.touch_updated_at();

alter table public.stream_servers enable row level security;
create policy "public read stream servers" on public.stream_servers for select using (true);
create policy "admin write stream servers" on public.stream_servers for all
  using (public.is_admin()) with check (public.is_admin());

-- حالة السيرفر تصل للمشاهدين لحظياً (تبديل تلقائي عند التوقف)
alter publication supabase_realtime add table public.stream_servers;

-- ---------- الراعي داخل المشغّل ----------
alter table public.banners drop constraint if exists banners_slot_check;
alter table public.banners add constraint banners_slot_check
  check (slot in ('home-top', 'home-inline', 'home-sidebar', 'match-top', 'match-sidebar', 'news', 'player'));
