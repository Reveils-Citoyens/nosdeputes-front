/**
 * Assemble la timeline de la hero à partir des données lues (pur, testé).
 */
import type {
  CitationTempsFort,
  DossierTempsFort,
  EtapeTempsFort,
  ScrutinTempsFort,
  SeanceTempsFort,
  TempsForts,
  TypeScrutinTempsFort,
} from "@/components/home/hero/types";
import { NB_SIEGES } from "@/components/home/hero/geometrie";
import {
  didascalieAffichee,
  groupeQuiReagit,
  iconeDossier,
  initiales,
  libellesSeance,
  selectionnerCitations,
  titreCourt,
  type CandidatCitation,
  type Hemicycle,
  type ScrutinSeance,
} from "./selection";

export const NB_SEANCES = 5;
export const NB_PASTILLES = 6;
const LEGISLATURE = 17;

export type SeanceLue = {
  uid: string;
  debut: string;
  crUid: string;
  /** Dossier le plus discuté pendant la séance. */
  dossierPrincipal: string | null;
  candidats: CandidatCitation[];
  scrutins: (ScrutinSeance & { type: TypeScrutinTempsFort })[];
};

export type Entrees = {
  hemicycle: Hemicycle;
  /** Séances retenues, de la plus ancienne à la plus récente. */
  seances: SeanceLue[];
  titres: Map<string, string>;
  /** Positions par siège des scrutins dont on a les votes nominatifs. */
  positions: Map<string, string>;
  couleur: (groupeUid: string) => string;
  genereLe: string;
};

export const urlDebat = (dossier: string, crUid: string, ordre: number | null) =>
  `/${LEGISLATURE}/dossier/${dossier}/debat/${crUid}${ordre !== null ? `#p-${ordre}` : ""}`;

export const urlScrutin = (s: ScrutinSeance, dossier: string | null) =>
  dossier ? `/${LEGISLATURE}/dossier/${dossier}/votes` : `https://www.assemblee-nationale.fr/dyn/${LEGISLATURE}/scrutins/${s.numero ?? ""}`;

/**
 * Ordre de passage dans une séance : deux citations, un vote, et ainsi de
 * suite (rythme de la maquette).
 */
function entrelacer<A, B>(citations: A[], scrutins: B[]): ({ c: A } | { v: B })[] {
  const sortie: ({ c: A } | { v: B })[] = [];
  let i = 0;
  let j = 0;
  while (i < citations.length || j < scrutins.length) {
    for (let k = 0; k < 2 && i < citations.length; k++) sortie.push({ c: citations[i++] });
    if (j < scrutins.length) sortie.push({ v: scrutins[j++] });
  }
  return sortie;
}

