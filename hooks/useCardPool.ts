"use client";

import { useSyncExternalStore } from "react";
import {
  getCardPoolState,
  subscribeCardPool,
  type CardPoolState,
} from "@/lib/cardPool";

export type { CardPoolState };

export function useCardPool(): CardPoolState {
  return useSyncExternalStore(
    subscribeCardPool,
    getCardPoolState,
    getCardPoolState,
  );
}
