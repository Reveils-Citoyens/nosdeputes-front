import { unstable_cache } from "next/cache";
import { getParlementDb } from "@/lib/mongodb";
import { slugActeur, valeur } from "./conversionAN";
import { FAMILLES_DOSSIERS } from "@/lib/famillesDossiers";

/**
 * Travaux de contrôle de l'Assemblée : commissions d'enquête et missions
 * d'information. Ils n'ont ni amendements ni scrutins, si bien que le
 * classement des dossiers (fondé sur l'activité législative) leur donne un
 * score nul ; et la plupart n'ont même pas de dossier, seulement un organe et
 * ses réunions. On mesure donc leur activité par leurs réunions : auditions
 * passées, réunions prévues, rapport en cours d'examen.
 *
 * Lecture seule, calculée à la demande et mise en cache une heure.
 */

const LEGISLATURE = "17";

/** Types d'organes de contrôle (codes de l'Assemblée). */
export const TYPES_CONTROLE = {
  CNPE: "Commission d'enquête",
  MISINFO: "Mission d'information",
  MISINFOCOM: "Mission d'information commune",
  // Créée par la Conférence des présidents ; même nature, libellé court.
  MISINFOPRE: "Mission d'information",
} as const;
export type TypeControle = keyof typeof TYPES_CONTROLE;

/** Fenêtres de mesure de l'activité. */
const JOURS_PASSES = 30;
const JOURS_A_VENIR = 14;
const SEMAINES_HISTOGRAMME = 5;

export type OrganeControle = {
  uid: string;
  type: TypeControle;
  typeLibelle: string;
  /** Intitulé complet (« Commission d'enquête sur… »). */
  libelle: string;
  /** Intitulé sans le type, pour les cartes : « Sur le coût réel des aides sociales… ». */
  objet: string;
  dateDebut: string | null;
  dateFin: string | null;
  /** Réunions tenues ces 30 derniers jours. */
  reunions30: number;
  /** Réunions prévues dans les 14 prochains jours. */
  aVenir: number;
  prochaine: string | null;
  derniere: string | null;
  /** Premier point de l'ordre du jour de la dernière réunion tenue (souvent l'audition). */
  derniereAudition: string | null;
  /** Dernière réunion consacrée au rapport (examen, adoption) : publication proche. */
  rapportEnCours: boolean;
  /** Réunions par semaine, de la plus ancienne à la plus récente. */
  histogramme: number[];
  /** Activité : réunions des 30 derniers jours, celles à venir comptant double. */
  score: number;
  /** Dossier de l'Assemblée rattaché à l'organe, quand il existe. */
  dossierUid: string | null;
  /** Rapports déposés, du plus récent au plus ancien (souvent un seul). */
  rapports: RapportControle[];
  /**
   * Rapport final publié : déposé après la dernière réunion, sans réunion
   * prévue. L'Assemblée ne clôt pas toujours l'organe (pas de date de fin) :
   * c'est alors le seul signe que les travaux sont achevés.
   */
  rapportPublie: boolean;
  /**
   * Dossiers de contrôle de l'organe (commission d'enquête, mission, rapport
   * d'information) : ils ne contiennent guère que le rapport, et leur page
   * renvoie vers celle de l'organe.
   */
  dossiersRediriges: string[];
  /**
   * Organe qui a créé la mission : une commission permanente, ou une
   * délégation. Aucun pour une commission d'enquête (autonome) ni pour une
   * mission commune ou de la Conférence des présidents.
   */
  organeParent: string | null;
};

export type RapportControle = {
  uid: string;
  titre: string;
  dateDepot: string | null;
  dossierUid: string | null;
};

type Brut = Record<string, unknown>;
const objet = (b: unknown): Brut => (b && typeof b === "object" && !Array.isArray(b) ? (b as Brut) : {});
const liste = (b: unknown): unknown[] => (Array.isArray(b) ? b : b == null ? [] : [b]);

