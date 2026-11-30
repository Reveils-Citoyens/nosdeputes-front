import { htmlToPreview } from "@/lib/htmlPreview";
import { dateDuJour, formatJour, type ElementFlux, type Flux } from "@/lib/rss";
import { urlQuestion } from "@/lib/sourcesAN";
import type { DossierSearchResult } from "@/data/mongo/searchDossierParTitre";
import type { QuestionSearchResult } from "@/data/mongo/searchQuestion";
import type { AmendementSearchResult } from "@/data/mongo/searchAmendementMongo";
import type { DebatSearchResult } from "@/data/searchInterventions";

/**
 * Flux RSS d'une recherche (/recherche/rss.xml?q=…) : les nouveautés qui
 * contiennent la requête, avec les moteurs de la page /recherche et de
 * l'alerte du même nom (une requête de plusieurs mots est une expression
 * exacte).
 *
 * - Un élément par dossier déposé et par question publiée.
 * - Un élément par débat (séance ou réunion) et non par intervention : un mot
 *   courant revient dans des centaines d'interventions par semaine.
 * - Les amendements regroupés par texte et par jour, comme dans le flux d'un
 *   député : « intelligence artificielle » en ramène des dizaines sur un seul
 *   projet de loi.
 *
 * Les fonctions `elements…` sont pures (testées) ; `getFluxRecherche` lit les
 * données.
 */

/** Requête telle qu'elle sert de clé de cache et d'adresse : espaces réduits. */
export function normaliserRequete(q: string): string {
  return q.trim().replace(/\s+/g, " ");
}

