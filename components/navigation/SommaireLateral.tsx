"use client";

import React from "react";

import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";

import throttle from "lodash/throttle";

/** Entrée du sommaire : l'id de l'élément de la page vers lequel elle mène. */
export type EntreeSommaire = {
  id: string;
  libelle: string;
  /** 2 = sous-partie, affichée en retrait. */
  niveau?: 1 | 2;
};

const noop = () => {};

// From https://github.com/mui/material-ui/blob/8b66a36f3378d8c6c3554b44cd65fb2b61d28b64/docs/src/modules/components/AppTableOfContents.js
function useThrottledOnScroll(
  callback: ((args: unknown) => unknown) | null,
  delay: number,
) {
  const throttledCallback = React.useMemo(
    () => (callback ? throttle(callback, delay) : noop),
    [callback, delay],
  );

  React.useEffect(() => {
    if (throttledCallback === noop) {
      return undefined;
    }

    window.addEventListener("scroll", throttledCallback);
    return () => {
      window.removeEventListener("scroll", throttledCallback);
      if ("cancel" in throttledCallback) {
        throttledCallback.cancel();
      }
    };
  }, [throttledCallback]);
}

export function samePageLinkNavigation(event: React.MouseEvent<HTMLElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 || // ignore everything but left-click
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  ) {
    return true;
  }
  return false;
}

/** Durée du défilement vers une section, quelle que soit la distance. */
const DUREE_DEFILEMENT = 400;

const GESTES = ["wheel", "touchstart", "keydown", "mousedown"] as const;

/**
 * Amène la page sur `cible` (son haut à `marge` px du haut de l'écran) en
 * DUREE_DEFILEMENT ms. Le défilement « smooth » du navigateur dure d'autant
 * plus que la section est loin : plusieurs secondes dans un long compte
 * rendu. Au-delà de deux écrans, on saute d'abord à un écran de la section,
 * puis on glisse sur ce dernier écran. La cible est relue à chaque image (les
 * avatars chargés en route la déplacent). Un geste du lecteur interrompt.
 * Renvoie de quoi annuler ; `fin` est appelée à l'arrivée ou à l'annulation.
 */
function defilerVers(cible: HTMLElement, marge: number, fin: () => void): () => void {
  const destination = () => cible.getBoundingClientRect().top + window.scrollY - marge;
  const ecran = window.innerHeight;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo(0, destination());
    fin();
    return () => {};
  }
  const ecart = destination() - window.scrollY;
  if (Math.abs(ecart) > 2 * ecran) window.scrollTo(0, destination() - Math.sign(ecart) * ecran);

  const depart = window.scrollY;
  const debut = performance.now();
  let image = 0;
  let termine = false;
  const arreter = () => {
    if (termine) return;
    termine = true;
    cancelAnimationFrame(image);
    GESTES.forEach((g) => window.removeEventListener(g, arreter));
    fin();
  };
  const pas = (maintenant: number) => {
    const t = Math.min(1, (maintenant - debut) / DUREE_DEFILEMENT);
    // Accéléré puis freiné, comme la pastille.
    const p = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    window.scrollTo(0, depart + (destination() - depart) * p);
    if (t < 1) image = requestAnimationFrame(pas);
    else arreter();
  };
  GESTES.forEach((g) => window.addEventListener(g, arreter, { passive: true }));
  image = requestAnimationFrame(pas);
  return arreter;
}

/** Glissement de la pastille : même durée et même courbe que la barre de navigation. */
const GLISSEMENT = "300ms cubic-bezier(0.65, 0, 0.35, 1)";

/**
 * Sommaire latéral collant : l'entrée de la partie en cours de lecture est
 * mise en avant pendant le défilement. Utilisé par les pages débats et par
 * /methodologie.
 *
 * - Toutes les entrées ont la même taille, active ou non : l'entrée active
 *   passait en corps plus grand avec une marge, ce qui changeait la largeur du
 *   sommaire et la hauteur de la liste à chaque section.
 * - L'entrée active est marquée par une pastille noire placée derrière la
 *   liste, qui glisse d'une entrée à l'autre.
 * - Un clic fait défiler la page jusqu'à la section en 400 ms, quelle que
 *   soit la distance (sauf si le système demande de réduire les animations).
 */