/** Lignes de l'ordre du jour d'une réunion (résumé, ou convocation à défaut). */
export function lignesOdj(odj: unknown): string[] {
  const o = objet(odj);
  const source = objet(o.resumeODJ ?? o.convocationODJ);
  return liste(source.item)
    .map((x) => (typeof x === "string" ? x : String(objet(x)["#text"] ?? "")))
    .map((s) => s.replace(/^[-–•]\s*/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const RAPPORT = /(examen|adoption|présentation)\s+(du|d['’]un)\s+(projet\s+de\s+)?rapport/i;

/** Intitulé sans le type de l'organe, avec une majuscule. */
export function objetDuLibelle(libelle: string): string {
  const sansType = libelle
    .replace(
      /^(commissions?\s+d['’]\s*enquête|missions?\s+d['’]\s*information(\s+commune)?(\s*[«"“]?\s*flash\s*[»"”]?)?|mission)\s*:?\s*/i,
      ""
    )
    .trim();
  const texte = sansType || libelle;
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export async function chargerOrganesControle(): Promise<OrganeControle[]> {
  const db = await getParlementDb();
  const organes = await db
    .collection("organes")
    .find(
      { codeType: { $in: Object.keys(TYPES_CONTROLE) }, legislature: LEGISLATURE },
      { projection: { _id: 0, uid: 1, codeType: 1, libelle: 1, organeParent: 1, "viMoDe.dateDebut": 1, "viMoDe.dateFin": 1 } }
    )
    .toArray();
  if (organes.length === 0) return [];
  const uids = organes.map((o) => String(o.uid));

  const maintenant = Date.now();
  const debut = new Date(maintenant - SEMAINES_HISTOGRAMME * 7 * 86_400_000).toISOString();
  const fin = new Date(maintenant + JOURS_A_VENIR * 86_400_000).toISOString();
  const [reunions, dossiers] = await Promise.all([
    db
      .collection("reunions")
      .find(
        { organeReuniRef: { $in: uids }, timeStampDebut: { $gte: debut, $lte: fin } },
        {
          projection: {
            _id: 0,
            organeReuniRef: 1,
            timeStampDebut: 1,
            "cycleDeVie.etat": 1,
            "ODJ.resumeODJ.item": 1,
            "ODJ.convocationODJ.item": 1,
          },
        }
      )
      .toArray(),
    // Dossier rattaché : l'organe figure dans ses actes, ou comme initiateur.
    db
      .collection("dossiers")
      .find(
        {
          legislature: LEGISLATURE,
          $or: [
            { "actesLegislatifs.acteLegislatif.actesLegislatifs.acteLegislatif.organeRef": { $in: uids } },
            { "initiateur.organes.organe.organeRef.uid": { $in: uids } },
          ],
        },
        {
          projection: {
            _id: 0,
            uid: 1,
            "procedureParlementaire.code": 1,
            "actesLegislatifs.acteLegislatif.actesLegislatifs.acteLegislatif.organeRef": 1,
            "initiateur.organes.organe.organeRef.uid": 1,
          },
        }
      )
      .toArray(),
  ]);

  const dossierParOrgane = new Map<string, string>();
  for (const d of dossiers) {
    const refs = JSON.stringify(d).match(/PO\d+/g) ?? [];
    for (const ref of refs) if (uids.includes(ref) && !dossierParOrgane.has(ref)) dossierParOrgane.set(ref, String(d.uid));
  }

  // Rapports. Ceux des missions d'information désignent la mission dans
  // « organesReferents », mais sont rangés dans un dossier « rapport
  // d'information sans mission » qui, lui, ne la cite pas ; ceux des
  // commissions d'enquête sont dans le dossier de la commission.
  const organesParDossier = new Map<string, string[]>();
  for (const [organe, dossier] of dossierParOrgane) organesParDossier.set(dossier, [...(organesParDossier.get(dossier) ?? []), organe]);
  const documents = await db
    .collection("documents")
    .find(
      {
        $or: [
          { "organesReferents.organeRef": { $in: uids }, "classification.type.code": "RINF" },
          { dossierRef: { $in: [...organesParDossier.keys()] }, "classification.type.code": { $in: ["RINF", "RAPP"] } },
        ],
      },
      {
        projection: {
          _id: 0,
          uid: 1,
          dossierRef: 1,
          "classification.type.code": 1,
          "classification.sousType.code": 1,
          "organesReferents.organeRef": 1,
          "cycleDeVie.chrono.dateDepot": 1,
          "titres.titrePrincipalCourt": 1,
          "titres.titrePrincipal": 1,
        },
      }
    )
    .toArray();
  // Procédure des dossiers : ceux des organes, puis ceux de leurs rapports.
  const procedureDossier = new Map<string, string>(
    dossiers.map((d) => [String(d.uid), String(objet(d.procedureParlementaire).code ?? "")])
  );
  const dossiersDesRapports = [...new Set(documents.map((d) => String(d.dossierRef ?? "")).filter(Boolean))].filter(
    (u) => !procedureDossier.has(u)
  );
  if (dossiersDesRapports.length > 0) {
    const autres = await db
      .collection("dossiers")
      .find({ uid: { $in: dossiersDesRapports } }, { projection: { _id: 0, uid: 1, "procedureParlementaire.code": 1 } })
      .toArray();
    for (const d of autres) procedureDossier.set(String(d.uid), String(objet(d.procedureParlementaire).code ?? ""));
  }
  const deControle = (dossier: string | null | undefined): dossier is string =>
    !!dossier && FAMILLES_DOSSIERS.controle.includes(procedureDossier.get(dossier) ?? "");

  const rapportsParOrgane = new Map<string, RapportControle[]>();
  for (const doc of documents) {
    const classification = objet(doc.classification);
    // Dans le dossier d'une commission d'enquête : son rapport d'enquête seulement.
    if (objet(classification.type).code === "RAPP" && objet(classification.sousType).code !== "ENQU") continue;
    const titres = objet(doc.titres);
    const dossierUid = doc.dossierRef ? String(doc.dossierRef) : null;
    const rapport: RapportControle = {
      uid: String(doc.uid),
      titre: String(titres.titrePrincipalCourt ?? titres.titrePrincipal ?? ""),
      dateDepot: valeur(objet(objet(doc.cycleDeVie).chrono).dateDepot),
      dossierUid,
    };
    const cibles = new Set([
      ...liste(objet(doc.organesReferents).organeRef).map(String).filter((u) => uids.includes(u)),
      ...(dossierUid ? (organesParDossier.get(dossierUid) ?? []) : []),
    ]);
    for (const cible of cibles) {
      const deja = rapportsParOrgane.get(cible) ?? [];
      if (!deja.some((x) => x.uid === rapport.uid)) rapportsParOrgane.set(cible, [...deja, rapport]);
    }
  }

  const parOrgane = new Map<string, Brut[]>();
  for (const r of reunions) {
    // Une réunion annulée n'est pas une activité.
    if (/annul/i.test(String(objet(r.cycleDeVie).etat ?? ""))) continue;
    const cle = String(r.organeReuniRef);
    parOrgane.set(cle, [...(parOrgane.get(cle) ?? []), r as Brut]);
  }

  const ilYA30 = maintenant - JOURS_PASSES * 86_400_000;
  return organes.map((o): OrganeControle => {
    const uid = String(o.uid);
    const type = o.codeType as TypeControle;
    const libelle = String(o.libelle ?? "");
    const lesReunions = (parOrgane.get(uid) ?? [])
      .map((r) => ({ t: Date.parse(String(r.timeStampDebut)), date: String(r.timeStampDebut), odj: lignesOdj(r.ODJ) }))
      .filter((r) => Number.isFinite(r.t))
      .sort((a, b) => a.t - b.t);
    const passees = lesReunions.filter((r) => r.t < maintenant);
    const futures = lesReunions.filter((r) => r.t >= maintenant);
    const reunions30 = passees.filter((r) => r.t >= ilYA30).length;
    const derniere = passees.at(-1) ?? null;
    const rapports = [...(rapportsParOrgane.get(uid) ?? [])].sort((a, b) =>
      String(b.dateDepot ?? "").localeCompare(String(a.dateDepot ?? ""))
    );
    // Déposé le jour même de la dernière réunion (souvent celle qui l'adopte) ou après.
    const depot = rapports[0]?.dateDepot ? Date.parse(rapports[0].dateDepot) : NaN;
    const rapportPublie =
      Number.isFinite(depot) && futures.length === 0 && (!derniere || derniere.t < depot + 86_400_000);
    const histogramme = Array.from({ length: SEMAINES_HISTOGRAMME }, (_, i) => {
      const fin = maintenant - (SEMAINES_HISTOGRAMME - 1 - i) * 7 * 86_400_000;
      return passees.filter((r) => r.t >= fin - 7 * 86_400_000 && r.t < fin).length;
    });
    return {
      uid,
      type,
      typeLibelle: TYPES_CONTROLE[type] ?? "Mission d'information",
      libelle,
      objet: objetDuLibelle(libelle),
      dateDebut: valeur(objet(o.viMoDe).dateDebut),
      dateFin: valeur(objet(o.viMoDe).dateFin),
      reunions30,
      aVenir: futures.length,
      prochaine: futures[0]?.date ?? null,
      derniere: derniere?.date ?? null,
      derniereAudition: derniere?.odj[0] ?? null,
      rapportEnCours: !rapportPublie && !!derniere && derniere.odj.some((l) => RAPPORT.test(l)),
      histogramme,
      score: reunions30 + 2 * futures.length,
      dossierUid: dossierParOrgane.get(uid) ?? rapports[0]?.dossierUid ?? null,
      rapports,
      rapportPublie,
      organeParent: typeof o.organeParent === "string" ? o.organeParent : null,
      dossiersRediriges: [...new Set([dossierParOrgane.get(uid), ...rapports.map((x) => x.dossierUid)].filter(deControle))],
    };
  });
}

const enCache = unstable_cache(chargerOrganesControle, ["organes-controle-v5"], { revalidate: 3600 });

/**
 * Commissions d'enquête et missions d'information de la législature : celles
 * qui ont une activité récente ou prévue d'abord (par score), puis les autres,
 * des plus récentes aux plus anciennes.
 */
export async function getOrganesControle(): Promise<OrganeControle[]> {
  try {
    const organes = await enCache();
    const actif = (o: OrganeControle) => o.score > 0;
    return [...organes].sort(
      (a, b) =>
        Number(actif(b)) - Number(actif(a)) ||
        b.score - a.score ||
        String(b.dateFin ?? b.rapports[0]?.dateDepot ?? b.dateDebut ?? "").localeCompare(
          String(a.dateFin ?? a.rapports[0]?.dateDepot ?? a.dateDebut ?? "")
        )
    );
  } catch (erreur) {
    console.error("getOrganesControle :", erreur);
    return [];
  }
}

/**
 * Organe de contrôle dont ce dossier n'est que l'enveloppe (création,
 * nominations, dépôt du rapport) : sa page en dit davantage.
 */
export async function organeDuDossier(dossierUid: string): Promise<string | null> {
  const organes = await getOrganesControle();
  return organes.find((o) => o.dossiersRediriges.includes(dossierUid))?.uid ?? null;
}

export type MembreControle = {
  acteurUid: string;
  slug: string;
  prenom: string;
  nom: string;
  qualite: string;
};

/** Ordre des fonctions dans la composition d'un organe. */
const RANG_QUALITE = (q: string) => {
  const s = q.toLowerCase();
  if (/^pr[ée]sident/.test(s)) return 0;
  if (/^rapporteu/.test(s)) return 1;
  if (/^vice-pr[ée]sident/.test(s)) return 2;
  if (/^secr[ée]taire/.test(s)) return 3;
  return 4;
};

/** Fiche d'un organe de contrôle : intitulé, dates, composition actuelle. */
export async function getOrganeControle(uid: string): Promise<{
  organe: OrganeControle;
  membres: MembreControle[];
} | null> {
  if (!/^PO\d+$/.test(uid)) return null;
  const organe = (await getOrganesControle()).find((o) => o.uid === uid);
  if (!organe) return null;
  try {
    const db = await getParlementDb();
    const acteurs = await db
      .collection("acteurs")
      .find(
        { "mandats.mandat.organes.organeRef": uid },
        { projection: { _id: 0, uid: 1, "etatCivil.ident.prenom": 1, "etatCivil.ident.nom": 1, "mandats.mandat": 1 } }
      )
      .toArray();
    const membres: MembreControle[] = [];
    for (const a of acteurs) {
      const ident = objet(objet(a.etatCivil).ident);
      const prenom = String(ident.prenom ?? "");
      const nom = String(ident.nom ?? "");
      const mandats = liste(objet(a.mandats).mandat)
        .map(objet)
        .filter((m) => JSON.stringify(m.organes ?? "").includes(`"${uid}"`));
      // Composition actuelle ; pour un organe achevé, la dernière connue.
      const enCours = mandats.filter((m) => !m.dateFin);
      const retenus = organe.dateFin || enCours.length === 0 ? mandats : enCours;
      const qualites = retenus.map((m) => String(objet(m.infosQualite).libQualiteSex ?? objet(m.infosQualite).codeQualite ?? "Membre"));
      if (qualites.length === 0) continue;
      // Une fonction (présidente, rapporteur…) prime sur « Membre ».
      const qualite = qualites.sort((x, y) => RANG_QUALITE(x) - RANG_QUALITE(y))[0];
      membres.push({ acteurUid: String(a.uid), slug: slugActeur(prenom, nom), prenom, nom, qualite });
    }
    membres.sort((x, y) => RANG_QUALITE(x.qualite) - RANG_QUALITE(y.qualite) || x.nom.localeCompare(y.nom, "fr"));
    return { organe, membres };
  } catch (erreur) {
    console.error("getOrganeControle :", erreur);
    return { organe, membres: [] };
  }
}
