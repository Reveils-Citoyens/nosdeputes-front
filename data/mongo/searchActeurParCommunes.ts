import { getParlementDb } from "@/lib/mongodb";
import type { ActeurSearchResult } from "./searchActeurParNom";
import communeToCirco from "@/data/commune-to-circo.json";

/** Circonscription : département (« 01 », « 2A », « 75 ») et numéro. */
export type Circonscription = { d: string; c: number };

/**
 * Commune (code INSEE) → circonscription, tiré des résultats officiels des
 * législatives. Une seule circonscription par commune : celles qu'un découpage
 * partage (Boulogne-Billancourt…) n'en donnent qu'une.
 */
const circoParCommune = communeToCirco as Record<string, Circonscription>;

const premieres = (d: string, n: number): Circonscription[] =>
  Array.from({ length: n }, (_, i) => ({ d, c: i + 1 }));

/**
 * Paris, Lyon et Marseille : chaque arrondissement relève d'une à trois
 * circonscriptions, et la table ci-dessus n'en donne qu'une pour toute la
 * ville. Ce sont, ensemble, les 18 circonscriptions de Paris, les 4 premières
 * du Rhône et les 7 premières des Bouches-du-Rhône (découpage de 2010,
 * recoupé arrondissement par arrondissement sur territoires.code4code.eu).
 */
export const CIRCOS_PLM: Record<string, Circonscription[]> = {
  "75056": premieres("75", 18), // Paris
  "69123": premieres("69", 4), // Lyon
  "13055": premieres("13", 7), // Marseille
};

/** Circonscriptions qui couvrent ces communes, sans doublon. */
export function circonscriptionsDesCommunes(codesInsee: string[]): Circonscription[] {
  const parCle = new Map<string, Circonscription>();
  for (const code of codesInsee) {
    const circos = CIRCOS_PLM[code] ?? (circoParCommune[code] ? [circoParCommune[code]] : []);
    for (const circo of circos) parCle.set(`${circo.d}-${circo.c}`, circo);
  }
  return [...parCle.values()];
}

/**
 * Députés en exercice élus dans les circonscriptions qui couvrent ces
 * communes : le repli de la recherche par code postal, quand l'API des
 * circonscriptions ne donne rien d'exploitable. Pour Paris, Lyon et Marseille,
 * ce sont tous les députés de la ville : trop large, mais mieux qu'aucun.
 *
 * Le groupe n'est donné que par son uid ; l'appelant l'enrichit.
 */
export async function searchActeurParCommunes(codesInsee: string[]): Promise<ActeurSearchResult[]> {
  const circos = circonscriptionsDesCommunes(codesInsee);
  if (circos.length === 0) return [];

  const db = await getParlementDb();
  const lignes = await db
    .collection("acteurs")
    .aggregate([
      {
        $match: {
          $or: circos.map(({ d, c }) => ({
            "mandats.mandat": {
              $elemMatch: {
                legislature: "17",
                typeOrgane: "ASSEMBLEE",
                dateFin: null,
                "election.lieu.numDepartement": d,
                // Stocké en texte : « 2 », pas 2.
                "election.lieu.numCirco": String(c),
              },
            },
          })),
        },
      },
      {
        $project: {
          _id: 0,
          uid: 1,
          prenom: "$etatCivil.ident.prenom",
          nom: "$etatCivil.ident.nom",
          mandatAN: {
            $first: {
              $filter: {
                input: "$mandats.mandat",
                as: "m",
                cond: {
                  $and: [
                    { $eq: ["$$m.legislature", "17"] },
                    { $eq: ["$$m.typeOrgane", "ASSEMBLEE"] },
                    { $eq: [{ $ifNull: ["$$m.dateFin", null] }, null] },
                  ],
                },
              },
            },
          },
          // Le groupe actuel : un député a pu en changer.
          mandatGP: {
            $first: {
              $filter: {
                input: "$mandats.mandat",
                as: "m",
                cond: {
                  $and: [
                    { $eq: ["$$m.typeOrgane", "GP"] },
                    { $eq: [{ $ifNull: ["$$m.dateFin", null] }, null] },
                  ],
                },
              },
            },
          },
        },
      },
    ])
    .toArray();

  return lignes
    .map((l) => {
      const lieu = l.mandatAN?.election?.lieu;
      const numCirco = parseInt(lieu?.numCirco ?? "", 10);
      return {
        uid: l.uid as string,
        prenom: l.prenom as string,
        nom: l.nom as string,
        numCirco: Number.isNaN(numCirco) ? null : numCirco,
        numDepartement: (lieu?.numDepartement as string | undefined) ?? null,
        departement: (lieu?.departement as string | undefined) ?? null,
        groupeParlementaireUid: (l.mandatGP?.organes?.organeRef as string | undefined) ?? null,
        groupeParlementaire: null,
        score: 1,
        mandatAcheve: false,
      };
    })
    .sort(
      (a, b) =>
        (a.numDepartement ?? "").localeCompare(b.numDepartement ?? "") ||
        (a.numCirco ?? 0) - (b.numCirco ?? 0)
    );
}
