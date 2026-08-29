import { NextRequest, NextResponse } from "next/server";
import { verifyRequestSignature, sendText, sendQuickReplies, sendTypingOn } from "@/lib/messenger";
import {
  getSession,
  startBooking,
  nextBookingStep,
  saveBooking,
  resetSession,
  startQuote,
  nextQuoteStep,
  BOOKING_PROMPTS,
  QUOTE_PROMPTS,
  type BookingDraft,
  type QuoteDraft,
} from "@/lib/session";
import { lookupTracking, extractTrackingNumber } from "@/lib/tracking";
import { generateAssistantReply } from "@/lib/ai";
import { computeQuote, type Category } from "@/lib/pricing";

export const runtime = "nodejs";

// --- Webhook verification (GET) ---
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

// --- Incoming events (POST) ---
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyRequestSignature(rawBody, signature)) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  const payload = JSON.parse(rawBody);

  if (payload.object !== "page") {
    return new NextResponse("Not found", { status: 404 });
  }

  for (const entry of payload.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      const senderId: string | undefined = event.sender?.id;
      if (!senderId) continue;

      try {
        if (event.message?.quick_reply?.payload) {
          await handlePayload(senderId, event.message.quick_reply.payload);
        } else if (event.message?.text) {
          await handleMessage(senderId, event.message.text);
        } else if (event.postback?.payload) {
          await handlePayload(senderId, event.postback.payload);
        }
      } catch (err) {
        console.error("Error handling event:", err);
        await sendText(senderId, "တစ်ခုခုမှားယွင်းသွားပါတယ်။ နောက်တစ်ကြိမ် ထပ်ကြိုးစားပေးပါ။");
      }
    }
  }

  return new NextResponse("EVENT_RECEIVED", { status: 200 });
}

const CATEGORY_PAYLOADS: Record<string, Category> = {
  QUOTE_CAT_ORDINARY: "ordinary",
  QUOTE_CAT_ELECTRONICS: "electronics_medicine",
  QUOTE_CAT_SHOES: "shoes_toys_cosmetics",
};

async function handlePayload(psid: string, payload: string) {
  if (payload === "GET_STARTED" || payload === "MENU") {
    await sendMainMenu(psid);
    return;
  }
  if (payload === "START_BOOKING") {
    startBooking(psid);
    await sendText(psid, BOOKING_PROMPTS.origin);
    return;
  }
  if (payload === "START_QUOTE") {
    await sendCategoryOptions(psid);
    return;
  }
  if (payload in CATEGORY_PAYLOADS) {
    startQuote(psid, CATEGORY_PAYLOADS[payload]);
    await sendText(psid, QUOTE_PROMPTS.actualWeightKg);
    return;
  }
  if (payload === "TRACK_SHIPMENT") {
    await sendText(psid, "ကျေးဇူးပြု၍ သင့်ရဲ့ tracking number ကို ပို့ပေးပါ (ဥပမာ- CGO10001)။");
    return;
  }
  if (payload === "TALK_TO_HUMAN") {
    resetSession(psid);
    await sendText(
      psid,
      "ရပါတယ် — အဖွဲ့ဝင်တစ်ဦးက မကြာမီ ဆက်သွယ်ပါမယ်။ လိုအပ်တာကို ဒီမှာဆက်ပြောပြနိုင်ပါတယ်။"
    );
    return;
  }
}

