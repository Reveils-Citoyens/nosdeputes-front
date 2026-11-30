import { getParlementDb } from "@/lib/mongodb";
import { unique } from "@/utils/unique";
import { cacheTricoteuses } from "./cacheTricoteuses";
import { fetchTricoteuses } from "@/lib/fetchTricoteuses";
import { urlCompteRendu } from "@/lib/sourcesAN";
import { TYPES_CONTROLE } from "@/data/mongo/controleAN";

/**
 * Recherche plein-texte dans le verbatim des débats (séance + commission) :
 * notre base (collection `interventions`, data/mongo/searchInterventionsMongo.ts)
 * d'abord, l'API Tricoteuses (`/interventions?search=`) en complément pour les
 * débats qu'elle seule connaît encore, et en repli.
 *
 * Chaque résultat est ensuite enrichi d'un lien profond (`href`) vers la bonne
 * page dossier, en résolvant le dossier de deux manières :
 *   - directement via `dossierRefUid` ;
 *   - sinon via `reunionRefUid → organe → dossier` (titre identique), ce qui
 *     récupère les auditions de missions/commissions d'enquête non rattachées
 *     à un dossier dans la donnée brute.
 */
export type DebatSearchResult = {
  uid: string;
  texte: string;
  orateur: string | null;
  acteurRefUid: string | null;
  dateSeance: string | null;
  debatRefUid: string | null;
  reunionRefUid: string | null;
  dossierRefUid: string | null;
  /** Point de l'ordre du jour de la réunion, quand l'API le renseigne. */
  pointOdjRefUid: string | null;
  type: "seance" | "commission" | null;
  dossierUid: string | null;
  /** Intitulé du dossier législatif dont il est question, s'il est résolu. */
  dossierTitre: string | null;
  /** Page du dossier (aperçu), distincte du lien vers le compte rendu. */
  dossierHref: string | null;
  href: string | null;
  /** Slug du député quand l'orateur est un acteur AN (sinon intervenant extérieur). */
  deputeSlug: string | null;
  /** Position de l'intervention dans le compte rendu. */
  ordreAbsoluSeance: number | null;
  /**
   * Lieu et sujet du débat quand il ne se rattache à aucun dossier (audition,
   * table ronde…) : « Commission des affaires étrangères · Table ronde sur… ».
   */
  contexte: string | null;
  /** Compte rendu officiel de l'Assemblée, à défaut de page du débat sur le site. */
  lienOfficiel: string | null;
};

/** Slug député — identique au toSlug utilisé dans les liens de l'app. */
function toSlug(prenom: string, nom: string): string {
  return `${prenom}-${nom}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function debatType(uid: string | null): "seance" | "commission" | null {
  if (!uid) return null;
  if (uid.startsWith("CRS")) return "seance";
  if (uid.startsWith("CRC")) return "commission";
  // Transcriptions vidéo (« TR-ANR5L17S2026IDC… ») : le type se lit dans
  // l'identifiant de la réunion, IDC pour une commission, IDS pour la séance.
  if (uid.startsWith("TR-")) {
    if (uid.includes("IDC")) return "commission";
    if (uid.includes("IDS")) return "seance";
  }
  return null;
}

const DOSSIER_UID = /DLR\d+L\d+N\d+/g;

/**
 * Dossier d'une intervention d'après l'ordre du jour de sa réunion : celui du
 * point auquel elle se rattache s'il est connu, sinon l'unique dossier cité.
 * Plusieurs dossiers sans point précis → aucun, plutôt qu'un lien au hasard.
 */
function dossierDeLOrdreDuJour(odj: any, pointOdjRefUid: string | null): string | null {
  if (!odj) return null;
  const points = ([] as any[]).concat(odj.pointsODJ?.pointODJ ?? []);
  const point = pointOdjRefUid ? points.find((p) => p?.uid === pointOdjRefUid) : null;
  const cites = [...new Set(JSON.stringify(point?.dossiersLegislatifsRefs ?? odj).match(DOSSIER_UID) ?? [])];
  return cites.length === 1 ? cites[0] : null;
}

function legislatureFrom(uid: string | null): string | null {
  if (!uid) return null;
  const m = uid.match(/L(\d+)/);
  return m ? m[1] : null;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

type DossierInfo = { uid: string; leg: string | null; code: string | null; titre: string | null };

function avecAncre(href: string | null, ordre: number | null): string | null {
  return href && ordre != null ? `${href}#p-${ordre}` : href;
}

