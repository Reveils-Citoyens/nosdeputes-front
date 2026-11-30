"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import type { Video } from "@/data/getVideoReunion";
import LienSource from "@/components/LienSource";

/**
 * Lecteur de la vidéo d'une séance, calé à la seconde d'une intervention.
 *
 * Il est détaché du fil de la page : une séance peut compter des dizaines
 * d'interventions, et un lecteur posé dans le flux disparaît dès qu'on fait
 * défiler pour lire la suite. Ancré en bas de fenêtre, il reste visible pendant
 * qu'on parcourt les prises de parole, et changer d'intervention le fait sauter
 * au bon instant sans recharger la vidéo.
 *
 * Sur téléphone, il s'ouvre en bandeau bas, puis se réduit en mini-fenêtre
 * dans un coin dès qu'on fait défiler pour reprendre la lecture (comme sur
 * YouTube) : le bandeau masquait la moitié du texte. C'est le même élément
 * vidéo, restylé : la lecture continue sans coupure. Dans la mini-fenêtre, un
 * toucher lance ou met en pause ; deux boutons la ferment ou la réagrandissent.
 *
 * Le flux est du HLS servi par le diffuseur de l'Assemblée. Safari le lit
 * nativement ; les autres navigateurs ont besoin de hls.js, chargé à la demande.
 * ⚠️ Le domaine doit figurer dans `connect-src` et `media-src` de la CSP
 * (next.config.js), faute de quoi la requête est refusée par le navigateur et
 * rien ne distingue ce cas d'une vidéo absente.
 */
