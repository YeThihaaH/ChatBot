export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 font-sans dark:bg-black">
      <main className="max-w-xl text-center">
        <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
          Cargo Messenger Bot
        </h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          This app hosts a Facebook Messenger webhook for shipment tracking, booking, and an AI
          assistant.
        </p>
        <p className="mt-4 font-mono text-sm text-zinc-500 dark:text-zinc-500">
          Webhook endpoint: <code>/api/webhook</code>
        </p>
        <p className="mt-6 text-sm text-zinc-500">
          See <code>README.md</code> for setup instructions.
        </p>
      </main>
    </div>
  );
}