function buildHref(
  info: DossierInfo | null,
  debatRefUid: string | null,
  type: "seance" | "commission" | null
): string | null {
  if (!info || !info.leg || !debatRefUid) return null;
  // Missions d'information / commissions d'enquête → onglet comptes-rendus.
  if (info.code === "9" || info.code === "10") {
    return `/${info.leg}/dossier/${info.uid}/comptes-rendus/${debatRefUid}`;
  }
  if (type === "seance") return `/${info.leg}/dossier/${info.uid}/debat/${debatRefUid}`;
  if (type === "commission") return `/${info.leg}/dossier/${info.uid}/commission/${debatRefUid}`;
  return null;
}

type BaseResult = Omit<
  DebatSearchResult,
  "dossierUid" | "dossierTitre" | "dossierHref" | "href" | "deputeSlug" | "contexte" | "lienOfficiel"
>;

/* eslint-disable @typescript-eslint/no-explicit-any */
async function enrichWithHref(
  items: BaseResult[]
): Promise<DebatSearchResult[]> {
  if (items.length === 0) return [];
  try {
    const db = await getParlementDb();

    // Réunions de toutes les interventions sans dossier : leur ordre du jour
    // désigne souvent le texte examiné (transcriptions de commission surtout).
    const reunionsSansDossier = unique(
      items.filter((i) => !i.dossierRefUid && i.reunionRefUid).map((i) => i.reunionRefUid)
    ) as string[];
    // Résolution des orateurs députés (acteurRefUid) → slug pour lier la fiche.
    // Indépendante des réunions : les deux lectures partent ensemble.
    const acteurUids = unique(items.map((i) => i.acteurRefUid).filter(Boolean)) as string[];
    const [reunionsOdj, acteurs] = await Promise.all([
      reunionsSansDossier.length
        ? db
            .collection("reunions")
            .find({ uid: { $in: reunionsSansDossier } }, { projection: { _id: 0, uid: 1, ODJ: 1, organeReuniRef: 1 } })
            .toArray()
        : Promise.resolve([]),
      acteurUids.length
        ? db
            .collection("acteurs")
            .find(
              { uid: { $in: acteurUids } },
              { projection: { _id: 0, uid: 1, "etatCivil.ident.prenom": 1, "etatCivil.ident.nom": 1 } }
            )
            .toArray()
        : Promise.resolve([]),
    ]);
    const odjParReunion = new Map<string, any>(reunionsOdj.map((r: any) => [r.uid, r.ODJ]));
    const dossierParIntervention = new Map<string, string>();
    for (const i of items) {
      const uid = i.dossierRefUid
        ?? (i.reunionRefUid ? dossierDeLOrdreDuJour(odjParReunion.get(i.reunionRefUid), i.pointOdjRefUid) : null);
      if (uid) dossierParIntervention.set(i.uid, uid);
    }

    const directUids = unique([...dossierParIntervention.values()]) as string[];

    const acteurToSlug = new Map<string, string>(
      acteurs
        .map((a: any) => {
          const ident = a.etatCivil?.ident;
          if (!ident?.prenom || !ident?.nom) return null;
          return [a.uid, toSlug(ident.prenom, ident.nom)] as [string, string];
        })
        .filter(Boolean) as [string, string][]
    );

    const directDocs = directUids.length
      ? await db
          .collection("dossiers")
          .find(
            { uid: { $in: directUids } },
            {
              projection: {
                _id: 0, uid: 1, legislature: 1, "procedureParlementaire.code": 1,
                "titreDossier.titre": 1, "titres.titrePrincipal": 1,
              },
            }
          )
          .toArray()
      : [];

    const directMap = new Map<string, DossierInfo>(
      directDocs.map((d: any) => [
        d.uid,
        {
          uid: d.uid,
          leg: d.legislature != null ? String(d.legislature) : null,
          code: d.procedureParlementaire?.code ?? null,
          titre: d.titreDossier?.titre ?? d.titres?.titrePrincipal ?? null,
        },
      ])
    );

    // Chaîne réunion → organe → dossier (par titre) pour les auditions sans dossier.
    const reuToOrg = new Map<string, string>(
      reunionsOdj.filter((r: any) => r.organeReuniRef).map((r: any) => [r.uid, r.organeReuniRef])
    );
    const organeUids = unique([...reuToOrg.values()]) as string[];
    const organes = organeUids.length
      ? await db
          .collection("organes")
          .find({ uid: { $in: organeUids } }, { projection: { _id: 0, uid: 1, libelle: 1 } })
          .toArray()
      : [];
    const orgToTitre = new Map<string, string>(organes.map((o: any) => [o.uid, o.libelle]));
    const titres = unique([...orgToTitre.values()]) as string[];
    const missionDocs = titres.length
      ? await db
          .collection("dossiers")
          .find(
            { "titreDossier.titre": { $in: titres }, "procedureParlementaire.code": { $in: ["9", "10"] } },
            { projection: { _id: 0, uid: 1, legislature: 1, "titreDossier.titre": 1, "procedureParlementaire.code": 1 } }
          )
          .toArray()
      : [];
    const titreToDossier = new Map<string, DossierInfo>(
      missionDocs.map((d: any) => [
        d.titreDossier?.titre,
        {
          uid: d.uid,
          leg: d.legislature != null ? String(d.legislature) : null,
          code: d.procedureParlementaire?.code ?? null,
          titre: d.titreDossier?.titre ?? null,
        },
      ])
    );

    // Commissions d'enquête et missions d'information : leurs réunions ont leur
    // page (/controle/…), plus utile que leur dossier, qui ne contient guère
    // que le rapport. L'organe se lit dans l'identifiant du compte rendu de
    // commission (« CRCANR5L17S2026PO878304N042 »), sinon dans la réunion.
    const organeDe = (i: BaseResult) =>
      (i.debatRefUid?.startsWith("CRC") ? i.debatRefUid.match(/PO\d+/)?.[0] : undefined) ??
      (i.reunionRefUid ? reuToOrg.get(i.reunionRefUid) : undefined) ??
      null;
    const organesCandidats = unique(items.map(organeDe).filter(Boolean)) as string[];
    const organesControle = new Map<string, string>(
      organesCandidats.length
        ? (
            await db
              .collection("organes")
              .find(
                { uid: { $in: organesCandidats }, codeType: { $in: Object.keys(TYPES_CONTROLE) } },
                { projection: { _id: 0, uid: 1, libelle: 1 } }
              )
              .toArray()
          ).map((o: any) => [o.uid, o.libelle])
        : []
    );

    const resultats: DebatSearchResult[] = items.map((i) => {
      const organeControle = organeDe(i);
      if (organeControle && organesControle.has(organeControle) && i.debatRefUid) {
        return {
          ...i,
          dossierUid: null,
          dossierTitre: organesControle.get(organeControle) ?? null,
          dossierHref: `/controle/${organeControle}`,
          href: avecAncre(`/controle/${organeControle}/comptes-rendus/${i.debatRefUid}`, i.ordreAbsoluSeance),
          deputeSlug: i.acteurRefUid ? acteurToSlug.get(i.acteurRefUid) ?? null : null,
          contexte: null,
          lienOfficiel: null,
        };
      }
      let info: DossierInfo | null = null;
      const dossierUid = dossierParIntervention.get(i.uid);
      if (dossierUid && directMap.has(dossierUid)) {
        info = directMap.get(dossierUid)!;
      } else if (i.reunionRefUid) {
        const orgUid = reuToOrg.get(i.reunionRefUid);
        const titre = orgUid ? orgToTitre.get(orgUid) : null;
        info = titre ? titreToDossier.get(titre) ?? null : null;
      }
      return {
        ...i,
        dossierUid: info?.uid ?? null,
        dossierTitre: info?.titre ?? null,
        dossierHref: info?.uid && info.leg ? `/${info.leg}/dossier/${info.uid}` : null,
        // Ancre de l'intervention : la page du débat s'y positionne.
        href: avecAncre(buildHref(info, i.debatRefUid, i.type), i.ordreAbsoluSeance),
        deputeSlug: i.acteurRefUid ? acteurToSlug.get(i.acteurRefUid) ?? null : null,
        contexte: null,
        lienOfficiel: null,
      };
    });
    return await completerSansDossier(resultats);
  } catch (error) {
    console.error("[searchInterventions] enrichissement erreur:", error);
    return items.map((i) => ({
      ...i,
      dossierUid: null,
      dossierTitre: null,
      dossierHref: null,
      href: null,
      deputeSlug: null,
      contexte: null,
      lienOfficiel: urlCompteRendu(i.debatRefUid),
    }));
  }
}

