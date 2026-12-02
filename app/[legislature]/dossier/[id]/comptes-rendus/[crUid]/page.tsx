import * as React from "react";
import { estPriseDeParole } from "@/components/folders/DebatTab/estPriseDeParole";
import { getInterventions } from "@/data/getInterventions";
import { SUMMARY_CODES } from "@/components/const";
import { DebateTranscript } from "../../debat/[debatUid]/DebateTranscript";
import { DebateSummary } from "../../debat/[debatUid]/DebateSummary";
import { getFiabiliteCompteRendu } from "@/data/getFiabiliteCompteRendu";
import AlerteCompteRenduNonCertifie from "@/components/AlerteCompteRenduNonCertifie";
import { getVideoDuCompteRendu } from "@/data/getVideoReunion";
import BoutonVideoReunion from "@/components/BoutonVideoReunion";
import LienSource from "@/components/LienSource";
import { urlCompteRendu } from "@/lib/sourcesAN";
import { redirect } from "next/navigation";
import { organeDuDossier } from "@/data/mongo/controleAN";

function formatDate(value: unknown): string | null {
  if (!value) return null;
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default async function CompteRenduPage({
  params,
}: {
  // `id` : sous un dossier ; absent sous /controle/[uid], qui réutilise cette page.
  params: Promise<{ crUid: string; id?: string }>;
}) {
  const { crUid, id } = await params;
  // Compte rendu d'une commission d'enquête ou d'une mission, ouvert depuis
  // son dossier : le même compte rendu, sur la page de l'organe.
  if (id) {
    const organe = await organeDuDossier(id);
    if (organe) redirect(`/controle/${organe}/comptes-rendus/${crUid}`);
  }
  const [interventions, fiabilite, video] = await Promise.all([
    getInterventions(crUid),
    getFiabiliteCompteRendu(crUid),
    getVideoDuCompteRendu(crUid),
  ]);

  if (interventions === null) {
    return <p>Le texte de cette réunion n&apos;a pas pu être chargé : cette transcription provisoire provient d&apos;un service partenaire momentanément indisponible. Réessayez dans quelques instants.</p>;
  }
  if (interventions.length === 0) {
    return <p>Le compte rendu de cette réunion n&apos;est pas disponible.</p>;
  }

  // Sommaire + temps de parole — même logique que les débats en séance.
  let lastId = "init";
  const wordsCounts = interventions.reduce(
    (acc, p) => {
      const { codeGrammaire, texte } = p;
      if (SUMMARY_CODES.has(codeGrammaire!)) {
        lastId = p.uid.toString();
        return { ...acc, [lastId]: 0 };
      }
      if (estPriseDeParole(p)) {
        const len = texte ? texte.split(" ").length : 0;
        return { ...acc, [lastId]: (acc[lastId] ?? 0) + len };
      }
      return acc;
    },
    { init: 0 } as Record<string, number>
  );

  const sections = interventions.filter((p) => SUMMARY_CODES.has(p.codeGrammaire!));
  const hasSummary = sections.length > 0;
  const dateLabel = formatDate(interventions[0]?.dateSeance);

  return (
    <>
      {hasSummary && (
        // Largeur fixe sur ordinateur : elle suivait la longueur des entrées,
        // et le compte rendu se décalait avec elle.
        <div className="sommaire-debat">
          <DebateSummary sections={sections} />
        </div>
      )}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 5,
          margin: hasSummary ? "0" : "0 auto",
          maxWidth: hasSummary ? "none" : "800px",
          width: "100%",
        }}
      >
        {video ? (
          // Placé avant l'alerte de provenance : celle-ci porte sur le texte,
          // pas sur la captation, qui est la source primaire et n'appelle
          // aucune réserve. C'est aussi le seul accès à la vidéo de la page —
          // il doit se voir sans qu'on le cherche.
          <div style={{ marginBottom: 16 }}>
            <BoutonVideoReunion
              video={video}
              legende={dateLabel ? `Réunion du ${dateLabel}` : "Réunion"}
            />
          </div>
        ) : null}
        <div style={{ marginBottom: 12 }}>
          <LienSource
            href={urlCompteRendu(crUid)}
            type={crUid.startsWith("CRS") ? "compte-rendu-seance" : "compte-rendu-commission"}
          >
            Compte rendu officiel sur le site de l’Assemblée nationale
          </LienSource>
        </div>
        <AlerteCompteRenduNonCertifie fiabilite={fiabilite} />
        <DebateTranscript
          title={dateLabel ?? "Compte rendu"}
          paragraphes={interventions}
          wordsCounts={wordsCounts}
        />
      </div>
    </>
  );
}
