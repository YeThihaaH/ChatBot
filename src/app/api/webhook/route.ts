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
        await sendText(senderId, "Sorry, something went wrong on our end. Please try again.");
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
    await sendText(psid, "Sure — please send me your tracking number (e.g. CGO10001).");
    return;
  }
  if (payload === "TALK_TO_HUMAN") {
    resetSession(psid);
    await sendText(
      psid,
      "No problem — a team member will reach out to you here shortly. In the meantime, feel free to describe what you need."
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
    await sendText(psid, "Okay, cancelled. Type \"menu\" any time to see what I can help with.");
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
    await sendText(psid, "Great, let's get your shipment booked. " + BOOKING_PROMPTS.origin);
    return;
  }

  // Intent: tracking
  const trackingNumber = extractTrackingNumber(trimmed);
  if (trackingNumber || /\btrack\b/.test(lower)) {
    if (!trackingNumber) {
      await sendText(psid, "Sure — please send me your tracking number (e.g. CGO10001).");
      return;
    }
    const result = lookupTracking(trackingNumber);
    if (result) {
      await sendText(
        psid,
        `Tracking ${result.trackingNumber}: ${result.status} at ${result.location}. ETA ${result.eta}.`
      );
    } else {
      await sendText(
        psid,
        `I couldn't find a shipment with tracking number "${trackingNumber}". Please double-check the number, or type "menu" for other options.`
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
    await sendText(psid, "Let's start over — type \"book\" to begin a booking.");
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
    "Thanks! Here's a summary of your request — our team will review it and contact you shortly to confirm pricing and pickup time."
  );
}

async function sendMainMenu(psid: string) {
  await sendQuickReplies(psid, "Hi! How can I help you today?", [
    { title: "📦 Track a shipment", payload: "TRACK_SHIPMENT" },
    { title: "🚚 Book / get a quote", payload: "START_BOOKING" },
    { title: "🧑 Talk to a person", payload: "TALK_TO_HUMAN" },
  ]);
}
