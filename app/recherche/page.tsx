import * as React from "react";
import Link from "@/components/navigation/NavigationLink";
import {
  Avatar,
  Box,
  Chip,
  Container,
  Stack,
  Skeleton,
  Typography,
} from "@mui/material";
import {
  Person as PersonIcon,
  Description as DescriptionIcon,
  Edit as EditIcon,
  QuestionAnswer as QuestionIcon,
  RecordVoiceOver as VoiceIcon,
} from "@mui/icons-material";
import { searchAllSections, type SearchSections } from "@/data/searchAll";
import type { AmendementSearchResult } from "@/data/mongo/searchAmendementMongo";
import SearchAmendementCard from "./SearchAmendementCard";
import AmendementsLoadMore from "./AmendementsLoadMore";
import DossiersLoadMore from "./DossiersLoadMore";
import SearchDebatCard from "./SearchDebatCard";
import DebatsLoadMore from "./DebatsLoadMore";
import type { DebatSearchResult } from "@/data/searchInterventions";
import DossierBadge from "@/components/folders/DossierBadge";
import type { ActeurSearchResult } from "@/data/mongo/searchActeurParNom";
import type { DossierSearchResult } from "@/data/mongo/searchDossierParTitre";
import { rechercheAssezLongue } from "@/lib/synonymesRecherche";
import {
  familleQuestions,
  type FamilleQuestions,
  type QuestionSearchResult,
} from "@/data/mongo/searchQuestion";
import { FilterContainer } from "@/components/FilterContainer";
import RechercheFilter from "./Filter";
import SectionShell, { EmptyRow } from "./SectionShell";
import QuestionsResultats from "./QuestionsResultats";
import AlerteButton from "@/components/AlerteButton";
import type { Metadata } from "next";
import { alternateRss } from "@/lib/rss";
import { cheminFluxRecherche } from "@/data/flux/fluxRecherche";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const q = ((await searchParams).q ?? "").trim();
  return {
    title: "Recherche — Nos Députés",
    // Flux de la recherche, pour la découverte automatique par les lecteurs RSS.
    ...(rechercheAssezLongue(q)
      ? { alternates: { types: alternateRss(cheminFluxRecherche(q), `« ${q} » — flux RSS`) } }
      : {}),
  };
}

function toSlug(prenom: string, nom: string): string {
  return `${prenom}-${nom}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function deputePhotoUrl(uid: string): string {
  return `https://tricoteuses-assets.s3.fr-par.scw.cloud/photos/${uid.replace(/^PA/, "")}_124x124.jpg`;
}


// ─── Wrappers de section ──────────────────────────────────────────────────────


// ─── Sections par catégorie ───────────────────────────────────────────────────

function DeputesSection({ items }: { items: ActeurSearchResult[] }) {
  return (
    <SectionShell icon={PersonIcon} title="Députés" count={items.length || undefined}>
      {items.length === 0 ? (
        <EmptyRow message="Aucun député trouvé." />
      ) : (
        <Stack spacing={1.5}>
          {items.map((d) => (
            <Link
              key={d.uid}
              href={`/depute/${toSlug(d.prenom, d.nom)}`}
              style={{ textDecoration: "none", color: "inherit" }}
              data-umami-event="recherche-resultat"
              data-umami-event-section="depute"
            >
              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                sx={{
                  p: 1.25,
                  borderRadius: "10px",
                  "&:hover": { bgcolor: "grey.50" },
                }}
              >
                <Avatar src={deputePhotoUrl(d.uid)} sx={{ width: 40, height: 40 }}>
                  {d.prenom[0]}
                  {d.nom[0]}
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography variant="body2" fontWeight="bold" noWrap>
                      {d.prenom} {d.nom}
                    </Typography>
                    {d.mandatAcheve && (
                      <Chip
                        label="Mandat achevé"
                        size="small"
                        sx={{
                          bgcolor: "grey.200",
                          color: "grey.800",
                          fontWeight: 600,
                          fontSize: "0.65rem",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          height: 18,
                          "& .MuiChip-label": { px: 0.8 },
                        }}
                      />
                    )}
                  </Stack>
                  <Stack
                    direction="row"
                    spacing={0.8}
                    alignItems="center"
                    flexWrap="wrap"
                    sx={{ mt: 0.25 }}
                  >
                    {d.groupeParlementaire && (
                      <>
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            bgcolor:
                              d.groupeParlementaire.couleurAssociee ?? "grey.400",
                            flexShrink: 0,
                          }}
                        />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          noWrap
                          sx={{ fontWeight: 500 }}
                        >
                          {d.groupeParlementaire.libelleAbrev ??
                            d.groupeParlementaire.libelle}
                        </Typography>
                      </>
                    )}
                    {d.groupeParlementaire && d.departement && d.numCirco && (
                      <Typography variant="caption" color="text.secondary">·</Typography>
                    )}
                    {d.departement && d.numCirco && (
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {d.numCirco}e circ. — {d.departement}
                      </Typography>
                    )}
                  </Stack>
                </Box>
              </Stack>
            </Link>
          ))}
        </Stack>
      )}
    </SectionShell>
  );
}

