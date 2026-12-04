"use client";
import * as React from "react";
import {
  Autocomplete,
  TextField,
  Typography,
  Box,
  Chip,
  Stack,
  Avatar,
} from "@mui/material";
import { ArrowForward as ArrowForwardIcon, Search as SearchIcon } from "@mui/icons-material";
import DossierBadge from "@/components/folders/DossierBadge";
import debounce from "@/utils/debounce";
import Link from "@/components/navigation/NavigationLink";
import { useFeedbackRouter as useRouter } from "@/components/navigation/PageNavigation";
import type { ActeurSearchResult } from "@/data/mongo/searchActeurParNom";
import type { DossierSearchResult } from "@/data/mongo/searchDossierParTitre";
import { rechercheAssezLongue } from "@/lib/synonymesRecherche";

function toSlug(prenom: string, nom: string): string {
  return `${prenom}-${nom}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// ─── Fetchers ────────────────────────────────────────────────────────────────

const fetchActeurs = debounce(
  (query: string, cb: (r: ActeurSearchResult[]) => void) =>
    fetch(`/api/search/acteurs?q=${encodeURIComponent(query)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(cb)
      .catch(() => cb([]))
);

const fetchDossiers = debounce(
  (query: string, cb: (r: DossierSearchResult[]) => void) =>
    fetch(`/api/search/dossiers?q=${encodeURIComponent(query)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then(cb)
      .catch(() => cb([]))
);

// ─── Type guard ───────────────────────────────────────────────────────────────

function isActeur(
  item: ActeurSearchResult | DossierSearchResult
): item is ActeurSearchResult {
  return "nom" in item;
}

// ─── SearchBar ────────────────────────────────────────────────────────────────

const emptyOptions = [] as const;


export type EtatRecherche = {
  /** Champ focalisé ou non vide. */
  actif: boolean;
  /** Député à montrer : l'option survolée, sinon le premier résultat. */
  acteur: ActeurSearchResult | null;
  /** Dossier à montrer, même règle. */
  dossier: DossierSearchResult | null;
};

type SearchBarProps = {
  /** « hero » : 512 × 60 dans la hero de l'accueil (maquette Figma), loupe à gauche, sans ligne d'exemple. */
  variante?: "defaut" | "hero";
  onEtatChange?: (etat: EtatRecherche) => void;
};

/**
 * Écran étroit (sous 480 px) : l'invite de la hero y est raccourcie pour
 * tenir en entier. Lu après l'hydratation, faux au rendu serveur.
 */
function useEtroit(): boolean {
  const [etroit, setEtroit] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 479.95px)");
    const maj = () => setEtroit(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  return etroit;
}

export default function SearchBar({ variante = "defaut", onEtatChange }: SearchBarProps = {}) {
  const hero = variante === "hero";
  const etroit = useEtroit();
  const [focus, setFocus] = React.useState(false);
  const [survol, setSurvol] = React.useState<ActeurSearchResult | DossierSearchResult | null>(null);
  const router = useRouter();
  const [value, setValue] = React.useState<
    ActeurSearchResult | DossierSearchResult | null
  >(null);
  const [inputValue, setInputValue] = React.useState("");
  const [actuersOptions, setActeursOptions] = React.useState<
    readonly ActeurSearchResult[]
  >(emptyOptions);
  const [dossierOptions, setDossierOptions] = React.useState<
    readonly DossierSearchResult[]
  >(emptyOptions);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!rechercheAssezLongue(inputValue)) {
      setActeursOptions(value && isActeur(value) ? [value] : emptyOptions);
      setDossierOptions(value && !isActeur(value) ? [value] : emptyOptions);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    let acteursSettled = false;
    let dossiersSettled = false;

    const checkDone = () => {
      if (acteursSettled && dossiersSettled && active) setLoading(false);
    };

    fetchActeurs(inputValue, (results) => {
      if (active) setActeursOptions(results ?? emptyOptions);
      acteursSettled = true;
      checkDone();
    });
    fetchDossiers(inputValue, (results) => {
      if (active) setDossierOptions(results ?? emptyOptions);
      dossiersSettled = true;
      checkDone();
    });

    return () => {
      active = false;
    };
  }, [value, inputValue]);

  const options: (ActeurSearchResult | DossierSearchResult)[] =
    React.useMemo(
      () => [...actuersOptions.slice(0, 5), ...dossierOptions.slice(0, 5)],
      [actuersOptions, dossierOptions]
    );

  React.useEffect(() => {
    if (!onEtatChange) return;
    const avecTexte = rechercheAssezLongue(inputValue);
    const courant = survol ?? value;
    const acteur = courant && isActeur(courant) ? courant : avecTexte ? actuersOptions[0] ?? null : null;
    const dossier = courant && !isActeur(courant) ? courant : avecTexte && !acteur ? dossierOptions[0] ?? null : null;
    onEtatChange({ actif: focus || inputValue.length > 0, acteur, dossier });
  }, [onEtatChange, focus, inputValue, survol, value, actuersOptions, dossierOptions]);

  return (
    <Box sx={{ maxWidth: hero ? 512 : 709, width: "100%" }}>
      <Autocomplete
        // Identifiant fixe plutôt que dérivé de `useId` : celui-ci encode la
        // position dans l'arbre React, qui diffère entre le rendu serveur en
        // flux et l'hydratation, d'où une erreur d'hydratation sur l'`id` de
        // l'input. Même raison que dans NavSearchBar.
        id={hero ? "recherche-accueil-hero" : "recherche-accueil"}
        // Le thème donne un fond gris à tous les Autocomplete (filtres de
        // /deputes) : derrière ce champ arrondi, il dépassait en carré.
        sx={{ bgcolor: "transparent" }}
        getOptionLabel={(option) => {
          if (typeof option === "string") return option;
          if (isActeur(option)) return `${option.prenom} ${option.nom}`;
          return option.titre ?? "";
        }}
        slotProps={{
          paper: {
            sx: {
              marginTop: "8px",
              borderRadius: "20px",
              boxShadow: "0px 4px 20px rgba(0,0,0,0.08)",
              "&:empty": { display: "none" },
            },
          },
        }}
        filterOptions={(x) => x}
        options={options}
        autoComplete
        includeInputInList
        filterSelectedOptions
        popupIcon={null}
        value={value}
        inputValue={inputValue}
        loading={loading}
        loadingText="Recherche en cours…"
        noOptionsText="Aucun résultat"
        openOnFocus={false}
        open={rechercheAssezLongue(inputValue)}
        onChange={(_e, newValue) => setValue(newValue)}
        onHighlightChange={(_e, option) => setSurvol(option)}
        onClose={() => setSurvol(null)}
        onInputChange={(_e, newInputValue) => setInputValue(newInputValue)}
        renderInput={(params) => (
          <TextField
            {...params}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && rechercheAssezLongue(inputValue)) {
                e.preventDefault();
                router.push(`/recherche?q=${encodeURIComponent(inputValue.trim())}`);
              }
            }}
            sx={{
              "&&& .MuiInputBase-root": {
                bgcolor: "#fff",
                height: hero ? 60 : 68,
                borderRadius: hero ? 30 : 34,
                pl: 2,
                pr: 1,
                boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.08)",
                "&:hover": {
                  boxShadow: "0px 6px 25px rgba(0, 0, 0, 0.12)",
                },
                ...(hero && {
                  pl: "24px",
                  pr: "16px",
                  fontSize: 16,
                  color: "#18181B",
                  // Shadow/xl de la maquette.
                  boxShadow: "0 8px 12px rgba(26,32,44,0.04), 0 16px 32px rgba(26,32,44,0.08)",
                  "&:hover": { boxShadow: "0 8px 12px rgba(26,32,44,0.04), 0 16px 32px rgba(26,32,44,0.08)" },
                  "& .MuiOutlinedInput-notchedOutline": { border: "1px solid rgba(24,24,27,0.3)" },
                  "&.Mui-focused .MuiOutlinedInput-notchedOutline": { border: "2px solid #18181B" },
                  "& .MuiAutocomplete-input": { pl: "0 !important" },
                  // Texte indicatif immobile, en gris clair (Gray/500).
                  "& .MuiAutocomplete-input::placeholder": { color: "#71717A", opacity: 1 },
                }),
              },
            }}
            fullWidth
            placeholder={
              hero
                ? etroit
                  ? "Député, code postal, dossier…"
                  : "Un député, un code postal ou un dossier"
                : "Entrez un code postal, un nom de député ou un nom de dossier législatif"
            }
            inputProps={{
              ...params.inputProps,
              "aria-label": "Rechercher un député, un code postal ou un dossier législatif",
            }}
            InputProps={{
              ...params.InputProps,
              startAdornment: (
                <>
                  {hero && <SearchIcon aria-hidden="true" sx={{ fontSize: 20, color: "#18181B", mr: "12px", flex: "none" }} />}
                  {params.InputProps.startAdornment}
                </>
              ),
              endAdornment: params.InputProps.endAdornment,
            }}
          />
        )}
        PaperComponent={({ children, ...paperProps }) => (
          <Box
            {...paperProps}
            sx={{
              ...((paperProps as { sx?: object }).sx ?? {}),
              bgcolor: "white",
              borderRadius: "20px",
              boxShadow: "0px 4px 20px rgba(0,0,0,0.08)",
              overflow: "hidden",
            }}
          >
            {children}
            {rechercheAssezLongue(inputValue) && (
              <Box
                onMouseDown={(e) => e.preventDefault()}
                sx={{ borderTop: "1px solid", borderColor: "grey.100" }}
              >
                <Link
                  href={`/recherche?q=${encodeURIComponent(inputValue.trim())}`}
                  style={{ textDecoration: "none", color: "inherit", display: "block" }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ p: 1.75, "&:hover": { bgcolor: "grey.50" } }}
                  >
                    <Typography variant="body2" fontWeight="bold" sx={{ color: "#1A1A1B" }}>
                      Voir tous les résultats pour « {inputValue.trim()} »
                    </Typography>
                    <ArrowForwardIcon sx={{ fontSize: 18, color: "grey.600" }} />
                  </Stack>
                </Link>
              </Box>
            )}
          </Box>
        )}
        renderOption={({ key, ...props }, option) => {
          if (isActeur(option)) {
            return (
              <li key={key} {...props} style={{ padding: "12px 10px" }}>
                <ActeurOption acteur={option} />
              </li>
            );
          }
          return (
            <li key={key} {...props} style={{ padding: "12px 10px" }}>
              <Link
                href={`/${option.legislature}/dossier/${option.uid}`}
                style={{ width: "100%", textDecoration: "none", color: "inherit" }}
              >
                <DossierOption dossier={option} />
              </Link>
            </li>
          );
        }}
      />
      {!hero && (
        <Typography variant="caption" sx={{ mt: 2 }} fontWeight="light">
          Ex. Yaël Braun-Pivet, Loi Finance, 59650...
        </Typography>
      )}
    </Box>
  );
}

// ─── ActeurOption ─────────────────────────────────────────────────────────────

function deputePhotoUrl(uid: string): string {
  return `https://tricoteuses-assets.s3.fr-par.scw.cloud/photos/${uid.replace(/^PA/, "")}_124x124.jpg`;
}

function DossierOption({ dossier }: { dossier: DossierSearchResult }) {
  const statBits: string[] = [];
  if (dossier.amendementsTotal > 0) {
    statBits.push(`${dossier.amendementsTotal} amendement${dossier.amendementsTotal > 1 ? "s" : ""}`);
  }

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight="bold" noWrap>
            {dossier.titre}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.25 }}>
            {dossier.typeLibelle && (
              <Typography variant="caption" color="text.secondary">
                {dossier.typeLibelle}
              </Typography>
            )}
            {statBits.length > 0 && (
              <Typography variant="caption" color="text.secondary">
                {dossier.typeLibelle ? "· " : ""}{statBits.join(" · ")}
              </Typography>
            )}
          </Stack>
        </Box>
        <DossierBadge badge={dossier.badge} />
      </Stack>
    </Box>
  );
}

