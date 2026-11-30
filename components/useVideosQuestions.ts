"use client";
import { useQuery } from "@tanstack/react-query";
import { lireJson } from "@/lib/lireJson";
import type { VideoQuestion } from "@/data/videosQuestions";

const UID_ORALE = /^QANR5L\d+Q(G|OSD)\d+$/;

/**
 * Vidéos des questions orales affichées (auteurs divers), lues après la liste.
 * Renvoie, par uid : `undefined` pendant la recherche, `null` sans vidéo.
 */
export function useVideosQuestions(uids: string[]): (uid: string) => VideoQuestion | null | undefined {
  const orales = uids.filter((uid) => UID_ORALE.test(uid));
  const cle = orales.join(",");
  const { data, isPending } = useQuery({
    queryKey: ["videos-questions", cle],
    queryFn: ({ signal }) =>
      lireJson<Record<string, VideoQuestion>>(`/api/questions/videos?${new URLSearchParams({ uids: cle })}`, signal),
    enabled: orales.length > 0,
    staleTime: 60 * 60 * 1000,
  });
  return (uid) => (!UID_ORALE.test(uid) ? null : isPending ? undefined : data?.[uid] ?? null);
}
