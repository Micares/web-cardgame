import { ArrowLeft } from "lucide-react";
import { LEGAL_PATHS } from "./legalPaths";

const SITE = {
  name: "Work: The Assembly",
  editorName: "Mouhamed El Mamy",
  contactEmail: "admin@worktheassembly.com",
  hostName: "Railway Corporation",
  hostAddress: "Railway Corp, Ballindamm 39, 20095 Hambourg, Allemagne",
  updatedAt: "25 septembre 2026",
};

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-lg font-semibold text-white">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-white/70">{children}</div>
    </section>
  );
}

function List({ items }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Privacy() {
  return (
    <>
      <Section title="1. Qui est responsable de vos données ?">
        <p>
          Le responsable du traitement est {SITE.editorName}, Belgique. Contact pour toute question relative à
          vos données : {SITE.contactEmail}.
        </p>
      </Section>

      <Section title="2. Quelles données collectons-nous, et pourquoi ?">
        <List
          items={[
            "Compte : nom d'utilisateur, adresse email, mot de passe (conservé uniquement sous forme chiffrée, jamais en clair)",
            "Profil : photo de profil (facultative), classement Elo, decks que vous construisez.",
            "Social : liste d'amis et messages privés échangés avec vos amis.",
            "Emails techniques : confirmation d'adresse email et réinitialisation du mot de passe. Aucun email promotionnel n'est envoyé.",
            "Données techniques : adresse IP, traitée en mémoire pour limiter les abus (ex. nombre de demandes de réinitialisation de mot de passe) et enregistrée dans les journaux réseau de notre hébergeur.",
          ]}
        />
      </Section>

      <Section title="3. Cookies et stockage local">
        <p>
          Le site n'utilise aucun cookie publicitaire ni outil de mesure d'audience. Il enregistre uniquement dans
          votre navigateur (stockage local) votre jeton de connexion, votre profil et vos préférences audio. Ces
          éléments sont strictement nécessaires au fonctionnement du service et ne nécessitent donc pas de
          consentement. Ils sont supprimés lorsque vous vous déconnectez.
        </p>
      </Section>

      <Section title="4. Avec qui partageons-nous vos données ?">
        <p>Vos données ne sont ni vendues ni utilisées à des fins publicitaires. Elles sont uniquement accessibles à nos sous-traitants techniques :</p>
        <List
          items={[
            `Hébergement du site et de la base de données ainsi que stockage des avatars : ${SITE.hostName}, ${SITE.hostAddress}.`,
            "Envoi des emails techniques : Resend (États-Unis). Le transfert hors Union européenne est encadré par les clauses contractuelles types de la Commission européenne.",
          ]}
        />
        <p>Les autres joueurs voient uniquement votre nom d'utilisateur, votre photo de profil et votre classement.</p>
      </Section>

      <Section title="5. Combien de temps conservons-nous vos données ?">
        <List
          items={[
            "Données de compte, decks, amis et messages : jusqu'à la suppression de votre compte, que vous pouvez faire à tout moment depuis les paramètres du profil.",
            "Jetons de confirmation d'email : 24 heures. Jetons de réinitialisation du mot de passe : 1 heure.",
            "Journaux techniques (adresse IP) : 7 jours.",
          ]}
        />
      </Section>

      <Section title="6. Vos droits">
        <p>Conformément au RGPD, vous disposez des droits suivants :</p>
        <List
          items={[
            "Accès et portabilité : téléchargez toutes vos données au format JSON depuis Paramètres du profil > Mes données.",
            "Rectification : modifiez votre nom d'utilisateur, votre email et votre mot de passe depuis les paramètres du profil.",
            "Effacement : supprimez définitivement votre compte depuis les paramètres du profil. Toutes vos données sont alors effacées.",
            `Opposition, limitation : écrivez-nous à ${SITE.contactEmail}, nous répondons sous un mois.`,
          ]}
        />
        <p>
          Vous pouvez introduire une réclamation auprès de l'Autorité de protection des données (Belgique) : Rue de
          la Presse 35, 1000 Bruxelles, contact@apd-gba.be, www.autoriteprotectiondonnees.be.
        </p>
      </Section>

      <Section title="7. Âge minimum">
        <p>
          Le service est réservé aux personnes de 13 ans et plus, âge du consentement numérique en Belgique. Si vous
          pensez qu'un enfant de moins de 13 ans s'est inscrit, contactez-nous : le compte sera supprimé.
        </p>
      </Section>

      <Section title="8. Sécurité">
        <p>
          Les mots de passe sont chiffrés, les échanges sont protégés par HTTPS et l'accès aux données est limité à
          votre compte. En cas de violation de données susceptible de vous affecter, nous vous en informerons ainsi
          que l'autorité de protection des données dans les délais légaux.
        </p>
      </Section>
    </>
  );
}

function Terms() {
  return (
    <>
      <Section title="1. Objet">
        <p>
          Les présentes conditions encadrent l'utilisation du jeu de cartes en ligne {SITE.name}. En créant un
          compte, vous les acceptez.
        </p>
      </Section>
      <Section title="2. Accès et compte">
        <List
          items={[
            "Le service est réservé aux personnes de 13 ans et plus.",
            "Vous êtes responsable de la confidentialité de votre mot de passe et de l'activité de votre compte.",
            "Un compte est personnel. Une seule personne par compte.",
          ]}
        />
      </Section>
      <Section title="3. Règles de conduite">
        <p>Il est interdit de :</p>
        <List
          items={[
            "tenir des propos haineux, harcelants, discriminatoires ou illégaux, dans le chat ou dans votre nom d'utilisateur ;",
            "usurper l'identité d'une autre personne ;",
            "tricher, exploiter des failles, utiliser des robots ou perturber le service ;",
            "envoyer des contenus (photo de profil comprise) que vous n'avez pas le droit de diffuser ou qui sont choquants.",
          ]}
        />
        <p>Tout manquement peut entraîner la suppression du contenu ou du compte, sans préavis.</p>
      </Section>
      <Section title="4. Propriété intellectuelle">
        <p>
          Le jeu, son code, ses cartes et ses illustrations sont protégés. Vous conservez vos droits sur les
          contenus que vous envoyez (photo de profil, messages) et nous accordez le droit de les afficher dans le
          cadre du service.
        </p>
      </Section>
      <Section title="5. Disponibilité et responsabilité">
        <p>
          Le service est fourni « en l'état », sans garantie de disponibilité continue. Il peut être modifié,
          interrompu ou remis à zéro (classements, parties) à tout moment. Notre responsabilité ne peut être engagée
          pour les dommages indirects liés à son utilisation, dans les limites permises par la loi.
        </p>
      </Section>
      <Section title="6. Données personnelles">
        <p>
          Le traitement de vos données est décrit dans la politique de confidentialité, accessible depuis le pied de
          page du site.
        </p>
      </Section>
      <Section title="7. Droit applicable">
        <p>Ces conditions sont soumises au droit belge. Les tribunaux belges sont compétents, sous réserve des droits impératifs des consommateurs.</p>
      </Section>
    </>
  );
}

function Notice() {
  return (
    <>
      <Section title="Éditeur du site">
        <p>{SITE.name}</p>
        <p>
          {SITE.editorName}, Belgique
          <br />
          Email : {SITE.contactEmail}
        </p>
        <p>Site non commercial, édité à titre non professionnel.</p>
      </Section>
      <Section title="Hébergement">
        <p>
          {SITE.hostName}
          <br />
          {SITE.hostAddress}
        </p>
      </Section>
      <Section title="Propriété intellectuelle">
        <p>Le contenu du site (code, textes, cartes, illustrations) est protégé par le droit d'auteur.</p>
      </Section>
      <Section title="Crédits">
        <List
          items={[
            "Images du fond animé (parallaxe) et musique : Luis Zuno, alias Ansimuz (ansimuz.com), utilisées sous licence Creative Commons Zero (CC0).",
          ]}
        />
        <p>Merci à leurs créateurs pour leur travail.</p>
      </Section>
    </>
  );
}

const DOCUMENTS = {
  privacy: { title: "Politique de confidentialité", Body: Privacy },
  terms: { title: "Conditions d'utilisation", Body: Terms },
  legal: { title: "Mentions légales", Body: Notice },
};

export default function LegalPage({ doc, onBack }) {
  const { title, Body } = DOCUMENTS[doc];
  return (
    <div className="min-h-screen w-full bg-neutral-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 flex appearance-none items-center gap-1.5 text-sm text-white/60 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </button>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-xs text-white/40">Dernière mise à jour : {SITE.updatedAt}</p>
        <Body />
        <nav className="mt-12 flex flex-wrap gap-4 border-t border-white/10 pt-4 text-xs text-white/50">
          {Object.entries(LEGAL_PATHS).map(([path, key]) => (
            <a key={key} href={path} className="transition hover:text-white">
              {DOCUMENTS[key].title}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
