"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import HemicycleSvg from "./HemicycleSvg";
import CarteTempsFort from "./CarteTempsFort";
import EtiquetteSiege from "./EtiquetteSiege";
import LegendeTempsForts from "./LegendeTempsForts";
import ExemplesRecherche from "./ExemplesRecherche";
import ReglagesHero, { useReglages } from "./ReglagesHero";
import SearchBar, { type EtatRecherche } from "../SearchBar";
import { exemplesRecherche, siegeActeur } from "./recherche";
import { VUE, enPourcentage, genererSieges, siegesEcran } from "./geometrie";
import { useCarrousel } from "./carrousel";
import type { EtatPoints } from "./etat";
import type { TempsForts } from "./types";

/** La carte se pose dans le creux de l'hémicycle (maquette : 360 px sous le haut du bloc de 456). */
const CARTE_DANS_LE_CREUX = `${((360 / VUE.hauteur) * 100).toFixed(2)}%`;
/** Onde de réaction : elle suit la citation, l'effet après la cause. */
const DELAI_ONDE_MS = 700;
const DUREE_ONDE_MS = 1400;

type Props = {
  donnees: TempsForts;
  /** Ondes de réaction : les points du groupe qui réagit s'allument. Désactivées par défaut. */
  reactions?: boolean;
};

function useMouvementReduit(): boolean {
  const [reduit, setReduit] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduit(mq.matches);
    const surChangement = () => setReduit(mq.matches);
    mq.addEventListener("change", surChangement);
    return () => mq.removeEventListener("change", surChangement);
  }, []);
  return reduit;
}

/** Faux tant que l'onglet est caché : le carrousel n'avance pas pour personne. */
function useVisible(): boolean {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const maj = () => setVisible(!document.hidden);
    maj();
    document.addEventListener("visibilitychange", maj);
    return () => document.removeEventListener("visibilitychange", maj);
  }, []);
  return visible;
}

const RECHERCHE_INACTIVE: EtatRecherche = { actif: false, acteur: null, dossier: null };

