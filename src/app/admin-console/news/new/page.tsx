import Link from "next/link";
import { NewsForm } from "@/components/admin/NewsForm";
import { requireAdmin } from "@/lib/admin/auth";
import { getCatalog } from "@/lib/admin/data";
import { getNewsMatchOptions } from "../match-options";

export const metadata = { title: "خبر جديد" };

export default async function NewNewsPage() {
  const { basePath } = await requireAdmin();
  const [{ leagues }, matches] = await Promise.all([getCatalog(), getNewsMatchOptions()]);
  return (
    <div className="space-y-5">
      <div>
        <Link href={`${basePath}/news`} className="text-xs text-muted hover:text-fg">← الأخبار</Link>
        <h1 className="text-2xl font-extrabold">خبر جديد</h1>
      </div>
      <div className="rounded-card border border-border bg-surface p-5">
        <NewsForm leagues={leagues} matches={matches} />
      </div>
    </div>
  );
}
