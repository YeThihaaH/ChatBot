import crypto from "node:crypto";

const GRAPH_API_VERSION = "v21.0";

export function verifyRequestSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.APP_SECRET;
  if (!appSecret || !signatureHeader) return false;

  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

type QuickReply = { title: string; payload: string };

async function callSendApi(body: Record<string, unknown>) {
  const token = process.env.PAGE_ACCESS_TOKEN;
  if (!token) throw new Error("PAGE_ACCESS_TOKEN is not set");

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/me/messages?access_token=${token}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    console.error("Messenger Send API error:", res.status, errText);
  }
}

export async function sendText(recipientId: string, text: string) {
  await callSendApi({
    recipient: { id: recipientId },
    message: { text },
  });
}

export async function sendQuickReplies(
  recipientId: string,
  text: string,
  quickReplies: QuickReply[]
) {
  await callSendApi({
    recipient: { id: recipientId },
    message: {
      text,
      quick_replies: quickReplies.map((qr) => ({
        content_type: "text",
        title: qr.title,
        payload: qr.payload,
      })),
    },
  });
}

export async function sendTypingOn(recipientId: string) {
  await callSendApi({
    recipient: { id: recipientId },
    sender_action: "typing_on",
  });
}
