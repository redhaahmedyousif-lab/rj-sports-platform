#!/usr/bin/env bash
# يجمع كل ملفات قاعدة البيانات في ملف واحد يُلصق مرة واحدة في Supabase → SQL Editor
# الاستخدام: bash scripts/bundle-sql.sh   (يُعاد توليده بعد أي migration جديد)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=supabase/setup-all-in-one.sql
{
  echo "-- ============================================================="
  echo "-- GoalMood plus — إعداد قاعدة البيانات كاملة في خطوة واحدة"
  echo "-- مولَّد تلقائياً من supabase/migrations/ عبر scripts/bundle-sql.sh — لا تعدّله يدوياً"
  echo "-- الاستخدام: Supabase → SQL Editor → New query → الصق الملف كاملاً → Run"
  echo "-- يُشغَّل مرة واحدة فقط على مشروع جديد"
  echo "-- ============================================================="
  for f in supabase/migrations/*.sql; do
    echo; echo "-- >>>>>>>>>> $(basename "$f")"; echo
    cat "$f"
  done
} > "$OUT"
echo "تم: $OUT"
