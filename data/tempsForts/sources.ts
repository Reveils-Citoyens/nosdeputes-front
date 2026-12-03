/**
 * Lectures pour les temps forts de la hero : notre base d'abord, l'API
 * Tricoteuses en repli (base indisponible, transcription provisoire pas
 * encore importée), comme ailleurs dans le site. Serveur uniquement.
 */
import { getParlementDb } from "@/lib/mongodb";
import { fetchTricoteuses, DELAI_TRICOTEUSES_LISTE_MS } from "@/lib/fetchTricoteuses";
import { getAgendaSemaine, type ReunionAgenda } from "@/data/getAgendaSemaine";
import { getInterventionsAN } from "@/data/mongo/interventionsAN";
import { getScrutinVotesAN } from "@/data/mongo/votesScrutinAN";
import { dossierDuScrutin } from "@/data/mongo/votesActeurAN";
import { liste, valeur } from "@/data/mongo/conversionAN";
import { compteRenduDeLaReunion } from "@/data/mongo/debatsAN";
import type { DeputeHemicycle, GroupeRef, ParagrapheSeance, ScrutinSeance } from "./selection";

const API = () => process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL ?? "";
const SANS_CACHE: RequestInit = { cache: "no-store" };

type Brut = Record<string, unknown>;
const objet = (brut: unknown): Brut =>
  brut && typeof brut === "object" && !Array.isArray(brut) ? (brut as Brut) : {};
const entier = (brut: unknown): number => {
  const n = Number.parseInt(valeur(brut) ?? "", 10);
  return Number.isFinite(n) ? n : 0;
};

async function api<T>(chemin: string): Promise<T> {
  const r = await fetchTricoteuses(`${API()}${chemin}`, SANS_CACHE, DELAI_TRICOTEUSES_LISTE_MS);
  if (!r.ok) throw new Error(`API Tricoteuses ${r.status} : ${chemin}`);
  return ((await r.json()) as { data: T }).data;
}

// ─── Députés et groupes ──────────────────────────────────────────────────────

export async function deputesEnExercice(): Promise<{ deputes: DeputeHemicycle[]; groupes: GroupeRef[] }> {
  try {
    const db = await getParlementDb();
    const acteurs = await db
      .collection("acteurs")
      .aggregate([
        { $match: { "mandats.mandat": { $elemMatch: { typeOrgane: "ASSEMBLEE", legislature: "17", dateFin: null } } } },
        {
          $project: {
            _id: 0,
            uid: 1,
            prenom: "$etatCivil.ident.prenom",
            nom: "$etatCivil.ident.nom",
            an: {
              $first: {
                $filter: {
                  input: "$mandats.mandat",
                  as: "m",
                  cond: { $and: [{ $eq: ["$$m.typeOrgane", "ASSEMBLEE"] }, { $eq: ["$$m.legislature", "17"] }, { $eq: ["$$m.dateFin", null] }] },
                },
              },
            },
            gp: {
              $first: {
                $filter: {
                  input: "$mandats.mandat",
                  as: "m",
                  cond: { $and: [{ $eq: ["$$m.typeOrgane", "GP"] }, { $eq: ["$$m.dateFin", null] }] },
                },
              },
            },
          },
        },
        { $project: { uid: 1, prenom: 1, nom: 1, placeHemicycle: "$an.mandature.placeHemicycle", groupeUid: "$gp.organes.organeRef" } },
      ])
      .toArray();
    if (acteurs.length) {
      const deputes = acteurs
        .map((a) => ({
          uid: String(a.uid),
          prenom: valeur(a.prenom) ?? "",
          nom: valeur(a.nom) ?? "",
          groupeUid: valeur(a.groupeUid) ?? "",
          placeHemicycle: valeur(a.placeHemicycle),
        }))
        .filter((d) => d.groupeUid);
      const uids = [...new Set(deputes.map((d) => d.groupeUid))];
      const organes = await db
        .collection("organes")
        .find({ uid: { $in: uids } }, { projection: { _id: 0, uid: 1, libelle: 1, libelleAbrev: 1 } })
        .toArray();
      const groupes = organes.map((o) => ({ uid: String(o.uid), abrev: valeur(o.libelleAbrev) ?? "", libelle: valeur(o.libelle) ?? "" }));
      return { deputes, groupes };
    }
  } catch (erreur) {
    console.warn("tempsForts: députés illisibles dans la base, repli sur l'API", erreur);
  }

  const brut = await api<{ uid: string; prenom: string; nom: string; groupeParlementaireUid: string | null; placeHemicycle: string | null }[]>(
    "/acteurs?chambre=AN&actif=true&perPage=700&select=uid,prenom,nom,groupeParlementaireUid,placeHemicycle"
  );
  const deputes = brut
    .filter((a) => a.groupeParlementaireUid)
    .map((a) => ({ uid: a.uid, prenom: a.prenom, nom: a.nom, groupeUid: a.groupeParlementaireUid!, placeHemicycle: a.placeHemicycle }));
  const uids = [...new Set(deputes.map((d) => d.groupeUid))];
  const groupes = await Promise.all(
    uids.map(async (uid) => {
      const o = await api<{ libelle: string; libelleAbrev: string }>(`/organes/${uid}`);
      return { uid, abrev: o.libelleAbrev, libelle: o.libelle };
    })
  );
  return { deputes, groupes };
}