/**
 * Résultats sans dossier : même résolution que l'onglet Travaux des députés
 * (numéro du texte cité dans le compte rendu, ordre du jour, titre des
 * dossiers). S'il n'y a vraiment pas de dossier — audition, table ronde —, le
 * lieu et le sujet de la réunion, et le compte rendu officiel.
 */
async function completerSansDossier(resultats: DebatSearchResult[]): Promise<DebatSearchResult[]> {
  // Sans dossier ni lien : une réunion de contrôle a déjà le sien (/controle/…).
  const aCompleter = resultats.filter((r) => !r.dossierUid && !r.href && r.debatRefUid && r.type);
  if (aCompleter.length === 0) return resultats;
  try {
    const { resumerDebats } = await import("@/data/mongo/interventionsActeurAN");
    const debats = await resumerDebats(
      aCompleter.map((r) => ({
        compteRenduUid: r.debatRefUid!,
        date: (r.dateSeance ?? "").slice(0, 10),
        type: r.type!,
        paragraphes: r.ordreAbsoluSeance != null ? [{ ordre: r.ordreAbsoluSeance, presidence: false }] : [],
        reunionRefUid: r.reunionRefUid,
      }))
    );
    const parResultat = new Map(aCompleter.map((r, i) => [r.uid, debats[i]]));
    return resultats.map((r) => {
      const debat = parResultat.get(r.uid);
      if (!debat) return r;
      if (debat.dossierUid && debat.dossierLegislature && !debat.lienExterne) {
        return {
          ...r,
          dossierUid: debat.dossierUid,
          dossierTitre: debat.dossierTitre,
          dossierHref: `/${debat.dossierLegislature}/dossier/${debat.dossierUid}`,
          href: debat.lien,
        };
      }
      const sujet = debat.sujet && !/^(séance publique|réunion de commission)$/i.test(debat.sujet) ? debat.sujet : null;
      return {
        ...r,
        contexte: [debat.lieu, sujet].filter(Boolean).join(" · ") || null,
        lienOfficiel: urlCompteRendu(r.debatRefUid),
      };
    });
  } catch (erreur) {
    console.error("[searchInterventions] résolution des débats sans dossier :", erreur);
    return resultats.map((r) => (r.dossierUid || r.href ? r : { ...r, lienOfficiel: urlCompteRendu(r.debatRefUid) }));
  }
}