async function handleMessage(psid: string, text: string) {
  await sendTypingOn(psid);
  const session = getSession(psid);
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  // Global commands, available at any time
  if (["menu", "help", "hi", "hello"].includes(lower)) {
    await sendMainMenu(psid);
    return;
  }
  if (lower === "cancel") {
    resetSession(psid);
    await sendText(psid, "ရပ်လိုက်ပါပြီ။ ဘာများကူညီပေးရမလဲသိချင်ရင် \"menu\" လို့ ပို့ပေးပါ။");
    return;
  }

  // Mid-flow: booking
  if (session.mode === "booking") {
    await continueBooking(psid, trimmed);
    return;
  }

  // Mid-flow: quote
  if (session.mode === "quote") {
    await continueQuote(psid, trimmed);
    return;
  }

  // Intent: price quote
  if (/\b(quote|quotation|price|ဈေး|ဘယ်လောက်ကျ)\b/i.test(lower)) {
    await sendCategoryOptions(psid);
    return;
  }

  // Intent: booking
  if (/\b(book|booking|ship\b|shipment request|ဘွတ်ကင်)\b/i.test(lower)) {
    startBooking(psid);
    await sendText(psid, "ကောင်းပါတယ်၊ ကုန်ပစ္စည်းပို့ဆောင်မှု ဘွတ်ကင်စလိုက်ကြရအောင်။ " + BOOKING_PROMPTS.origin);
    return;
  }

  // Intent: tracking
  const trackingNumber = extractTrackingNumber(trimmed);
  if (trackingNumber || /\btrack\b/.test(lower)) {
    if (!trackingNumber) {
      await sendText(psid, "ကျေးဇူးပြု၍ သင့်ရဲ့ tracking number ကို ပို့ပေးပါ (ဥပမာ- CGO10001)။");
      return;
    }
    const result = lookupTracking(trackingNumber);
    if (result) {
      await sendText(
        psid,
        `Tracking ${result.trackingNumber}: အခြေအနေ - ${result.status}၊ တည်နေရာ - ${result.location}။ မျှော်မှန်းရောက်ချိန် ${result.eta}။`
      );
    } else {
      await sendText(
        psid,
        `"${trackingNumber}" ဆိုတဲ့ tracking number ကို ရှာမတွေ့ပါ။ ပြန်စစ်ပေးပါ၊ (သို့) "menu" ပို့ပြီး အခြားရွေးချယ်စရာများ ကြည့်ပါ။`
      );
    }
    return;
  }

  // Fallback: AI assistant
  const reply = await generateAssistantReply(trimmed);
  await sendText(psid, reply);
}

async function continueBooking(psid: string, text: string) {
  const session = getSession(psid);
  const step = session.bookingStep;
  if (!step || !session.booking) {
    resetSession(psid);
    await sendText(psid, "အစကနေပြန်စလိုက်ကြရအောင် — ဘွတ်ကင်စရန် \"book\" လို့ ပို့ပေးပါ။");
    return;
  }

  (session.booking as BookingDraft)[step] = text;

  const next = nextBookingStep(psid);
  if (next) {
    await sendText(psid, BOOKING_PROMPTS[next]);
    return;
  }

  // Booking complete
  saveBooking(psid, session.booking);
  resetSession(psid);
  await sendText(
    psid,
    "ကျေးဇူးတင်ပါတယ်! သင့်ရဲ့ တောင်းဆိုချက်ကို ရရှိပါပြီ — ဈေးနှုန်းနဲ့ ယူသွားမည့်အချိန်ကို အတည်ပြုဖို့ အဖွဲ့ဝင်တစ်ဦးက မကြာမီ ဆက်သွယ်ပါမယ်။"
  );
}

async function sendMainMenu(psid: string) {
  await sendQuickReplies(psid, "မင်္ဂလာပါ! ဘာများကူညီပေးရမလဲ?", [
    { title: "📦 Track", payload: "TRACK_SHIPMENT" },
    { title: "💰 Get a Quote", payload: "START_QUOTE" },
    { title: "🚚 Book", payload: "START_BOOKING" },
    { title: "🧑 Talk to Human", payload: "TALK_TO_HUMAN" },
  ]);
}

