import { useSyncExternalStore } from "react";

const KEY = "timing-lab.stairs.coin-balance.v1";
const CHANGE = "stair-wallet-change";
let inMemory = 0;
let storageUnavailable = false;

export function getCoinBalance(): number {
  if (storageUnavailable) return inMemory;
  try {
    const value = Number(window.localStorage.getItem(KEY));
    inMemory = Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    storageUnavailable = true;
  }
  return inMemory;
}

export function changeCoinBalance(delta: number): boolean {
  const balance = getCoinBalance() + delta;
  if (!Number.isSafeInteger(balance) || balance < 0) return false;
  inMemory = balance;
  if (!storageUnavailable) {
    try { window.localStorage.setItem(KEY, String(balance)); }
    catch { storageUnavailable = true; }
  }
  window.dispatchEvent(new Event(CHANGE));
  return true;
}

function subscribe(notify: () => void) {
  const storage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) notify(); };
  window.addEventListener(CHANGE, notify);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(CHANGE, notify);
    window.removeEventListener("storage", storage);
  };
}

export function useCoinBalance() {
  return useSyncExternalStore(subscribe, getCoinBalance);
}
