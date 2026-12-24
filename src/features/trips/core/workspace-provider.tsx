"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useState } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import type { CardEditorOrigin } from "../workspace-types";

type WorkspaceUi = {
  quickTitle: string;
  setQuickTitle: (title: string) => void;
  editorOrigin: CardEditorOrigin | null;
  setEditorOrigin: (origin: CardEditorOrigin | null) => void;
};

const WorkspaceUiContext = createContext<StoreApi<WorkspaceUi> | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [store] = useState(() => createStore<WorkspaceUi>()((set) => ({
    quickTitle: "",
    setQuickTitle: (quickTitle) => set({ quickTitle }),
    editorOrigin: null,
    setEditorOrigin: (editorOrigin) => set({ editorOrigin }),
  })));

  return (
    <QueryClientProvider client={queryClient}>
      <WorkspaceUiContext.Provider value={store}>{children}</WorkspaceUiContext.Provider>
    </QueryClientProvider>
  );
}

export function useWorkspaceUi<T>(select: (state: WorkspaceUi) => T) {
  const store = useContext(WorkspaceUiContext);
  if (!store) throw new Error("WorkspaceProvider is required");
  return useStore(store, select);
}