// ─── Séances ─────────────────────────────────────────────────────────────────

export type SeanceSource = {
  uid: string;
  debut: string;
  /** Null si aucun compte rendu fiable : la séance ne peut apporter que des votes. */
  crUid: string | null;
  /** Rang de la séance dans la journée (1re, 2e, 3e), pour les scrutins sans séance. */
  quantieme: number | null;
  pointsOdj: { objet: string; dossierRef: string }[];
};

const QUANTIEMES: Record<string, number> = { première: 1, deuxième: 2, troisième: 3, quatrième: 4 };

/**
 * Les dernières séances plénières tenues, avec un compte rendu (définitif ou
 * provisoire), de la plus récente à la plus ancienne.
 */
export async function dernieresSeances(nombre: number, maintenant: Date): Promise<SeanceSource[]> {
  try {
    const db = await getParlementDb();
    const reunions: ReunionAgenda[] = [];
    const lundi = new Date(maintenant);
    lundi.setUTCHours(0, 0, 0, 0);
    lundi.setUTCDate(lundi.getUTCDate() - ((lundi.getUTCDay() + 6) % 7));
    // getAgendaSemaine, semaine par semaine en remontant, jusqu'à 6 semaines.
    for (let k = 0; k < 6 && reunions.length < nombre; k++) {
      const debut = new Date(lundi);
      debut.setUTCDate(debut.getUTCDate() - 7 * k);
      const semaine = await getAgendaSemaine(debut);
      reunions.push(
        ...semaine
          .filter((r) => r.type === "seance_type" && new Date(r.timeStampDebut) < maintenant)
          .sort((a, b) => b.timeStampDebut.localeCompare(a.timeStampDebut))
      );
    }
    if (reunions.length) {
      const uids = reunions.map((r) => r.uid);
      const [details, crsDesSeances] = await Promise.all([
        db
          .collection("reunions")
          .find(
            { uid: { $in: uids } },
            { projection: { _id: 0, uid: 1, compteRenduRef: 1, "ODJ.pointsODJ.pointODJ.objet": 1, "ODJ.pointsODJ.pointODJ.dossiersLegislatifsRefs": 1 } }
          )
          .toArray(),
        db.collection("comptes_rendus").find({ seanceRef: { $in: uids } }, { projection: { _id: 0, uid: 1, seanceRef: 1 } }).toArray(),
      ]);
      const parUid = new Map(details.map((d) => [String(d.uid), d]));
      const crParSeance = new Map(crsDesSeances.map((c) => [valeur(c.seanceRef) ?? "", String(c.uid)]));
      // La réunion désigne parfois à tort un compte rendu d'un autre jour (cf.
      // compteRenduDeLaReunion) : on vérifie ceux qu'elle désigne.
      const refs = [...new Set(details.map((d) => valeur(d.compteRenduRef)).filter((x): x is string => !!x))];
      const crsDesignes = new Map(
        (
          await db
            .collection("comptes_rendus")
            .find({ uid: { $in: refs } }, { projection: { _id: 0, uid: 1, seanceRef: 1, "metadonnees.dateSeance": 1 } })
            .toArray()
        ).map((c) => [String(c.uid), c])
      );
      const seances = reunions
        .map((r): SeanceSource => {
          const d = parUid.get(r.uid) ?? {};
          const ref = valeur(objet(d).compteRenduRef);
          const designe = ref ? crsDesignes.get(ref) : undefined;
          // Désigné mais absent de la base : transcription provisoire, l'API l'a.
          const refFiable = ref && (!designe || compteRenduDeLaReunion(designe as Brut, { uid: r.uid, timeStampDebut: r.timeStampDebut }));
          const crUid = crParSeance.get(r.uid) ?? (refFiable ? ref : null);
          return {
            uid: r.uid,
            debut: r.timeStampDebut,
            crUid,
            // Rang dans la journée, comme « quantieme » côté API.
            quantieme:
              reunions
                .filter((x) => x.timeStampDebut.slice(0, 10) === r.timeStampDebut.slice(0, 10))
                .sort((a, b) => a.timeStampDebut.localeCompare(b.timeStampDebut))
                .findIndex((x) => x.uid === r.uid) + 1 || null,
            pointsOdj: liste(objet(objet(objet(d).ODJ).pointsODJ).pointODJ as unknown[]).flatMap((p) =>
              liste(objet(objet(p).dossiersLegislatifsRefs).dossierRef as unknown[])
                .map((x) => valeur(x))
                .filter((x): x is string => !!x)
                .map((dossierRef) => ({ objet: valeur(objet(p).objet) ?? "", dossierRef }))
            ),
          };
        });
      if (seances.length) return seances;
    }
  } catch (erreur) {
    console.warn("tempsForts: séances illisibles dans la base, repli sur l'API", erreur);
  }

  const seances: SeanceSource[] = [];
  for (let page = 1; page <= 4 && seances.length < nombre; page++) {
    const brut = await api<{ uid: string; timestampDebut: string; compteRenduRefUid: string | null; quantieme: string | null }[]>(
      `/reunions/?xsiType=seance_type&sort=timestampDebut.desc&perPage=60&page=${page}&select=uid,timestampDebut,compteRenduRefUid,quantieme`
    );
    if (!brut.length) break;
    brut
      .filter((r) => r.uid.startsWith("RUAN") && r.compteRenduRefUid && new Date(r.timestampDebut) < maintenant)
      .forEach((r) =>
        seances.push({
          uid: r.uid,
          debut: r.timestampDebut,
          crUid: r.compteRenduRefUid!,
          quantieme: QUANTIEMES[(r.quantieme ?? "").toLowerCase()] ?? null,
          pointsOdj: [],
        })
      );
  }
  return seances;
}

