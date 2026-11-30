import * as React from "react";
import { Debat } from "@prisma/client";
import { fetchTricoteuses } from "@/lib/fetchTricoteuses";

export type DebateType = "seance" | "commission";

export type DebateMeta = {
  uid: string;
  debateType: DebateType;
  organeLibelle: string | null;
  reunionDate: string | null;
  lectureLabel: string | null;
};

export type AgendaWithDebates = {
  uid?: string;
  chambre?: string;
  xsiType?: string;
  etat?: string;
  timestampDebut?: string | null;
  organeReunionRefUid?: string | null;
  organeLibelle?: string | null;
  compteRenduRefUid?: string | null;
  transcriptionRefUid?: string | null;
  compteRenduRef?: Debat[];
};

export type DossierAct = {
  chambre?: string | null;
  codeActe?: string | null;
  dateActe?: string | null;
  organeRefUid?: string | null;
  reunionRefUid?: string | null;
  organeRef?: {
    uid?: string;
    codeType?: string | null;
    libelle?: string | null;
  } | null;
};

export const DOSSIER_SPECIFIC_COMMISSION_TYPES = new Set(["CNPS", "COMNL"]);

/**
 * Point d'ordre du jour sans débat : nomination d'un rapporteur (au fond, pour
 * avis, d'information), du bureau, d'un membre de mission. Type fourni par
 * l'Assemblée (`typePointODJ`).
 */
export function estPointDeNomination(type: string | null | undefined): boolean {
  return /^nomination/i.test((type ?? "").trim());
}

/** Phrase d'ordre du jour qui nomme ou désigne un rapporteur. */
const PHRASE_NOMINATION = /^\s*(la commission\s+)?(proc[eè]de\s+[àa]\s+la\s+)?(nomination|d[ée]signation)/i;
/** Travail sur le texte dans la même phrase : « nomination d'un rapporteur, puis examen… ». */
const AUTRE_TRAVAIL = /examen|examin|audition|vote|discussion|d[ée]bat|pr[ée]sentation|communication|table ronde|adoption|recevabilit/i;

/**
 * Numéros de textes cités dans une phrase : « (n° 3058) », « (nos 2850, 2984) ».
 * Pas les numéros de loi (« loi n° 2023-659 »), qui ne désignent pas un texte
 * en discussion.
 */
export function numerosCites(phrase: string): string[] {
  const numeros: string[] = [];
  // Le dernier numéro ne doit être suivi ni d'un chiffre ni d'un « -659 » :
  // sans cela, « loi n° 2023-659 » donnerait 2023 (ou 202, par retour arrière).
  const liste = /n(?:°|o|os)\s*(\d+(?:\s*rect\.)?(?:\s*(?:,|et)\s*\d+(?:\s*rect\.)?)*)(?!\d|\s*-\s*\d)/gi;
  for (const m of phrase.matchAll(liste)) {
    for (const n of m[1].matchAll(/\d+/g)) numeros.push(String(Number(n[0])));
  }
  return numeros;
}

/**
 * L'ordre du jour rédigé d'une réunion ne cite-t-il le texte que pour nommer
 * un rapporteur ? Dans les données structurées, l'Assemblée rattache parfois
 * au dossier un point « Examen » qui n'existe pas : la commission des finances
 * du 16 septembre 2026 nomme un rapporteur pour avis sur le projet de loi
 * logement (n° 3058) puis examine un rapport sur l'immigration, mais un point
 * « Examen du texte » cite le dossier logement. La phrase rédigée, elle, ne
 * ment pas.
 *
 * Vrai seulement si l'ordre du jour cite le texte (par l'un de ses numéros) et
 * que toutes ces phrases sont des nominations sans autre travail ; s'il ne le
 * cite pas, on ne peut pas conclure (faux).
 *
 * Vérifié sur la 17e législature : 31 réunions dans ce cas, aucune dont une
 * intervention du compte rendu cite le texte.
 */