async function sendCategoryOptions(psid: string) {
  await sendQuickReplies(
    psid,
    "ပစ္စည်းအမျိုးအစား ဘယ်ဟာလဲ?\n\n" +
      "① Ordinary — အဝတ်၊ စားစရာစသည်\n" +
      "② Electronics/Medicine — အီလက်ထရောနစ်/ဆေးဝါး\n" +
      "③ Shoes/Toys/Cosmetics — ဖိနပ်၊ ကစားစရာ၊ Blind box၊ အလှကုန်",
    [
      { title: "① Ordinary", payload: "QUOTE_CAT_ORDINARY" },
      { title: "② Electronics/Med", payload: "QUOTE_CAT_ELECTRONICS" },
      { title: "③ Shoes/Toys/Cosm", payload: "QUOTE_CAT_SHOES" },
    ]
  );
}

function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && cleaned !== "" ? n : null;
}

async function continueQuote(psid: string, text: string) {
  const session = getSession(psid);
  const step = session.quoteStep;
  if (!step || !session.quote) {
    resetSession(psid);
    await sendText(psid, "အစကနေပြန်စလိုက်ကြရအောင် — ဈေးနှုန်းသိရန် \"quote\" လို့ ပို့ပေးပါ။");
    return;
  }

  const quote = session.quote as QuoteDraft;

  if (step === "bulkySizeFt") {
    const skip = ["မရှိ", "no", "none", "n/a"].includes(text.trim().toLowerCase());
    if (!skip) {
      const n = parseNumber(text);
      if (n === null) {
        await sendText(
          psid,
          "ပေနံပါတ်ကို ဂဏန်းဖြင့် ပို့ပေးပါ (ဥပမာ- 1.5)၊ မကြီးရင် \"မရှိ\" လို့ ပို့ပါ။"
        );
        return;
      }
      quote.bulkySizeFt = String(n);
    }
  } else {
    const n = parseNumber(text);
    if (n === null) {
      await sendText(psid, "ဂဏန်းသက်သက် ပို့ပေးပါ။");
      return;
    }
    quote[step] = String(n);
  }

  const next = nextQuoteStep(psid);
  if (next) {
    await sendText(psid, QUOTE_PROMPTS[next]);
    return;
  }

  // All fields collected — compute the quote.
  const result = computeQuote({
    category: quote.category as Category,
    actualWeightKg: Number(quote.actualWeightKg),
    bulkySizeFt: quote.bulkySizeFt ? Number(quote.bulkySizeFt) : undefined,
    declaredValueMmk: Number(quote.declaredValueMmk),
  });

  resetSession(psid);

  if (result.status === "value_too_high") {
    await sendText(
      psid,
      `ပစ္စည်းတန်ဖိုးက ၁၀ သိန်းအထက်ဖြစ်နေလို့ (${result.declaredValueMmk.toLocaleString()} ကျပ်) ဈေးနှုန်းနှင့် ပစ္စည်းအာမခံကိစ္စများကို admin နှင့် တိုက်ရိုက်ဆွေးနွေးရပါမယ်။ အဖွဲ့ဝင်တစ်ဦးက မကြာမီ ဆက်သွယ်ပါမယ်။`
    );
    return;
  }

  if (result.status === "oversized") {
    await sendText(
      psid,
      `ပစ္စည်းအရွယ်အစားက ၂ ပေ ပတ်လည်ထက်ကြီးနေလို့ သယ်ဆောင်နိုင်မလား admin ကပဲ ဆုံးဖြတ်ပေးရပါမယ်။ အဖွဲ့ဝင်တစ်ဦးက မကြာမီ ဆက်သွယ်ပါမယ်။`
    );
    return;
  }

  const rateLine =
    result.ratePerKg !== null
      ? `(${result.chargeableKg}kg × ${result.ratePerKg}B/kg)`
      : "(1kg အောက် flat rate)";

  await sendText(
    psid,
    `ခန့်မှန်းဈေးနှုန်း: ${result.priceBaht.toLocaleString()} ဘတ် ${rateLine}\n\nဒါက ခန့်မှန်းဈေးနှုန်းပါ — ကျသင့်ငွေ အတည်ပြုပြီး ဘွတ်ကင်ဆက်လုပ်ချင်ရင် "book" လို့ ပို့ပေးပါ။`
  );
}
