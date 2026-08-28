import { NextRequest, NextResponse } from "next/server";
import { verifyRequestSignature, sendText, sendQuickReplies, sendTypingOn } from "@/lib/messenger";
import {
  getSession,
  startBooking,
  nextBookingStep,
  saveBooking,
  resetSession,
  BOOKING_PROMPTS,
  type BookingDraft,
} from "@/lib/session";
import { lookupTracking, extractTrackingNumber } from "@/lib/tracking";
import { generateAssistantReply } from "@/lib/ai";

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

  // Intent: booking / quote
  if (/\b(book|booking|quote|quotation|ship\b|shipment request)\b/.test(lower)) {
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
    { title: "📦 ကုန်ပစ္စည်းလိုက်ကြည့်ရန်", payload: "TRACK_SHIPMENT" },
    { title: "🚚 ဘွတ်ကင် / ဈေးနှုန်းယူရန်", payload: "START_BOOKING" },
    { title: "🧑 လူသားနှင့်ပြောရန်", payload: "TALK_TO_HUMAN" },
  ]);
}
