"use client";
import { createContext, type Dispatch, type ReactNode, type SetStateAction, useContext, useState } from "react";

import { useStore } from "zustand";

import { type Draft, newDraft } from "@/data/goldenroute/scenario-seed";

import { createGoldenRouteStore } from "./goldenroute-store";

type Store = ReturnType<typeof createGoldenRouteStore>;
const Context = createContext<Store | null>(null);
const DraftContext = createContext<[Draft, Dispatch<SetStateAction<Draft>>] | null>(null);

export function GoldenRouteProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createGoldenRouteStore);
  const draft = useState(() => newDraft());
  return (
    <Context.Provider value={store}>
      <DraftContext.Provider value={draft}>{children}</DraftContext.Provider>
    </Context.Provider>
  );
}
export function useGoldenRouteStore() {
  const store = useContext(Context);
  if (!store) throw new Error("Missing GoldenRouteProvider");
  return store;
}
export function useGoldenRoute<T>(selector: (state: ReturnType<Store["getState"]>) => T) {
  return useStore(useGoldenRouteStore(), selector);
}
export function useDraft() {
  const value = useContext(DraftContext);
  if (!value) throw new Error("Missing GoldenRouteProvider");
  return value;
}
