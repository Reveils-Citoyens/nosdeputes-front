import type { ThemeSlug } from "@/data/themes";
import type { OrganeControle } from "@/data/mongo/controleAN";

/**
 * Thèmes des commissions d'enquête et missions d'information, pour les pages
 * /themes. Leurs dossiers ne sont pas enrichis (pas de thème en base) et la
 * plupart n'ont même pas de dossier : on les classe ici, d'après leur
 * intitulé, une fois pour toutes (17e législature, novembre 2026).
 *
 * Une instance absente de la table (créée depuis) prend le thème de la
 * commission ou de la délégation qui l'a créée ; une commission d'enquête,
 * autonome, n'apparaît dans aucun thème tant qu'elle n'est pas classée ici.
 */
const THEMES_PAR_ORGANE: Record<string, ThemeSlug[]> = {
  // Commissions d'enquête
  PO848581: ["culture", "societe"], // violences dans le cinéma, l'audiovisuel, la mode
  PO848590: ["famille", "questions_sociales_et_sante"], // protection de l'enfance
  PO852507: ["pouvoirs_publics_et_constitution"], // organisation des élections
  PO854138: ["outre_mer", "defense", "questions_sociales_et_sante"], // essais nucléaires en Polynésie
  PO865164: ["entreprises", "economie_et_finances"], // réindustrialisation
  PO865173: ["questions_sociales_et_sante"], // accès aux soins
  PO866653: ["travail", "entreprises"], // plans de licenciements
  PO867384: ["societe", "questions_sociales_et_sante"], // TikTok et mineurs
  PO870844: ["justice", "outre_mer"], // justice ultramarine
  PO872098: ["police_et_securite", "pouvoirs_publics_et_constitution"], // mouvements politiques et terrorisme
  PO872476: ["questions_sociales_et_sante"], // santé mentale et handicap
  PO874480: ["culture"], // audiovisuel public
  PO877008: ["securite_sociale", "budget"], // incertitudes budgétaires de la sécurité sociale
  PO877017: ["entreprises", "economie_et_finances"], // fonds spéculatifs
  PO877518: ["affaires_etrangeres_et_cooperation", "police_et_securite"], // accords du Touquet
  PO878304: ["sciences_et_techniques", "entreprises"], // dépendances numériques
  PO878313: ["justice", "famille"], // violences sexuelles incestueuses
  PO878968: ["fiscalite"], // imposition des plus hauts patrimoines
  PO881988: ["questions_sociales_et_sante"], // pauvreté des seniors
  PO884567: ["questions_sociales_et_sante", "travail"], // coût des aides sociales
  PO880428: ["justice", "questions_sociales_et_sante"], // affaire Le Scouarnec
  PO869802: ["famille"], // baisse de la natalité
  PO881975: ["education", "amenagement_du_territoire"], // maillage scolaire
  // Missions communes et de la Conférence des présidents
  PO870616: ["culture", "travail"], // revenu des artistes-auteurs
  PO870864: ["affaires_etrangeres_et_cooperation", "defense"], // volet diplomatique
  PO871239: ["defense", "union_europeenne"], // défenses européennes et atlantiques
  PO871766: ["defense", "environnement"], // changements environnementaux et défense
  // Affaires sociales
  PO846796: ["securite_sociale"], // dette sociale
  PO846830: ["questions_sociales_et_sante"], // urgences psychiatriques
  PO846861: ["questions_sociales_et_sante"], // revenu universel
  PO846868: ["travail"], // semaine de quatre jours
  PO857383: ["travail"], // dialogue social
  PO857412: ["famille", "travail"], // congés parentaux
  PO879195: ["questions_sociales_et_sante"], // boissons énergisantes
  PO882110: ["questions_sociales_et_sante", "travail", "sciences_et_techniques"], // IA et modèle social
  // Finances
  PO847101: ["economie_et_finances"], // épargne populaire
  PO847110: ["fiscalite"], // reste à vivre
  PO847141: ["fiscalite"], // épargne retraite
  PO857307: ["fiscalite", "collectivites_territoriales"], // impôts locaux
  PO870531: ["amenagement_du_territoire", "economie_et_finances"], // La Poste
  PO870562: ["fonction_publique", "sciences_et_techniques"], // IA dans le secteur public
  PO870569: ["entreprises", "budget"], // aides publiques aux entreprises
  PO870608: ["securite_sociale", "famille"], // indus de la CNAF
  PO873931: ["environnement", "union_europeenne"], // crédits carbone
  PO885028: ["environnement", "budget"], // coût des canicules
  // Affaires économiques
  PO847834: ["agriculture_et_peche"], // abattage
  PO847841: ["agriculture_et_peche"], // filière vitivinicole
  PO847848: ["amenagement_du_territoire", "sciences_et_techniques"], // New Deal mobile
  PO847855: ["energie"], // hydroélectricité
  PO866270: ["entreprises", "sciences_et_techniques"], // IA et entreprises
  PO866765: ["agriculture_et_peche"], // pêche
  PO868546: ["energie", "entreprises"], // prix de l'électricité
  PO874468: ["economie_et_finances"], // pouvoir d'achat
  PO878743: ["commerce_et_artisanat"], // commerces de proximité
  PO881064: ["entreprises", "economie_et_finances"], // tourisme
  PO885414: ["agriculture_et_peche"], // foncier agricole
  // Développement durable
  PO847927: ["agriculture_et_peche", "amenagement_du_territoire"], // pastoralisme
  PO848000: ["amenagement_du_territoire", "environnement"], // adaptation au changement climatique
  PO850706: ["amenagement_du_territoire", "environnement"], // artificialisation des sols
  PO862556: ["environnement"], // cours d'eau
  PO862599: ["transports", "amenagement_du_territoire"], // ferroviaire
  PO868047: ["amenagement_du_territoire", "environnement"], // stations de montagne
  PO871086: ["commerce_et_artisanat", "agriculture_et_peche"], // produits importés
  PO871102: ["amenagement_du_territoire", "energie", "environnement"], // transition territoriale
  PO878513: ["environnement"], // éco-organismes
  PO885393: ["environnement", "collectivites_territoriales"], // réseaux d'eau
  PO886164: ["budget", "environnement"], // PLF 2027 et transition écologique
  // Lois
  PO848279: ["police_et_securite"], // trafics de stupéfiants
  PO852407: ["pouvoirs_publics_et_constitution", "collectivites_territoriales"], // Corse
  PO866372: ["police_et_securite"], // police nationale
  PO866403: ["justice"], // cours criminelles départementales
  PO877094: ["societe"], // associations et personnes migrantes
  PO877125: ["police_et_securite", "justice"], // loi narcotrafic
  // Affaires étrangères
  PO849911: ["affaires_etrangeres_et_cooperation", "agriculture_et_peche"], // enjeu alimentaire
  PO849929: ["affaires_etrangeres_et_cooperation", "economie_et_finances"], // terres rares
  PO849936: ["affaires_etrangeres_et_cooperation", "defense"], // Indopacifique
  PO849999: ["affaires_etrangeres_et_cooperation", "culture"], // francophonie
  PO856619: ["affaires_etrangeres_et_cooperation", "sciences_et_techniques"], // IA et ingérences
  PO856626: ["affaires_etrangeres_et_cooperation", "pouvoirs_publics_et_constitution"], // diplomatie parlementaire
  PO861465: ["affaires_etrangeres_et_cooperation"], // monde postcolonial
  PO861472: ["affaires_etrangeres_et_cooperation", "environnement"], // eau douce
  PO871216: ["police_et_securite"], // réseaux criminels internationaux
  PO879674: ["transports", "affaires_etrangeres_et_cooperation"], // transport aérien
  PO882817: ["affaires_etrangeres_et_cooperation", "traites_et_conventions"], // accord avec la RDC
  PO884365: ["affaires_etrangeres_et_cooperation", "sciences_et_techniques"], // ingérences et IA
  PO885429: ["affaires_etrangeres_et_cooperation", "defense"], // détroits maritimes
  PO885460: ["recherche", "education"], // attractivité scientifique
  PO885535: ["affaires_etrangeres_et_cooperation"], // visas
  // Défense
  PO852115: ["defense"],
  PO852122: ["defense"],
  PO852129: ["defense"],
  PO869830: ["defense"],
  PO869843: ["defense"],
  PO869850: ["defense"],
  PO880668: ["defense"],
  PO880699: ["defense"],
  PO880730: ["defense"],
  PO880763: ["defense"],
  PO880795: ["defense"],
  PO880826: ["defense"],
  // Affaires culturelles et éducation
  PO852462: ["education", "societe"], // service national universel
  PO874906: ["education", "culture", "sciences_et_techniques"], // IA, éducation et culture
  PO880370: ["education", "famille"], // instruction en famille
  PO883902: ["culture"], // Arcom
  PO884520: ["education"], // protection des personnels éducatifs
  // Délégation aux outre-mer
  PO850069: ["outre_mer"],
  PO850110: ["outre_mer", "pouvoirs_publics_et_constitution"],
  PO853973: ["outre_mer"],
  PO854014: ["outre_mer", "affaires_etrangeres_et_cooperation"],
  PO854050: ["outre_mer", "pouvoirs_publics_et_constitution"],
  PO878839: ["outre_mer", "transports", "fiscalite"],
  PO879996: ["outre_mer", "culture"],
  PO880029: ["outre_mer", "economie_et_finances"],
  // Délégation aux droits des femmes
  PO856644: ["justice", "societe"], // définition pénale du viol
  PO865043: ["famille"], // parentalité
  PO870388: ["travail", "societe"], // égalité salariale
  PO872566: ["affaires_etrangeres_et_cooperation", "societe"], // diplomatie féministe
  PO873146: ["budget", "societe"], // PLF 2026
  PO878601: ["societe", "justice"], // violences sexistes et sexuelles
  PO882950: ["questions_sociales_et_sante", "societe"], // santé des femmes
  PO885504: ["budget", "societe"], // PLF 2027
  // Délégation aux droits des enfants
  PO850225: ["famille", "questions_sociales_et_sante"], // pauvreté infantile
  PO857129: ["questions_sociales_et_sante", "famille"], // santé mentale des mineurs
  PO871048: ["questions_sociales_et_sante"], // autisme
  PO873523: ["justice", "famille"], // imprescriptibilité
  PO888424: ["famille"], // parentalité
  PO888455: ["justice", "famille"], // mineurs auteurs de violences
  // Délégation aux collectivités territoriales
  PO856818: ["collectivites_territoriales", "union_europeenne", "environnement"], // directive eau potable
};