const CHAMPS_INTERVENTION =
  "uid,texte,orateur,acteurRefUid,dateSeance,debatRefUid,reunionRefUid,dossierRefUid,pointOdjRefUid,ordreAbsoluSeance";

/**
 * Longueur transmise au navigateur : la carte n'affiche que le début de
 * l'intervention (240 caractères), alors qu'une intervention peut dépasser
 * 20 000 caractères.
 */
const LONGUEUR_EXTRAIT = 400;

function extrait(texte: string): string {
  return texte.length > LONGUEUR_EXTRAIT ? `${texte.slice(0, LONGUEUR_EXTRAIT).trimEnd()}…` : texte;
}

/**
 * Requête transmise à l'API : une requête de plusieurs mots est cherchée comme
 * une expression exacte. Sans guillemets, l'API cherche chaque mot séparément :
 * « fin de vie » ramenait toute intervention contenant « fin » et « vie »
 * (aucune des 61 de la semaine mesurée ne parlait de fin de vie), contre 20 sur
 * 20 entre guillemets. Une requête déjà entre guillemets est laissée telle quelle.
 */
export function requeteDebats(query: string): string {
  const q = query.trim().replace(/\s+/g, " ");
  if (!q.includes(" ") || q.includes('"')) return q;
  return `"${q}"`;
}

type OptionsRecherche = {
  page?: number;
  perPage?: number;
  /** « date » : les plus récentes d'abord (alertes) ; sinon, pertinence. */
  tri?: "date";
};

