"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { isFestiveSeason } from "@/lib/season";

const KEY = "quizzo-festive";
const EVENT = "quizzo-festive";

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

function enabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** True when it is the season and this device has not turned the look off. */
export function useFestive() {
  return useSyncExternalStore(subscribe, () => isFestiveSeason() && enabled(), () => false);
}

export function useSeason() {
  return useSyncExternalStore(subscribe, () => isFestiveSeason(), () => false);
}

export function setFestive(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  document.documentElement.classList.toggle("festive", on && isFestiveSeason());
  window.dispatchEvent(new Event(EVENT));
}

/** Whether the live game around this component uses the winter theme. */
export const WinterContext = createContext<boolean | null>(null);
export const useWinter = () => useContext(WinterContext) ?? false;