export function ordreDuJourNeNommeQueRapporteur(phrases: string[], numerosDuTexte: Set<string>): boolean {
  const citantes = phrases.filter((phrase) => numerosCites(phrase).some((n) => numerosDuTexte.has(n)));
  return citantes.length > 0 && citantes.every((phrase) => PHRASE_NOMINATION.test(phrase) && !AUTRE_TRAVAIL.test(phrase));
}

/**
 * Réunions dont tous les points d'ordre du jour citant le dossier sont des
 * nominations. Leur compte rendu ne porte pas sur le texte : la nomination se
 * fait sans débat et n'y figure, au plus, qu'en une phrase. Vérifié sur la
 * 17e législature : 393 réunions de ce cas avec compte rendu, aucune ne
 * débat du texte. Le dossier ne les affiche donc pas ; la nomination reste
 * dans sa chronologie.
 *
 * `points` : les points qui citent le dossier, avec leur réunion et leur type.
 */
export function reunionsDeNominationSeule(
  points: { reunionUid: string | null | undefined; type: string | null | undefined }[]
): Set<string> {
  const parReunion = new Map<string, boolean>();
  for (const { reunionUid, type } of points) {
    if (!reunionUid) continue;
    parReunion.set(reunionUid, (parReunion.get(reunionUid) ?? true) && estPointDeNomination(type));
  }
  return new Set([...parReunion].filter(([, seule]) => seule).map(([uid]) => uid));
}

// Cache uniquement les réponses HTTP réussies, pas une liste agrégée qui
// pourrait être incomplète après une panne. Fraîcheur bornée à une minute.
const metadataFetchOptions = { next: { revalidate: 60 } };

export function debatesFromAgenda(
  agenda: AgendaWithDebates | null | undefined,
  fallbackOrganeLibelle: string | null = null,
  lectureLabel: string | null = null
): DebateMeta[] {
  if (!agenda || ["Annulé", "Supprimé"].includes(agenda.etat ?? "")) {
    return [];
  }

  const debateType: DebateType =
    agenda.xsiType === "seance_type" ? "seance" : "commission";
  const organeLibelle = agenda.organeLibelle ?? fallbackOrganeLibelle;
  const anDebates = (agenda.compteRenduRef ?? []).filter(
    (debat) => debat.chambre === "AN"
  );

  // Une réunion peut exposer simultanément sa transcription provisoire et son
  // compte rendu officiel. Le sélecteur doit représenter les réunions, pas les
  // différentes versions d'un même contenu : on privilégie donc le CR officiel.
  const preferredUid =
    agenda.compteRenduRefUid ?? agenda.transcriptionRefUid ?? null;
  const preferredDebate =
    anDebates.find((debat) => debat.uid === preferredUid) ??
    anDebates.find((debat) => debat.uid.toUpperCase().startsWith("CR")) ??
    anDebates[0];

  return preferredDebate
    ? [
        {
          uid: preferredDebate.uid,
          debateType,
          organeLibelle,
          reunionDate: agenda.timestampDebut ?? null,
          lectureLabel,
        },
      ]
    : [];
}

export function isCommissionAct(act: DossierAct): boolean {
  return (
    (act.chambre == null || act.chambre === "AN") &&
    /(?:^|-)COM-(?:FOND|AVIS)(?:-|$)/.test(act.codeActe ?? "")
  );
}

function lectureFromCodeActe(codeActe: string | null | undefined): string | null {
  const code = codeActe?.match(/^(ANLUNI|AN\d+|CMP)(?:-|$)/)?.[1];
  if (!code) return null;
  if (code === "ANLUNI") return "Lecture unique";
  if (code === "CMP") return "Commission mixte paritaire";

  const lectureNumber = Number(code.slice(2));
  if (!Number.isFinite(lectureNumber)) return null;
  return lectureNumber === 1
    ? "1re lecture"
    : `${lectureNumber}e lecture`;
}