// ─── Comptes rendus ──────────────────────────────────────────────────────────

export async function paragraphesSeance(crUid: string): Promise<ParagrapheSeance[]> {
  const depuisBase = await getInterventionsAN(crUid);
  if (depuisBase?.length) {
    return depuisBase.map((p) => ({
      ordre: p.ordreAbsoluSeance ?? null,
      codeGrammaire: p.codeGrammaire ?? null,
      acteurRefUid: p.acteurRefUid ?? null,
      orateur: p.orateur ?? null,
      texte: p.texte ?? null,
      estPresident: false,
      dossierRefUid: null,
    }));
  }
  // Transcription provisoire : seulement dans l'API.
  const brut = await api<
    { ordreAbsoluSeance: number | null; codeGrammaire: string | null; acteurRefUid: string | null; orateur: string | null; texte: string | null; estPresident: boolean | null; dossierRefUid: string | null }[]
  >(
    `/interventions/?debatRefUid=${encodeURIComponent(crUid)}&perPage=5000&select=ordreAbsoluSeance,codeGrammaire,acteurRefUid,orateur,texte,estPresident,dossierRefUid`
  );
  return brut.map((p) => ({
    ordre: p.ordreAbsoluSeance,
    codeGrammaire: p.codeGrammaire,
    acteurRefUid: p.acteurRefUid,
    orateur: p.orateur,
    texte: p.texte,
    estPresident: p.estPresident,
    dossierRefUid: p.dossierRefUid,
  }));
}

