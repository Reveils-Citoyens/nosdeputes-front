/**
 * Timeline des « temps forts » rejouée par la hero de l'accueil.
 *
 * Les sièges ne sont pas transmis : le client les génère à partir des effectifs
 * des groupes (voir geometrie.ts). Tout ce qui pointe vers un siège le fait par
 * son index dans cette génération (0 = extrême gauche, 576 = extrême droite).
 */

export type IconeDossier = "logement" | "budget" | "sante" | "travail" | "justice" | "nature" | "texte";

export type GroupeHemicycle = {
  uid: string;
  abrev: string;
  libelle: string;
  /** Résolue depuis config/couleursGroupes.json. */
  couleur: string;
  sieges: number;
};

export type SeanceTempsFort = {
  uid: string;
  /** « mar. 24 nov., 15 h » */
  libelle: string;
  /** « Mar. 24 nov. » */
  court: string;
  /** Dossier principal de la séance (index dans `dossiers`). */
  dossier: number | null;
  url: string;
};

export type DossierTempsFort = {
  uid: string;
  titre: string;
  court: string;
  icone: IconeDossier;
  url: string;
};

export type CitationTempsFort = {
  id: string;
  seance: number;
  dossier: number | null;
  orateur: { nom: string; initiales: string; groupe: number; siege: number };
  texte: string;
  /** « (Applaudissements sur les bancs du groupe SOC) » */
  didascalie: string | null;
  /** Groupe qui réagit (onde de réaction), index dans `groupes`. */
  groupeReaction: number | null;
  /** Lien vers l'intervention dans le compte rendu. */
  url: string;
};

export type TypeScrutinTempsFort = "solennel" | "serre" | "participation";

export type ScrutinTempsFort = {
  uid: string;
  seance: number;
  dossier: number | null;
  type: TypeScrutinTempsFort;
  titre: string;
  pour: number;
  contre: number;
  abstention: number;
  nonVotants: number;
  adopte: boolean;
  /**
   * Une position par siège, dans l'ordre des sièges : 0 pour, 1 contre,
   * 2 abstention, 3 non-votant.
   */
  positions: string;
  url: string;
};

export type EtapeTempsFort =
  | { type: "seance"; seance: number }
  | { type: "citation"; citation: number; seance: number }
  | { type: "scrutin"; scrutin: number; seance: number };

export type TempsForts = {
  genereLe: string;
  groupes: GroupeHemicycle[];
  seances: SeanceTempsFort[];
  dossiers: DossierTempsFort[];
  citations: CitationTempsFort[];
  scrutins: ScrutinTempsFort[];
  etapes: EtapeTempsFort[];
  /** Député de chaque siège, dans l'ordre des sièges (survol, clic). Vide dans la fixture. */
  occupants: (OccupantSiege | null)[];
  /**
   * Groupe (index dans `groupes`) de chaque place du plan de l'AN, -1 si vide.
   * Vide dans la fixture : les groupes remplissent alors le plan par effectifs.
   */
  groupeParSiege: number[];
};

/** Nom affiché au survol et slug de la fiche (/depute/{slug}). */
export type OccupantSiege = { nom: string; slug: string };
