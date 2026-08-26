import { generateText } from "ai";

const SYSTEM_PROMPT = `You are the Messenger support assistant for a cargo/freight shipping business.
You help customers with general questions about services, routes, pricing ranges, packaging
requirements, and business hours. Keep answers short (2-4 sentences), friendly, and in plain text
suitable for a chat bubble (no markdown).

If the customer wants to track a shipment, tell them to send their tracking number directly.
If the customer wants a quote or to book a shipment, tell them to type "book" to start the booking flow.
If you don't know something specific to this business (exact prices, exact routes), say a team
member will follow up, rather than making it up.`;

export async function generateAssistantReply(userMessage: string): Promise<string> {
  try {
    const { text } = await generateText({
      model: "anthropic/claude-sonnet-5",
      system: SYSTEM_PROMPT,
      prompt: userMessage,
    });
    return text.trim();
  } catch (err) {
    console.error("AI assistant error:", err);
    return "Sorry, I'm having trouble answering that right now. A team member will follow up with you shortly.";
  }
}