// ─── Scrutins ────────────────────────────────────────────────────────────────

const jour = (iso: string) => iso.slice(0, 10);

/** Scrutins publics des séances, par uid de séance. */
export async function scrutinsDesSeances(seances: SeanceSource[]): Promise<Map<string, ScrutinSeance[]>> {
  const resultat = new Map<string, ScrutinSeance[]>(seances.map((s) => [s.uid, []]));
  if (!seances.length) return resultat;
  try {
    const db = await getParlementDb();
    const brut = await db
      .collection("scrutins")
      .find(
        { seanceRef: { $in: seances.map((s) => s.uid) } },
        {
          projection: {
            _id: 0, uid: 1, numero: 1, titre: 1, seanceRef: 1, "objet.libelle": 1, "objet.dossierLegislatif": 1,
            "typeVote.codeTypeVote": 1, "sort.code": 1, "syntheseVote.decompte": 1, "syntheseVote.nombreVotants": 1,
          },
        }
      )
      .toArray();
    if (brut.length) {
      const points = new Map(seances.map((s) => [s.uid, s.pointsOdj]));
      brut.forEach((s) => {
        const seance = valeur(s.seanceRef) ?? "";
        const d = objet(objet(s.syntheseVote).decompte);
        resultat.get(seance)?.push({
          uid: String(s.uid),
          numero: valeur(s.numero),
          titre: valeur(objet(s.objet).libelle) ?? valeur(s.titre) ?? "",
          codeTypeVote: valeur(objet(s.typeVote).codeTypeVote),
          pour: entier(d.pour),
          contre: entier(d.contre),
          abstentions: entier(d.abstentions),
          nonVotants: entier(d.nonVotants),
          nombreVotants: entier(objet(s.syntheseVote).nombreVotants),
          adopte: /adopt/i.test(valeur(objet(s.sort).code) ?? ""),
          dossierRefUid: dossierDuScrutin(s as Brut, points.get(seance) ?? []),
        });
      });
    }
  } catch (erreur) {
    console.warn("tempsForts: scrutins illisibles dans la base, repli sur l'API", erreur);
  }

  // Séances sans scrutin dans la base : la base est importée la nuit, les
  // votes du jour ne sont encore que dans l'API.
  const manquantes = seances.filter((s) => resultat.get(s.uid)!.length === 0);
  if (!manquantes.length) return resultat;
  try {
    await completerParApi(manquantes, resultat);
  } catch (erreur) {
    console.warn("tempsForts: scrutins illisibles dans l'API", erreur);
  }
  return resultat;
}

