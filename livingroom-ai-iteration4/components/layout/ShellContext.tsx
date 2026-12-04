"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface ShellState {
  navOpen: boolean;
  peopleOpen: boolean;
  openNav: () => void;
  closeNav: () => void;
  openPeople: () => void;
  closePeople: () => void;
}

const Ctx = createContext<ShellState | null>(null);

export function ShellProvider({ children }: { children: ReactNode }) {
  const [navOpen, setNav] = useState(false);
  const [peopleOpen, setPeople] = useState(false);
  const openNav = useCallback(() => setNav(true), []);
  const closeNav = useCallback(() => setNav(false), []);
  const openPeople = useCallback(() => setPeople(true), []);
  const closePeople = useCallback(() => setPeople(false), []);

  const value = useMemo(
    () => ({ navOpen, peopleOpen, openNav, closeNav, openPeople, closePeople }),
    [navOpen, peopleOpen, openNav, closeNav, openPeople, closePeople],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShell() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useShell must be used inside <ShellProvider>");
  return ctx;
}
