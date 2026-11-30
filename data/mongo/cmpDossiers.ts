import { unstable_cache } from "next/cache";
import { getParlementDb } from "@/lib/mongodb";

/**
 * Commissions mixtes paritaires : une par texte, réunie quand l'Assemblée et
 * le Sénat ne s'accordent pas. Le dossier du texte porte l'étape « CMP » au
 * premier niveau de ses actes, avec l'organe de la commission : on en tire,
 * une fois par heure, le dossier de chaque CMP.
 *
 * Lecture seule.
 */

const ACTES = "actesLegislatifs.acteLegislatif";

type Brut = Record<string, unknown>;
const liste = (b: unknown): unknown[] => (Array.isArray(b) ? b : b == null ? [] : [b]);
const objet = (b: unknown): Brut => (b && typeof b === "object" && !Array.isArray(b) ? (b as Brut) : {});

/** Organe de la CMP → chemin de la page du dossier (/16/dossier/…). */
async function charger(): Promise<Record<string, string>> {
  const db = await getParlementDb();
  const dossiers = await db
    .collection("dossiers")
    .find(
      { dossierRef: null, chambre: { $ne: "SN" }, [`${ACTES}.codeActe`]: "CMP" },
      { projection: { _id: 0, uid: 1, legislature: 1, [`${ACTES}.codeActe`]: 1, [`${ACTES}.organeRef`]: 1 } }
    )
    .toArray();
  const parCmp: Record<string, string> = {};
  for (const d of dossiers) {
    for (const acte of liste(objet(d.actesLegislatifs).acteLegislatif).map(objet)) {
      if (acte.codeActe === "CMP" && typeof acte.organeRef === "string") {
        // Un texte né sous la législature précédente garde son numéro de législature.
        parCmp[acte.organeRef] = `/${d.legislature ?? "17"}/dossier/${d.uid}`;
      }
    }
  }
  return parCmp;
}

const enCache = unstable_cache(charger, ["cmp-dossiers-v1"], { revalidate: 3600 });

/** Page du dossier de chaque CMP, par uid d'organe (vide en cas d'erreur). */
export async function getDossiersDesCmp(): Promise<Record<string, string>> {
  try {
    return await enCache();
  } catch (erreur) {
    console.error("getDossiersDesCmp :", erreur);
    return {};
  }
}
