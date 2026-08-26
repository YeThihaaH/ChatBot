export const metadata = {
  title: "Privacy Policy — Cargo Messenger Bot",
};

export default function PrivacyPolicy() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-zinc-800 dark:text-zinc-200">
      <h1 className="text-2xl font-semibold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-zinc-500">Last updated: August 2026</p>

      <p className="mt-6">
        This Messenger bot ("the Bot") is operated to help customers of our cargo/freight
        business track shipments, request bookings and quotes, and get answers to general
        questions via Facebook Messenger.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Information we collect</h2>
      <p className="mt-2">
        When you message the Bot, we receive your Facebook Page-scoped user ID and the content
        of the messages you send (such as tracking numbers, shipment details, and contact
        information you choose to provide during a booking request). We do not access your
        Facebook profile, friends list, or any information beyond what Meta provides for
        Messenger bot conversations.
      </p>

      <h2 className="mt-8 text-lg font-semibold">How we use it</h2>
      <p className="mt-2">
        Information you send is used only to respond to your request — for example, looking up
        a shipment's status, recording a booking/quote request so our team can follow up, or
        generating a relevant reply to a general question.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Data sharing</h2>
      <p className="mt-2">
        We do not sell or share your information with third parties, except with service
        providers strictly necessary to operate the Bot (such as our hosting and AI-assistant
        infrastructure providers), who process it only on our behalf.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Data retention</h2>
      <p className="mt-2">
        Conversation state used to run a booking flow is temporary. Submitted booking/quote
        requests are kept only as long as needed to fulfill your request and for our business
        records.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Your choices</h2>
      <p className="mt-2">
        You can stop the conversation at any time by typing "cancel," or block/unsubscribe from
        the Page in Messenger. To request deletion of information you've sent us, contact us
        using the details below.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Contact</h2>
      <p className="mt-2">
        For privacy questions or data deletion requests, contact us at{" "}
        <a className="underline" href="mailto:yethihahtun1494@gmail.com">
          yethihahtun1494@gmail.com
        </a>
        .
      </p>
    </div>
  );
}