export default function HeroHemicycle({ donnees, reactions = false }: Props) {
  const reduit = useMouvementReduit();
  const actif = useVisible();
  const [reglages, setReglages] = useReglages();

  const sieges = React.useMemo(() => genererSieges(donnees.groupes.map((g) => g.sieges)), [donnees.groupes]);
  const ecran = React.useMemo(() => siegesEcran(sieges), [sieges]);

  const [recherche, setRecherche] = React.useState<EtatRecherche>(RECHERCHE_INACTIVE);
  const sourdine = recherche.actif;
  const exemples = React.useMemo(() => exemplesRecherche(donnees), [donnees]);
  const siegeSurligne = React.useMemo(
    () => (sourdine && recherche.acteur ? siegeActeur(donnees, sieges, recherche.acteur) : null),
    [sourdine, recherche.acteur, donnees, sieges]
  );

  // Survol ou focus de la carte : le carrousel attend.
  const [survol, setSurvol] = React.useState(false);
  const carrousel = useCarrousel(donnees, { actif, pause: sourdine || survol, reduit });
  const evenement = carrousel.evenements[carrousel.index];

  // Retour au repos après un vote : les sièges rebasculent de gauche à droite.
  // Fixé une fois par changement d'événement (idempotent si React rejoue le
  // rendu), pour ne pas retomber à faux au rendu suivant, en plein balayage.
  const suivi = React.useRef({ index: carrousel.index, precedent: undefined as typeof evenement | undefined, courant: evenement });
  if (suivi.current.index !== carrousel.index) {
    suivi.current = { index: carrousel.index, precedent: suivi.current.courant, courant: evenement };
  }
  const apresVote = suivi.current.precedent?.type === "scrutin" && evenement?.type !== "scrutin";

  // Onde de réaction (option) : après la citation, puis elle retombe.
  const [onde, setOnde] = React.useState<{ groupe: number; ancre: number } | null>(null);
  React.useEffect(() => {
    setOnde(null);
    if (!reactions || reduit || evenement?.type !== "citation") return;
    const c = donnees.citations[evenement.index];
    if (c.groupeReaction === null) return;
    const duGroupe = sieges.filter((s) => s.g === c.groupeReaction);
    if (!duGroupe.length) return;
    const ancre = Math.max(duGroupe[0].ord, Math.min(duGroupe[duGroupe.length - 1].ord, c.orateur.siege));
    const debut = setTimeout(() => setOnde({ groupe: c.groupeReaction!, ancre }), DELAI_ONDE_MS);
    const fin = setTimeout(() => setOnde(null), DELAI_ONDE_MS + DUREE_ONDE_MS);
    return () => {
      clearTimeout(debut);
      clearTimeout(fin);
    };
  }, [evenement, reactions, reduit, donnees, sieges]);

  const etatPoints: EtatPoints = React.useMemo(() => {
    if (sourdine) return { mode: "sourdine", surligne: siegeSurligne };
    if (evenement?.type === "scrutin") return { mode: "vote", positions: donnees.scrutins[evenement.index].positions };
    const orateur = evenement?.type === "citation" ? [donnees.citations[evenement.index].orateur.siege] : [];
    return { mode: "repos", parlants: orateur, onde, liberation: apresVote };
  }, [sourdine, siegeSurligne, evenement, donnees, onde, apresVote]);

  const attenue = { transition: "opacity 300ms ease", opacity: sourdine ? 0.35 : 1 };
  const siegeTrouve = siegeSurligne !== null ? ecran[siegeSurligne] : null;

  const carte = evenement && (
    <CarteTempsFort
      donnees={donnees}
      evenement={evenement}
      index={carrousel.index}
      total={carrousel.evenements.length}
      sens={carrousel.sens}
      manuel={carrousel.manuel}
      reduit={reduit}
      balayage={reglages.balayage}
      masque={sourdine}
      onPrecedent={carrousel.precedent}
      onSuivant={carrousel.suivant}
      onPause={setSurvol}
    />
  );

  return (
    <Box sx={{ bgcolor: "#FFFFFF", pt: { xs: 3, md: 4 }, pb: { xs: 4, md: "38px" }, overflow: "hidden" }}>
      <Box
        sx={{
          px: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: { xs: "20px", md: "24px" },
          textAlign: "center",
        }}
      >
        <Box style={attenue} sx={{ fontSize: 14, lineHeight: "20px", color: "#52525B" }}>
          Bienvenue sur le nouveau site NosDéputés.fr
        </Box>
        <Box style={attenue} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <Typography
            variant="h1"
            sx={{
              m: 0,
              fontSize: { xs: 28, sm: 36, md: 44 },
              lineHeight: { xs: "34px", sm: "44px", md: "52px" },
              fontWeight: 700,
              letterSpacing: { xs: "-0.56px", md: "-0.88px" },
              color: "#18181B",
              maxWidth: 1178,
            }}
          >
            Tout comprendre du travail de l&apos;Assemblée nationale
          </Typography>
          <Box sx={{ maxWidth: 768, fontSize: 16, lineHeight: { xs: "24px", md: "32px" }, color: "#52525B" }}>
            Suivez les débats, les votes et l&apos;activité de chaque député, séance après séance.
          </Box>
        </Box>
        <Box sx={{ position: "relative", zIndex: 5, width: 512, maxWidth: "100%", textAlign: "left" }}>
          <SearchBar
            variante="hero"
            onEtatChange={setRecherche}
            exemples={<ExemplesRecherche exemples={exemples} reduit={reduit} />}
          />
        </Box>
      </Box>

      {/* Cadre de l'hémicycle : 1368 × 456 dans la maquette, à l'échelle de la largeur. */}
      <Box sx={{ position: "relative", maxWidth: VUE.largeur, mx: "auto", mt: { xs: 3, md: 1 }, px: { xs: 2, md: 4, lg: 0 } }}>
        <Box sx={{ position: "relative" }}>
          {/* Rendu dès le serveur : la hero s'ouvre sur un événement, jamais vide. */}
          <HemicycleSvg sieges={sieges} ecran={ecran} groupes={donnees.groupes} etat={etatPoints} balayage={reglages.balayage} cascade={reglages.cascade} reduit={reduit} />
          {siegeTrouve && recherche.acteur && (
            <EtiquetteSiege
              {...enPourcentage(siegeTrouve.cx, siegeTrouve.cy + siegeTrouve.dy[3])}
              nom={`${recherche.acteur.prenom} ${recherche.acteur.nom}`}
              abrev={donnees.groupes[sieges[siegeSurligne!].g]?.abrev ?? recherche.acteur.groupeParlementaire?.libelleAbrev ?? ""}
              couleur={donnees.groupes[sieges[siegeSurligne!].g]?.couleur ?? "#71717A"}
            />
          )}
          {/* Grand écran : la carte dans le creux de l'hémicycle. Plus étroit, le
              creux devient trop petit : elle passe dessous, dans le flux. */}
          <Box
            sx={{
              position: { xs: "relative", lg: "absolute" },
              zIndex: 3,
              top: { lg: CARTE_DANS_LE_CREUX },
              left: { lg: "50%" },
              transform: { lg: "translateX(-50%)" },
              display: "flex",
              justifyContent: "center",
              mt: { xs: 3, lg: 0 },
            }}
          >
            {carte}
          </Box>
        </Box>
      </Box>

      <Box sx={{ mt: { xs: 3, lg: "50px" }, px: 2 }} style={attenue}>
        <LegendeTempsForts nbSeances={donnees.seances.length} />
      </Box>
      <ReglagesHero reglages={reglages} onChange={setReglages} />
    </Box>
  );
}
