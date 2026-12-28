import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";

let lastCurrency: string | null = null;

function formatMoney(cents: number, currency: string | null): string {
  const plain = (cents / 100).toFixed(2);
  // Not known yet: no symbol is better than the wrong one.
  if (!currency) return plain;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${plain} ${currency}`; // not a currency code this device knows
  }
}

/** Writes an amount in the household's currency. */
export function useMoney(): (cents: number) => string {
  const [currency, setCurrency] = useState(lastCurrency);

  useEffect(() => {
    let current = true;
    (async () => {
      const res = await apiClient.get("/household").catch(() => null);
      if (!res?.data) return;
      lastCurrency = res.data.currency ?? "USD"; // a server from before it gave the currency
      if (current) setCurrency(lastCurrency);
    })();
    return () => {
      current = false;
    };
  }, []);

  return (cents) => formatMoney(cents, currency);
}
