import { getParlementDb } from "@/lib/mongodb";
import { fetchTricoteuses } from "@/lib/fetchTricoteuses";
import { getReunionDuCompteRendu, getVideoReunion, type Video } from "@/data/getVideoReunion";

/**
 * Vidéo des questions orales (au Gouvernement, sans débat) d'un député.
 *
 * Aucune donnée ne relie une question à sa vidéo. On la retrouve ainsi :
 *  1. la question donne son auteur et la date de sa réponse au Journal
 *     officiel, le jour de la séance ou le lendemain ;
 *  2. parmi les interventions du député en séance publique dans les jours qui
 *     précèdent (API Tricoteuses, avec leur position dans la vidéo), on retient
 *     celle dont le texte recoupe le mieux la réponse publiée, qui reprend le
 *     compte rendu de l'échange ;
 *  3. son compte rendu mène à la réunion, et la réunion à sa vidéo.
 *
 * Mesuré sur 2026 : retrouvée pour toutes les questions au Gouvernement de
 * l'échantillon, et la moitié des questions orales sans débat (souvent posées
 * par un collègue à la place de l'auteur, dont l'intervention n'est alors pas
 * la sienne).
 */

export type VideoQuestion = {
  video: Video;
  /** Position de la question dans la vidéo, en secondes. */
  seconde: number;
  dateSeance: string;
};

type Intervention = {
  dateSeance: string;
  debatRefUid: string | null;
  stime: number | string | null;
  texte: string | null;
};

const API = process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL;
const UN_JOUR = 86_400_000;
/** La réponse paraît au JO le jour de la séance ou peu après. */
const JOURS_AVANT_REPONSE = 12;
/** Part minimale des mots de l'intervention présents dans la réponse publiée. */
const RECOUVREMENT_MINIMAL = 0.3;
/** Pages de 200 interventions au plus : au-delà, des questions très anciennes. */
const PAGES_MAX = 5;

/** Séance publique : compte rendu (CRS…) ou transcription de séance (TR-…IDS…). */
const SEANCE_PUBLIQUE = /^(CRS|TR-.*IDS)/;

const motsSignificatifs = (texte: string | null | undefined) =>
  new Set(
    String(texte ?? "")
      .replace(/<[^>]+>/g, " ")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((mot) => mot.length > 4)
  );

/** Interventions du député, des plus récentes jusqu'à la date donnée. */
async function interventionsDepuis(acteurUid: string, depuis: string): Promise<Intervention[]> {
  const toutes: Intervention[] = [];
  for (let page = 1; page <= PAGES_MAX; page++) {
    const parametres = new URLSearchParams({
      acteurRefUid: acteurUid,
      codeGrammaire: "PAROLE_GENERIQUE",
      sort: "dateSeance.desc",
      perPage: "200",
      page: String(page),
      select: "dateSeance,debatRefUid,stime,texte",
    });
    const reponse = await fetchTricoteuses(`${API}/interventions/?${parametres}`, { next: { revalidate: 3600 } });
    if (!reponse.ok) break;
    const { data } = (await reponse.json()) as { data?: Intervention[] };
    if (!Array.isArray(data) || data.length === 0) break;
    toutes.push(...data);
    const plusAncienne = String(data.at(-1)?.dateSeance ?? "");
    if (data.length < 200 || plusAncienne < depuis) break;
  }
  return toutes;
}

/** Questions orales, par uid : celles de 17e législature et des suivantes. */
const UID_ORALE = /^QANR5L\d+Q(G|OSD)\d+$/;

/**
 * Vidéos de questions orales, par uid de question (absentes si introuvables).
 * Avec `acteurUid`, les questions d'un autre auteur sont ignorées (onglet d'un
 * député) ; sans, chaque question est cherchée parmi les interventions de son
 * auteur (résultats de recherche, auteurs mêlés).
 */