function ActeurOption({ acteur }: { acteur: ActeurSearchResult }) {
  const {
    uid,
    prenom,
    nom,
    departement,
    numCirco,
    mandatAcheve,
    groupeParlementaire,
  } = acteur;
  const href = `/depute/${toSlug(prenom, nom)}`;
  const hasGp = !!groupeParlementaire;
  const hasCirco = !!(departement && numCirco);

  return (
    <Link href={href} style={{ textDecoration: "none", color: "inherit", width: "100%" }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar src={deputePhotoUrl(uid)} sx={{ height: 46, width: 46, flexShrink: 0 }}>
          {prenom[0]?.toUpperCase()}
          {nom[0]?.toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.8}>
            <Typography variant="body1" fontWeight="bold" noWrap>
              {prenom} {nom}
            </Typography>
            {mandatAcheve && (
              <Chip
                label="Mandat achevé"
                size="small"
                sx={{
                  bgcolor: "grey.200",
                  color: "grey.800",
                  fontWeight: 600,
                  fontSize: "0.6rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  height: 16,
                  "& .MuiChip-label": { px: 0.7 },
                }}
              />
            )}
          </Stack>
          {(hasGp || hasCirco) && (
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.7}
              flexWrap="wrap"
              sx={{ mt: 0.15 }}
            >
              {groupeParlementaire && (
                <>
                  <Box
                    component="span"
                    sx={{
                      display: "inline-block",
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      bgcolor:
                        groupeParlementaire.couleurAssociee ?? "#9ca3af",
                      flexShrink: 0,
                    }}
                  />
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{ fontWeight: 500 }}
                  >
                    {groupeParlementaire.libelleAbrev ??
                      groupeParlementaire.libelle}
                  </Typography>
                </>
              )}
              {hasGp && hasCirco && (
                <Typography variant="body2" color="text.secondary">·</Typography>
              )}
              {hasCirco && (
                <Typography variant="body2" color="text.secondary" noWrap>
                  {numCirco}e circ. — {departement}
                </Typography>
              )}
            </Stack>
          )}
        </Box>
      </Stack>
    </Link>
  );
}
