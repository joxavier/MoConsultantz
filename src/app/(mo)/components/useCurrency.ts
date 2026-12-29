"use client";
import { useEffect, useState } from "react";
import { isCurrency, type Currency } from "@/lib/servicePrice";

// The currency prices are shown in: what the visitor picked, else their
// country's. One value for every price on the page.

const KEY = "mo:currency";
let current: Currency = "USD";
let started = false;
let chosen = false;
const subscribers = new Set<(currency: Currency) => void>();

function publish(currency: Currency) {
  current = currency;
  subscribers.forEach((notify) => notify(currency));
}

function start() {
  if (started) return;
  started = true;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage blocked: go by country.
  }
  if (isCurrency(saved)) {
    chosen = true;
    publish(saved);
    return;
  }
  fetch("/api/currency")
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => !chosen && isCurrency(data?.currency) && publish(data.currency))
    .catch(() => {});
}

export function useCurrency(): [Currency, (currency: Currency) => void] {
  const [currency, setCurrency] = useState<Currency>("USD");
  useEffect(() => {
    subscribers.add(setCurrency);
    setCurrency(current);
    start();
    return () => {
      subscribers.delete(setCurrency);
    };
  }, []);
  const choose = (next: Currency) => {
    chosen = true;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Not remembered, still used.
    }
    publish(next);
  };
  return [currency, choose];
}
