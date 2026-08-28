// Cargo pricing rules (Thailand -> Myanmar courier style pricing).
// Rates are in Thai Baht (B) per kg. Declared value threshold is in Myanmar Kyat (MMK).

export type Category = "ordinary" | "electronics_medicine" | "shoes_toys_cosmetics";

export const CATEGORY_LABELS: Record<Category, string> = {
  ordinary: "ရိုးရိုးကုန် (အဝတ်၊ စားစရာစသည်)",
  electronics_medicine: "အီလက်ထရောနစ်ပစ္စည်း/ဆေးဝါး",
  shoes_toys_cosmetics: "ဖိနပ်၊ ကစားစရာ၊ Blind box၊ အလှကုန်",
};

const CATEGORY_RATE_PER_KG: Record<Category, number> = {
  ordinary: 130,
  electronics_medicine: 180,
  shoes_toys_cosmetics: 150,
};

const UNDER_1KG_FLAT_RATE = 200; // flat Baht charge when chargeable weight < 1kg
const MIN_CHARGEABLE_KG = 3; // minimum billed weight for shipments >= 1kg
const MAX_DECLARED_VALUE_MMK = 1_000_000; // above this, admin must be contacted directly
const MAX_BULKY_SIZE_FT = 2; // above this, admin decides whether it can be shipped at all

// Volumetric weight lookup for bulky (ကုန်ပွ) items, keyed by cube size in feet.
const SIZE_TO_VOLUMETRIC_KG: { maxFt: number; kg: number }[] = [
  { maxFt: 1, kg: 10 },
  { maxFt: 1.5, kg: 15 },
  { maxFt: 2, kg: 20 },
];

export type QuoteInput = {
  category: Category;
  actualWeightKg: number;
  bulkySizeFt?: number; // omit if the item isn't bulky/oversized
  declaredValueMmk: number;
};

export type QuoteResult =
  | {
      status: "priced";
      chargeableKg: number;
      ratePerKg: number | null; // null when the flat under-1kg rate applied
      priceBaht: number;
    }
  | { status: "value_too_high"; declaredValueMmk: number }
  | { status: "oversized"; bulkySizeFt: number };

function volumetricKgForSize(sizeFt: number): number | null {
  for (const { maxFt, kg } of SIZE_TO_VOLUMETRIC_KG) {
    if (sizeFt <= maxFt) return kg;
  }
  return null; // larger than the biggest bracket -> oversized, needs admin
}

export function computeQuote(input: QuoteInput): QuoteResult {
  if (input.declaredValueMmk > MAX_DECLARED_VALUE_MMK) {
    return { status: "value_too_high", declaredValueMmk: input.declaredValueMmk };
  }

  if (input.bulkySizeFt !== undefined && input.bulkySizeFt > MAX_BULKY_SIZE_FT) {
    return { status: "oversized", bulkySizeFt: input.bulkySizeFt };
  }

  const volumetricKg =
    input.bulkySizeFt !== undefined ? volumetricKgForSize(input.bulkySizeFt) : null;

  if (input.bulkySizeFt !== undefined && volumetricKg === null) {
    return { status: "oversized", bulkySizeFt: input.bulkySizeFt };
  }

  const rawChargeableKg = Math.max(input.actualWeightKg, volumetricKg ?? 0);

  if (rawChargeableKg < 1) {
    return {
      status: "priced",
      chargeableKg: rawChargeableKg,
      ratePerKg: null,
      priceBaht: UNDER_1KG_FLAT_RATE,
    };
  }

  const chargeableKg = Math.max(rawChargeableKg, MIN_CHARGEABLE_KG);
  const ratePerKg = CATEGORY_RATE_PER_KG[input.category];
  const priceBaht = chargeableKg * ratePerKg;

  return { status: "priced", chargeableKg, ratePerKg, priceBaht };
}
