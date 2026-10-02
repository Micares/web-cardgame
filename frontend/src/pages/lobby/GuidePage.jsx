import { useEffect, useState } from "react";
import { ChevronRight, Clock, Gem, Hand, Heart, Layers, Shield, Skull, Sparkles, Swords, X } from "lucide-react";
import { api } from "../../api/client";
import FloatingHeader from "../../components/lobby/FloatingHeader";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import Card2D from "../../components/shared/Card2D";

const TABS = [
  { id: "rules", label: "Règles" },
  { id: "cards", label: "Cartes" },
  { id: "abilities", label: "Capacités" },
];

const TYPE_INFO = [
  {
    id: "creature",
    label: "Créature",
    color: "border-gray-400/50 bg-gray-400/10",
    text: "Attaque et bloque. Attend un tour avant d'attaquer, sauf avec Charge.",
  },
  {
    id: "spell",
    label: "Sort",
    color: "border-purple-500/50 bg-purple-500/10",
    text: "Agit une fois, puis part au cimetière.",
  },
  {
    id: "equipment",
    label: "Équipement",
    color: "border-amber-500/50 bg-amber-500/10",
    text: "S'attache à une créature : bonus sur une alliée, malus sur une ennemie.",
  },
  {
    id: "building",
    label: "Bâtiment",
    color: "border-teal-500/50 bg-teal-500/10",
    text: "Reste en jeu et agit en continu. N'attaque pas, ne bloque pas.",
  },
];

const TYPE_LABELS = Object.fromEntries(TYPE_INFO.map((t) => [t.id, t.label]));
const RARITY_LABELS = { common: "Commune", uncommon: "Peu commune", rare: "Rare", legendary: "Légendaire" };
const RARITY_STYLES = {
  common: "border-white/20 text-white/70",
  uncommon: "border-emerald-400/40 text-emerald-300",
  rare: "border-sky-400/40 text-sky-300",
  legendary: "border-amber-400/50 text-amber-300",
};

// French label per keyword, plus a short note only where the catalog
// description alone doesn't say how the engine really applies it.
const KEYWORD_INFO = {
  taunt: { label: "Provocation", detail: "Elles doivent toutes bloquer avant les autres créatures." },
  charge: { label: "Charge" },
  windfury: { label: "Furie des vents" },
  stealth: { label: "Camouflage", detail: "Se révèle en attaquant ou en bloquant." },
  poisonous: { label: "Toxique" },
  frozen: { label: "Gelé" },
  rage: { label: "Rage" },
};

const EFFECT_LABELS = {
  deal_damage: "Infliger des dégâts",
  destroy: "Détruire",
  heal: "Soigner",
  draw_card: "Piocher",
  gain_mana: "Gagner du mana",
  discard: "Défausser",
  mill: "Envoyer au cimetière",
  buff_stat: "Bonus de statistique",
  set_stat: "Fixer une statistique",
  summon: "Invoquer",
  return_to_hand: "Renvoyer en main",
  transform: "Transformer",
  grant_keyword: "Accorder un mot-clé",
  prevent_damage: "Empêcher des dégâts",
  silence: "Faire taire",
  deal_damage_to_player: "Blesser un joueur",
  steal_control: "Prendre le contrôle",
  copy_card: "Copier",
};

const TRIGGER_LABELS = {
  on_cast: "au lancement du sort",
  on_enter_play: "à l'entrée en jeu",
  on_attack: "à l'attaque",
  on_block: "au blocage",
  on_death: "à la destruction",
  on_turn_start: "au début du tour",
  on_turn_end: "à la fin du tour",
  static: "en permanence",
};

const TARGET_LABELS = {
  self: "la carte elle-même",
  opponent: "l'adversaire",
  allies: "tes créatures",
  enemies: "les créatures ennemies",
  all: "toutes les créatures",
  target_any: "une créature au choix",
  target_ally: "une créature alliée au choix",
  target_enemy: "une créature ennemie au choix",
};

const PLACEHOLDERS = {
  amount: "montant",
  count: "nombre",
  duration: "durée",
  stat: "statistique",
  value: "valeur",
  card_ref: "une carte",
  keyword: "mot-clé",
  target: "cible",
};
const STAT_LABELS = { attack: "attaque", defense: "défense" };

function humanize(name) {
  const text = name.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const keywordLabel = (name) => KEYWORD_INFO[name]?.label ?? humanize(name);
const effectLabel = (name) => EFFECT_LABELS[name] ?? humanize(name);

// Turns "Inflige {amount} dégâts" into "Inflige 3 dégâts" when the card's own
// params provide the value, or "Inflige [montant] dégâts" for the generic entry.
function fillDescription(description, params) {
  return (description ?? "").replace(/\{(\w+)\}/g, (_, key) => {
    const value = params?.[key];
    if (key !== "card_ref" && key !== "target" && (typeof value === "number" || typeof value === "string")) {
      return STAT_LABELS[value] ?? String(value);
    }
    return `[${PLACEHOLDERS[key] ?? key}]`;
  });
}

function Title({ children }) {
  return (
    <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wider text-white/40 first:mt-0">{children}</h2>
  );
}

function Stat({ icon: Icon, value, label }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2 py-3 text-center">
      <Icon className="h-5 w-5 text-indigo-300" />
      <span className="text-base font-bold leading-none text-white">{value}</span>
      <span className="text-[0.7rem] leading-tight text-white/50">{label}</span>
    </div>
  );
}

