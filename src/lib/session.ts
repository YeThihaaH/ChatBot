// In-memory conversation state, keyed by Messenger PSID.
// NOTE: this resets on every deploy/cold start. Swap for a real store
// (Vercel Marketplace Postgres/Redis) once the flow is validated.

export type BookingDraft = {
  origin?: string;
  destination?: string;
  cargoType?: string;
  weightKg?: string;
  contactName?: string;
  contactPhone?: string;
};

export type SessionState = {
  mode: "idle" | "booking" | "tracking";
  bookingStep?: keyof BookingDraft;
  booking?: BookingDraft;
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
