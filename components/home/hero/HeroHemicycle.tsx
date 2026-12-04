"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ScenePoints from "./ScenePoints";
import CarteTempsFort, { LARGEUR_CARTE } from "./CarteTempsFort";
import EtiquetteSiege from "./EtiquetteSiege";
import LegendeTempsForts from "./LegendeTempsForts";
import ExemplesRecherche from "./ExemplesRecherche";
import SearchBar, { type EtatRecherche } from "../SearchBar";
import { exemplesRecherche, siegeActeur } from "./recherche";
import { SCENE, cadrePour, genererSieges, gauche, siegeAEcran } from "./geometrie";
import { useCarrousel } from "./carrousel";
import type { EtatPoints } from "./etat";
import type { TempsForts } from "./types";

/** Mise en page de la maquette « Hero · carousel », dans le repère de la scène. */
const HAUT_TEXTE = 32;
const LARGEUR_RECHERCHE = 512;
const HAUT_CARTE = 620;
const HAUT_LEGENDE = 766;
/** Onde de réaction : elle suit la citation, l'effet après la cause. */
const DELAI_ONDE_MS = 700;
const DUREE_ONDE_MS = 1400;

type Props = {
  donnees: TempsForts;
  /** Ondes de réaction : les points du groupe qui réagit s'allument. Désactivées par défaut. */
  reactions?: boolean;
};

function useLargeur(ref: React.RefObject<HTMLElement | null>): number {
  const [largeur, setLargeur] = React.useState<number>(SCENE.largeur);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setLargeur(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setLargeur(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return largeur;
}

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

/**
 * Vrai si la hero est réellement à l'écran : desktop (md, 900 px) et onglet
 * visible. Sur mobile elle est masquée en CSS, le carrousel ne doit pas tourner.
 */
function useActif(): boolean {
  const [actif, setActif] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const maj = () => setActif(mq.matches && !document.hidden);
    maj();
    mq.addEventListener("change", maj);
    document.addEventListener("visibilitychange", maj);
    return () => {
      mq.removeEventListener("change", maj);
      document.removeEventListener("visibilitychange", maj);
    };
  }, []);
  return actif;
}

const RECHERCHE_INACTIVE: EtatRecherche = { actif: false, acteur: null, dossier: null };

export default function HeroHemicycle({ donnees, reactions = false }: Props) {
  const conteneur = React.useRef<HTMLDivElement>(null);
  const largeur = useLargeur(conteneur);
  const cadre = React.useMemo(() => cadrePour(largeur), [largeur]);
  const reduit = useMouvementReduit();
  const allure = reduit ? 0.5 : 1;
  const actif = useActif();

  const sieges = React.useMemo(() => genererSieges(donnees.groupes.map((g) => g.sieges)), [donnees.groupes]);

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

  return (
    <Box
      ref={conteneur}
      sx={{ position: "relative", width: "100%", height: SCENE.hauteur, overflow: "hidden", bgcolor: "#FFFFFF" }}
    >
      {/* Rendue dès le serveur : la hero s'ouvre sur un événement, jamais vide. */}
      <ScenePoints sieges={sieges} groupes={donnees.groupes} etat={etatPoints} cadre={cadre} allure={allure} reduit={reduit} />

      <Box
        sx={{
          position: "absolute",
          zIndex: 3,
          top: HAUT_TEXTE,
          left: 0,
          right: 0,
          px: 4,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "24px",
          textAlign: "center",
        }}
      >
        <Box style={attenue} sx={{ fontSize: 14, lineHeight: "20px", color: "#52525B" }}>
          Bienvenue sur le nouveau site NosDéputés.fr
        </Box>
        <Box style={attenue} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <Typography
            variant="h1"
            sx={{ m: 0, fontSize: 44, lineHeight: "52px", fontWeight: 700, letterSpacing: "-0.88px", color: "#18181B" }}
          >
            Tout comprendre du travail de l&apos;Assemblée nationale
          </Typography>
          <Box sx={{ maxWidth: 768, fontSize: 16, lineHeight: "32px", color: "#52525B" }}>
            Suivez les débats, les votes et l&apos;activité de chaque député, séance après séance.
          </Box>
        </Box>
        <Box sx={{ position: "relative", zIndex: 5, width: LARGEUR_RECHERCHE, maxWidth: "100%", textAlign: "left" }}>
          <SearchBar
            variante="hero"
            onEtatChange={setRecherche}
            exemples={<ExemplesRecherche exemples={exemples} reduit={reduit} />}
          />
        </Box>
      </Box>

      {siegeSurligne !== null && recherche.acteur && (
        <EtiquetteSiege
          gauche={gauche(cadre, siegeAEcran(cadre, sieges[siegeSurligne], 40).x)}
          y={siegeAEcran(cadre, sieges[siegeSurligne], 40).y - 18}
          nom={`${recherche.acteur.prenom} ${recherche.acteur.nom}`}
          abrev={donnees.groupes[sieges[siegeSurligne].g]?.abrev ?? recherche.acteur.groupeParlementaire?.libelleAbrev ?? ""}
          couleur={donnees.groupes[sieges[siegeSurligne].g]?.couleur ?? "#71717A"}
        />
      )}

      {evenement && (
        <Box sx={{ position: "absolute", zIndex: 3, top: HAUT_CARTE, left: `calc(50% - ${LARGEUR_CARTE / 2}px)` }}>
          <CarteTempsFort
            donnees={donnees}
            evenement={evenement}
            index={carrousel.index}
            total={carrousel.evenements.length}
            sens={carrousel.sens}
            manuel={carrousel.manuel}
            reduit={reduit}
            masque={sourdine}
            onPrecedent={carrousel.precedent}
            onSuivant={carrousel.suivant}
            onPause={setSurvol}
          />
        </Box>
      )}

      <Box sx={{ position: "absolute", zIndex: 3, top: HAUT_LEGENDE, left: 0, right: 0 }} style={attenue}>
        <LegendeTempsForts nbSeances={donnees.seances.length} />
      </Box>
    </Box>
  );
}