export function SommaireLateral({
  entrees,
  titre = "Sommaire",
  haut = 50,
  replie = false,
  sx,
}: {
  entrees: EntreeSommaire[];
  titre?: string;
  /** Décalage du haut de l'écran quand le sommaire est collé (px). */
  haut?: number;
  /** Replié à l'ouverture (version mobile, placée au-dessus du contenu). */
  replie?: boolean;
  sx?: SxProps<Theme>;
}) {
  // Titres en gras seulement s'il y a des sous-parties à distinguer : le
  // sommaire des débats, à un seul niveau, garde son apparence.
  const hierarchise = entrees.some((e) => e.niveau === 2);
  // Identifiants uniques : la page peut afficher deux sommaires (ordinateur et mobile).
  const idBase = React.useId();

  const [activeState, setActiveState] = React.useState<string | null>(null);
  const clickedRef = React.useRef(false);
  const annulerDefilement = React.useRef<(() => void) | null>(null);
  const findActiveIndex = React.useCallback(() => {
    // Don't set the active index based on scroll if a link was just clicked
    if (clickedRef.current) {
      return;
    }

    let active: { id: string | null } | undefined;
    for (let i = entrees.length - 1; i >= 0; i -= 1) {
      // No id if we're near the top of the page
      if (document.documentElement.scrollTop < 200) {
        active = { id: null };
        break;
      }

      const item = entrees[i];
      const node = document.getElementById(item.id);

      if (process.env.NODE_ENV !== "production") {
        if (!node) {
          console.error(`Missing node on the item ${JSON.stringify(item, null, 2)}`);
        }
      }

      // Position dans le document, quel que soit le conteneur positionné qui
      // l'englobe (offsetTop est relatif à ce conteneur).
      if (
        node &&
        node.getBoundingClientRect().top < document.documentElement.clientHeight / 8
      ) {
        active = item;
        break;
      }
    }

    if (active && activeState !== active.id) {
      setActiveState(active.id);
    }
  }, [activeState, entrees]);

  // Corresponds to 10 frames at 60 Hz
  useThrottledOnScroll(entrees.length > 0 ? findActiveIndex : null, 166);

  const handleClick =
    (id: string) => (event: React.MouseEvent<HTMLElement>) => {
      // Ignore click events meant for native link handling, for example open in new tab
      if (samePageLinkNavigation(event)) {
        return;
      }

      const cible = document.getElementById(id);
      if (!cible) return;
      event.preventDefault();

      // Sous la barre collante : la marge de la section, à défaut celle du sommaire.
      const marge = parseFloat(getComputedStyle(cible).scrollMarginTop) || haut;

      if (activeState !== id) {
        setActiveState(id);
      }

      // Pas de mise à jour d'après le défilement tant que la page glisse vers
      // la section : les entrées traversées s'allumeraient tour à tour.
      annulerDefilement.current?.();
      clickedRef.current = true;
      annulerDefilement.current = defilerVers(cible, marge, () => {
        clickedRef.current = false;
        annulerDefilement.current = null;
      });
      // L'adresse garde l'ancre, comme un lien ordinaire (partage, retour).
      window.history.pushState(window.history.state, "", `#${id}`);
    };

  const actif = activeState ?? entrees[0]?.id ?? null;

  // Pastille : position et hauteur de l'entrée active dans la liste.
  const liste = React.useRef<HTMLDivElement>(null);
  const entreesDom = React.useRef(new Map<string, HTMLAnchorElement>());
  const [pastille, setPastille] = React.useState<{ top: number; height: number; glisse: boolean } | null>(null);
  const placer = React.useCallback(
    (glisse: boolean) => {
      const element = actif ? entreesDom.current.get(actif) : null;
      if (!element) {
        setPastille(null);
        return;
      }
      const top = element.offsetTop;
      const height = element.offsetHeight;
      setPastille((precedente) =>
        precedente && precedente.top === top && precedente.height === height
          ? precedente
          : { top, height, glisse: glisse && precedente !== null }
      );
      // Long sommaire défilant : l'entrée active reste visible.
      const conteneur = liste.current?.parentElement;
      if (conteneur && conteneur.scrollHeight > conteneur.clientHeight) {
        const marge = 24;
        if (top < conteneur.scrollTop + marge) conteneur.scrollTop = top - marge;
        else if (top + height > conteneur.scrollTop + conteneur.clientHeight - marge)
          conteneur.scrollTop = top + height - conteneur.clientHeight + marge;
      }
    },
    [actif]
  );
  React.useLayoutEffect(() => placer(true), [placer]);
  // Largeur de la colonne ou police chargée : les entrées changent de hauteur.
  const placerActuel = React.useRef(placer);
  placerActuel.current = placer;
  React.useEffect(() => {
    if (!liste.current || typeof ResizeObserver === "undefined") return;
    const observateur = new ResizeObserver(() => placerActuel.current(false));
    observateur.observe(liste.current);
    return () => observateur.disconnect();
  }, []);

  React.useEffect(() => () => annulerDefilement.current?.(), []);

  return (
    <Accordion
      elevation={0}
      disableGutters
      defaultExpanded={!replie}
      color="secondary"
      sx={{
        alignSelf: "flex-start",
        position: "sticky",
        top: haut,
        ...sx,
      }}
    >
      <AccordionSummary aria-controls={`${idBase}-contenu`} id={`${idBase}-titre`}>
        <Typography>{titre}</Typography>
      </AccordionSummary>
      <AccordionDetails
        sx={{
          // Sommaire potentiellement plus haut que l'écran (longs débats) : on
          // borne la hauteur et on fait défiler en interne.
          maxHeight: `calc(100vh - ${haut + 70}px)`,
          overflowY: "auto",
        }}
      >
        {/* Marges négatives : le texte des entrées reste aligné sur le titre,
            leur marge intérieure ne sert qu'à la pastille. */}
        <Stack ref={liste} direction="column" spacing={0.5} sx={{ position: "relative", mx: -1, pb: 3 }}>
          {entrees.map(({ id, libelle, niveau = 1 }) => {
            const estActif = id === actif;
            return (
              <Typography
                key={id}
                ref={(element: HTMLAnchorElement | null) => {
                  if (element) entreesDom.current.set(id, element);
                  else entreesDom.current.delete(id);
                }}
                component="a"
                href={`#${id}`}
                variant="body2"
                aria-current={estActif ? "location" : undefined}
                onClick={handleClick(id)}
                sx={{
                  position: "relative",
                  zIndex: 1,
                  display: "block",
                  px: 1,
                  py: 0.75,
                  pl: niveau === 2 ? 2.5 : 1,
                  borderRadius: 2,
                  fontWeight: hierarchise && niveau === 1 ? 600 : undefined,
                  // Avant la première mesure, l'entrée active porte son propre fond.
                  bgcolor: estActif && !pastille ? "grey.900" : undefined,
                  color: estActif ? "common.white" : niveau === 2 ? "text.secondary" : "text.primary",
                  transition: "color 200ms ease",
                  "&:hover": estActif ? undefined : { bgcolor: "action.hover" },
                }}
              >
                {libelle}
              </Typography>
            );
          })}
          {/* Dernière : l'espacement de la pile ne décale pas la première entrée. */}
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              mt: "0 !important",
              height: pastille?.height ?? 0,
              transform: `translateY(${pastille?.top ?? 0}px)`,
              opacity: pastille ? 1 : 0,
              bgcolor: "grey.900",
              borderRadius: 2,
              transition: pastille?.glisse ? `transform ${GLISSEMENT}, height ${GLISSEMENT}` : "none",
              "@media (prefers-reduced-motion: reduce)": { transition: "none" },
            }}
          />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
