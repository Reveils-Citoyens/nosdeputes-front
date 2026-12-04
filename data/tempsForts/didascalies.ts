/**
 * Réactions notées au compte rendu (didascalies) et leur poids, pour choisir
 * les citations de la hero de l'accueil.
 *
 * Une didascalie suit le passage qui l'a provoquée, en italique et entre
 * parenthèses : « <italique>(Applaudissements sur les bancs des groupes RN et
 * UDR.)</italique> ». Elle peut enchaîner plusieurs morceaux séparés par « – ».
 *
 * Règle pondérée, morceau par morceau :
 * - groupes cités × portée (« les bancs », « de nombreux bancs » 1 ;
 *   « plusieurs » 0,75 ; « quelques » 0,5) ; « tous les bancs » = nombre de groupes ;
 * - × 1,5 si « vifs », « vives » ; × 2 si l'on se lève ;
 * - applaudissements, exclamations, protestations : 1 ; rires, sourires,
 *   murmures : 0,5 ;
 * - député nommé qui réagit seul : 0,25 chacun ;
 * - interjection citée (« Ah ! ») : 0,5 par groupe.
 * Les interruptions (répliques d'autres députés) ne comptent pas.
 */

export const NB_GROUPES_PAR_DEFAUT = 11;

export type Morceau = {
  texte: string;
  points: number;
  /** Abréviations des groupes cités, dans l'ordre. */
  groupes: string[];
};

export type Reaction = {
  /** Didascalie complète, sans parenthèses ni balises. */
  texte: string;
  points: number;
  morceaux: Morceau[];
};

const TYPES_PLEINS = /^(applaudissements|exclamations|protestations|hu[ée]es|interruptions|vives? (?:exclamations|protestations)|vifs applaudissements|applaudissements prolong[ée]s)/;
const TYPES_LEGERS = /^(rires|sourires|murmures|mouvements|vifs? (?:rires|sourires|murmures))/;

const nettoyer = (s: string) =>
  s
    .replace(/ | /g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Groupes cités après « du groupe » / « des groupes » : « RN et UDR », « SOC, EcoS et GDR ». */
export function groupesCites(morceau: string): string[] {
  // Une abréviation de groupe commence par une majuscule (RN, EcoS, LFI-NFP) :
  // la liste s'arrête au premier mot qui n'en est pas une (« se lèvent »).
  const abrev = "\\p{Lu}[\\p{L}\\d-]*";
  const m = morceau.match(new RegExp(`\\bgroupes?\\s+(${abrev}(?:\\s*(?:,|\\bet\\b|\\bainsi que\\b)\\s*${abrev})*)`, "u"));
  if (!m) return [];
  return m[1].split(/\s*,\s*|\s+et\s+|\s+ainsi que\s+/).filter(Boolean);
}

function portee(m: string): number {
  if (/\bquelques bancs\b/.test(m)) return 0.5;
  if (/\bplusieurs bancs\b/.test(m)) return 0.75;
  return 1;
}

/** Nombre de députés nommés dans « Mmes X et Y, ainsi que M. Z applaudissent ». */
function individus(m: string): number {
  const noms = m.match(/\b(?:M\.|Mme|MM\.|Mmes)\s/g);
  if (!noms) return 0;
  // « Mmes X et Y » : deux personnes derrière un seul titre.
  const pluriels = (m.match(/\b(?:MM\.|Mmes)\s[^,–]+?\s+et\s+/g) ?? []).length;
  return noms.length + pluriels;
}

export function pointsMorceau(brut: string, nbGroupes = NB_GROUPES_PAR_DEFAUT): Morceau {
  const texte = nettoyer(brut).replace(/\.$/, "");
  const m = texte.toLowerCase();
  const groupes = groupesCites(texte);
  // « (Applaudissements.) » sans bancs ni groupe : compté comme un groupe.
  const etendue = /\btous les bancs\b/.test(m)
    ? nbGroupes
    : Math.max(1, groupes.length) * portee(m);

  // Réaction individuelle : « M. X applaudit », « Mme Y s'exclame ». Sans verbe
  // de réaction (« M. le ministre fait un signe »), elle ne compte pas.
  if (/^(m\.|mme|mm\.|mmes)\s/.test(m)) {
    if (!/(applaudi|s['’]exclam|protest|rit\b|rient\b|sourit|sourient|se l[èe]v)/.test(m)) {
      return { texte, points: 0, groupes };
    }
    // « Mmes et MM. les députés du groupe SOC se lèvent et applaudissent » : un groupe debout.
    if (groupes.length) return { texte, points: 2 * etendue, groupes };
    return { texte, points: 0.25 * individus(texte), groupes };
  }
  // Interjection citée : « « Ah ! » sur les bancs du groupe RN ».
  if (/^«/.test(m)) {
    return { texte, points: 0.5 * etendue, groupes };
  }

  let base = 0;
  if (TYPES_PLEINS.test(m)) base = 1;
  else if (TYPES_LEGERS.test(m)) base = 0.5;
  if (!base) return { texte, points: 0, groupes };

  let intensite = 1;
  if (/^(vifs|vives)\b/.test(m)) intensite = 1.5;
  if (/se l[èe]vent|debout/.test(m)) intensite = 2;

  return { texte, points: base * intensite * etendue, groupes };
}

export function pointsReaction(didascalie: string, nbGroupes = NB_GROUPES_PAR_DEFAUT): Reaction {
  const texte = nettoyer(didascalie);
  const morceaux = texte
    .split(/\s+[–—-]\s+/)
    .filter(Boolean)
    .map((m) => pointsMorceau(m, nbGroupes));
  return { texte, points: morceaux.reduce((s, x) => s + x.points, 0), morceaux };
}

export type Troncon = {
  /** Texte prononcé avant la didascalie, sans balises. */
  texte: string;
  /** Didascalie qui suit ce texte, sans parenthèses ; null en fin de paragraphe sans réaction. */
  didascalie: string | null;
};

/**
 * Découpe un paragraphe du compte rendu en tronçons « texte prononcé →
 * didascalie ». Les didascalies sont en italique entre parenthèses ; une même
 * didascalie est parfois coupée en deux balises italiques.
 */
export function decouperParagraphe(html: string): Troncon[] {
  const recolle = html.replace(/<\/italique>\s*<italique>/gi, " ");
  const troncons: Troncon[] = [];
  // Pas de balise dans une didascalie : la capture ne déborde jamais sur le
  // texte suivant, même quand une ponctuation suit la parenthèse (« ), »).
  const re = /<italique>\s*\(([^<]*?)\)\s*[.,;:]?\s*<\/italique>/gi;
  let dernier = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(recolle))) {
    troncons.push({ texte: texteBrut(recolle.slice(dernier, m.index)), didascalie: nettoyer(m[1]) });
    dernier = m.index + m[0].length;
  }
  const reste = texteBrut(recolle.slice(dernier));
  if (reste) troncons.push({ texte: reste, didascalie: null });
  return troncons;
}

export function texteBrut(html: string): string {
  return nettoyer(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
  );
}
