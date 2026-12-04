import { getParlementDb } from "@/lib/mongodb";
import type { ActeurSearchResult } from "@/data/mongo/searchActeurParNom";
import { searchActeurParCommunes } from "@/data/mongo/searchActeurParCommunes";

/** Code postal français : cinq chiffres. */
export const CODE_POSTAL_RE = /^\d{5}$/;

const TRICOTEUSES_URL =
  "https://territoires.code4code.eu/circonscriptions_legislatives/autocomplete";

interface ApiMandat {
  typeOrgane: string;
  legislature?: string;
  dateFin?: string | null;
  election?: {
    lieu?: {
      numDepartement?: string;
      numCirco?: string;
      departement?: string;
    };
  };
  organesRefs?: string[];
}

interface ApiActeur {
  uid: string;
  etatCivil: { ident: { prenom: string; nom: string } };
  mandats?: Record<string, ApiMandat>;
}

interface Suggestion {
  /** Ex : "01600 MASSIEUX" */
  autocompletion: string;
  score: number;
  depute?: ApiActeur;
}

/**
 * Normalise un nom de commune pour comparaison (majuscules, sans accents ni
 * tirets, sans numéro d'arrondissement).
 *
 * L'autocomplete amont nomme les arrondissements (« PARIS 11 », « LYON 03 »,
 * « MARSEILLE 08 »), geo.api.gouv.fr la commune (« Paris ») : sans ce
 * rapprochement, aucun code postal de ces trois villes ne trouvait de député.
 */
