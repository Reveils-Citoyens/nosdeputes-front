/**
 * Sigles courants du travail parlementaire et leur forme développée, pour la
 * recherche. Les titres des dossiers écrivent presque toujours la forme
 * longue (« Projet de loi de financement de la sécurité sociale pour 2027 ») :
 * sans cette table, « PLFSS » ne trouvait rien.
 *
 * Une recherche qui contient un sigle est faite deux fois, telle quelle (le
 * sigle figure parfois dans le titre : « Où va l'IA ? ») et avec la forme
 * développée ; un dossier trouvé par l'une ou l'autre est retenu.
 *
 * « LFI » n'y figure pas : sur ce site, c'est d'abord un groupe politique.
 */
export const SIGLES: Readonly<Record<string, string>> = {
  // Textes budgétaires
  plf: "projet de loi de finances",
  plfr: "projet de loi de finances rectificative",
  plfss: "projet de loi de financement de la sécurité sociale",
  plfrss: "projet de loi de financement rectificative de la sécurité sociale",
  lfss: "loi de financement de la sécurité sociale",
  plrg: "résultats de la gestion et approbation des comptes",
  // Types de textes
  pjl: "projet de loi",
  ppl: "proposition de loi",
  pjlo: "projet de loi organique",
  pplo: "proposition de loi organique",
  ppr: "proposition de résolution",
  ppre: "proposition de résolution européenne",
  lpm: "programmation militaire",
  // Sujets fréquents
  ia: "intelligence artificielle",
  ivg: "interruption volontaire de grossesse",
  pma: "procréation médicalement assistée",
  ame: "aide médicale de l'État",
  rsa: "revenu de solidarité active",
  zfe: "zones à faibles émissions",
  zan: "zéro artificialisation nette",
  ehpad: "établissements d'hébergement pour personnes âgées dépendantes",
  ric: "référendum d'initiative citoyenne",
};

/** Mot sans ponctuation autour, en minuscules : « (PLFSS) » → « plfss ». */
const normaliser = (mot: string) => mot.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** La recherche contient-elle un sigle connu ? */
export function contientSigle(query: string): boolean {
  return query.split(/\s+/).some((mot) => normaliser(mot) in SIGLES);
}

/**
 * Seuil de lancement d'une recherche : 5 caractères, ou un sigle connu
 * (« PLF », « IA », trop courts sinon).
 */
export function rechercheAssezLongue(query: string): boolean {
  const q = query.trim();
  return q.length >= 5 || contientSigle(q);
}

/**
 * Formes de la recherche à essayer : telle quelle, puis avec les sigles
 * développés (« PLFSS 2027 » → « projet de loi de financement de la sécurité
 * sociale 2027 »). Une seule forme sans sigle.
 */
export function variantesRecherche(query: string): string[] {
  if (!contientSigle(query)) return [query];
  const developpee = query
    .split(/\s+/)
    .map((mot) => SIGLES[normaliser(mot)] ?? mot)
    .join(" ");
  return [query, developpee];
}
