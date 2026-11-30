"use client";

import * as React from "react";
import Link from "@/components/navigation/NavigationLink";
import {
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { useQueryState } from "nuqs";
import DossierBadge from "@/components/folders/DossierBadge";
import { DossierLignesSkeleton } from "@/components/navigation/DossiersPageSkeleton";
import SearchInput from "@/components/SearchInput";
import debounce from "@/utils/debounce";
import { trackEvent } from "@/lib/umami";
import type { DossierSearchResult } from "@/data/mongo/searchDossierParTitre";
import { rechercheAssezLongue } from "@/lib/synonymesRecherche";
import type { OrganeControle } from "@/data/mongo/controleAN";
import { PastilleFiltre } from "@/components/filtres/FiltresListe";
import { ControleBandeau, ControleListe, statutControle } from "./ControleTravaux";
import { normalizeForSearch } from "@/lib/strings";

/**
 * Familles de dossiers, en pastilles au-dessus de la liste. « Contrôle et
 * enquêtes » liste les commissions d'enquête et missions d'information par
 * leur activité (réunions), et non par le classement des textes, fondé sur les
 * amendements et les scrutins, où elles ont toutes un score nul.
 */
const FAMILLES: { cle: string | null; libelle: string; titre: string }[] = [
  { cle: null, libelle: "Tous", titre: "Tous les dossiers" },
  { cle: "loi", libelle: "Textes de loi", titre: "Textes de loi" },
  { cle: "controle", libelle: "Contrôle et enquêtes", titre: "Contrôle et enquêtes" },
  { cle: "resolution", libelle: "Résolutions", titre: "Résolutions" },
];

const PAGE_SIZE = 20;
const MIN_SEARCH_CHARS = 5;

function formatAgendaDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

// ─── Card row (identique à DossiersSection dans /recherche) ──────────────────

function DossierRow({ d }: { d: DossierSearchResult }) {
  const agendaDate = formatAgendaDate(d.nextAgendaDate);

  return (
    <Link
      href={`/${d.legislature}/dossier/${d.uid}`}
      style={{ textDecoration: "none", color: "inherit" }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{
          p: 1.25,
          borderRadius: "10px",
          "&:hover": { bgcolor: "grey.50" },
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight="bold" noWrap>
            {d.titre}
          </Typography>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            sx={{ mt: 0.25 }}
          >
            {d.typeLibelle && (
              <Typography variant="caption" color="text.secondary">
                {d.typeLibelle}
              </Typography>
            )}
            {d.amendementsTotal > 0 && (
              <Typography variant="caption" color="text.secondary">
                · {d.amendementsTotal} amendement
                {d.amendementsTotal > 1 ? "s" : ""}
              </Typography>
            )}
            {d.scrutinsTotal > 0 && (
              <Typography variant="caption" color="text.secondary">
                · {d.scrutinsTotal} scrutin{d.scrutinsTotal > 1 ? "s" : ""}
              </Typography>
            )}
            {agendaDate && (
              <Typography variant="caption" color="primary.main" fontWeight={600}>
                · À l’agenda le {agendaDate}
              </Typography>
            )}
          </Stack>
        </Box>
        <DossierBadge badge={d.badge} />
      </Stack>
    </Link>
  );
}

// ─── DossierList ──────────────────────────────────────────────────────────────

export default function DossierList({ controle = [] }: { controle?: OrganeControle[] }) {
  const [search, setSearch] = useQueryState("search");
  const [codeProcedure] = useQueryState("codeProcedure");
  const [badge] = useQueryState("badge");
  const [theme] = useQueryState("theme");
  const [sort] = useQueryState("sort");
  const [famille, setFamille] = useQueryState("famille");
  const [commission] = useQueryState("commission");
  const modeControle = famille === "controle";

  const [items, setItems] = React.useState<DossierSearchResult[]>([]);
  const seenUids = React.useRef(new Set<string>());
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Saisie immédiate dans le champ, propagée (debounce) vers le query state `search`.
  const [searchInput, setSearchInput] = React.useState(search ?? "");

  const debouncedSetSearch = React.useMemo(
    () => debounce((next: string) => setSearch(next || null), 300),
    [setSearch]
  );

  const handleSearchChange = (next: string) => {
    setSearchInput(next);
    debouncedSetSearch(next.trim());
  };

  const isSearchMode = rechercheAssezLongue(search ?? "");

  // Reset quand les filtres changent
  React.useEffect(() => {
    setItems([]);
    seenUids.current = new Set();
    setTotal(0);
    setLoading(true);
    setError(null);

    const q = (search ?? "").trim();
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), skip: "0" });
    if (codeProcedure) params.set("codeProcedure", codeProcedure);
    if (badge) params.set("badge", badge);
    if (sort) params.set("sort", sort);
    if (theme) params.set("theme", theme);
    if (famille) params.set("famille", famille);
    if (commission) params.set("commission", commission);

    let url: string;
    if (rechercheAssezLongue(q)) {
      params.set("q", q);
      url = `/api/search/dossiers?${params}`;
    } else {
      url = `/api/dossiers?${params}`;
    }

    let cancelled = false;
    fetch(url)
      .then((r) => r.json())
      .then((data: { items: DossierSearchResult[]; total: number }) => {
        if (cancelled) return;
        const fresh = data.items.filter((d) => {
          if (seenUids.current.has(d.uid)) return false;
          seenUids.current.add(d.uid);
          return true;
        });
        setItems(fresh);
        setTotal(data.total);
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        console.error(e);
        setError("Impossible de charger les dossiers.");
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [search, codeProcedure, badge, theme, sort, famille, commission]);

  const loadMore = async () => {
    setLoading(true);
    setError(null);
    trackEvent("charger-plus", { section: "dossiers" });
    const q = (search ?? "").trim();
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      skip: String(items.length),
    });
    if (codeProcedure) params.set("codeProcedure", codeProcedure);
    if (badge) params.set("badge", badge);
    if (sort) params.set("sort", sort);
    if (theme) params.set("theme", theme);
    if (famille) params.set("famille", famille);
    if (commission) params.set("commission", commission);

    let url: string;
    if (rechercheAssezLongue(q)) {
      params.set("q", q);
      url = `/api/search/dossiers?${params}`;
    } else {
      url = `/api/dossiers?${params}`;
    }

    try {
      const res = await fetch(url);
      const data: { items: DossierSearchResult[]; total: number } = await res.json();
      const fresh = data.items.filter((d) => {
        if (seenUids.current.has(d.uid)) return false;
        seenUids.current.add(d.uid);
        return true;
      });
      setItems((prev) => [...prev, ...fresh]);
      setTotal(data.total);
    } catch (e) {
      console.error(e);
      setError("Erreur de chargement. Réessayer ?");
    } finally {
      setLoading(false);
    }
  };

  const remaining = Math.max(0, total - items.length);

  const titreFamille = FAMILLES.find((f) => f.cle === (famille ?? null))?.titre ?? "Tous les dossiers";
  // Même décompte que les pastilles « En cours » de la liste.
  // Filtre de commission : les missions qu'elle a créées. Les commissions
  // d'enquête, autonomes, ne relèvent d'aucune commission permanente.
  const controleDeCommission = commission ? controle.filter((o) => o.organeParent === commission) : controle;
  const controleActifs = controleDeCommission.filter((o) => statutControle(o) === "en_cours").length;
  // Recherche dans les travaux de contrôle : sur l'intitulé, sans accents.
  const rechercheControle = normalizeForSearch((search ?? "").trim());
  const controleAffiches = rechercheControle
    ? controleDeCommission.filter((o) => normalizeForSearch(o.libelle).includes(rechercheControle))
    : controleDeCommission;
  // Bandeau : sur la vue par défaut seulement, sans recherche ni filtre.
  const afficherBandeau = !famille && !(search ?? "").trim() && !codeProcedure && !badge && !theme && !sort && !commission;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Box>
      {/* En-tête : titre de section + compteur */}
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <Typography variant="h6" fontWeight="bold" sx={{ color: "#1A1A1B" }}>
          {isSearchMode ? "Résultats de recherche" : titreFamille}
        </Typography>
        {modeControle ? (
          <Box
            sx={{ bgcolor: "grey.100", color: "grey.700", fontWeight: "bold", fontSize: "0.7rem", px: 1, py: 0.25, borderRadius: "6px" }}
          >
            {controleAffiches.length}
          </Box>
        ) : !loading && total > 0 && (
          <Box
            sx={{
              bgcolor: "grey.100",
              color: "grey.700",
              fontWeight: "bold",
              fontSize: "0.7rem",
              px: 1,
              py: 0.25,
              borderRadius: "6px",
            }}
          >
            {total}
          </Box>
        )}
      </Stack>

      {/* Barre de recherche (remplace le filtre mot-clef du panneau latéral) */}
      <Box sx={{ mb: 2 }}>
        <SearchInput
          value={searchInput}
          onChange={handleSearchChange}
          placeholder="Rechercher un dossier par mot-clé…"
        />
      </Box>

      {/* Hint si saisie trop courte en mode search partiel */}
      {!isSearchMode && (search ?? "").trim().length > 0 && (search ?? "").trim().length < MIN_SEARCH_CHARS && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Saisissez au moins {MIN_SEARCH_CHARS} caractères pour lancer une recherche.
        </Typography>
      )}

      {/* Familles de dossiers */}
      <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ mb: 2 }} role="group" aria-label="Familles de dossiers">
        {FAMILLES.map((f) => (
          <PastilleFiltre
            key={f.libelle}
            actif={(famille ?? null) === f.cle}
            onChange={() => setFamille(f.cle)}
          >
            {f.libelle}
            {f.cle === "controle" && controleActifs > 0 ? (
              <Box component="span" sx={{ ml: 0.75, opacity: 0.7, fontVariantNumeric: "tabular-nums" }}>
                {controleActifs} en cours
              </Box>
            ) : null}
          </PastilleFiltre>
        ))}
      </Stack>

      {/* Filtre de commission en vue « Contrôle et enquêtes » : pourquoi les
          commissions d'enquête n'y figurent pas. */}
      {modeControle && commission ? (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 2 }}>
          Les commissions d&apos;enquête ne relèvent d&apos;aucune commission permanente : elles n&apos;apparaissent pas
          avec ce filtre.
        </Typography>
      ) : null}

      {/* Vue par défaut : les travaux de contrôle du moment, au-dessus des textes. */}
      {afficherBandeau ? (
        <ControleBandeau organes={controle} />
      ) : null}

      {modeControle ? <ControleListe organes={controleAffiches} /> : null}

      {/* Liste */}
      {!modeControle && items.length > 0 && (
        <Stack spacing={0.5}>
          {items.map((d) => (
            <DossierRow key={d.uid} d={d} />
          ))}
        </Stack>
      )}

      {/* État vide */}
      {!modeControle && !loading && items.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
          {isSearchMode
            ? `Aucun dossier trouvé pour « ${(search ?? "").trim()} ».`
            : "Aucun dossier trouvé."}
        </Typography>
      )}

      {/* Chargement initial : des lignes de la taille des vraies, comme le
          squelette de la page, plutôt qu'un rond qui faisait sauter la liste. */}
      {!modeControle && loading && items.length === 0 && (
        <Box role="status" aria-label="Chargement des dossiers">
          <DossierLignesSkeleton />
        </Box>
      )}

      {/* Bouton load-more */}
      {!modeControle && remaining > 0 && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
          <Button
            onClick={loadMore}
            disabled={loading}
            variant="outlined"
            size="small"
            startIcon={
              loading ? (
                <CircularProgress size={14} />
              ) : (
                <ExpandMoreIcon sx={{ fontSize: 18 }} />
              )
            }
            sx={{
              borderRadius: "20px",
              textTransform: "none",
              fontWeight: "bold",
              px: 2.5,
            }}
          >
            {loading
              ? "Chargement…"
              : `Voir plus de dossiers (${remaining} restant${remaining > 1 ? "s" : ""})`}
          </Button>
        </Box>
      )}

      {error && (
        <Box sx={{ textAlign: "center", color: "error.main", mt: 1, fontSize: "0.85rem" }}>
          {error}
        </Box>
      )}
    </Box>
  );
}