async function completerParApi(seances: SeanceSource[], resultat: Map<string, ScrutinSeance[]>) {
  // Pas de filtre par date utilisable : on remonte les plus récents.
  const plusAncien = jour([...seances].sort((a, b) => a.debut.localeCompare(b.debut))[0].debut);
  type ScrutinApi = {
    uid: string; numero: string | null; titre: string | null; dateScrutin: string | null; quantiemeJourSeance: string | null;
    seanceRefUid: string | null; dossierRefUid: string | null; codeTypeVote: string | null; code: string | null;
    pour: number; contre: number; abstentions: number; nonVotants: number; nombreVotants: number;
  };
  const tous: ScrutinApi[] = [];
  for (let page = 1; page <= 10; page++) {
    const lot = await api<ScrutinApi[]>(
      `/scrutins/?sort=dateScrutin.desc&perPage=500&page=${page}&select=uid,numero,titre,dateScrutin,quantiemeJourSeance,seanceRefUid,dossierRefUid,codeTypeVote,code,pour,contre,abstentions,nonVotants,nombreVotants`
    );
    tous.push(...lot.filter((s) => s.uid.startsWith("VTAN")));
    if (!lot.length || lot.some((s) => s.dateScrutin && jour(s.dateScrutin) < plusAncien)) break;
  }
  tous.forEach((s) => {
    // Séance renseignée, sinon même jour et même rang dans la journée.
    const seance =
      seances.find((x) => x.uid === s.seanceRefUid) ??
      seances.find(
        (x) => s.dateScrutin && jour(s.dateScrutin) === jour(x.debut) && x.quantieme !== null && Number(s.quantiemeJourSeance) === x.quantieme
      );
    if (!seance) return;
    resultat.get(seance.uid)!.push({
      uid: s.uid,
      numero: s.numero,
      titre: s.titre ?? "",
      codeTypeVote: s.codeTypeVote,
      pour: s.pour,
      contre: s.contre,
      abstentions: s.abstentions,
      nonVotants: s.nonVotants,
      nombreVotants: s.nombreVotants,
      adopte: /adopt/i.test(s.code ?? ""),
      dossierRefUid: s.dossierRefUid,
    });
  });
}

/**
 * Votes nominatifs : notre base (comme getScrutinVotes), sinon l'API, en ne
 * demandant que le député et sa position (getScrutinVotes inclut acteurs et
 * groupes, trop lourd pour dix scrutins d'un coup).
 */
export async function votesNominatifs(uid: string): Promise<{ acteurUid: string | null; position: string | null }[]> {
  try {
    const depuisBase = await getScrutinVotesAN(uid);
    if (depuisBase?.length) {
      return depuisBase.map((v) => ({ acteurUid: v.acteurRef?.uid ?? v.acteurRefUid ?? null, position: v.positionVote ?? null }));
    }
  } catch (erreur) {
    console.warn("tempsForts: votes illisibles dans la base, repli sur l'API", uid, erreur);
  }
  const brut = await api<{ acteurRefUid: string | null; positionVote: string | null }[]>(
    `/votes/?scrutinRefUid=${encodeURIComponent(uid)}&perPage=700&select=acteurRefUid,positionVote`
  );
  return brut.map((v) => ({ acteurUid: v.acteurRefUid, position: v.positionVote }));
}

// ─── Dossiers ────────────────────────────────────────────────────────────────

export async function titresDossiers(uids: string[]): Promise<Map<string, string>> {
  const titres = new Map<string, string>();
  if (!uids.length) return titres;
  try {
    const db = await getParlementDb();
    const brut = await db
      .collection("dossiers")
      .find({ uid: { $in: uids } }, { projection: { _id: 0, uid: 1, "titreDossier.titre": 1, "titres.titrePrincipal": 1 } })
      .toArray();
    brut.forEach((d) => {
      const t = valeur(objet(d.titreDossier).titre) ?? valeur(objet(d.titres).titrePrincipal);
      if (t) titres.set(String(d.uid), t);
    });
  } catch (erreur) {
    console.warn("tempsForts: dossiers illisibles dans la base, repli sur l'API", erreur);
  }
  await Promise.all(
    uids
      .filter((uid) => !titres.has(uid))
      .map(async (uid) => {
        try {
          const d = await api<{ titre: string | null }>(`/dossiers/${uid}?select=uid,titre`);
          if (d.titre) titres.set(uid, d.titre);
        } catch {
          // Dossier introuvable : il n'aura pas de pastille.
        }
      })
  );
  return titres;
}
