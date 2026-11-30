/**
 * Formatage des travaux de contrôle (commissions d'enquête, missions
 * d'information), commun à la page /dossiers (client) et aux pages
 * /controle/[uid] (serveur).
 */

import type { OrganeControle } from "@/data/mongo/controleAN";

/**
 * Couleurs des travaux de contrôle. Uniquement des gris : sur un site
 * politique, une teinte franche (rouge, rose, bleu, vert, orange, violet…)
 * évoque un parti ou un groupe, et le violet est déjà celui d'un groupe. Deux
 * gris de même intensité, l'un chaud (pierre) pour les commissions d'enquête,
 * l'autre froid (ardoise) pour les missions d'information : on les distingue
 * sans que l'un attire l'œil plus que l'autre.
 */
export function couleurControle(type: string): {
  accent: string;
  pastilleFond: string;
  pastilleTexte: string;
  /** Contour (ombre interne : ne change pas la taille de la pastille). */
  pastilleContour: string;
} {
  return type === "CNPE"
    ? { accent: "#665C4F", pastilleFond: "#ECE7DF", pastilleTexte: "#4A4237", pastilleContour: "none" }
    : { accent: "#5B656C", pastilleFond: "#E6E9EB", pastilleTexte: "#37424A", pastilleContour: "none" };
}

const heure = (d: Date) =>
  d
    .toLocaleTimeString("fr-FR", { hour: "numeric", minute: "2-digit", timeZone: "Europe/Paris" })
    // Espaces insécables : « 16 h 30 » ne se coupe pas en fin de ligne.
    .replace(":", "\u00a0h\u00a0")
    .replace(/\u00a0h\u00a000$/, "\u00a0h");

/**
 * « demain, 16 h 30 », « mercredi 2 déc., 15 h » ; en version courte (cartes),
 * « mer. 2 déc., 15 h ».
 */
export function quandProchaine(iso: string, { court = false }: { court?: boolean } = {}): string {
  const d = new Date(iso);
  const jour = (x: Date) => x.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const aujourdHui = new Date();
  const demain = new Date(aujourdHui.getTime() + 86_400_000);
  if (jour(d) === jour(aujourdHui)) return `aujourd'hui, ${heure(d)}`;
  if (jour(d) === jour(demain)) return `demain, ${heure(d)}`;
  const date = d.toLocaleDateString("fr-FR", {
    weekday: court ? "short" : "long",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Paris",
  });
  return `${date}, ${heure(d)}`;
}

/**
 * Statut, avec les pastilles des dossiers : « En cours » si elle s'est réunie
 * ces 30 derniers jours, a une réunion prévue ou vient d'être créée (moins de
 * 60 jours, le temps de commencer ses auditions) ; « Achevée » une fois close
 * ou son rapport publié ; « En pause » sinon.
 */
export function statutControle(
  o: Pick<OrganeControle, "dateFin" | "rapportPublie" | "dateDebut" | "score">
): "en_cours" | "termine" | "en_pause" {
  if (o.dateFin || o.rapportPublie) return "termine";
  const recente = !!o.dateDebut && Date.now() - Date.parse(o.dateDebut) < 60 * 86_400_000;
  return o.score > 0 || recente ? "en_cours" : "en_pause";
}
