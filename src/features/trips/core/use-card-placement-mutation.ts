import { useMutation, useQueryClient } from "@tanstack/react-query";
import { placeCard } from "../data/workspace-api";
import { workspaceQuery } from "../data/workspace-query";

export function useCardPlacementMutation(tripId: string) {
  const queryClient = useQueryClient();
  const { queryKey } = workspaceQuery(tripId);
  return useMutation({
    mutationFn: ({ cardId, version, scheduledDate, beforeCardId }: {
      cardId: string;
      version: string;
      scheduledDate: string | null;
      beforeCardId?: string | null;
    }) => placeCard(tripId, cardId, version, scheduledDate, beforeCardId),
    networkMode: "always",
    onMutate: () => queryClient.cancelQueries({ queryKey, exact: true }),
    onSuccess: (latest) => queryClient.setQueryData(queryKey, latest),
  });
}
