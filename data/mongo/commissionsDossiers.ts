import { unstable_cache } from "next/cache";
import { getParlementDb } from "@/lib/mongodb";

/**
 * Commissions permanentes et dossiers dont elles sont saisies au fond : celle
 * qui examine le texte, nomme le rapporteur et vote les amendements en
 * commission. Une seule par dossier. Les saisies pour avis (une cinquantaine
 * par législature) ne comptent pas.
 *
 * L'acte de saisie est enfoui dans l'arbre des actes : on le lit une fois par
 * heure, à sa profondeur fixe (lecture AN > travaux des commissions > saisie
 * au fond), plutôt qu'à chaque requête.
 *
 * Lecture seule.
 */

const LEGISLATURE = "17";
const CHEMIN = "actesLegislatifs.acteLegislatif.actesLegislatifs.acteLegislatif.actesLegislatifs.acteLegislatif";
const FOND = /^AN\d?-COM-FOND/;

export type CommissionPermanente = {
  uid: string;
  /** Intitulé court : « Lois », « Affaires sociales »… */
  libelle: string;
};

type Brut = Record<string, unknown>;
const liste = (b: unknown): unknown[] => (Array.isArray(b) ? b : b == null ? [] : [b]);
const objet = (b: unknown): Brut => (b && typeof b === "object" && !Array.isArray(b) ? (b as Brut) : {});

/** Actes à la profondeur de la saisie au fond, quelle que soit la lecture. */
function actesDeSaisie(dossier: Brut): Brut[] {
  let niveau: unknown[] = [dossier];
  for (let i = 0; i < 3; i++) {
    niveau = niveau.flatMap((n) => liste(objet(objet(n).actesLegislatifs).acteLegislatif));
  }
  return niveau.map(objet);
}

async function charger(): Promise<{ commissions: CommissionPermanente[]; dossiers: Record<string, string[]> }> {
  const db = await getParlementDb();
  const organes = await db
    .collection("organes")
    .find({ codeType: "COMPER", "viMoDe.dateFin": null }, { projection: { _id: 0, uid: 1, libelleAbrege: 1, libelle: 1 } })
    .toArray();
  const uids = new Set(organes.map((o) => String(o.uid)));
  const dossiers = await db
    .collection("dossiers")
    .find(
      { legislature: LEGISLATURE, dossierRef: null, chambre: { $ne: "SN" }, [`${CHEMIN}.codeActe`]: { $regex: FOND } },
      { projection: { _id: 0, uid: 1, [`${CHEMIN}.codeActe`]: 1, [`${CHEMIN}.organeRef`]: 1 } }
    )
    .toArray();
  const parCommission: Record<string, string[]> = {};
  for (const d of dossiers) {
    const commission = actesDeSaisie(d as Brut).find(
      (a) => FOND.test(String(a.codeActe ?? "")) && uids.has(String(a.organeRef ?? ""))
    )?.organeRef;
    if (commission) (parCommission[String(commission)] ??= []).push(String(d.uid));
  }
  const commissions = organes
    .map((o) => ({ uid: String(o.uid), libelle: String(o.libelleAbrege ?? o.libelle ?? "") }))
    .sort((a, b) => a.libelle.localeCompare(b.libelle, "fr"));
  return { commissions, dossiers: parCommission };
}

const enCache = unstable_cache(charger, ["commissions-dossiers-v1"], { revalidate: 3600 });

/** Commissions permanentes en fonction, par ordre alphabétique. */
export async function getCommissionsPermanentes(): Promise<CommissionPermanente[]> {
  try {
    return (await enCache()).commissions;
  } catch (erreur) {
    console.error("getCommissionsPermanentes :", erreur);
    return [];
  }
}

/** Dossiers dont la commission est saisie au fond (liste vide si inconnue). */
export async function dossiersDeCommission(commissionUid: string): Promise<string[]> {
  if (!/^PO\d+$/.test(commissionUid)) return [];
  return (await enCache()).dossiers[commissionUid] ?? [];
}