export function normalizeCommuneName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // accents
    .toUpperCase()
    .replace(/[-']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(PARIS|LYON|MARSEILLE) \d+(ER|E|EME)?( ARRONDISSEMENT)?$/, "$1");
}

/** Communes d'un code postal, selon geo.api.gouv.fr. */
type CommunesDuCodePostal = {
  /** Noms normalisés, pour recouper les suggestions. */
  noms: Set<string>;
  /** Codes INSEE, pour le repli par circonscription. */
  codes: string[];
};

/**
 * Communes RÉELLEMENT rattachées à un code postal, via geo.api.gouv.fr (source
 * autoritaire). Sert à éliminer les faux positifs de l'autocomplete amont, qui
 * indexe aussi les codes INSEE : ceux-ci peuvent coïncider numériquement avec le
 * code postal d'une AUTRE commune (ex. INSEE 33510 = Semens vs code postal
 * 33510 = Andernos-les-Bains). Renvoie null si la vérification échoue, auquel
 * cas on n'altère pas la liste (dégradation gracieuse).
 */
async function communesForCodePostal(codePostal: string): Promise<CommunesDuCodePostal | null> {
  try {
    const res = await fetch(
      `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(codePostal)}&fields=nom,code`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const communes = (await res.json()) as { nom?: string; code?: string }[];
    if (!Array.isArray(communes) || communes.length === 0) return null;
    return {
      noms: new Set(communes.map((c) => normalizeCommuneName(c.nom ?? "")).filter(Boolean)),
      codes: communes.map((c) => c.code ?? "").filter(Boolean),
    };
  } catch {
    return null;
  }
}

/**
 * Suggestions de l'autocomplete qui portent exactement ce code postal (format
 * « XXXXX NOM ») et, si la vérification a pu se faire, une commune réellement
 * rattachée à ce code.
 */
export function suggestionsDuCodePostal<T extends { autocompletion: string }>(
  suggestions: T[],
  codePostal: string,
  noms: Set<string> | null
): T[] {
  return suggestions.filter((s) => {
    if (s.autocompletion !== codePostal && !s.autocompletion.startsWith(`${codePostal} `)) return false;
    if (!noms) return true;
    const commune = s.autocompletion.slice(codePostal.length).trim();
    return commune === "" || noms.has(normalizeCommuneName(commune));
  });
}

/**
 * Recherche le(s) député(s) correspondant à un code postal via l'API
 * territoires.code4code.eu (Tricoteuses). Chaque suggestion retournée inclut
 * la circonscription législative et le député associé.
 *
 * L'API est une autocomplete qui renvoie des correspondances partielles
 * (ex. "01600" peut renvoyer "01660", "06600"…). On filtre donc pour ne
 * conserver que les suggestions dont le code postal dans `autocompletion`
 * correspond exactement à la requête (format "XXXXX NOM-DE-COMMUNE").
 */
export async function searchActeurParCodePostalTricoteuses(
  codePostal: string
): Promise<ActeurSearchResult[]> {
  const params = new URLSearchParams([
    ["q", codePostal],
    ["field", "circonscription_legislative"],
    ["field", "depute"],
  ]);

  const lireSuggestions = async (): Promise<Suggestion[]> => {
    try {
      const res = await fetch(`${TRICOTEUSES_URL}?${params}`, {
        headers: { Accept: "application/json" },
        next: { revalidate: 86400 },
      });
      if (!res.ok) return [];
      const { suggestions } = await res.json();
      return Array.isArray(suggestions) ? suggestions : [];
    } catch {
      return [];
    }
  };
  const [suggestions, communes] = await Promise.all([
    lireSuggestions(),
    communesForCodePostal(codePostal),
  ]);

  // Code postal exact, puis recoupement geo.api.gouv.fr : l'autocomplete amont
  // indexe aussi les codes INSEE, qui peuvent coïncider avec le code postal
  // d'une AUTRE commune (ex. INSEE 33510 = Semens, alors que le code POSTAL
  // 33510 = Andernos). Si la vérification échoue (null), on n'altère pas la
  // liste.
  const verified = suggestionsDuCodePostal(suggestions, codePostal, communes?.noms ?? null);

  const seen = new Set<string>();
  let results: ActeurSearchResult[] = [];

  for (const suggestion of verified) {
    const depute = suggestion.depute;
    if (!depute || seen.has(depute.uid)) continue;
    seen.add(depute.uid);

    const mandats = Object.values(depute.mandats ?? {});

    const mandatAN = mandats.find(
      (m) => m.typeOrgane === "ASSEMBLEE" && m.legislature === "17"
    );
    const mandatGP = mandats.find(
      (m) =>
        m.typeOrgane === "GP" &&
        m.legislature === "17" &&
        !m.dateFin
    );

    // Mandat achevé = pas de mandat ASSEMBLEE L17 actif (dateFin null)
    const activeAN = mandats.filter(
      (m) =>
        m.typeOrgane === "ASSEMBLEE" &&
        m.legislature === "17" &&
        !m.dateFin
    );
    const mandatAcheve = activeAN.length === 0;

    const lieu = mandatAN?.election?.lieu;

    results.push({
      uid: depute.uid,
      prenom: depute.etatCivil.ident.prenom,
      nom: depute.etatCivil.ident.nom,
      numCirco: lieu?.numCirco ? parseInt(lieu.numCirco, 10) : null,
      numDepartement: lieu?.numDepartement ?? null,
      departement: lieu?.departement ?? null,
      groupeParlementaireUid: mandatGP?.organesRefs?.[0] ?? null,
      groupeParlementaire: null, // enrichi ci-dessous
      score: suggestion.score,
      mandatAcheve,
    });
  }

  // Repli : rien d'exploitable dans l'autocomplete (API indisponible, commune
  // absente…) alors que le code postal désigne bien une commune. Mieux vaut
  // tous les députés des circonscriptions qui la couvrent qu'aucun résultat.
  if (results.length === 0 && communes && communes.codes.length > 0) {
    try {
      results = await searchActeurParCommunes(communes.codes);
    } catch {
      // Base indisponible : pas de résultat, comme avant le repli.
    }
  }

  // Enrichissement : lookup des infos de groupe parlementaire depuis MongoDB
  // (libelle, libelleAbrev, couleurAssociee) à partir des uids déjà connus.
  const gpUids = results
    .map((r) => r.groupeParlementaireUid)
    .filter((uid): uid is string => !!uid);

  if (gpUids.length > 0) {
    try {
      const db = await getParlementDb();
      const organes = await db
        .collection("organes")
        .find(
          { uid: { $in: gpUids } },
          { projection: { _id: 0, uid: 1, libelle: 1, libelleAbrev: 1, couleurAssociee: 1 } }
        )
        .toArray();

      const organeByUid = new Map(organes.map((o) => [o.uid as string, o]));

      for (const r of results) {
        if (r.groupeParlementaireUid) {
          const o = organeByUid.get(r.groupeParlementaireUid);
          if (o) {
            r.groupeParlementaire = {
              libelle: o.libelle ?? null,
              libelleAbrev: o.libelleAbrev ?? null,
              couleurAssociee: o.couleurAssociee ?? null,
            };
          }
        }
      }
    } catch {
      // Silently ignore — groupeParlementaire reste null, la carte s'affiche quand même
    }
  }

  return results;
}
