interface HeroBannerProps {
  title: string;
  subtitle: string;
}

export function HeroBanner({ title, subtitle }: HeroBannerProps) {
  return (
    <section className="rounded-xl border border-[#dce6f5] bg-gradient-to-r from-[#f8fbff] to-[#eef4ff] px-7 py-6 flex items-center justify-between gap-6">
      <div>
        <p className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#2557b8]">
          STUDENT PERFORMANCE
        </p>
        <h1 className="text-[28px] font-bold text-[#0f2342] tracking-tight leading-tight mt-1">
          {title}
        </h1>
        <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
      </div>
      <div
        aria-hidden="true"
        className="w-14 h-14 rounded-xl bg-[#dce9fe] text-[#1e4fb1] font-bold text-lg flex items-center justify-center shrink-0 select-none"
      >
        SM
      </div>
    </section>
  );
}
