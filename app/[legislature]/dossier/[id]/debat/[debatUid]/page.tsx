import * as React from "react";
import { estPriseDeParole } from "@/components/folders/DebatTab/estPriseDeParole";
import { DebateSummary } from "./DebateSummary";
import { SUMMARY_CODES } from "@/components/const";
import { DebateTranscript } from "./DebateTranscript";
import { getInterventions } from "@/data/getInterventions";
import { getDebats } from "@/data/getDebats";
import { getVideoReunion } from "@/data/getVideoReunion";
import { getFiabiliteCompteRendu } from "@/data/getFiabiliteCompteRendu";
import AlerteCompteRenduNonCertifie from "@/components/AlerteCompteRenduNonCertifie";
import BoutonVideoReunion from "@/components/BoutonVideoReunion";
import LienSource from "@/components/LienSource";
import { urlCompteRendu } from "@/lib/sourcesAN";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; debatUid: string }>;
}) {
  const { id: dossierUid, debatUid } = await params;

  const [interventions, debats, fiabilite] = await Promise.all([
    getInterventions(debatUid),
    getDebats(dossierUid),
    getFiabiliteCompteRendu(debatUid),
  ]);

  const debat = debats?.find((d) => d.uid === debatUid);
  // La vidéo est portée par la réunion, pas par le compte rendu.
  const video = await getVideoReunion(debat?.reunionRefUid);

  if (interventions === null) {
    return <p>Le texte de cette réunion n&apos;a pas pu être chargé : cette transcription provisoire provient d&apos;un service partenaire momentanément indisponible. Réessayez dans quelques instants.</p>;
  }
  if (interventions.length === 0) {
    return <p>Aucun débat trouvé pour cette séance.</p>;
  }

  let lastId = "init";

  const wordsCounts: Record<string, number> = interventions.reduce(
    (acc, paragraphe) => {
      const { codeGrammaire, texte } = paragraphe;
      if (SUMMARY_CODES.has(codeGrammaire!)) {
        lastId = paragraphe.uid.toString();
        return { ...acc, [lastId]: 0 };
      }

      if (estPriseDeParole(paragraphe)) {
        const texteLength = texte ? texte.split(" ").length : 0;
        return {
          ...acc,
          [lastId]: acc[lastId] + texteLength,
        };
      }
      return acc;
    },
    {
      init: 0,
    } as Record<string, number>,
  );

  const sections = interventions.filter((p) =>
    SUMMARY_CODES.has(p.codeGrammaire!),
  );

  const hasSummary = sections.length > 0;

  // Aucune intervention horodatée : c'est une réunion de commission, dont les
  // comptes rendus ne portent pas de `stime`. La vidéo reste accessible, mais
  // d'un seul tenant.
  const aucunCalage = !interventions.some((p) => p.stime != null);

  return (
    <>
      {/* On n'affiche la colonne de gauche que s'il y a un sommaire associé */}
      {hasSummary && (
        // Largeur fixe sur ordinateur : elle suivait la longueur des entrées,
        // et le compte rendu se décalait avec elle.
        <div className="sommaire-debat">
          <DebateSummary sections={sections} />
        </div>
      )}

      {/* On adapte le style de la colonne principale */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 5,
          margin: hasSummary ? "0" : "0 auto",
          maxWidth: hasSummary ? "none" : "750px",
          width: "100%",
        }}
      >
        {video && aucunCalage ? (
          // Cette même page sert les débats en séance et les réunions de
          // commission. En séance, chaque prise de parole porte son horodatage
          // et donc son propre bouton dans le fil : un bouton global ferait
          // doublon. En commission, `stime` est vide partout — sans ce bouton,
          // la vidéo existe mais rien ne permet de l'atteindre.
          <div style={{ marginBottom: 16 }}>
            <BoutonVideoReunion
              video={video}
              legende={debat?.dateSeanceJour ?? "Réunion"}
            />
          </div>
        ) : null}
        <div style={{ marginBottom: 12 }}>
          <LienSource
            href={urlCompteRendu(debatUid)}
            type={debatUid.startsWith("CRS") ? "compte-rendu-seance" : "compte-rendu-commission"}
          >
            Compte rendu officiel sur le site de l’Assemblée nationale
          </LienSource>
        </div>
        <AlerteCompteRenduNonCertifie fiabilite={fiabilite} />
        <DebateTranscript
          title={debat?.dateSeanceJour ?? ""}
          paragraphes={interventions}
          wordsCounts={wordsCounts}
          video={video}
        />
      </div>
    </>
  );
}
