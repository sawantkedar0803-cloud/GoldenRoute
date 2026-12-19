"use client";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useState,
} from "react";

import { usePathname } from "next/navigation";

import { useStore } from "zustand";

import { type Draft, newDraft } from "@/data/goldenroute/scenario-seed";

import { createGoldenRouteStore } from "./goldenroute-store";
import { encode, storageKey } from "./session";

type Store = ReturnType<typeof createGoldenRouteStore>;
const Context = createContext<Store | null>(null);
const DraftContext = createContext<[Draft, Dispatch<SetStateAction<Draft>>] | null>(null);

function Clock({ store }: { store: Store }) {
  const running = useStore(store, (s) => s.running);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => store.getState().tick(), 1000);
    return () => clearInterval(timer);
  }, [running, store]);
  return null;
}
export function GoldenRouteProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [store] = useState(createGoldenRouteStore);
  const draft = useState(() => newDraft());
  const setDraft = draft[1];
  const [ready, show] = useState(false);
  const [warning, warn] = useState("");
  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(storageKey, encode(store.getState()));
      } catch {
        warn("Browser storage unavailable. This simulation will last until you reload.");
      }
    };
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        store.getState().restore(raw);
        const s = store.getState();
        const e =
          s.emergencies.find((item) => item.id === sessionStorage.getItem(`${storageKey}.case`)) ??
          s.emergencies.at(-1);
        if (e)
          setDraft({ request: e, confirmed: true, dirty: false, scenario: s.snapshot.settings.comparison ? 2 : 0 });
      }
    } catch {
      warn("Saved simulation unavailable or incompatible. Started a fresh demo.");
    }
    show(true);
    return store.subscribe(save);
  }, [store]);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(`${storageKey}.case`, draft[0].request.id);
    } catch {
      warn("Session storage unavailable. Keep this page open.");
    }
  }, [ready, draft]);
  if (
    !ready &&
    ["/dashboard/ambulance", "/dashboard/hospital", "/dashboard/control-room", "/dashboard/default"].includes(path)
  )
    return <p role="status">Loading simulation…</p>;
  return (
    <Context.Provider value={store}>
      <DraftContext.Provider value={draft}>
        {warning && (
          <p role="alert" className="mb-3 text-sm">
            {warning}
          </p>
        )}
        {ready && <Clock store={store} />}
        {children}
      </DraftContext.Provider>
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
