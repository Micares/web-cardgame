import { Image } from "lucide-react";

// Literal strings so Tailwind's scanner picks them up (computed/concatenated
// class names wouldn't be detected as used).
const ROTATION = {
  left: "-rotate-2",
  right: "rotate-2",
  none: "",
};

const ACCENTS = {
  indigo: {
    border: "border-indigo-400/30",
    art: "from-indigo-500/15 to-indigo-900/20 text-indigo-200/40",
    icon: "text-indigo-300",
    pin: "bg-indigo-400",
  },
  amber: {
    border: "border-amber-400/30",
    art: "from-amber-500/15 to-amber-900/20 text-amber-200/40",
    icon: "text-amber-300",
    pin: "bg-amber-400",
  },
  rose: {
    border: "border-rose-400/30",
    art: "from-rose-500/15 to-rose-900/20 text-rose-200/40",
    icon: "text-rose-300",
    pin: "bg-rose-400",
  },
};

// A pinned-parchment "poster" tile for the guild board. `icon` is a stand-in
// for the illustration until real card/board art replaces it.
export default function GuildPoster({ title, description, icon: Icon, accent = "indigo", rotate = "none", children }) {
  const colors = ACCENTS[accent];

  return (
    <div className={`relative ${ROTATION[rotate]} transition hover:rotate-0`}>
      <div
        className={`absolute -top-2 left-1/2 z-10 h-4 w-4 -translate-x-1/2 rounded-full ${colors.pin} shadow-md shadow-black/50`}
      />
      <div
        className={`flex h-full flex-col gap-4 rounded-2xl border-2 ${colors.border} bg-stone-900/70 p-5 shadow-xl shadow-black/40 backdrop-blur-sm`}
      >
        <div
          className={`flex aspect-[16/9] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-gradient-to-br ${colors.art} text-xs uppercase tracking-wide`}
        >
          <Icon className={`h-8 w-8 ${colors.icon}`} />
          <span className="flex items-center gap-1">
            <Image className="h-3.5 w-3.5" />
            Illustration à venir
          </span>
        </div>

        <div>
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <p className="mt-1 text-sm text-white/60">{description}</p>
        </div>

        <div className="mt-auto flex flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}