/** Première date de chaque lecture, dans l'ordre chronologique. */
function lectureStages(acts: DossierAct[]): { label: string; timestamp: number }[] {
  const stages = new Map<string, { label: string; timestamp: number }>();
  for (const act of acts) {
    const label = lectureFromCodeActe(act.codeActe);
    if (!label || !act.dateActe) continue;
    const timestamp = new Date(act.dateActe).getTime();
    const previous = stages.get(label);
    if (!previous || timestamp < previous.timestamp) {
      stages.set(label, { label, timestamp });
    }
  }
  return [...stages.values()].sort((a, b) => a.timestamp - b.timestamp);
}

export function getLectureLabel(
  agenda: AgendaWithDebates,
  debateType: DebateType,
  acts: DossierAct[]
): string | null {
  const directAct = acts.find(
    (act) => act.reunionRefUid && act.reunionRefUid === agenda.uid
  );
  const directLabel = lectureFromCodeActe(directAct?.codeActe);
  if (directLabel) return directLabel;

  const relevantActs = acts.filter((act) => {
    if (act.chambre != null && act.chambre !== "AN") return false;
    if (debateType === "commission") {
      return (
        isCommissionAct(act) &&
        (!agenda.organeReunionRefUid ||
          act.organeRefUid === agenda.organeReunionRefUid)
      );
    }
    return /^AN(?:LUNI|\d+)-DEBATS(?:-|$)/.test(act.codeActe ?? "");
  });

  let orderedStages = lectureStages(relevantActs);
  // Organe sans acte dans le dossier (délégation, commission saisie sans acte
  // d'avis…) : sa réunion porte quand même sur une lecture, celle en cours à
  // l'Assemblée à cette date. Sans ce repli, la réunion restait sans lecture
  // et coupait en deux la section correspondante du sélecteur.
  if (orderedStages.length === 0 && debateType === "commission") {
    orderedStages = lectureStages(
      acts.filter((act) => act.chambre == null || act.chambre === "AN")
    );
  }
  if (orderedStages.length === 0) return null;
  if (!agenda.timestampDebut) return orderedStages[0].label;

  const reunionTimestamp = new Date(agenda.timestampDebut).getTime();
  let selectedStage = orderedStages[0];
  for (const stage of orderedStages) {
    if (stage.timestamp > reunionTimestamp) break;
    selectedStage = stage;
  }
  return selectedStage.label;
}

/**
 * Certains jeux de données AN ne créent aucun PointOdj pour les réunions de
 * commission. Dans ce cas, la chaîne dossier -> point ODJ -> réunion utilisée
 * habituellement est rompue, alors que les comptes rendus existent bien.
 *
 * On complète donc la liste avec :
 * - les réunions explicitement référencées par un acte du dossier ;
 * - toutes les réunions d'une commission créée spécialement pour ce dossier.
 *
 * Les commissions permanentes sont volontairement exclues du second cas :
 * leur organe traite de nombreux dossiers et son seul UID ne suffit pas à
 * attribuer une réunion au bon texte.
 */
