// In-memory conversation state, keyed by Messenger PSID.
// NOTE: this resets on every deploy/cold start. Swap for a real store
// (Vercel Marketplace Postgres/Redis) once the flow is validated.

import type { Category } from "./pricing";

export type BookingDraft = {
  origin?: string;
  destination?: string;
  cargoType?: string;
  weightKg?: string;
  contactName?: string;
  contactPhone?: string;
};

export type QuoteDraft = {
  category?: Category;
  actualWeightKg?: string;
  bulkySizeFt?: string;
  declaredValueMmk?: string;
};

type QuoteStepField = "actualWeightKg" | "bulkySizeFt" | "declaredValueMmk";

export type SessionState = {
  mode: "idle" | "booking" | "quote";
  bookingStep?: keyof BookingDraft;
  booking?: BookingDraft;
  quoteStep?: QuoteStepField;
  quote?: QuoteDraft;
};

const sessions = new Map<string, SessionState>();

const BOOKING_STEPS: (keyof BookingDraft)[] = [
  "origin",
  "destination",
  "cargoType",
  "weightKg",
  "contactName",
  "contactPhone",
];

const QUOTE_STEPS: QuoteStepField[] = ["actualWeightKg", "bulkySizeFt", "declaredValueMmk"];

export function getSession(psid: string): SessionState {
  let s = sessions.get(psid);
  if (!s) {
    s = { mode: "idle" };
    sessions.set(psid, s);
  }
  return s;
}

export function resetSession(psid: string) {
  sessions.set(psid, { mode: "idle" });
}

export function startBooking(psid: string): SessionState {
  const s: SessionState = { mode: "booking", bookingStep: BOOKING_STEPS[0], booking: {} };
  sessions.set(psid, s);
  return s;
}

export function nextBookingStep(psid: string): keyof BookingDraft | null {
  const s = getSession(psid);
  const idx = s.bookingStep ? BOOKING_STEPS.indexOf(s.bookingStep) : -1;
  const next = BOOKING_STEPS[idx + 1];
  s.bookingStep = next;
  return next ?? null;
}

export const BOOKING_PROMPTS: Record<keyof BookingDraft, string> = {
  origin: "ကုန်ပစ္စည်းယူရမည့်နေရာ (မြို့/ဆိပ်ကမ်း) ကို ပြောပြပါ။",
  destination: "ပို့ဆောင်ရမည့် ဦးတည်ရာနေရာ (မြို့/ဆိပ်ကမ်း) ကို ပြောပြပါ။",
  cargoType: "ဘယ်လိုကုန်ပစ္စည်းအမျိုးအစားလဲ (ဥပမာ- အထွေထွေကုန်ပစ္စည်း၊ ကွန်တိန်နာ၊ ပျက်စီးလွယ်ကုန်ပစ္စည်း)?",
  weightKg: "အလေးချိန် ဘယ်လောက်ရှိလဲ (kg)?",
  contactName: "ဘွတ်ကင်အတွက် သုံးမည့် အမည်ကို ပြောပြပါ။",
  contactPhone: "နောက်ဆုံးအနေနဲ့ ဆက်သွယ်ရန် ဖုန်းနံပါတ်ကို ပေးပါ။",
};

const bookings: (BookingDraft & { psid: string; createdAt: string })[] = [];

export function saveBooking(psid: string, booking: BookingDraft) {
  bookings.push({ ...booking, psid, createdAt: new Date().toISOString() });
  console.log("New cargo booking request:", bookings[bookings.length - 1]);
}

export function startQuote(psid: string, category: Category): SessionState {
  const s: SessionState = {
    mode: "quote",
    quoteStep: QUOTE_STEPS[0],
    quote: { category },
  };
  sessions.set(psid, s);
  return s;
}

export function nextQuoteStep(psid: string): QuoteStepField | null {
  const s = getSession(psid);
  const idx = s.quoteStep ? QUOTE_STEPS.indexOf(s.quoteStep) : -1;
  const next = QUOTE_STEPS[idx + 1];
  s.quoteStep = next;
  return next ?? null;
}

export const QUOTE_PROMPTS: Record<QuoteStepField, string> = {
  actualWeightKg: "ပစ္စည်းရဲ့ အလေးချိန် ဘယ်လောက်ရှိလဲ (kg)? ဂဏန်းသက်သက် ပို့ပေးပါ (ဥပမာ- 2.5)။",
  bulkySizeFt: "ပစ္စည်းက အကျယ်အဝန်းကြီးလား (ဥပမာ- ဘီး၊ အိတ်ကြီး)? ဒီလိုဆိုရင် တစ်ဖက် အလျား (ပေ) ကို ပို့ပေးပါ (ဥပမာ- 1 / 1.5 / 2)။ မကြီးရင် \"မရှိ\" လို့ ပို့ပါ။",
  declaredValueMmk: "ပစ္စည်းရဲ့ တန်ဖိုး ဘယ်လောက်ရှိလဲ (ကျပ်ဖြင့်)? ဂဏန်းသက်သက် ပို့ပေးပါ (ဥပမာ- 150000)။",
};
