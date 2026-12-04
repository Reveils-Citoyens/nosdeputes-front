/**
 * Choix des temps forts rejoués par la hero de l'accueil. Fonctions pures :
 * les lectures (base, API) sont dans getTempsForts.ts.
 */
import { INDEX_PLACE, NB_SIEGES } from "@/components/home/hero/geometrie";
import type { IconeDossier, OccupantSiege, TypeScrutinTempsFort } from "@/components/home/hero/types";
import { slugActeur } from "@/data/mongo/conversionAN";
import { decouperParagraphe, pointsReaction, type Reaction } from "./didascalies";

// ─── Hémicycle ───────────────────────────────────────────────────────────────

/** Gauche → droite, comme lib/proximite.ts ; les non-inscrits ferment la marche. */
const ORDRE_HEMICYCLE = ["LFI-NFP", "GDR", "ECOS", "SOC", "LIOT", "DEM", "EPR", "HOR", "DR", "UDR", "RN", "NI"];

export type DeputeHemicycle = {
  uid: string;
  prenom: string;
  nom: string;
  groupeUid: string;
  placeHemicycle: string | null;
};

export type GroupeRef = { uid: string; abrev: string; libelle: string };

export type Hemicycle = {
  groupes: (GroupeRef & { sieges: number })[];
  /** uid du député → siège généré et groupe (index). */
  parUid: Map<string, { siege: number; groupe: number; nom: string }>;
  /** Député de chaque place du plan (null : place vide). */
  occupants: (OccupantSiege | null)[];
  /** Groupe (index dans `groupes`) de chaque place du plan, -1 si vide. */
  groupeParSiege: number[];
};

const rangGroupe = (abrev: string) => {
  const i = ORDRE_HEMICYCLE.indexOf(abrev.toUpperCase());
  return i === -1 ? ORDRE_HEMICYCLE.length : i;
};