function DossiersSection({
  items,
  total,
  query,
  legislature,
}: {
  items: DossierSearchResult[];
  total: number;
  query: string;
  legislature: string | null;
}) {
  return (
    <SectionShell icon={DescriptionIcon} title="Dossiers" count={total || undefined}>
      {items.length === 0 ? (
        <EmptyRow message="Aucun dossier trouvé." />
      ) : (
        <>
          <Stack spacing={1.5}>
            {items.map((d) => (
              <Link
                key={d.uid}
                href={`/${d.legislature}/dossier/${d.uid}`}
                style={{ textDecoration: "none", color: "inherit" }}
                data-umami-event="recherche-resultat"
                data-umami-event-section="dossier"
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
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.25 }}>
                      {d.typeLibelle && (
                        <Typography variant="caption" color="text.secondary">
                          {d.typeLibelle}
                        </Typography>
                      )}
                      {d.amendementsTotal > 0 && (
                        <Typography variant="caption" color="text.secondary">
                          · {d.amendementsTotal} amendement{d.amendementsTotal > 1 ? "s" : ""}
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                  <DossierBadge badge={d.badge} />
                </Stack>
              </Link>
            ))}
          </Stack>
          <DossiersLoadMore
            query={query}
            legislature={legislature}
            alreadyShown={items.length}
            total={total}
          />
        </>
      )}
    </SectionShell>
  );
}

function AmendementsSection({
  items,
  total,
  query,
  legislature,
}: {
  items: AmendementSearchResult[];
  total: number;
  query: string;
  legislature: string | null;
}) {
  return (
    <SectionShell icon={EditIcon} title="Amendements" count={total || undefined}>
      {items.length === 0 ? (
        <EmptyRow message="Aucun amendement trouvé." />
      ) : (
        <>
          <Stack spacing={0}>
            {items.map((a) => (
              <SearchAmendementCard key={a.uid} amendement={a} />
            ))}
          </Stack>
          <AmendementsLoadMore
            query={query}
            legislature={legislature}
            alreadyShown={items.length}
            total={total}
          />
        </>
      )}
    </SectionShell>
  );
}

function QuestionsSection({
  items,
  total,
  query,
  legislature,
  sort,
  famille,
}: {
  items: QuestionSearchResult[];
  total: number;
  query: string;
  legislature: string | null;
  sort: "relevance" | "date";
  famille: FamilleQuestions | null;
}) {
  // Filtrable sur place (orales / écrites) : composant du navigateur.
  return (
    <QuestionsResultats
      initialItems={items}
      initialTotal={total}
      initialFamille={famille}
      query={query}
      legislature={legislature}
      sort={sort}
    />
  );
}

function DebatsSection({
  items,
  total,
  query,
}: {
  items: DebatSearchResult[];
  total: number;
  query: string;
}) {
  return (
    <SectionShell icon={VoiceIcon} title="Débats" count={total || undefined}>
      {items.length === 0 ? (
        <EmptyRow message="Aucune intervention trouvée." />
      ) : (
        <>
          <Stack spacing={0}>
            {items.map((d) => (
              <SearchDebatCard key={d.uid} debat={d} />
            ))}
          </Stack>
          <DebatsLoadMore query={query} alreadyShown={items.length} total={total} />
        </>
      )}
    </SectionShell>
  );
}


// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; legislature?: string; sort?: string; questions?: string }>;
}) {
  // Pas de paramètre « legislature » : la base ne couvre que la 17e. Un ancien
  // lien qui en porterait un (« &legislature=16 ») cherche donc dans la 17e.
  const { q = "", sort, questions } = await searchParams;
  const legislature = null;
  const query = q.trim();
  const sortMode = sort === "date" ? "date" : "relevance";

  return (
    <Container
      sx={{
        pt: 3,
        pb: 6,
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        gap: 5,
      }}
    >
      {/* Sidebar filtres */}
      <Stack spacing={3} useFlexGap flex={2} maxWidth={300}>
        <React.Suspense>
          <FilterContainer>
            <RechercheFilter />
          </FilterContainer>
        </React.Suspense>
      </Stack>

      {/* Résultats */}
      <Stack spacing={3} flex={5} sx={{ minWidth: 0 }}>
        {/* Titre (la requête) et alerte : même ligne que le squelette
            (components/navigation/SearchPageSkeleton.tsx). */}
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
            <Typography
              component="h1"
              sx={{ fontSize: { xs: "1.5rem", md: "2rem" }, fontWeight: "bold", color: "#1A1A1B" }}
            >
              {query ? `« ${query} »` : "Saisir une requête"}
            </Typography>
            {/* Alertes : le traitement nocturne ne développe pas les sigles. */}
            {query.length >= 5 && (
              <AlerteButton
                subjectType="recherche"
                subjectUid={query.toLowerCase().trim()}
                subjectLabel={`Recherche « ${query} »`}
                variant="button"
                fluxRss={cheminFluxRecherche(query)}
              />
            )}
        </Stack>

        {!rechercheAssezLongue(query) ? (
          <Typography color="text.secondary">
            Saisissez au moins 5 caractères dans la barre de recherche ou dans le
            champ « Affiner la recherche » à gauche pour lancer une recherche.
          </Typography>
        ) : (
          <RechercheResults
            query={query}
            legislature={legislature ?? null}
            sort={sortMode}
            famille={familleQuestions(questions)}
          />
        )}
      </Stack>
    </Container>
  );
}

function RechercheResults({
  query,
  legislature,
  sort,
  famille,
}: {
  query: string;
  legislature: string | null;
  sort: "relevance" | "date";
  famille: FamilleQuestions | null;
}) {
  const sections = searchAllSections(query, { legislature, sort, questions: famille });

  return (
    <Stack spacing={3}>
      <React.Suspense key={`total-${query}-${legislature}-${sort}`} fallback={
        <Typography role="status" variant="body2" color="text.secondary">
          Recherche en cours…
        </Typography>
      }>
        <SearchTotal sections={sections} />
      </React.Suspense>
      {([
        ["dossiers", DescriptionIcon, "Dossiers"],
        ["deputes", PersonIcon, "Députés"],
        ["amendements", EditIcon, "Amendements"],
        ["questions", QuestionIcon, "Questions"],
        ["debats", VoiceIcon, "Débats"],
      ] as const).map(([category, icon, title]) => (
        <React.Suspense
          key={`${category}-${query}-${legislature}-${sort}`}
          fallback={<SectionShell icon={icon} title={title}>
            <Box role="status" aria-label={`Recherche : ${title}`}>
              <Skeleton height={48} /><Skeleton height={48} /><Skeleton height={48} />
            </Box>
          </SectionShell>}
        >
          <SearchCategory
            category={category}
            sections={sections}
            query={query}
            legislature={legislature}
            sort={sort}
            famille={famille}
          />
        </React.Suspense>
      ))}
    </Stack>
  );
}

async function SearchTotal({ sections }: { sections: SearchSections }) {
  // Même définition du compteur qu'avant ; les débats n'y étaient pas inclus.
  const [deputes, dossiers, amendements, questions] = await Promise.all([
    sections.deputes, sections.dossiers, sections.amendements, sections.questions,
  ]);
  const totalFound = deputes.length + dossiers.total + amendements.total + questions.total;
  return <Typography variant="body2" color="text.secondary">
    {totalFound > 0
      ? `${totalFound} résultat${totalFound > 1 ? "s" : ""} dans les sections ci-dessous.`
      : "Aucun résultat dans les catégories actuellement indexées."}
  </Typography>;
}

async function SearchCategory({ category, sections, query, legislature, sort, famille }: {
  category: keyof SearchSections;
  sections: SearchSections;
  query: string;
  legislature: string | null;
  sort: "relevance" | "date";
  famille: FamilleQuestions | null;
}) {
  switch (category) {
    case "deputes": return <DeputesSection items={await sections.deputes} />;
    case "dossiers": return <DossiersSection {...await sections.dossiers} query={query} legislature={legislature} />;
    case "amendements": return <AmendementsSection {...await sections.amendements} query={query} legislature={legislature} />;
    case "questions":
      return (
        <QuestionsSection
          {...await sections.questions}
          query={query}
          legislature={legislature}
          sort={sort}
          famille={famille}
        />
      );
    case "debats": return <DebatsSection {...await sections.debats} query={query} />;
  }
}