/** Intervention telle que l'API ou notre base la donne, avant enrichissement. */
function versBase(p: Record<string, unknown>, texte: string): BaseResult {
  const debatRefUid = (p.debatRefUid as string) ?? null;
  return {
    uid: String(p.uid),
    texte: extrait(texte),
    orateur: (p.orateur as string) ?? null,
    acteurRefUid: (p.acteurRefUid as string) ?? null,
    dateSeance: (p.dateSeance as string) ?? null,
    debatRefUid,
    reunionRefUid: (p.reunionRefUid as string) ?? null,
    dossierRefUid: (p.dossierRefUid as string) ?? null,
    pointOdjRefUid: (p.pointOdjRefUid as string) ?? null,
    type: debatType(debatRefUid),
    ordreAbsoluSeance: typeof p.ordreAbsoluSeance === "number" ? p.ordreAbsoluSeance : null,
  };
}

/** Une intervention par début de texte : l'API répète parfois un paragraphe. */
function sansDoublons(items: BaseResult[]): BaseResult[] {
  const vus = new Set<string>();
  return items.filter((i) => {
    const cle = i.texte.slice(0, 140).toLowerCase();
    if (vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

/** Recherche dans l'API Tricoteuses (`/interventions?search=`). `null` si elle échoue. */
async function chercherDansLApi(
  q: string,
  { page = 1, perPage = 10, tri }: OptionsRecherche
): Promise<{ items: BaseResult[]; total: number } | null> {
  try {
    const params = new URLSearchParams({
      search: requeteDebats(q),
      chambre: "AN",
      perPage: String(perPage),
      page: String(page),
      // Sans sélection, chaque intervention arrive avec son vecteur de
      // recherche interne (~24 Ko) en plus du texte intégral.
      select: CHAMPS_INTERVENTION,
      ...(tri === "date" ? { sort: "dateSeance.desc" } : {}),
    });
    const rep = await fetchTricoteuses(
      `${process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL}/interventions/?${params}`,
      cacheTricoteuses("contenu")
    );
    if (!rep.ok) return null;
    const { data } = await rep.json();
    const total = parseInt(rep.headers.get("total") ?? "0", 10);
    const items = ((data ?? []) as Record<string, unknown>[])
      .map((p) => ({ p, texte: stripHtml(String(p.texte ?? "")) }))
      .filter(({ texte }) => texte)
      .map(({ p, texte }) => versBase(p, texte));
    return { items: sansDoublons(items), total };
  } catch (error) {
    console.error("[searchInterventions] API :", error);
    return null;
  }
}

/**
 * Débats de l'API absents de notre base, parmi ses résultats les plus récents :
 * transcriptions provisoires des derniers jours, comptes rendus publiés depuis
 * le dernier import. Une transcription d'une séance dont nous avons le compte
 * rendu officiel est écartée (doublon).
 */
async function debatsRecentsHorsBase(q: string, perPage: number): Promise<BaseResult[]> {
  const api = await chercherDansLApi(q, { page: 1, perPage, tri: "date" });
  if (!api || api.items.length === 0) return [];
  const { debatsCouverts } = await import("@/data/mongo/searchInterventionsMongo");
  const couverts = await debatsCouverts(api.items);
  return api.items.filter((i) => i.debatRefUid && !couverts.has(i.debatRefUid));
}

/**
 * Recherche dans les débats : notre base (collection `interventions`, index
 * Atlas Search) d'abord, l'API Tricoteuses en repli (index indisponible) ou
 * en complément.
 *
 * - Tri par date (alertes, flux) : les débats que seule l'API connaît encore
 *   (transcriptions provisoires) sont ajoutés en tête de la première page.
 * - Pertinence (page de recherche) : notre base seule, sans attendre l'API ;
 *   l'API n'est interrogée que si la base ne trouve rien.
 */
export async function searchInterventions(
  query: string,
  options: OptionsRecherche = {}
): Promise<{ items: DebatSearchResult[]; total: number }> {
  const q = query.trim();
  if (q.length < 5) return { items: [], total: 0 };
  const { page = 1, perPage = 10, tri } = options;

  let resultat: { items: BaseResult[]; total: number } | null = null;
  try {
    const { chercherInterventions } = await import("@/data/mongo/searchInterventionsMongo");
    const base = await chercherInterventions(q, { page, perPage, tri });
    resultat = {
      items: base.items.map((i) => versBase(i as unknown as Record<string, unknown>, i.texte)),
      total: base.total,
    };
    if (tri === "date" && page === 1) {
      const recents = await debatsRecentsHorsBase(q, perPage).catch(() => []);
      if (recents.length > 0) {
        const items = [...recents, ...resultat.items].sort((x, y) =>
          String(y.dateSeance ?? "").localeCompare(String(x.dateSeance ?? ""))
        );
        resultat = { items: sansDoublons(items), total: resultat.total + recents.length };
      }
    }
    if (resultat.total === 0) resultat = null;
  } catch (erreur) {
    console.warn("[searchInterventions] base indisponible, repli sur l'API :", erreur);
  }
  resultat ??= await chercherDansLApi(q, { page, perPage, tri });
  if (!resultat) return { items: [], total: 0 };

  try {
    return { items: await enrichWithHref(resultat.items), total: resultat.total };
  } catch (error) {
    console.error("[searchInterventions] erreur:", error);
    return { items: [], total: 0 };
  }
}

/** Au-delà, le compte est donné comme minimum (« plus de 1 000 interventions »). */
const PAGES_MAX_COMPTAGE = 10;

/**
 * Interventions et débats (séances, réunions) qui mentionnent la requête
 * depuis une date : les plus récentes d'abord, page par page, jusqu'à la
 * première antérieure. `null` si l'API ne répond pas.
 */
export async function compterDebatsDepuis(
  query: string,
  depuis: Date
): Promise<{ interventions: number; debats: number; complet: boolean } | null> {
  const q = query.trim();
  if (q.length < 5) return { interventions: 0, debats: 0, complet: true };

  // Notre base d'abord ; l'API pour les seuls débats qu'elle ne contient pas.
  let base: { interventions: number; debats: number } | null = null;
  try {
    const { compterInterventionsDepuis } = await import("@/data/mongo/searchInterventionsMongo");
    base = await compterInterventionsDepuis(q, depuis);
  } catch (erreur) {
    console.warn("[compterDebatsDepuis] base indisponible, repli sur l'API :", erreur);
  }
  const api = await compterDansLApi(q, depuis, base !== null);
  if (base === null) return api;
  if (api === null) return { ...base, complet: true };
  return { interventions: base.interventions + api.interventions, debats: base.debats + api.debats, complet: api.complet };
}

/**
 * Interventions et débats de l'API depuis une date, les plus récentes
 * d'abord, page par page, jusqu'à la première antérieure. Avec `horsBase`,
 * seuls comptent les débats absents de notre base. `null` si l'API ne répond pas.
 */
async function compterDansLApi(
  q: string,
  depuis: Date,
  horsBase: boolean
): Promise<{ interventions: number; debats: number; complet: boolean } | null> {
  let interventions = 0;
  const debats = new Set<string>();
  const { debatsCouverts } = horsBase
    ? await import("@/data/mongo/searchInterventionsMongo")
    : { debatsCouverts: async () => new Set<string>() };
  for (let page = 1; page <= PAGES_MAX_COMPTAGE; page++) {
    const params = new URLSearchParams({
      search: requeteDebats(q),
      chambre: "AN",
      perPage: "100",
      page: String(page),
      sort: "dateSeance.desc",
      select: "uid,dateSeance,debatRefUid,reunionRefUid",
    });
    try {
      const rep = await fetchTricoteuses(
        `${process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL}/interventions/?${params}`,
        cacheTricoteuses("contenu")
      );
      if (!rep.ok) return null;
      const { data } = await rep.json();
      if (!Array.isArray(data) || data.length === 0) return { interventions, debats: debats.size, complet: true };
      const lignes = data as { dateSeance?: string; debatRefUid?: string; reunionRefUid?: string | null }[];
      const presents = horsBase ? await debatsCouverts(lignes) : new Set<string>();
      for (const p of lignes) {
        if (!p.dateSeance || new Date(p.dateSeance) <= depuis) {
          return { interventions, debats: debats.size, complet: true };
        }
        if (p.debatRefUid && presents.has(p.debatRefUid)) continue;
        interventions++;
        if (p.debatRefUid) debats.add(p.debatRefUid);
      }
    } catch (error) {
      console.error("[compterDebatsDepuis] erreur:", error);
      return null;
    }
  }
  return { interventions, debats: debats.size, complet: false };
}
