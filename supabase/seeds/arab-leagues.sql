-- =============================================================
-- كتالوج الدوريات والبطولات العربية والإقليمية — موسم 2026-2027
-- يتطلب 0006_content.sql (أعمدة slug / season / kind).
--
-- لا يكتب فوق أي تعديل يدوي:
--   • البطولة الموجودة بنفس الاسم تُربط بالـ slug فقط إذا كان فارغاً (لا يتغير اسمها ولا أولويتها).
--   • الإدراج بـ on conflict (slug) do nothing.
-- دوري نجوم العراق في ملف مستقل (iraq-stars-league-2026-27.sql) مع فرقه ومبارياته.
--
-- التشغيل: npx supabase db query --remote --file supabase/seeds/arab-leagues.sql
-- =============================================================

with catalog(name, aliases, country, slug, kind, season, priority) as (values
  -- الدوريات
  ('الدوري السعودي للمحترفين',            array['دوري روشن السعودي', 'دوري روشن'],          'السعودية',  'saudi-pro-league',            'league', '2026-2027', 20),
  ('الدوري المصري الممتاز',                array['الدوري المصري'],                           'مصر',       'egyptian-premier-league',     'league', '2026-2027', 30),
  ('دوري أدنوك للمحترفين',                 array['الدوري الإماراتي', 'دوري أدنوك'],          'الإمارات',  'uae-pro-league',              'league', '2026-2027', 40),
  ('دوري نجوم قطر',                        array['الدوري القطري'],                           'قطر',       'qatar-stars-league',          'league', '2026-2027', 50),
  ('البطولة الاحترافية المغربية',          array['الدوري المغربي', 'البطولة برو'],          'المغرب',    'botola-pro',                  'league', '2026-2027', 60),
  ('الرابطة المحترفة الأولى التونسية',     array['الدوري التونسي'],                          'تونس',      'tunisia-ligue-1',             'league', '2026-2027', 70),
  ('الرابطة المحترفة الأولى الجزائرية',    array['الدوري الجزائري'],                         'الجزائر',   'algeria-ligue-1',             'league', '2026-2027', 80),
  ('دوري ناصر بن حمد الممتاز',             array['الدوري البحريني'],                         'البحرين',   'bahrain-premier-league',      'league', '2026-2027', 90),
  ('الدوري الكويتي الممتاز',               array['دوري زين الممتاز'],                        'الكويت',    'kuwait-premier-league',       'league', '2026-2027', 100),
  ('الدوري العماني للمحترفين',             array['الدوري العماني'],                          'عُمان',     'oman-professional-league',    'league', '2026-2027', 110),
  ('دوري المحترفين الأردني',               array['الدوري الأردني'],                          'الأردن',    'jordan-pro-league',           'league', '2026-2027', 120),
  ('الدوري اللبناني',                      array[]::text[],                                  'لبنان',     'lebanon-premier-league',      'league', '2026-2027', 130),
  ('الدوري السوري الممتاز',                array['الدوري السوري'],                           'سوريا',     'syria-premier-league',        'league', '2026-2027', 140),
  ('الدوري الليبي الممتاز',                array['الدوري الليبي'],                           'ليبيا',     'libya-premier-league',        'league', '2026-2027', 150),
  ('الدوري السوداني الممتاز',              array['الدوري السوداني'],                         'السودان',   'sudan-premier-league',        'league', '2026-2027', 160),
  ('دوري المحترفين الفلسطيني',             array['الدوري الفلسطيني'],                        'فلسطين',    'palestine-pro-league',        'league', '2026-2027', 170),
  -- الكؤوس المحلية
  ('كأس العراق',                           array[]::text[],                                  'العراق',    'iraq-fa-cup',                 'cup', '2026-2027', 15),
  ('كأس خادم الحرمين الشريفين',            array['كأس الملك'],                               'السعودية',  'saudi-kings-cup',             'cup', '2026-2027', 25),
  ('كأس مصر',                              array[]::text[],                                  'مصر',       'egypt-cup',                   'cup', '2026-2027', 35),
  ('كأس رئيس الدولة',                      array['كأس رئيس الدولة الإماراتي'],               'الإمارات',  'uae-presidents-cup',          'cup', '2026-2027', 45),
  ('كأس أمير قطر',                         array[]::text[],                                  'قطر',       'qatar-emir-cup',              'cup', '2026-2027', 55),
  -- القارية والإقليمية (أندية)
  ('دوري أبطال آسيا للنخبة',               array['دوري أبطال آسيا'],                         'آسيا',      'afc-champions-league-elite',  'continental', '2026-2027', 5),
  ('دوري أبطال آسيا 2',                    array[]::text[],                                  'آسيا',      'afc-champions-league-two',    'continental', '2026-2027', 6),
  ('دوري أبطال أفريقيا',                   array[]::text[],                                  'أفريقيا',   'caf-champions-league',        'continental', '2026-2027', 7),
  ('كأس الكونفدرالية الأفريقية',           array[]::text[],                                  'أفريقيا',   'caf-confederation-cup',       'continental', '2026-2027', 8),
  ('دوري أبطال الخليج للأندية',            array[]::text[],                                  'الخليج',    'gulf-club-champions-league',  'continental', '2026-2027', 11),
  ('بطولة الأندية العربية',                array['كأس الملك سلمان للأندية'],                 'عربية',     'arab-club-champions-cup',     'continental', '2027', 12),
  -- المنتخبات
  ('كأس آسيا 2027',                        array[]::text[],                                  'آسيا',      'afc-asian-cup-2027',          'international', '2027', 3),
  ('كأس الأمم الأفريقية 2027',             array[]::text[],                                  'أفريقيا',   'africa-cup-of-nations-2027',  'international', '2027', 4)
),
-- 1) ربط البطولات الموجودة (أُضيفت يدوياً) بالـ slug — الحقول الفارغة فقط
linked as (
  update public.leagues l
     set slug   = c.slug,
         kind   = c.kind,
         season = coalesce(l.season, c.season)
    from catalog c
   where l.slug is null
     and (l.name = c.name or l.name = any (c.aliases))
     and not exists (select 1 from public.leagues x where x.slug = c.slug)
  returning c.slug
)
-- 2) إضافة الباقي
insert into public.leagues (name, country, slug, kind, season, priority)
select c.name, c.country, c.slug, c.kind, c.season, c.priority
  from catalog c
 where c.slug not in (select slug from linked)
on conflict (slug) do nothing;
