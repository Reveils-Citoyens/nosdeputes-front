import { getParlementDb } from "@/lib/mongodb";

/**
 * Recherche plein texte dans les débats, sur la collection `interventions`
 * (une prise de parole par document, tirée des comptes rendus :
 * scripts/indexer_interventions.mjs) et son index Atlas Search
 * `interventions_search` (scripts/creer_index_recherche_interventions.mjs).
 *
 * Mêmes règles que la recherche de l'API Tricoteuses qu'elle remplace : une
 * requête de plusieurs mots est une expression exacte (« fin de vie » ne
 * ramène pas toute intervention où figurent « fin » et « vie ») ; un mot seul
 * est cherché avec ses flexions. Accents et majuscules indifférents.
 *
 * Les fonctions lèvent une erreur si l'index manque ou n'est pas prêt :
 * l'appelant se replie alors sur l'API.
 */

const INDEX = "interventions_search";
const LEGISLATURE = 17;
const CHEMIN = { value: "texte", multi: "racines" };

export type InterventionTrouvee = {
  uid: string;
  texte: string;
  orateur: string | null;
  acteurRefUid: string | null;
  dateSeance: string | null;
  debatRefUid: string | null;
  reunionRefUid: string | null;
  dossierRefUid: string | null;
  pointOdjRefUid: string | null;
  type: "seance" | "commission" | null;
  ordreAbsoluSeance: number | null;
};

/**
 * Pertinence pondérée par la longueur de l'intervention (log) : le score
 * Atlas favorise les textes courts, si bien que « Utilisez l'intelligence
 * artificielle ! » passait devant un exposé de dix minutes sur le sujet.
 * Comme le faisait l'API, les interventions de fond viennent d'abord.
 */
const SCORE_PONDERE = {
  function: { multiply: [{ score: "relevance" }, { log1p: { path: { value: "longueur", undefined: 1 } } }] },
};

/**
 * Clause Atlas : expression exacte pour plusieurs mots, mot avec ses flexions
 * sinon. `pondere` : score pondéré par la longueur (tri par pertinence).
 */
export function clauseInterventions(query: string, { pondere = false }: { pondere?: boolean } = {}) {
  const requete = query.trim().replace(/\s+/g, " ").replace(/^"(.*)"$/, "$1").trim();
  const score = pondere ? { score: SCORE_PONDERE } : {};
  return requete.includes(" ") || query.includes('"')
    ? { phrase: { query: requete, path: CHEMIN, ...score } }
    : { text: { query: requete, path: CHEMIN, ...score } };
}

const FILTRE_LEGISLATURE = { equals: { path: "legislature", value: LEGISLATURE } };

/**
 * Interventions qui contiennent la requête, une page à la fois : par
 * pertinence, ou des plus récentes aux plus anciennes (`tri: "date"`).
 */
export async function chercherInterventions(
  query: string,
  { page = 1, perPage = 10, tri }: { page?: number; perPage?: number; tri?: "date" } = {}
): Promise<{ items: InterventionTrouvee[]; total: number }> {
  const db = await getParlementDb();
  const resultats = await db
    .collection("interventions")
    .aggregate([
      {
        $search: {
          index: INDEX,
          compound: { must: [clauseInterventions(query, { pondere: tri !== "date" })], filter: [FILTRE_LEGISLATURE] },
          ...(tri === "date" ? { sort: { date: -1 } } : {}),
          count: { type: "total" },
        },
      },
      { $skip: (page - 1) * perPage },
      { $limit: perPage },
      {
        $project: {
          _id: 0,
          uid: 1,
          texte: 1,
          orateur: 1,
          acteurRefUid: 1,
          dateSeance: 1,
          debatRefUid: 1,
          reunionRefUid: 1,
          dossierRefUid: 1,
          pointOdjRefUid: 1,
          type: 1,
          ordreAbsoluSeance: 1,
          meta: "$$SEARCH_META",
        },
      },
    ])
    .toArray();
  const total = Number(resultats[0]?.meta?.count?.total ?? 0);
  const items = resultats.map(({ meta: _meta, ...reste }) => reste as unknown as InterventionTrouvee);
  return { items, total };
}

/**
 * Interventions et débats (comptes rendus) qui contiennent la requête depuis
 * une date : pour les alertes.
 */
export async function compterInterventionsDepuis(
  query: string,
  depuis: Date
): Promise<{ interventions: number; debats: number }> {
  const db = await getParlementDb();
  const parDebat = await db
    .collection("interventions")
    .aggregate([
      {
        $search: {
          index: INDEX,
          compound: {
            must: [clauseInterventions(query)],
            filter: [FILTRE_LEGISLATURE, { range: { path: "date", gt: depuis } }],
          },
        },
      },
      { $group: { _id: "$debatRefUid", n: { $sum: 1 } } },
    ])
    .toArray();
  return { interventions: parDebat.reduce((somme, d) => somme + Number(d.n), 0), debats: parDebat.length };
}

/**
 * Débats de l'API que notre base couvre déjà, parmi ceux donnés : le compte
 * rendu lui-même, ou un autre de la même réunion. Une séance a souvent deux
 * versions dans l'API, la transcription provisoire (« TR-…IDS31067 ») et le
 * compte rendu officiel (« CRSAN…N076 ») : quand nous avons le second, la
 * première ferait doublon. Les autres débats (transcriptions des derniers
 * jours, comptes rendus pas encore importés) ne se trouvent que dans l'API.
 */
export async function debatsCouverts(
  debats: { debatRefUid?: string | null; reunionRefUid?: string | null }[]
): Promise<Set<string>> {
  const comptesRendus = [...new Set(debats.map((d) => d.debatRefUid).filter((u): u is string => !!u))];
  if (comptesRendus.length === 0) return new Set();
  // Réunion d'une transcription : « TR-ANR5L17S2027IDS31067 » → « RUANR5L17S2027IDS31067 ».
  const reunionDe = (d: { debatRefUid?: string | null; reunionRefUid?: string | null }) =>
    d.reunionRefUid ?? (d.debatRefUid?.startsWith("TR-") ? `RU${d.debatRefUid.slice(3)}` : null);
  const reunions = [...new Set(debats.map(reunionDe).filter((u): u is string => !!u))];

  const db = await getParlementDb();
  const [presents, reunionsPresentes] = await Promise.all([
    db
      .collection("interventions_sources")
      .find({ _id: { $in: comptesRendus } } as Record<string, unknown>, { projection: { _id: 1 } })
      .toArray(),
    reunions.length
      ? db.collection("interventions").distinct("reunionRefUid", { reunionRefUid: { $in: reunions } })
      : Promise.resolve([] as unknown[]),
  ]);
  const crPresents = new Set(presents.map((p) => String(p._id)));
  const reunionsCouvertes = new Set(reunionsPresentes.map(String));
  return new Set(
    debats
      .filter((d) => d.debatRefUid && (crPresents.has(d.debatRefUid) || reunionsCouvertes.has(reunionDe(d) ?? "")))
      .map((d) => d.debatRefUid as string)
  );
}