async function getCommissionFallbackMeta(
  acts: DossierAct[],
  /** Réunions à écarter (nominations seules). */
  exclues: Set<string> = new Set()
): Promise<DebateMeta[]> {
  const apiUrl = process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL;
  const commissionActs = acts.filter(isCommissionAct);

  const organeLabels = new Map<string, string | null>();
  const directReunionUids = new Set<string>();
  const dedicatedOrganeUids = new Set<string>();

  for (const act of commissionActs) {
    if (act.reunionRefUid && !exclues.has(act.reunionRefUid)) directReunionUids.add(act.reunionRefUid);

    const organeUid = act.organeRefUid ?? act.organeRef?.uid;
    if (!organeUid) continue;
    organeLabels.set(organeUid, act.organeRef?.libelle ?? null);
    if (
      act.organeRef?.codeType &&
      DOSSIER_SPECIFIC_COMMISSION_TYPES.has(act.organeRef.codeType)
    ) {
      dedicatedOrganeUids.add(organeUid);
    }
  }

  const directRequests = [...directReunionUids].map(async (reunionUid) => {
    const response = await fetchTricoteuses(
      `${apiUrl}/reunions/${reunionUid}?include=compteRenduRef`,
      metadataFetchOptions
    );
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: AgendaWithDebates | null };
    if (body.data?.xsiType !== "reunionCommission_type") return [];
    return debatesFromAgenda(
      body.data,
      null,
      getLectureLabel(body.data, "commission", acts)
    );
  });

  const organeRequests = [...dedicatedOrganeUids].map(async (organeUid) => {
    const params = new URLSearchParams({
      organeReunionRefUid: organeUid,
      include: "compteRenduRef",
      perPage: "100",
    });
    const response = await fetchTricoteuses(`${apiUrl}/reunions/?${params}`, metadataFetchOptions);
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: AgendaWithDebates[] };
    return (body.data ?? [])
      .filter((agenda) => agenda.xsiType === "reunionCommission_type" && !exclues.has(agenda.uid ?? ""))
      .flatMap((agenda) =>
        debatesFromAgenda(
          agenda,
          organeLabels.get(organeUid) ?? null,
          getLectureLabel(
            { ...agenda, organeReunionRefUid: organeUid },
            "commission",
            acts
          )
        )
      );
  });

  const results = await Promise.allSettled([
    ...directRequests,
    ...organeRequests,
  ]);

  return results.flatMap((result) =>
    result.status === "fulfilled" ? result.value : []
  );
}

export async function getDebatsUnCached(
  dossierUid: string
): Promise<ReturnedDebat[] | null> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL;
    // Ces deux sources sont indépendantes. Les actes restent facultatifs :
    // leur indisponibilité ne doit pas masquer les points ODJ disponibles.
    const pointsPromise = (async () => {
      const rep = await fetchTricoteuses(
        `${apiUrl}/points_odj/?dossierLegislatifUid=${dossierUid}&include=agendaRef.compteRenduRef&perPage=100`,
        metadataFetchOptions
      );
      if (!rep.ok) throw new Error(`points_odj: HTTP ${rep.status}`);
      return await rep.json() as {
        data?: { agendaRef?: AgendaWithDebates; agendaRefUid?: string | null; typePointOdj?: string | null }[];
      };
    })();
    const actsPromise = (async (): Promise<DossierAct[]> => {
      try {
        const dossierResponse = await fetchTricoteuses(
          `${apiUrl}/dossiers/${dossierUid}?include=actesLegislatifs.organeRef`,
          metadataFetchOptions
        );
        if (dossierResponse.ok) {
          const { data } = (await dossierResponse.json()) as {
            data?: { actesLegislatifs?: DossierAct[] } | null;
          };
          return data?.actesLegislatifs ?? [];
        }
      } catch (error) {
        console.warn(
          "getDebats: échec de récupération des actes législatifs",
          dossierUid,
          error
        );
      }
      return [];
    })();
    const [pointsOdj, dossierActs] = await Promise.all([pointsPromise, actsPromise]);

    // Réunions où le dossier n'est cité que pour une nomination de rapporteur.
    const nominationsSeules = reunionsDeNominationSeule(
      (pointsOdj.data ?? []).map((point) => ({
        reunionUid: point.agendaRefUid ?? point.agendaRef?.uid,
        type: point.typePointOdj,
      }))
    );

    // Source principale : rattachement explicite du point d'ordre du jour.
    const pointOdjMeta = (pointsOdj.data ?? []).flatMap((point) => {
      const agenda = point.agendaRef;
      if (!agenda || nominationsSeules.has(agenda.uid ?? point.agendaRefUid ?? "")) return [];
      const debateType: DebateType =
        agenda.xsiType === "seance_type" ? "seance" : "commission";
      return debatesFromAgenda(
        agenda,
        null,
        getLectureLabel(agenda, debateType, dossierActs)
      );
    });

    // Source de secours pour les réunions de commission dont les PointOdj sont
    // absents. Un échec de ce complément ne doit pas masquer les débats déjà
    // trouvés par la source principale.
    let fallbackMeta: DebateMeta[] = [];
    try {
      fallbackMeta = await getCommissionFallbackMeta(dossierActs, nominationsSeules);
    } catch (error) {
      console.warn(
        "getDebats: échec du fallback des réunions de commission",
        dossierUid,
        error
      );
    }

    const debatsWithMeta = [...pointOdjMeta, ...fallbackMeta];
    if (debatsWithMeta.length === 0) return [];

    // Dédupliquer par uid (un même compte rendu peut apparaître via plusieurs
    // points ODJ ou via les deux stratégies de rattachement).
    const seen = new Set<string>();
    const uniqueMeta = debatsWithMeta.filter(({ uid }) => {
      if (seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });

    // Chaque débat est récupéré indépendamment : un échec réseau isolé ne doit
    // pas faire échouer toute la liste (sinon la tab entière disparaît).
    const items = await Promise.all(
      uniqueMeta.map(
        async ({ uid, debateType, organeLibelle, reunionDate, lectureLabel }) => {
          try {
            const r = await fetchTricoteuses(
              `${apiUrl}/debats/${uid}?include=_count.paragraphes`,
              metadataFetchOptions
            );
            if (!r.ok) return null;
            const { data } = await r.json();
            if (!data) return null;
            if (data.dateSeance) data.dateSeance = new Date(data.dateSeance);
            return {
              ...data,
              debateType,
              organeLibelle,
              reunionDate,
              lectureLabel,
            } as ReturnedDebat;
          } catch {
            return null;
          }
        }
      )
    );

    return items
      .filter((item): item is ReturnedDebat => item !== null)
      .sort((a, b) => {
        const da = a.reunionDate
          ? new Date(a.reunionDate).getTime()
          : a.dateSeance
            ? new Date(a.dateSeance).getTime()
            : 0;
        const db = b.reunionDate
          ? new Date(b.reunionDate).getTime()
          : b.dateSeance
            ? new Date(b.dateSeance).getTime()
            : 0;
        return da - db; // croissant : plus ancien en premier (ordre chronologique)
      });
  } catch (error) {
    // Échec géré et non bloquant : warn (et non error) pour ne pas déclencher
    // l'overlay Next.js en dev.
    console.warn("getDebats: échec de récupération", dossierUid, error);
    return null;
  }
}

