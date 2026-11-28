/**
 * كتالوج بطولات المزوّدين — بيانات صرفة آمنة للاستخدام في واجهة المتصفح (بدون جلب أو مفاتيح).
 */

/** كل البطولات التي يقبلها المزوّد (من رسالة الخطأ الرسمية) */
export const NINJAS_LEAGUES = [
  "acl", "afcon", "aleague", "aleaguewomen", "allsvenskan", "asiancup", "austrianbundesliga", "belgianproleague",
  "brasileirao", "bundesliga", "bundesliga2", "cafcl", "championship", "clubworldcup", "concacafcc",
  "concacafnationsleague", "copaamerica", "copadelrey", "coppaitalia", "coupedefrance", "csl", "danishsuperliga",
  "dfbpokal", "eflcup", "eliteserien", "epl", "eredivisie", "euro", "euroqualifying", "facup", "friendlies",
  "goldcup", "greeksuperleague", "isl", "j1league", "laliga", "laliga2", "leagueone", "leaguescup", "leaguetwo",
  "libertadores", "ligaf", "ligamx", "ligaprofesional", "ligue1", "ligue2", "mls", "nationsleague", "nsl",
  "premiereligue", "primeiraliga", "rpl", "saudiproleague", "scottishpremiership", "seriea", "serieb",
  "sudamericana", "superlig", "ucl", "uecl", "uel", "uslc", "uslsuperleague", "usopencup", "uwcl", "wcqafrica",
  "wcqasia", "wcqeurope", "wcqnorthamerica", "wcqsouthamerica", "womenseuro", "womensworldcup", "worldcup", "wsl",
] as const;

/** البطولات المهمة لجمهور المنصة (عربية/آسيوية/أفريقية + الكبرى) مع أسمائها العربية */
export const NINJAS_FEATURED: Record<string, string> = {
  saudiproleague: "دوري روشن السعودي",
  acl: "دوري أبطال آسيا للنخبة",
  cafcl: "دوري أبطال أفريقيا",
  asiancup: "كأس آسيا",
  afcon: "كأس أمم أفريقيا",
  wcqasia: "تصفيات كأس العالم — آسيا",
  wcqafrica: "تصفيات كأس العالم — أفريقيا",
  clubworldcup: "كأس العالم للأندية",
  worldcup: "كأس العالم",
  friendlies: "مباريات ودية دولية",
  ucl: "دوري أبطال أوروبا",
  epl: "الدوري الإنجليزي",
  laliga: "الدوري الإسباني",
  seriea: "الدوري الإيطالي",
  bundesliga: "الدوري الألماني",
  ligue1: "الدوري الفرنسي",
};

/** اقتراح ربط تلقائي: رابط البطولة في المنصة (slug) → بطولة المزوّد */
export const NINJAS_SUGGEST: Record<string, string> = {
  "saudi-pro-league": "saudiproleague",
  "afc-champions-league-elite": "acl",
  "caf-champions-league": "cafcl",
  "afc-asian-cup-2027": "asiancup",
  "africa-cup-of-nations-2027": "afcon",
};

export const isNinjasLeague = (id: string) => (NINJAS_LEAGUES as readonly string[]).includes(id);