/** Thème par défaut d'une instance, d'après l'organe qui l'a créée. */
const THEME_PAR_PARENT: Record<string, ThemeSlug> = {
  PO420120: "questions_sociales_et_sante", // Affaires sociales
  PO59048: "economie_et_finances", // Finances
  PO419610: "entreprises", // Affaires économiques
  PO419865: "environnement", // Développement durable
  PO59051: "justice", // Lois
  PO59047: "affaires_etrangeres_et_cooperation", // Affaires étrangères
  PO59046: "defense", // Défense
  PO419604: "education", // Affaires culturelles et éducation
  PO675659: "outre_mer", // Délégation aux outre-mer
  PO201269: "societe", // Délégation aux droits des femmes
  PO804431: "famille", // Délégation aux droits des enfants
  PO744127: "collectivites_territoriales", // Délégation aux collectivités territoriales
};

/** Thèmes d'une commission d'enquête ou d'une mission (vide si inconnus). */
export function themesDeLOrgane(organe: Pick<OrganeControle, "uid" | "organeParent">): ThemeSlug[] {
  const classes = THEMES_PAR_ORGANE[organe.uid];
  if (classes) return classes;
  const parDefaut = organe.organeParent ? THEME_PAR_PARENT[organe.organeParent] : undefined;
  return parDefaut ? [parDefaut] : [];
}

/** Instances rattachées à l'un des thèmes donnés (ordre de la liste conservé). */
export function organesDesThemes<T extends Pick<OrganeControle, "uid" | "organeParent">>(
  organes: T[],
  themes: readonly string[]
): T[] {
  return organes.filter((o) => themesDeLOrgane(o).some((t) => themes.includes(t)));
}
