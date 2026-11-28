/**
 * هياكل التحميل (loading.tsx): تظهر فوراً عند النقر — لا تبدو الصفحة «معلّقة» أثناء جلب البيانات.
 * درجات السطح فقط (بلا ألوان)، والنبض يتوقف مع «تقليل الحركة».
 */
export function Block({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-card bg-surface ${className}`} />;
}

export function PageSkeleton({ variant = "list" }: { variant?: "list" | "grid" | "watch" | "article" | "admin" }) {
  return (
    <div role="status" aria-busy aria-label="جارٍ التحميل" className="space-y-5">
      <span className="sr-only">جارٍ التحميل…</span>
      {variant === "watch" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <Block className="aspect-video w-full" />
            <Block className="h-40" />
            <Block className="h-56" />
          </div>
          <div className="hidden space-y-4 lg:block">
            <Block className="h-64" />
          </div>
        </div>
      )}
      {variant === "article" && (
        <div className="max-w-3xl space-y-4">
          <Block className="h-4 w-32 rounded-badge" />
          <Block className="h-10 w-4/5 rounded-btn" />
          <Block className="aspect-video w-full" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Block key={i} className="h-4 rounded-badge" />
          ))}
        </div>
      )}
      {variant === "grid" && (
        <>
          <Block className="h-9 w-40 rounded-btn" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Block key={i} className="h-44" />
            ))}
          </div>
        </>
      )}
      {variant === "list" && (
        <>
          <Block className="h-28" />
          <Block className="h-10 w-72 rounded-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Block key={i} className="h-44" />
          ))}
        </>
      )}
      {variant === "admin" && (
        <>
          <Block className="h-9 w-48 rounded-btn" />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Block key={i} className="h-24" />
            ))}
          </div>
          <Block className="h-72" />
        </>
      )}
    </div>
  );
}
