// Literal strings so Tailwind's scanner picks them up (computed/concatenated
// class names wouldn't be detected as used).
const ACCENTS = {
  indigo: {
    glow: "from-indigo-500/40 via-indigo-400/10 to-transparent",
    ring: "group-hover:border-indigo-400/50",
    chip: "border-indigo-400/30 bg-indigo-500/15 text-indigo-200",
    art: "from-indigo-950 via-slate-900 to-neutral-950",
    orb: "bg-indigo-500/40",
    line: "from-transparent via-indigo-400/70 to-transparent",
  },
  amber: {
    glow: "from-amber-500/40 via-amber-400/10 to-transparent",
    ring: "group-hover:border-amber-400/50",
    chip: "border-amber-400/30 bg-amber-500/15 text-amber-200",
    art: "from-amber-950 via-stone-900 to-neutral-950",
    orb: "bg-amber-500/40",
    line: "from-transparent via-amber-400/70 to-transparent",
  },
  rose: {
    glow: "from-rose-500/40 via-rose-400/10 to-transparent",
    ring: "group-hover:border-rose-400/50",
    chip: "border-rose-400/30 bg-rose-500/15 text-rose-200",
    art: "from-rose-950 via-slate-900 to-neutral-950",
    orb: "bg-rose-500/40",
    line: "from-transparent via-rose-400/70 to-transparent",
  },
};

export default function GuildPoster({
  title,
  description,
  eyebrow,
  icon: Icon,
  accent = "indigo",
  scene,
  badge,
  children,
}) {
  const colors = ACCENTS[accent];

  return (
    <div className="group relative transition-transform duration-500 ease-out hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* accent halo behind the tile */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-b ${colors.glow} opacity-40 blur-2xl transition-opacity duration-500 group-hover:opacity-90`}
      />

      <div
        className={`relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] shadow-2xl shadow-black/50 backdrop-blur-md transition-colors duration-500 ${colors.ring}`}
      >
        {/* light sheen that sweeps on hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full motion-reduce:hidden"
        />

        {/* illustration */}
        <div className={`relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br ${colors.art}`}>
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:18px_18px]"
          />
          <div
            aria-hidden="true"
            className={`absolute -left-10 -top-16 h-48 w-48 rounded-full ${colors.orb} blur-3xl transition-transform duration-700 group-hover:translate-x-6 group-hover:translate-y-4`}
          />
          <div
            aria-hidden="true"
            className={`absolute -bottom-20 -right-10 h-56 w-56 rounded-full ${colors.orb} blur-3xl transition-transform duration-700 group-hover:-translate-x-6 group-hover:-translate-y-4`}
          />
          <div className="absolute inset-0">{scene}</div>
          {badge && <div className="absolute right-3 top-3 z-30">{badge}</div>}
          {/* fade into the text block */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-neutral-950/90 to-transparent"
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-6 bottom-0 h-px bg-gradient-to-r ${colors.line}`}
          />
        </div>

        {/* text + actions */}
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div>
            {eyebrow && (
              <span
                className={`mb-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] ${colors.chip}`}
              >
                {Icon && <Icon className="h-3 w-3" />}
                {eyebrow}
              </span>
            )}
            <h3 className="text-xl font-bold tracking-tight text-white">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-white/60">{description}</p>
          </div>

          <div className="mt-auto flex flex-col gap-3">{children}</div>
        </div>
      </div>
    </div>
  );
}
