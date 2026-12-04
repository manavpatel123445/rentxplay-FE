"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type ItemDatesContextValue = {
  selectedDays: number | null;
  setSelectedDays: (days: number | null) => void;
};

const ItemDatesContext = createContext<ItemDatesContextValue | null>(null);

/** Shares the booking panel's active rental length with the pricing tier boxes on the item page. */
export function ItemDatesProvider({ children }: { children: ReactNode }) {
  const [selectedDays, setSelectedDays] = useState<number | null>(null);
  return <ItemDatesContext value={{ selectedDays, setSelectedDays }}>{children}</ItemDatesContext>;
}

export function useItemDates(): ItemDatesContextValue {
  return useContext(ItemDatesContext) ?? { selectedDays: null, setSelectedDays: () => {} };
}