export default function LecteurSeance(props: {
  video: Video;
  /** Seconde à laquelle se caler, quand on vient d'une intervention. */
  seconde?: number | null;
  /** Séance en cours de lecture, pour que l'utilisateur sache ce qu'il regarde. */
  legende: string;
  onFermer: () => void;
}) {
  const refVideo = React.useRef<HTMLVideoElement>(null);
  const [indisponible, setIndisponible] = React.useState(!props.video.flux);
  const telephone = useTelephone();
  const [mini, setMini] = React.useState(false);
  const [enLecture, setEnLecture] = React.useState(false);
  const reduite = telephone && mini && !indisponible;

  // Téléphone : réduit en mini-fenêtre dès qu'on fait défiler (un peu), à
  // partir de la position où le lecteur a été ouvert ou réagrandi.
  React.useEffect(() => {
    if (!telephone || mini) return;
    const depart = window.scrollY;
    const surDefilement = () => {
      if (Math.abs(window.scrollY - depart) > 80) setMini(true);
    };
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => window.removeEventListener("scroll", surDefilement);
  }, [telephone, mini]);

  // Une autre intervention choisie : on la montre en grand.
  React.useEffect(() => {
    if (props.seconde != null) setMini(false);
  }, [props.seconde]);

  React.useEffect(() => {
    const element = refVideo.current;
    if (!element) return;
    const lecture = () => setEnLecture(true);
    const pause = () => setEnLecture(false);
    element.addEventListener("play", lecture);
    element.addEventListener("pause", pause);
    return () => {
      element.removeEventListener("play", lecture);
      element.removeEventListener("pause", pause);
    };
  }, [indisponible]);

  const basculerLecture = () => {
    const element = refVideo.current;
    if (!element) return;
    if (element.paused) void element.play().catch(() => {});
    else element.pause();
  };

  // Le flux n'est chargé qu'une fois : changer d'intervention déplace la tête
  // de lecture (effet suivant) au lieu de tout réinitialiser.
  React.useEffect(() => {
    const element = refVideo.current;
    const flux = props.video.flux;
    if (!element || !flux) return;

    let hls: { destroy: () => void } | null = null;
    let annule = false;

    // hls.js d'abord, repli natif ensuite — et surtout pas l'inverse :
    // `canPlayType("application/vnd.apple.mpegurl")` renvoie "maybe" dans
    // Chrome, une chaîne non vide donc vraie, alors que Chrome ne sait pas lire
    // le HLS. Tester le natif en premier envoie le .m3u8 dans `src`, où il
    // échoue sans bruit. Seul Safari doit prendre cette branche.
    import("hls.js").then(({ default: Hls }) => {
      if (annule) return;

      if (Hls.isSupported()) {
        const instance = new Hls({ startPosition: props.seconde ?? -1 });
        instance.loadSource(flux);
        instance.attachMedia(element);
        instance.on(Hls.Events.ERROR, (_evenement, donnees) => {
          if (donnees.fatal) setIndisponible(true);
        });
        hls = instance;
        return;
      }

      if (element.canPlayType("application/vnd.apple.mpegurl")) {
        element.src = flux;
        element.addEventListener("error", () => setIndisponible(true));
        return;
      }

      setIndisponible(true);
    });

    return () => {
      annule = true;
      hls?.destroy();
    };
    // `seconde` est volontairement absent : il pilote le calage, pas le chargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.video.flux]);

  React.useEffect(() => {
    const element = refVideo.current;
    if (!element || props.seconde == null) return;
    const caler = () => {
      element.currentTime = props.seconde as number;
      void element.play().catch(() => {});
    };
    // Avant les métadonnées, `currentTime` est ignoré : on attend le signal.
    if (element.readyState >= 1) caler();
    else element.addEventListener("loadedmetadata", caler, { once: true });
    return () => element.removeEventListener("loadedmetadata", caler);
  }, [props.seconde]);

  React.useEffect(() => {
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key === "Escape") props.onFermer();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [props.onFermer]);

  return (
    <Paper
      elevation={8}
      role="region"
      aria-label="Vidéo de la séance"
      sx={{
        position: "fixed",
        zIndex: 1200,
        overflow: "hidden",
        borderRadius: 2,
        // Grand écran : ancré au coin. Téléphone : bandeau bas à l'ouverture,
        // mini-fenêtre au coin une fois qu'on reprend la lecture.
        bottom: reduite ? "calc(12px + env(safe-area-inset-bottom))" : { xs: 0, sm: 16 },
        right: reduite ? 12 : { xs: 0, sm: 16 },
        left: "auto",
        width: reduite ? "min(56vw, 260px)" : { xs: "100%", sm: 400 },
        borderBottomLeftRadius: reduite ? 8 : { xs: 0, sm: 8 },
        borderBottomRightRadius: reduite ? 8 : { xs: 0, sm: 8 },
        transition: "width 0.25s ease, right 0.25s ease, bottom 0.25s ease",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      }}
    >
      {!reduite ? (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 1.5, py: 0.5 }}
        >
          <Typography variant="caption" color="text.secondary" noWrap>
            {props.legende}
          </Typography>
          {/* La captation officielle, aussi quand elle est lisible ici. */}
          {!indisponible ? (
            <LienSource href={props.video.page} type="video" icone sx={{ ml: "auto", mr: 0.5 }} />
          ) : null}
          <IconButton size="small" onClick={props.onFermer} aria-label="Fermer la vidéo">
            <CloseIcon fontSize="inherit" />
          </IconButton>
        </Stack>
      ) : null}

      {indisponible ? (
        <Box sx={{ px: 1.5, pb: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            La vidéo de cette séance n’est plus diffusée en ligne.
            {props.video.page ? (
              <>
                {" "}
                <Link href={props.video.page} target="_blank" rel="noopener noreferrer">
                  Voir sur le site de l’Assemblée nationale
                </Link>
              </>
            ) : null}
          </Typography>
        </Box>
      ) : (
        <Box sx={{ position: "relative" }}>
          <Box
            component="video"
            ref={refVideo}
            // Mini-fenêtre : pas de barre de contrôle, trop petite pour s'en servir.
            controls={!reduite}
            playsInline
            preload="metadata"
            onClick={reduite ? basculerLecture : undefined}
            sx={{
              width: "100%",
              aspectRatio: "16 / 9",
              backgroundColor: "#000",
              display: "block",
            }}
          />
          {reduite ? (
            <>
              <IconButton
                size="small"
                onClick={() => setMini(false)}
                aria-label="Agrandir la vidéo"
                sx={boutonMiniSx({ top: 4, left: 4 })}
              >
                <OpenInFullIcon sx={{ fontSize: 16 }} />
              </IconButton>
              <IconButton
                size="small"
                onClick={props.onFermer}
                aria-label="Fermer la vidéo"
                sx={boutonMiniSx({ top: 4, right: 4 })}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
              <IconButton
                onClick={basculerLecture}
                aria-label={enLecture ? "Mettre en pause" : "Lire"}
                sx={{
                  ...boutonMiniSx({ top: "50%", left: "50%" }),
                  transform: "translate(-50%, -50%)",
                  width: 40,
                  height: 40,
                  // En lecture, discret : on regarde la vidéo, pas le bouton.
                  opacity: enLecture ? 0.55 : 1,
                }}
              >
                {enLecture ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
              </IconButton>
            </>
          ) : null}
        </Box>
      )}
    </Paper>
  );
}

/** Bouton posé sur la vidéo réduite : sombre, lisible sur l'image. */
function boutonMiniSx(position: Record<string, number | string>) {
  return {
    position: "absolute",
    ...position,
    color: "#fff",
    bgcolor: "rgba(0, 0, 0, 0.55)",
    "&:hover": { bgcolor: "rgba(0, 0, 0, 0.75)" },
  } as const;
}

/** Écran de téléphone (sous le point de rupture « sm » de MUI, 600 px). */
function useTelephone(): boolean {
  return React.useSyncExternalStore(
    (rappel) => {
      const requete = window.matchMedia("(max-width: 599.95px)");
      requete.addEventListener("change", rappel);
      return () => requete.removeEventListener("change", rappel);
    },
    () => window.matchMedia("(max-width: 599.95px)").matches,
    () => false
  );
}
