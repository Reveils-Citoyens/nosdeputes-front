"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { usePageNavigation } from "@/components/navigation/PageNavigation";
import HemicycleSvg from "./HemicycleSvg";
import CarteTempsFort from "./CarteTempsFort";
import EtiquetteSiege, { type EtiquetteHandle } from "./EtiquetteSiege";
import LegendeTempsForts from "./LegendeTempsForts";
import SearchBar, { type EtatRecherche } from "../SearchBar";
import { VUE, enPourcentage, genererSieges, siegesEcran } from "./geometrie";
import { useCarrousel } from "./carrousel";
import type { EtatPoints } from "./etat";
import type { TempsForts } from "./types";

/**
 * La carte se pose dans le creux de l'hémicycle, sous les premiers rangs du
 * plan réel : 380 px sous le haut du cadre (maquette : 360 sur 456, le creux
 * du plan approché était plus large). Elle reste dans le flux, remontée sur
 * le bas du SVG : une marge en % se calcule sur la largeur, et le SVG fait
 * largeur × VUE.hauteur / VUE.largeur.
 * La légende suit ainsi la vraie hauteur de la carte.
 */
const CREUX = 380;
const CARTE_DANS_LE_CREUX = `-${(((VUE.hauteur - CREUX) / VUE.largeur) * 100).toFixed(3)}%`;
/** Balayage gauche → droite d'un vote, en ms, et part de la cascade dans chaque tranche. */
const BALAYAGE_MS = 2000;
const CASCADE = 0.45;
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

  const sieges = React.useMemo(
    () => genererSieges(donnees.groupes.map((g) => g.sieges), donnees.groupeParSiege),
    [donnees.groupes, donnees.groupeParSiege]
  );
  const ecran = React.useMemo(() => siegesEcran(sieges), [sieges]);

  const [recherche, setRecherche] = React.useState<EtatRecherche>(RECHERCHE_INACTIVE);
  const sourdine = recherche.actif;
  // Siège sous la souris : il grossit et affiche « Nom [groupe] ».
  // Hors de l'état React : un survol ne re-rend pas la hero (577 sièges, la
  // carte…). Le SVG marque le siège, l'étiquette se met à jour seule.
  const survolRef = React.useRef<number | null>(null);
  const etiquetteRef = React.useRef<EtiquetteHandle>(null);
  const zoneRef = React.useRef<HTMLDivElement>(null);

  // Survol ou focus de la carte : le carrousel attend.
  const [carteSurvolee, setCarteSurvolee] = React.useState(false);
  const carrousel = useCarrousel(donnees, { actif, pause: sourdine || carteSurvolee, reduit });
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
    if (sourdine) return { mode: "sourdine" };
    if (evenement?.type === "scrutin") return { mode: "vote", positions: donnees.scrutins[evenement.index].positions };
    const orateur = evenement?.type === "citation" ? [donnees.citations[evenement.index].orateur.siege] : [];
    return { mode: "repos", parlants: orateur, onde, liberation: apresVote };
  }, [sourdine, evenement, donnees, onde, apresVote]);

  const attenue = { transition: "opacity 300ms ease", opacity: sourdine ? 0.35 : 1 };
  // Données lues au survol, toujours à jour sans recréer le gestionnaire.
  const contexte = React.useRef({ donnees, sieges, ecran });
  contexte.current = { donnees, sieges, ecran };
  const surSurvol = React.useCallback((i: number | null) => {
    survolRef.current = i;
    const { donnees: d, sieges: ss, ecran: ec } = contexte.current;
    const groupe = i !== null ? d.groupes[ss[i].g] : undefined;
    const occupant = i !== null ? (d.occupants[i] ?? null) : null;
    etiquetteRef.current?.afficher(
      i !== null && groupe
        ? { ...enPourcentage(ec[i].cx, ec[i].cy), nom: occupant?.nom ?? groupe.libelle, abrev: groupe.abrev, couleur: groupe.couleur }
        : null
    );
    if (zoneRef.current) zoneRef.current.style.cursor = occupant ? "pointer" : "";
  }, []);

  // Clic sur un siège : la fiche du député. Cmd/Ctrl-clic ou clic molette :
  // un nouvel onglet, comme sur un lien.
  const navigation = usePageNavigation();
  const router = useRouter();
  const ouvrirFiche = (e: React.MouseEvent) => {
    const occupant = survolRef.current !== null ? donnees.occupants[survolRef.current] : null;
    if (!occupant) return;
    const href = `/depute/${occupant.slug}`;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) {
      window.open(href, "_blank", "noopener");
    } else if (navigation) {
      navigation.navigate(href);
    } else {
      router.push(href);
    }
  };

  const carte = evenement && (
    <CarteTempsFort
      donnees={donnees}
      evenement={evenement}
      index={carrousel.index}
      total={carrousel.evenements.length}
      sens={carrousel.sens}
      manuel={carrousel.manuel}
      reduit={reduit}
      balayage={BALAYAGE_MS}
      masque={sourdine}
      onPrecedent={carrousel.precedent}
      onSuivant={carrousel.suivant}
      onPause={setCarteSurvolee}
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
          />
        </Box>
      </Box>

      {/* Cadre de l'hémicycle : 1368 × 456 dans la maquette, à l'échelle de la largeur. */}
      <Box sx={{ position: "relative", maxWidth: VUE.largeur, mx: "auto", mt: { xs: 3, md: 1 }, px: { xs: 0, sm: 2, md: 4, lg: 0 } }}>
        <Box sx={{ position: "relative" }}>
          {/* Bloc du seul SVG : l'étiquette s'y place en %, même quand la carte
              passe dessous et allonge le bloc parent. */}
          <Box
            // Téléphone : sièges inertes. Quelques pixels chacun, impossibles à
            // viser au doigt ; l'hémicycle y est une image.
            sx={{ position: "relative", pointerEvents: { xs: "none", sm: "auto" } }}
            ref={zoneRef}
            onClick={ouvrirFiche}
            onAuxClick={(e) => e.button === 1 && ouvrirFiche(e)}
          >
            {/* Rendu dès le serveur : la hero s'ouvre sur un événement, jamais vide. */}
            <HemicycleSvg sieges={sieges} ecran={ecran} groupes={donnees.groupes} etat={etatPoints} onSurvol={surSurvol} balayage={BALAYAGE_MS} cascade={CASCADE} reduit={reduit} />
            <EtiquetteSiege ref={etiquetteRef} reduit={reduit} />
          </Box>
          {/* Grand écran : la carte dans le creux de l'hémicycle. Plus étroit, le
              creux devient trop petit : elle passe dessous, dans le flux. */}
          <Box
            sx={{
              position: "relative",
              zIndex: 3,
              display: "flex",
              justifyContent: "center",
              mt: { xs: 3, lg: CARTE_DANS_LE_CREUX },
              // Sur téléphone, l'hémicycle va jusqu'aux bords ; la carte garde ses marges.
              px: { xs: 2, sm: 0 },
              // Sur toute la largeur, ce bloc couvre le bas de l'hémicycle : seule
              // la carte capte le pointeur, les sièges voisins restent survolables.
              pointerEvents: { lg: "none" },
            }}
          >
            {carte}
          </Box>
        </Box>
      </Box>

      {/* Sur téléphone, la légende est dans la carte, entre les flèches. */}
      <Box sx={{ display: { xs: "none", sm: "block" }, mt: { xs: 3, lg: "24px" }, px: 2 }} style={attenue}>
        <LegendeTempsForts nbSeances={donnees.seances.length} />
      </Box>
    </Box>
  );
}