export async function getVideosDesQuestions(
  questionUids: string[],
  acteurUid?: string
): Promise<Record<string, VideoQuestion>> {
  const uids = [...new Set(questionUids)].filter((uid) => UID_ORALE.test(uid)).slice(0, 50);
  if (uids.length === 0) return {};

  const db = await getParlementDb();
  const questions = await db
    .collection("questions")
    .find(
      { uid: { $in: uids }, ...(acteurUid ? { "auteur.identite.acteurRef": acteurUid } : {}) },
      {
        projection: {
          _id: 0,
          uid: 1,
          "auteur.identite.acteurRef": 1,
          "cloture.dateCloture": 1,
          "textesReponse.texteReponse": 1,
        },
      }
    )
    .toArray();

  // Une recherche d'interventions par auteur.
  const parAuteur = new Map<string, QuestionBrute[]>();
  for (const q of questions) {
    const auteur = q.auteur?.identite?.acteurRef;
    if (typeof auteur !== "string") continue;
    parAuteur.set(auteur, [...(parAuteur.get(auteur) ?? []), q as QuestionBrute]);
  }
  const parties = await Promise.all([...parAuteur].map(([auteur, liste]) => videosDUnAuteur(auteur, liste)));
  return Object.assign({}, ...parties);
}

/** Question telle que lue en base (champs utiles seulement). */
type QuestionBrute = { uid?: unknown; cloture?: { dateCloture?: unknown }; textesReponse?: { texteReponse?: unknown } };

async function videosDUnAuteur(acteurUid: string, questions: QuestionBrute[]): Promise<Record<string, VideoQuestion>> {
  // Fenêtre de chaque question : les jours qui précèdent la réponse au JO.
  const fenetres = questions
    .map((q) => {
      const fin = typeof q.cloture?.dateCloture === "string" ? q.cloture.dateCloture.slice(0, 10) : null;
      const reponses = [q.textesReponse?.texteReponse ?? []].flat() as { texte?: string }[];
      const texte = reponses.map((r) => r?.texte ?? "").join(" ");
      if (!fin || !texte) return null;
      const debut = new Date(Date.parse(fin) - JOURS_AVANT_REPONSE * UN_JOUR).toISOString().slice(0, 10);
      return { uid: String(q.uid), debut, fin, mots: motsSignificatifs(texte) };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);
  if (fenetres.length === 0) return {};

  const depuis = fenetres.reduce((min, f) => (f.debut < min ? f.debut : min), fenetres[0].debut);
  let interventions: Intervention[];
  try {
    interventions = (await interventionsDepuis(acteurUid, depuis)).filter(
      (i) => SEANCE_PUBLIQUE.test(i.debatRefUid ?? "") && i.stime != null && Number.isFinite(Number(i.stime))
    );
  } catch (erreur) {
    console.warn("getVideosDesQuestions : interventions indisponibles", acteurUid, erreur);
    return {};
  }

  const resultats = await Promise.all(
    fenetres.map(async (f) => {
      let meilleure: Intervention | null = null;
      let score = 0;
      for (const intervention of interventions) {
        const jour = String(intervention.dateSeance).slice(0, 10);
        if (jour < f.debut || jour > f.fin) continue;
        const mots = motsSignificatifs(intervention.texte);
        if (mots.size === 0) continue;
        let communs = 0;
        for (const mot of mots) if (f.mots.has(mot)) communs++;
        const part = communs / mots.size;
        if (part > score) {
          score = part;
          meilleure = intervention;
        }
      }
      if (!meilleure || score < RECOUVREMENT_MINIMAL) return null;
      const video = await getVideoReunion(await getReunionDuCompteRendu(meilleure.debatRefUid));
      if (!video) return null;
      return [f.uid, { video, seconde: Number(meilleure.stime), dateSeance: meilleure.dateSeance }] as const;
    })
  );
  return Object.fromEntries(resultats.filter((r): r is NonNullable<typeof r> => r !== null));
}