export function assembler(e: Entrees): TempsForts {
  const { hemicycle: h } = e;
  const abrevs = h.groupes.map((g) => g.abrev);
  const vacants = Math.max(0, NB_SIEGES - h.groupes.reduce((n, g) => n + g.sieges, 0));

  // Citations : dossier du passage, sinon dossier principal de la séance ;
  // sans dossier, pas de lien vers le débat, on l'écarte.
  const avecDossier = e.seances.map((s) =>
    s.candidats
      .map((c) => ({ ...c, dossierRefUid: c.dossierRefUid ?? s.dossierPrincipal }))
      .filter((c) => c.dossierRefUid && e.titres.has(c.dossierRefUid) && h.parUid.has(c.acteurUid))
  );
  const choisies = selectionnerCitations(avecDossier);
  const scrutinsGardes = e.seances.map((s) => s.scrutins.filter((v) => e.positions.has(v.uid)));

  // Pastilles : les dossiers les plus présents, au plus 6.
  const compte = new Map<string, number>();
  const noter = (d: string | null) => {
    if (d && e.titres.has(d)) compte.set(d, (compte.get(d) ?? 0) + 1);
  };
  e.seances.forEach((s, i) => {
    noter(s.dossierPrincipal);
    choisies[i].forEach((c) => noter(c.dossierRefUid));
    scrutinsGardes[i].forEach((v) => noter(v.dossierRefUid));
  });
  const uidsDossiers = [...compte.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, NB_PASTILLES)
    .map(([uid]) => uid);
  const indexDossier = (uid: string | null) => {
    const i = uid ? uidsDossiers.indexOf(uid) : -1;
    return i === -1 ? null : i;
  };
  const dossiers: DossierTempsFort[] = uidsDossiers.map((uid) => {
    const titre = e.titres.get(uid)!;
    return { uid, titre, court: titreCourt(titre), icone: iconeDossier(titre), url: `/${LEGISLATURE}/dossier/${uid}` };
  });

  const seances: SeanceTempsFort[] = [];
  const citations: CitationTempsFort[] = [];
  const scrutins: ScrutinTempsFort[] = [];
  const etapes: EtapeTempsFort[] = [];

  e.seances.forEach((s, si) => {
    const { libelle, court } = libellesSeance(s.debut);
    seances.push({
      uid: s.uid,
      libelle,
      court,
      dossier:
        indexDossier(s.dossierPrincipal) ??
        indexDossier(choisies[si][0]?.dossierRefUid ?? null) ??
        indexDossier(scrutinsGardes[si][0]?.dossierRefUid ?? null),
      url: s.dossierPrincipal && s.crUid ? urlDebat(s.dossierPrincipal, s.crUid, null) : "",
    });
    etapes.push({ type: "seance", seance: si });

    entrelacer(choisies[si], scrutinsGardes[si]).forEach((x) => {
      if ("c" in x) {
        const c = x.c;
        const depute = h.parUid.get(c.acteurUid)!;
        citations.push({
          id: `${s.crUid}-${c.ordre}-${citations.length}`,
          seance: si,
          dossier: indexDossier(c.dossierRefUid),
          orateur: { nom: depute.nom, initiales: initiales(depute.nom), groupe: depute.groupe, siege: depute.siege },
          texte: c.texte,
          didascalie: didascalieAffichee(c.reaction),
          groupeReaction: groupeQuiReagit(c.reaction, abrevs),
          url: urlDebat(c.dossierRefUid!, s.crUid, c.ordre),
        });
        etapes.push({ type: "citation", citation: citations.length - 1, seance: si });
      } else {
        const v = x.v;
        scrutins.push({
          uid: v.uid,
          seance: si,
          dossier: indexDossier(v.dossierRefUid),
          type: v.type,
          titre: v.titre.replace(/\s*\((?:première|deuxième|nouvelle|troisième) lecture\)\.?$/i, "").replace(/^./, (c) => c.toUpperCase()),
          pour: v.pour,
          contre: v.contre,
          abstention: v.abstentions,
          // Sièges vides de la scène (cercles creux), hors sièges vacants :
          // absents compris, d'où « pas forcément absents » sur la carte.
          nonVotants: Math.max(0, [...e.positions.get(v.uid)!].filter((c) => c === "3").length - vacants),
          adopte: v.adopte,
          positions: e.positions.get(v.uid)!,
          url: urlScrutin(v, v.dossierRefUid),
        });
        etapes.push({ type: "scrutin", scrutin: scrutins.length - 1, seance: si });
      }
    });
  });

  return {
    genereLe: e.genereLe,
    groupes: h.groupes.map((g) => ({ uid: g.uid, abrev: g.abrev, libelle: g.libelle, couleur: e.couleur(g.uid), sieges: g.sieges })),
    seances,
    dossiers,
    citations,
    scrutins,
    etapes,
    occupants: h.occupants,
    groupeParSiege: h.groupeParSiege,
  };
}

/**
 * Une séance compte si son compte rendu donne au moins une citation : les
 * transcriptions arrivent avec un ou deux jours de retard, et des séances
 * réduites à leurs votes videraient le replay de ses citations.
 */
export const seanceUtile = (s: Pick<SeanceLue, "candidats">) => s.candidats.length > 0;

/** Dossier le plus cité par les passages d'une séance, ou son ordre du jour. */
export function dossierPrincipal(
  paragraphes: { dossierRefUid?: string | null }[],
  pointsOdj: { dossierRef: string }[]
): string | null {
  const compte = new Map<string, number>();
  paragraphes.forEach((p) => {
    if (p.dossierRefUid) compte.set(p.dossierRefUid, (compte.get(p.dossierRefUid) ?? 0) + 1);
  });
  const plus = [...compte.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return plus ?? pointsOdj[0]?.dossierRef ?? null;
}
