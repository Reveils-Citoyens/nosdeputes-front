import React from "react";
import { redirect } from "next/navigation";

import { PreviewTab } from "@/app/[legislature]/dossier/[id]/PreviewTab";
import { getDossier } from "@/data/getDossier";
import { getDebats } from "@/data/getDebats";
import { dossierSettings } from "./dossierSettings";
import { organeDuDossier } from "@/data/mongo/controleAN";

export default async function Page({
  params,
}: {
  params: Promise<{ legislature: string; id: string }>;
}) {
  const { legislature, id } = await params;

  // Commission d'enquête, mission d'information : le dossier ne contient
  // guère que le rapport ; la page de l'organe le donne, avec les réunions et
  // la composition.
  const organe = await organeDuDossier(id);
  if (organe) redirect(`/controle/${organe}`);

  const dossier = await getDossier(id);

  if (dossier === null) {
    return <p>Dossier Not Found</p>;
  }

  const apercuVariant =
    (dossier.codeProcedure ? dossierSettings[dossier.codeProcedure] : undefined)
      ?.apercuVariant ?? "chronologie";

  // Redirect vers /commission uniquement si des travaux en commission existent.
  // Sans ce check, les CE/missions d'info récentes sans réunion encore tenue
  // atterriraient sur un message "Aucune réunion" sans tab Aperçu accessible.
  if (apercuVariant === "redirect-commission") {
    const debats = await getDebats(id);
    const hasCommissionDebats = (debats ?? []).some(
      (d) => d.debateType === "commission" && d._count.paragraphes > 0,
    );
    if (hasCommissionDebats) {
      redirect(`/${legislature}/dossier/${id}/commission`);
    }
  }

  return <PreviewTab dossier={dossier} />;
}