function Step({ n, icon: Icon, title, text, accent }) {
  return (
    <div className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-1.5 flex items-center gap-2">
        <span
          className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${accent}`}
        >
          {n}
        </span>
        <Icon className="h-4 w-4 flex-shrink-0 text-white/50" />
        <span className="text-sm font-semibold text-white">{title}</span>
      </div>
      <p className="text-xs leading-snug text-white/60">{text}</p>
    </div>
  );
}

function Arrow() {
  return <ChevronRight className="hidden h-5 w-5 flex-shrink-0 self-center text-white/25 sm:block" />;
}

function Note({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-white/40" />
      <span className="text-xs leading-snug text-white/70">{children}</span>
    </li>
  );
}

function RulesTab() {
  return (
    <div>
      <Title>L&apos;essentiel</Title>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Stat icon={Heart} value="30 / 40" label="PV en Duel / Assembly" />
        <Stat icon={Layers} value="40 / 60" label="cartes par deck" />
        <Stat icon={Hand} value="5 → 10" label="main de départ / max" />
        <Stat icon={Sparkles} value="+1" label="mana par tour" />
        <Stat icon={Gem} value="10 / 15" label="mana max en Duel / Assembly" />
        <Stat icon={Clock} value="60 s" label="par phase" />
      </div>
      <p className="mt-3 text-xs leading-snug text-white/50">
        Fais tomber l&apos;adversaire à 0 PV pour gagner. 4 exemplaires maximum d&apos;une même carte par deck.
      </p>

      <Title>Ton tour</Title>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Step
          n="1"
          icon={Sparkles}
          title="Début"
          text="Mana rechargé, une pioche, créatures de nouveau prêtes."
          accent="bg-indigo-500/25 text-indigo-200"
        />
        <Arrow />
        <Step
          n="2"
          icon={Layers}
          title="Principale"
          text="Tu joues tes cartes en payant leur mana."
          accent="bg-indigo-500/25 text-indigo-200"
        />
        <Arrow />
        <Step n="3" icon={Swords} title="Combat" text="Tu attaques, ou tu passes." accent="bg-red-500/25 text-red-200" />
        <Arrow />
        <Step
          n="4"
          icon={Layers}
          title="Principale 2"
          text="Tu rejoues, puis tu finis ton tour."
          accent="bg-indigo-500/25 text-indigo-200"
        />
      </div>

      <Title>Le combat</Title>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Step
          n="1"
          icon={Swords}
          title="Tu attaques"
          text="Tu choisis tes créatures prêtes et le joueur visé."
          accent="bg-red-500/25 text-red-200"
        />
        <Arrow />
        <Step
          n="2"
          icon={Shield}
          title="Il bloque"
          text="Le défenseur assigne ses bloqueurs, un par attaquante."
          accent="bg-sky-500/25 text-sky-200"
        />
        <Arrow />
        <Step
          n="3"
          icon={Skull}
          title="Ça frappe"
          text="L'attaquante frappe d'abord ; le bloqueur riposte s'il survit."
          accent="bg-amber-500/25 text-amber-200"
        />
      </div>
      <Title>Bon à savoir</Title>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Note icon={Heart}>Une attaque non bloquée touche directement les PV du joueur.</Note>
        <Note icon={Hand}>Main pleine à 10 : tu choisis la carte à défausser.</Note>
        <Note icon={Skull}>Deck vide : chaque pioche te blesse de plus en plus (fatigue).</Note>
        <Note icon={Clock}>Phase non jouée : elle passe toute seule au bout de 60 s.</Note>
      </ul>
    </div>
  );
}

function CardsTab({ cards, onSelect }) {
  return (
    <div>
      <Title>Les quatre types</Title>
      <div className="grid gap-2 sm:grid-cols-2">
        {TYPE_INFO.map((t) => {
          const sample = cards.find((c) => c.card_type === t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => sample && onSelect(sample)}
              className={`flex appearance-none items-center gap-3 rounded-xl border p-3 text-left transition ${t.color} ${
                sample ? "hover:brightness-125" : "cursor-default"
              }`}
            >
              {sample ? (
                <Card2D card={sample} size="small" />
              ) : (
                <div className="h-[132px] w-24 flex-shrink-0 rounded-lg bg-white/5" />
              )}
              <span className="min-w-0">
                <span className="block font-semibold text-white">{t.label}</span>
                <span className="mt-1 block text-xs leading-snug text-white/70">{t.text}</span>
              </span>
            </button>
          );
        })}
      </div>

      <Title>Lire une carte</Title>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Note icon={Sparkles}>En haut à droite : le coût en mana.</Note>
        <Note icon={Swords}>En bas : l&apos;attaque à gauche, la défense à droite.</Note>
        <Note icon={Layers}>Tout en bas : le type. Étiquettes vertes : les mots-clés.</Note>
        <Note icon={Shield}>Un chiffre vert ou rouge signale un bonus ou un malus temporaire.</Note>
      </ul>
    </div>
  );
}

function AbilitiesTab({ keywords, effects, loading, error }) {
  return (
    <div>
      {loading && <p className="text-sm text-white/50">Chargement…</p>}
      {error && <p className="text-sm text-red-300">{error}</p>}

      <Title>Mots-clés</Title>
      <p className="-mt-1 mb-3 text-xs text-white/50">
        Capacités permanentes, affichées en étiquettes vertes sur la carte.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {keywords.map((k) => (
          <div key={k.id ?? k.name} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[0.65rem] font-extrabold text-emerald-950">
                {k.name.toUpperCase()}
              </span>
              <span className="text-sm font-semibold text-white">{keywordLabel(k.name)}</span>
            </div>
            <p className="mt-1.5 text-xs leading-snug text-white/70">{k.description}</p>
            {KEYWORD_INFO[k.name]?.detail && (
              <p className="mt-0.5 text-xs leading-snug text-white/45">{KEYWORD_INFO[k.name].detail}</p>
            )}
          </div>
        ))}
      </div>

      <Title>Effets</Title>
      <p className="-mt-1 mb-3 text-xs text-white/50">
        Chaque effet a un déclencheur (quand il se produit) et une cible (sur qui), indiqués sur la carte.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {effects.map((e) => (
          <div key={e.id ?? e.name} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <span className="text-sm font-semibold text-white">{effectLabel(e.name)}</span>
            <p className="mt-1 text-xs leading-snug text-white/70">{fillDescription(e.description)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CardDetail({ card, onClose }) {
  const keywords = card.keywords ?? [];
  const effects = card.effects ?? [];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-neutral-950/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-full flex-col items-center gap-3 py-6 sm:flex-row sm:items-start"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-0 top-0 flex h-8 w-8 appearance-none items-center justify-center rounded-full border border-white/10 bg-neutral-900 text-white/70 transition hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <Card2D card={card} size="large" className="shadow-2xl" />
        <div className="w-80 space-y-3 rounded-xl border border-white/10 bg-neutral-900/95 p-4 shadow-xl">
          <div>
            <h3 className="text-base font-semibold text-white">{card.name}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/50">
              <span>{TYPE_LABELS[card.card_type] ?? card.card_type}</span>
              <span className={`rounded-full border px-2 py-px ${RARITY_STYLES[card.rarity] ?? RARITY_STYLES.common}`}>
                {RARITY_LABELS[card.rarity] ?? card.rarity}
              </span>
              <span>{card.mana_cost} mana</span>
            </p>
          </div>
          {keywords.length > 0 && (
            <ul className="space-y-1">
              {keywords.map((k) => (
                <li key={k.id ?? k.name} className="text-xs leading-snug text-white/60">
                  <span className="font-semibold text-white">{keywordLabel(k.name)}</span>
                  {k.description && <span> — {k.description}</span>}
                </li>
              ))}
            </ul>
          )}
          {effects.length > 0 && (
            <ul className="space-y-2">
              {effects.map((e) => (
                <li key={e.card_effect_id ?? `${e.name}-${e.trigger}`} className="text-xs leading-snug text-white/60">
                  <span className="font-semibold text-white">{effectLabel(e.name)}</span>
                  <span className="text-white/40">
                    {" "}
                    ({TRIGGER_LABELS[e.trigger] ?? e.trigger}
                    {e.target_selector ? `, ${TARGET_LABELS[e.target_selector] ?? e.target_selector}` : ""})
                  </span>
                  <span className="block">{fillDescription(e.description, e.params)}</span>
                </li>
              ))}
            </ul>
          )}
          {keywords.length === 0 && effects.length === 0 && (
            <p className="text-xs text-white/40">Pas de capacité spéciale.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GuidePage({ token, user, onBack, onLogout, onUpdateUser }) {
  const [tab, setTab] = useState("rules");
  const [cards, setCards] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [effects, setEffects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.listCards(token), api.listKeywords(token), api.listEffects(token)])
      .then(([c, k, e]) => {
        if (cancelled) return;
        setCards(c ?? []);
        setKeywords(k ?? []);
        setEffects(e ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.35} tint="#7c8fff" parallaxStrength={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(10,10,14,0.7)_60%,rgba(8,8,12,0.95)_100%)]" />

      <FloatingHeader
        title="Comment jouer?"
        onBack={onBack}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />

      <main className="relative z-10 mx-auto max-w-4xl px-4 pb-16 pt-24 sm:pt-28">
        <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`appearance-none rounded-lg py-2 text-sm font-medium transition ${
                tab === t.id ? "bg-indigo-500 text-white shadow" : "text-white/60 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-white/10 bg-neutral-900/70 p-4 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-6">
          {tab === "rules" && <RulesTab />}
          {tab === "cards" && <CardsTab cards={cards} onSelect={setSelected} />}
          {tab === "abilities" && (
            <AbilitiesTab keywords={keywords} effects={effects} loading={loading} error={error} />
          )}
        </div>
      </main>

      {selected && <CardDetail card={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