const numeroSiege = (d: DeputeHemicycle) => {
  const n = Number.parseInt(d.placeHemicycle ?? "", 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/**
 * Hémicycle des députés en exercice : groupes dans l'ordre gauche-droite, et
 * chaque député à sa place réelle (placeHemicycle) dans le plan de l'AN.
 * Sans numéro, ou sur une place déjà prise, il va à la place libre la plus
 * proche du milieu de son groupe.
 */
export function construireHemicycle(deputes: DeputeHemicycle[], groupesRefs: GroupeRef[]): Hemicycle {
  const refs = new Map(groupesRefs.map((g) => [g.uid, g]));
  const parGroupe = new Map<string, DeputeHemicycle[]>();
  deputes.forEach((d) => {
    if (!refs.has(d.groupeUid)) return;
    if (!parGroupe.has(d.groupeUid)) parGroupe.set(d.groupeUid, []);
    parGroupe.get(d.groupeUid)!.push(d);
  });
  const groupes = [...parGroupe.keys()]
    .map((uid) => refs.get(uid)!)
    .sort((a, b) => rangGroupe(a.abrev) - rangGroupe(b.abrev) || a.abrev.localeCompare(b.abrev))
    .map((g) => ({ ...g, sieges: parGroupe.get(g.uid)!.length }));
  const indexGroupe = new Map(groupes.map((g, i) => [g.uid, i]));

  const groupeParSiege: number[] = Array.from({ length: NB_SIEGES }, () => -1);
  const occupants: Hemicycle["occupants"] = groupeParSiege.map(() => null);
  const parUid: Hemicycle["parUid"] = new Map();
  const placer = (d: DeputeHemicycle, siege: number) => {
    const groupe = indexGroupe.get(d.groupeUid)!;
    const nom = `${d.prenom} ${d.nom}`;
    groupeParSiege[siege] = groupe;
    parUid.set(d.uid, { siege, groupe, nom });
    occupants[siege] = { nom, slug: slugActeur(d.prenom, d.nom) };
  };

  // Ordre stable (numéro, puis uid) : un éventuel doublon est arbitré pareil à chaque fois.
  const sansPlace: DeputeHemicycle[] = [];
  [...parGroupe.values()]
    .flat()
    .sort((a, b) => numeroSiege(a) - numeroSiege(b) || a.uid.localeCompare(b.uid))
    .forEach((d) => {
      const siege = INDEX_PLACE.get(numeroSiege(d));
      if (siege === undefined || groupeParSiege[siege] !== -1) sansPlace.push(d);
      else placer(d, siege);
    });
  sansPlace.forEach((d) => {
    const groupe = indexGroupe.get(d.groupeUid)!;
    const duGroupe = groupeParSiege.flatMap((g, i) => (g === groupe ? [i] : []));
    const milieu = duGroupe.length
      ? duGroupe[duGroupe.length >> 1]
      : Math.round(((groupe + 0.5) / groupes.length) * (NB_SIEGES - 1));
    let libre = -1;
    groupeParSiege.forEach((g, i) => {
      if (g === -1 && (libre < 0 || Math.abs(i - milieu) < Math.abs(libre - milieu))) libre = i;
    });
    if (libre >= 0) placer(d, libre);
  });
  return { groupes, parUid, occupants, groupeParSiege };
}

// ─── Citations ───────────────────────────────────────────────────────────────

export const LONGUEUR_CITATION = { min: 40, max: 160 } as const;
export const CITATIONS_PAR_SEANCE = 3;
export const CITATIONS_PAR_ORATEUR = 2;

export type ParagrapheSeance = {
  ordre: number | null;
  codeGrammaire: string | null;
  acteurRefUid: string | null;
  orateur: string | null;
  texte: string | null;
  estPresident?: boolean | null;
  dossierRefUid?: string | null;
};

export type CandidatCitation = {
  acteurUid: string;
  ordre: number | null;
  texte: string;
  reaction: Reaction;
  dossierRefUid: string | null;
};

/** Formules de procédure : on les écarte même quand elles font réagir. */
const PROCEDURE =
  /^(la parole est|je mets aux voix|je suis saisie?|l['’]amendement|les amendements|avis|défavorable|favorable|sagesse|retiré|rappel au règlement|la séance est|je vous remercie|merci)\b|\b(je demande|nous demandons|demande) (une|la) suspension\b|\brappel au règlement\b/i;

const PRESIDENCE = /^(m\.|mme)\s+(le|la)\s+pr[ée]sidente?$/i;

/** Codes de prise de parole d'un député (cf. estPriseDeParole). */
const CODES_PAROLE = /^(PAROLE_GENERIQUE|DISC_ARTICLES_4_20|RAP_REGLEMENT_2_2)$/;

/**
 * La citation : la ou les dernières phrases avant la réaction, entre 40 et
 * 160 caractères. Null si la dernière phrase seule est trop longue.
 */
export function extraireCitation(texte: string): string | null {
  const phrases = texte
    .split(/(?<=[.!?…»])\s+(?=[«"A-ZÀ-ÖØ-Þ])/u)
    .map((p) => p.trim())
    .filter(Boolean);
  let citation = "";
  for (let i = phrases.length - 1; i >= 0; i--) {
    const avec = citation ? `${phrases[i]} ${citation}` : phrases[i];
    if (avec.length > LONGUEUR_CITATION.max) break;
    citation = avec;
    if (citation.length >= LONGUEUR_CITATION.min) break;
  }
  if (citation.length < LONGUEUR_CITATION.min || citation.length > LONGUEUR_CITATION.max) return null;
  if (PROCEDURE.test(citation)) return null;
  // Réaction au milieu d'une phrase : on le signale.
  return /[.!?…»]$/.test(citation) ? citation : `${citation}…`;
}

/** Citations candidates d'une séance : passages de députés suivis d'une réaction. */
export function candidatsSeance(
  paragraphes: ParagrapheSeance[],
  estDepute: (uid: string) => boolean,
  nbGroupes: number
): CandidatCitation[] {
  const candidats: CandidatCitation[] = [];
  for (const p of paragraphes) {
    if (!p.texte || !p.acteurRefUid || !CODES_PAROLE.test(p.codeGrammaire ?? "")) continue;
    // Présidence de séance : signalée par l'API, ou orateur « Mme la
    // présidente » / « M. le président » dans le compte rendu (pas « M. le
    // président de la commission », qui s'exprime à un autre titre).
    if (p.estPresident || !p.orateur?.trim() || PRESIDENCE.test(p.orateur.trim())) continue;
    if (!estDepute(p.acteurRefUid)) continue; // membres du Gouvernement
    // Un seul passage par paragraphe : le plus applaudi ou chahuté.
    let meilleur: CandidatCitation | null = null;
    for (const t of decouperParagraphe(p.texte)) {
      if (!t.didascalie) continue;
      const reaction = pointsReaction(t.didascalie, nbGroupes);
      if (reaction.points <= 0 || (meilleur && reaction.points <= meilleur.reaction.points)) continue;
      const texte = extraireCitation(t.texte);
      if (!texte) continue;
      meilleur = { acteurUid: p.acteurRefUid, ordre: p.ordre, texte, reaction, dossierRefUid: p.dossierRefUid ?? null };
    }
    if (meilleur) candidats.push(meilleur);
  }
  return candidats;
}

/**
 * Les meilleures citations de chaque séance (au plus 3), au plus 2 par
 * orateur sur l'ensemble. Ex aequo : la plus tôt dans la séance. Rendues dans
 * l'ordre de la séance.
 */
export function selectionnerCitations(parSeance: CandidatCitation[][]): CandidatCitation[][] {
  const parOrateur = new Map<string, number>();
  return parSeance.map((candidats) => {
    const classes = [...candidats].sort((a, b) => b.reaction.points - a.reaction.points || (a.ordre ?? 0) - (b.ordre ?? 0));
    const retenus: CandidatCitation[] = [];
    for (const c of classes) {
      if (retenus.length >= CITATIONS_PAR_SEANCE) break;
      if ((parOrateur.get(c.acteurUid) ?? 0) >= CITATIONS_PAR_ORATEUR) continue;
      if (retenus.some((r) => r.texte === c.texte)) continue;
      retenus.push(c);
      parOrateur.set(c.acteurUid, (parOrateur.get(c.acteurUid) ?? 0) + 1);
    }
    return retenus.sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
  });
}

/** Didascalie affichée : entière si courte, sinon son morceau le plus fort. */
export function didascalieAffichee(r: Reaction): string {
  if (r.texte.length <= 100) return `(${r.texte.replace(/\.?$/, ".")})`;
  const fort = [...r.morceaux].sort((a, b) => b.points - a.points)[0];
  return `(${fort.texte}.)`;
}

/** Groupe qui réagit (onde) : premier groupe du morceau le plus fort. */
export function groupeQuiReagit(r: Reaction, abrevs: string[]): number | null {
  const fort = [...r.morceaux].sort((a, b) => b.points - a.points)[0];
  const abrev = fort?.groupes[0]?.toUpperCase();
  if (!abrev) return null;
  const i = abrevs.findIndex((a) => a.toUpperCase() === abrev);
  return i === -1 ? null : i;
}

// ─── Scrutins ────────────────────────────────────────────────────────────────

export type ScrutinSeance = {
  uid: string;
  numero: string | null;
  titre: string;
  codeTypeVote: string | null;
  pour: number;
  contre: number;
  abstentions: number;
  nonVotants: number;
  nombreVotants: number;
  adopte: boolean;
  dossierRefUid: string | null;
};

/** Votes serrés : seulement parmi les scrutins d'au moins 50 votants… */
export const VOTANTS_MIN_SERRE = 50;
/** … et à 10 voix ou 10 % des suffrages exprimés d'écart au plus. */
export const estSerre = (s: Pick<ScrutinSeance, "pour" | "contre">) =>
  Math.abs(s.pour - s.contre) <= Math.max(10, 0.1 * (s.pour + s.contre));

/**
 * Au plus un scrutin de chaque sorte par séance : le scrutin solennel le plus
 * suivi, le vote le plus serré, la plus forte participation.
 */
export function selectionnerScrutins(scrutins: ScrutinSeance[]): (ScrutinSeance & { type: TypeScrutinTempsFort })[] {
  const pris = new Set<string>();
  const sortie: (ScrutinSeance & { type: TypeScrutinTempsFort })[] = [];
  const prendre = (s: ScrutinSeance | undefined, type: TypeScrutinTempsFort) => {
    if (!s || pris.has(s.uid)) return;
    pris.add(s.uid);
    sortie.push({ ...s, type });
  };
  const parVotants = [...scrutins].sort((a, b) => b.nombreVotants - a.nombreVotants);
  prendre(parVotants.find((s) => s.codeTypeVote === "SPS"), "solennel");
  prendre(
    [...scrutins]
      .filter((s) => s.nombreVotants >= VOTANTS_MIN_SERRE && estSerre(s) && !pris.has(s.uid))
      .sort((a, b) => Math.abs(a.pour - a.contre) - Math.abs(b.pour - b.contre) || b.nombreVotants - a.nombreVotants)[0],
    "serre"
  );
  prendre(parVotants.find((s) => !pris.has(s.uid) && s.nombreVotants >= VOTANTS_MIN_SERRE), "participation");
  return sortie;
}

/** Une position par siège : 0 pour, 1 contre, 2 abstention, 3 non-votant. */
export function positionsParSiege(
  votes: { acteurUid: string | null; position: string | null }[],
  parUid: Hemicycle["parUid"],
  nbSieges: number
): string {
  const p = Array.from({ length: nbSieges }, () => "3");
  const code: Record<string, string> = { pour: "0", contre: "1", abstention: "2" };
  votes.forEach((v) => {
    const siege = v.acteurUid ? parUid.get(v.acteurUid)?.siege : undefined;
    if (siege !== undefined && v.position && code[v.position]) p[siege] = code[v.position];
  });
  return p.join("");
}

// ─── Dossiers et libellés ────────────────────────────────────────────────────

const ICONES: [RegExp, IconeDossier][] = [
  [/logement|habitat|loyer|urbanisme|copropri|immobili|locati/i, "logement"],
  [/financ|budget|fiscal|imp[ôo]t|dette|crédits|comptes/i, "budget"],
  [/sant[ée]|m[ée]dic|h[ôo]pita|pharmac|soins|maladie|autonomie|handicap|proth[ée]s|diagnostic|bio[ée]thique/i, "sante"],
  [/travail|emploi|ch[ôo]m|retraite|salari|entreprise|apprentissage/i, "travail"],
  [/justice|p[ée]nal|police|s[ée]curit[ée]|prison|p[ée]nitentiaire|fraude|narcotrafic|d[ée]linqu|terroris/i, "justice"],
  [/environnement|animal|animaux|chiens?\b|chats?\b|climat|eau\b|for[êe]t|agricul|aliment|[ée]nergie|biodiversit|p[êe]che/i, "nature"],
];

export function iconeDossier(titre: string): IconeDossier {
  return ICONES.find(([re]) => re.test(titre))?.[1] ?? "texte";
}

/** « Proposition de loi visant à protéger nos forêts… » → « Protéger nos forêts… » (≤ 32 car.). */
export function titreCourt(titre: string, max = 32): string {
  // Textes budgétaires : « Budget 2027 », « Budget 2026, fin de gestion », « Budget de la Sécu 2027 ».
  const lf = titre.match(/loi de finances (rectificative |de fin de gestion )?pour (\d{4})/i);
  if (lf) return `Budget ${lf[2]}${lf[1] ? (/fin de gestion/i.test(lf[1]) ? ", fin de gestion" : ", rectificatif") : ""}`;
  const lfss = titre.match(/financement (rectificative )?de la s[ée]curit[ée] sociale pour (\d{4})/i);
  if (lfss) return `Budget de la Sécu ${lfss[2]}`;
  let t = titre
    .replace(/\s*\((?:première|deuxième|nouvelle|troisième) lecture\)\.?$/i, "")
    .replace(/^(projet|proposition) de loi (organique |constitutionnelle )?/i, "")
    .replace(/^(visant à|tendant à|relative? (à la|à l['’]|au|aux|à)|portant (sur )?|sur (la|le|les|l['’])|pour (la|le|les|l['’]))\s*/i, "")
    .trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (t.length <= max) return t;
  const coupe = t.slice(0, max + 1).replace(/\s+\S*$/, "");
  return `${coupe.replace(/[\s,;:–-]+$/, "")}…`;
}

const JOUR = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Paris" });
const HEURE = new Intl.DateTimeFormat("fr-FR", { hour: "numeric", minute: "2-digit", timeZone: "Europe/Paris" });

/** « jeu. 26 nov., 21 h 30 » et « Jeu. 26 nov. ». */
export function libellesSeance(iso: string): { libelle: string; court: string } {
  const d = new Date(iso);
  const jour = JOUR.format(d).replace(/\.$/, ".");
  const [h, m] = HEURE.format(d).split(":");
  const heure = m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
  return { libelle: `${jour}, ${heure}`, court: jour.charAt(0).toUpperCase() + jour.slice(1) };
}

export function initiales(nom: string): string {
  const parts = nom.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}
