import { notFound } from "next/navigation";
import React from "react";
import { getActeurBySlug } from "@/data/getActeurBySlug";
import { getMetriquesActeur } from "@/data/mongo/getStatistiquesMetriques";
import { MESURE_PROXIMITE, ordreHemicycle } from "@/lib/proximite";
import { getLibellesGroupes } from "@/data/mongo/getStatistiquesGroupes";
import VotesClient from "./VotesClient";
import ProximiteCard from "./ProximiteCard";

export default async function VotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ dissidence?: string }>;
}) {
  const { slug } = await params;
  // ?dissidence=1 : lien de la carte « Votes contre la ligne de son groupe ».
  const { dissidence } = await searchParams;

  const acteur = await getActeurBySlug(slug);

  if (!acteur) {
    notFound();
  }

  // Proximité de vote avec les groupes, calculée chaque nuit : absente tant
  // que le calcul n'a pas tourné, la carte ne s'affiche alors pas.
  const [metriques, libelles] = await Promise.all([getMetriquesActeur(acteur.uid), getLibellesGroupes()]);
  const proximites = metriques.filter((m) => m.mesure === MESURE_PROXIMITE);
  // Groupes du filtre « A voté comme » : ceux de la proximité (avec leur
  // couleur), à défaut ceux de la législature ; dans l'ordre de l'hémicycle.
  const couleurs = new Map(
    proximites.flatMap((m) => m.groupes ?? []).map((g) => [g.groupe, g.couleur ?? null] as const)
  );
  const sigles = couleurs.size ? [...couleurs.keys()] : Object.keys(libelles).filter((g) => g !== "NI");
  const groupes = sigles
    .sort(ordreHemicycle)
    .map((groupe) => ({ groupe, couleur: couleurs.get(groupe) ?? null, libelle: libelles[groupe] ?? null }));

  return (
    <>
      <ProximiteCard metriques={proximites} nom={`${acteur.prenom} ${acteur.nom}`} libelles={libelles} />
      <VotesClient acteur={acteur} dissidenceInitiale={dissidence === "1"} groupes={groupes} />
    </>
  );
}