export function cheminFluxRecherche(q: string): string {
  return `/recherche/rss.xml?q=${encodeURIComponent(normaliserRequete(q))}`;
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export type DossierDepose = Pick<DossierSearchResult, "uid" | "titre" | "legislature"> & { dateDepot: string | Date | null };

export function elementsDossiers(dossiers: DossierDepose[]): ElementFlux[] {
  return dossiers.flatMap((d) => {
    const date = dateDuJour(d.dateDepot);
    if (!date) return [];
    return [
      {
        guid: d.uid,
        titre: `Nouveau texte : ${d.titre}`,
        description: `Déposé le ${formatJour(date)}.`,
        lien: `/${d.legislature}/dossier/${d.uid}`,
        date,
      },
    ];
  });
}

export function elementsQuestions(questions: QuestionSearchResult[]): ElementFlux[] {
  return questions.flatMap((q) => {
    const date = dateDuJour(q.dateDepot);
    if (!date) return [];
    const orale = /Q(G|OSD)\d+$/.test(q.uid);
    // L'onglet de questions du député, la question dépliée ; à défaut, la page de l'Assemblée.
    const lien = q.acteurSlug
      ? `/depute/${q.acteurSlug}/${orale ? "questions-orales" : "questions-ecrites"}?question=${encodeURIComponent(q.uid)}`
      : urlQuestion(q.uid) ?? `/recherche?q=${encodeURIComponent(q.titre)}`;
    const texte = q.texteQuestion ?? q.texteReponse;
    return [
      {
        guid: q.uid,
        titre: `${q.type ?? "Question"} : ${q.titre}`,
        description: [
          q.ministerInteroge?.libelleAbrege ? `Destinataire : ${q.ministerInteroge.libelleAbrege}.` : null,
          texte ? htmlToPreview(texte, 400) : null,
        ]
          .filter(Boolean)
          .join(" "),
        lien,
        date,
      },
    ];
  });
}

/**
 * Un élément par débat, avec la première intervention trouvée en extrait. Les
 * séances successives d'un même jour sur un même texte (après-midi, soir)
 * n'en font qu'un : deux éléments au même titre et à la même date se liraient
 * comme un doublon.
 */
export function elementsDebats(interventions: DebatSearchResult[], q: string): ElementFlux[] {
  const groupes = new Map<string, DebatSearchResult[]>();
  for (const i of interventions) {
    if (!i.debatRefUid) continue;
    const jour = dateDuJour(i.dateSeance)?.toISOString().slice(0, 10);
    const cle = i.dossierUid && jour ? `${i.type}|${i.dossierUid}|${jour}` : i.debatRefUid;
    groupes.set(cle, [...(groupes.get(cle) ?? []), i]);
  }
  return [...groupes].flatMap(([cle, liste]) => {
    const premiere = liste.find((i) => i.href) ?? liste[0];
    const date = dateDuJour(premiere.dateSeance);
    if (!date) return [];
    const lieu = premiere.type === "commission" ? "Réunion de commission" : "Séance publique";
    // Le contexte commence souvent par le lieu (« Séance publique · Questions… ») : pas deux fois.
    const contexte = premiere.contexte?.replace(/^(séance publique|réunion de commission)\s*·\s*/i, "") || null;
    const sujet = premiere.dossierTitre ?? contexte;
    const extrait = premiere.texte.length > 300 ? `${premiere.texte.slice(0, 299).trimEnd()}…` : premiere.texte;
    return [
      {
        guid: cle.includes("|") ? `debats-${cle.replace(/\|/g, "-")}` : cle,
        titre: `${lieu} : ${sujet ?? `« ${q} » prononcé en débat`}`,
        description: [
          `Le ${formatJour(date)}, ${pluriel(liste.length, "intervention")} ${liste.length > 1 ? "mentionnent" : "mentionne"} « ${q} ».`,
          premiere.orateur ? `${premiere.orateur.trim()} : « ${extrait} »` : `« ${extrait} »`,
        ].join(" "),
        lien: premiere.href ?? premiere.lienOfficiel ?? `/recherche?q=${encodeURIComponent(q)}`,
        date,
      },
    ];
  });
}

/** Amendements regroupés par texte et par jour de dépôt. */
export function elementsAmendements(amendements: AmendementSearchResult[], q: string): ElementFlux[] {
  const groupes = new Map<string, AmendementSearchResult[]>();
  for (const a of amendements) {
    const jour = dateDuJour(a.dateDepot)?.toISOString().slice(0, 10);
    if (!jour) continue;
    const cle = `${a.dossierRefUid ?? "sans-dossier"}|${jour}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), a]);
  }
  return [...groupes].flatMap(([cle, liste]) => {
    const [dossierUid, jour] = cle.split("|");
    const date = dateDuJour(jour);
    if (!date) return [];
    const premier = liste[0];
    const n = liste.length;
    const s = n > 1 ? "s" : "";
    const lien =
      premier.dossierRefUid && premier.dossierLegislature
        ? `/${premier.dossierLegislature}/dossier/${premier.dossierRefUid}/amendement`
        : `/recherche?q=${encodeURIComponent(q)}&sort=date`;
    const numeros = liste.map((a) => a.numeroLong).filter(Boolean) as string[];
    return [
      {
        guid: `amendements-${dossierUid}-${jour}`,
        titre: `${n} amendement${s} déposé${s}${premier.dossierTitre ? ` sur « ${premier.dossierTitre} »` : ""}`,
        description: [
          `Déposé${s} le ${formatJour(date)}, mentionnant « ${q} ».`,
          numeros.length ? `N° ${numeros.slice(0, 8).join(", ")}${numeros.length > 8 ? "…" : ""}.` : null,
        ]
          .filter(Boolean)
          .join(" "),
        lien,
        date,
      },
    ];
  });
}

/** Nombre de résultats lus par catégorie : au-delà, ce ne sont plus des nouveautés. */
const PAR_CATEGORIE = 50;

/**
 * Flux d'une recherche. Lève une erreur si la base est indisponible : la
 * route répond alors 500, sans mettre en cache un flux vide.
 */
export async function getFluxRecherche(requete: string): Promise<Flux> {
  const q = normaliserRequete(requete);
  const [{ searchDossierParTitre }, { searchQuestion }, { searchAmendementMongo }, { searchInterventions }, { getParlementDb }] =
    await Promise.all([
      import("@/data/mongo/searchDossierParTitre"),
      import("@/data/mongo/searchQuestion"),
      import("@/data/mongo/searchAmendementMongo"),
      import("@/data/searchInterventions"),
      import("@/lib/mongodb"),
    ]);

  const [dossiers, questions, amendements, debats] = await Promise.all([
    (async () => {
      // Dossiers trouvés, datés de leur dépôt (enrichissement), les plus récents d'abord.
      const { items } = await searchDossierParTitre(q, { limit: 300 });
      if (items.length === 0) return [];
      const legislature = new Map(items.map((d) => [d.uid, d]));
      const db = await getParlementDb();
      const dates = await db
        .collection("dossiers_enrichis")
        .find(
          { uid: { $in: [...legislature.keys()] }, date_depot: { $type: "date" } },
          { projection: { _id: 0, uid: 1, date_depot: 1 }, sort: { date_depot: -1 }, limit: PAR_CATEGORIE }
        )
        .toArray();
      return dates.map((d) => {
        const dossier = legislature.get(d.uid)!;
        return { uid: dossier.uid, titre: dossier.titre, legislature: dossier.legislature, dateDepot: d.date_depot };
      });
    })(),
    searchQuestion(q, { sort: "date", limit: PAR_CATEGORIE }),
    searchAmendementMongo(q, { sort: "date", limit: PAR_CATEGORIE * 4 }),
    searchInterventions(q, { perPage: PAR_CATEGORIE, tri: "date" }),
  ]);

  return {
    titre: `« ${q} » — Recherche — NosDéputés.fr`,
    lien: `/recherche?q=${encodeURIComponent(q)}`,
    chemin: cheminFluxRecherche(q),
    description: `Nouveaux textes, questions, amendements et débats de l'Assemblée nationale qui mentionnent « ${q} ».`,
    elements: [
      ...elementsDossiers(dossiers),
      ...elementsQuestions(questions.items),
      ...elementsAmendements(amendements.items, q),
      ...elementsDebats(debats.items, q),
    ],
  };
}