export type ReturnedDebat = Debat & {
  _count: { paragraphes: number };
  debateType: DebateType;
  organeLibelle: string | null;
  reunionDate: string | null;
  lectureLabel: string | null;
};

export const getDebats = React.cache(async (dossierUid: string) => {
  if (typeof window === "undefined") {
    // Serveur : notre base d'abord (cf. data/mongo/debatsAN.ts), qui applique
    // les mêmes règles sans les 5 à 30 appels à l'API par dossier. L'API reste
    // le repli (dossier absent de la base, base indisponible). L'import reste
    // DANS ce bloc : c'est ce qui le retire du code envoyé au navigateur.
    try {
      const { getDebatsAN } = await import("./mongo/debatsAN");
      const depuisBase = await getDebatsAN(dossierUid);
      if (depuisBase) return depuisBase;
    } catch (error) {
      console.warn("getDebats: lecture de la base impossible, repli sur l'API", dossierUid, error);
    }
    return getDebatsUnCached(dossierUid);
  }
  // Les consommateurs clients (onglets, chronologie, panneau député) passent
  // par le même cache serveur au lieu de refaire tous les appels externes.
  try {
    const response = await fetch(`/api/dossiers/${encodeURIComponent(dossierUid)}/debats`);
    if (!response.ok) return null;
    const { items } = await response.json() as { items: ReturnedDebat[] };
    return items.map((item) => ({
      ...item,
      dateSeance: item.dateSeance ? new Date(item.dateSeance) : item.dateSeance,
    }));
  } catch {
    return null;
  }
});
