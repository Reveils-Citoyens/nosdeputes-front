"use client";

import * as React from "react";
import { Box, Button, CircularProgress, Stack } from "@mui/material";
import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { useSearchParams } from "next/navigation";
import SearchQuestionCard from "./SearchQuestionCard";
import { useVideosQuestions } from "@/components/useVideosQuestions";
import type { FamilleQuestions, QuestionSearchResult } from "@/data/mongo/searchQuestion";
import { trackEvent } from "@/lib/umami";

// Item tel que renvoyé par l'API (dates en ISO strings après JSON serialization)
type ApiItem = Omit<QuestionSearchResult, "dateDepot"> & {
  dateDepot: string | null;
};

const PAGE_SIZE = 5;

export default function QuestionsLoadMore({
  query,
  legislature,
  famille = null,
  alreadyShown,
  total,
}: {
  query: string;
  legislature: string | null;
  /** Filtre orales / écrites de la section : les questions suivantes le respectent. */
  famille?: FamilleQuestions | null;
  alreadyShown: number;
  total: number;
}) {
  const searchParams = useSearchParams();
  const sort = searchParams.get("sort") === "date" ? "date" : null;
  const [items, setItems] = React.useState<QuestionSearchResult[]>([]);
  const seenUids = React.useRef(new Set<string>());
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setItems([]);
    seenUids.current = new Set();
  }, [query, legislature, sort, famille]);

  const totalShown = alreadyShown + items.length;
  const remaining = Math.max(0, total - totalShown);

  const loadMore = async () => {
    setLoading(true);
    setError(null);
    trackEvent("charger-plus", { section: "recherche-questions" });
    try {
      const params = new URLSearchParams({
        q: query,
        skip: String(totalShown),
        limit: String(PAGE_SIZE),
      });
      if (legislature) params.set("legislature", legislature);
      if (sort) params.set("sort", sort);
      if (famille) params.set("questions", famille);
      const res = await fetch(`/api/search/questions?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { items: ApiItem[]; total: number };

      const parsed: QuestionSearchResult[] = data.items
        .map((q) => ({
          ...q,
          dateDepot: q.dateDepot ? new Date(q.dateDepot) : null,
        }))
        .filter((q) => {
          if (seenUids.current.has(q.uid)) return false;
          seenUids.current.add(q.uid);
          return true;
        });
      setItems((prev) => [...prev, ...parsed]);
    } catch (e) {
      setError("Erreur de chargement. Réessayer ?");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const videoDe = useVideosQuestions(items.map((q) => q.uid));

  if (remaining === 0 && items.length === 0) return null;

  return (
    <>
      {items.length > 0 && (
        <Stack spacing={0}>
          {items.map((q) => (
            <SearchQuestionCard key={q.uid} question={q} video={videoDe(q.uid)} />
          ))}
        </Stack>
      )}
      {remaining > 0 && (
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
              : `Voir plus de questions (${remaining} restante${remaining > 1 ? "s" : ""})`}
          </Button>
        </Box>
      )}
      {error && (
        <Box sx={{ textAlign: "center", color: "error.main", mt: 1, fontSize: "0.85rem" }}>
          {error}
        </Box>
      )}
    </>
  );
}
