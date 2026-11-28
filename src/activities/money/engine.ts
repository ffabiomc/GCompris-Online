// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/money/money.js and moneyConstants.js (no DOM).
// Shared by money, money_cents, money_back and money_back_cents.

export interface Money {
  img: string;
  val: number;
}

export interface MoneyLevel {
  numberOfItem: number;
  minPrice: number;
  maxPrice: number;
  /** Back modes: what Tux pays with. */
  paid?: number;
  pocket: Money[];
}

const B = "activities/babymatch/resource/images/";
const F = "activities/babyshapes/resource/food/";
export const CHEAP_OBJECTS = [B + "apple.svg", F + "orange.svg", F + "banana.svg", F + "grapefruit.svg", B + "carrot.svg", B + "flower.svg", F + "chocolate_cake.svg"];
export const NORMAL_OBJECTS = [B + "flowerpot.svg", B + "pencil.svg", B + "bottle.svg", B + "light.svg", B + "eggpot.svg"];
export const EXPENSIVE_OBJECTS = [B + "lamp.svg", B + "minivan.svg", B + "bicycle.svg"];

type Rand = () => number;

export function randomObject(price: number, rand: Rand = Math.random): string {
  const list = price < 5 ? CHEAP_OBJECTS : price < 10 ? NORMAL_OBJECTS : EXPENSIVE_OBJECTS;
  return list[Math.floor(rand() * list.length)];
}

export interface Store {
  /** Prices of the items for sale. */
  prices: number[];
  total: number;
}

/** Random prices for the store, like initLevel upstream. */
export function makeStore(level: MoneyLevel, cents: boolean, firstLevel: boolean, rand: Rand = Math.random): Store {
  const realMin = Math.max(level.minPrice, level.numberOfItem);
  let total = Math.floor(realMin + rand() * (level.maxPrice - realMin));
  const prices: number[] = [];
  let counter = 0;
  const delta = cents ? 0 : 1;
  for (let i = 0; i < level.numberOfItem; i++) {
    let price: number;
    if (i < level.numberOfItem - 1) {
      price = Math.floor(delta + rand() * ((2 * (total - counter)) / level.numberOfItem - delta));
    } else {
      price = total - counter;
      if (price === 0) {
        price = delta + Math.floor(rand() * (level.maxPrice - total - delta));
        total += price;
      }
    }
    if (cents) {
      let c = firstLevel ? 0.1 + Math.floor(rand() * 9) / 10 : 0.01 + Math.floor(rand() * 99) / 100;
      // Remove cents instead of adding them above 1, so the total never exceeds maxPrice.
      if (price > 1) c -= 1;
      total += c;
      price += c;
      if (total > level.maxPrice && i === level.numberOfItem - 1) {
        price -= total - level.maxPrice;
        total = level.maxPrice;
      }
    }
    prices.push(round2(price));
    counter += price;
  }
  return { prices, total: round2(total) };
}

/** Can `pocket` make exactly `amount`? (subset sum, in cents) */
export function payable(pocket: Money[], amount: number): boolean {
  const goal = Math.round(amount * 100);
  if (goal < 0) return false;
  const reach = new Uint8Array(goal + 1);
  reach[0] = 1;
  for (const v of pocket.map((p) => Math.round(p.val * 100))) {
    for (let r = goal - v; r >= 0; r--) if (reach[r]) reach[r + v] = 1;
  }
  return reach[goal] === 1;
}

/**
 * makeStore, re-drawn when the pocket cannot pay the amount. Upstream can
 * draw such prices in money_cents (about 0.6 % of rounds), leaving the child stuck.
 */
export function makePayableStore(level: MoneyLevel, cents: boolean, back: boolean, firstLevel: boolean, rand: Rand = Math.random): Store {
  let store = makeStore(level, cents, firstLevel, rand);
  for (let i = 0; i < 100 && !payable(level.pocket, target(level, store, back)); i++) store = makeStore(level, cents, firstLevel, rand);
  return store;
}

/** What Tux pays with in back modes: largest pieces of the pocket first. */
export function tuxPayment(level: MoneyLevel): Money[] {
  const available = level.pocket.slice().sort((a, b) => b.val - a.val);
  let left = level.paid ?? 0;
  const out: Money[] = [];
  while (left > 0.001) {
    const piece = available.find((m) => m.val <= left + 0.001);
    if (!piece) break;
    out.push(piece);
    left = round2(left - piece.val);
  }
  return out;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** The amount the child must give: the price, or Tux's change in back modes. */
export function target(level: MoneyLevel, store: Store, back: boolean): number {
  return round2(back ? (level.paid ?? 0) - store.total : store.total);
}

export function sum(money: Money[]): number {
  return round2(money.reduce((a, m) => a + m.val, 0));
}

/** Currency of a locale (upstream uses the locale's currency symbol). */
const REGION_CURRENCY: Record<string, string> = {
  BR: "BRL", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", IN: "INR", JP: "JPY", CN: "CNY", TW: "TWD",
  KR: "KRW", RU: "RUB", UA: "UAH", BY: "BYN", PL: "PLN", CZ: "CZK", SK: "EUR", HU: "HUF", RO: "RON", BG: "BGN",
  SE: "SEK", NO: "NOK", DK: "DKK", IS: "ISK", CH: "CHF", TR: "TRY", IL: "ILS", IR: "IRR", SA: "SAR", EG: "EGP",
  MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", ID: "IDR", TH: "THB", VN: "VND", MY: "MYR", KE: "KES",
  TZ: "TZS", ZA: "ZAR", AZ: "AZN", GE: "GEL", MK: "MKD", AL: "ALL", BA: "BAM", RS: "RSD", HR: "EUR", TJ: "TJS",
  PK: "PKR", DZ: "DZD", NP: "NPR",
};

export function currencyFor(locale: string): { tag: string; currency: string } {
  const tag = locale.split("@")[0].replace("_", "-");
  let region: string | undefined = tag.split("-")[1];
  try {
    region ??= new Intl.Locale(tag).maximize().region;
  } catch {
    /* unknown tag */
  }
  return { tag, currency: (region && REGION_CURRENCY[region]) || "EUR" };
}

/** convertNumberToLocaleCurrencyString upstream; whole amounts without decimals unless cents mode. */
export function formatMoney(value: number, locale: string, cents: boolean): string {
  const { tag, currency } = currencyFor(locale);
  // Arabic: keep Western digits, like upstream.
  const numbering = tag.startsWith("ar") ? "-u-nu-latn" : "";
  try {
    return new Intl.NumberFormat(tag + numbering, {
      style: "currency",
      currency,
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return value.toFixed(cents ? 2 : 0);
  }
}
