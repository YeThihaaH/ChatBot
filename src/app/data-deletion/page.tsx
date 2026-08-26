export const metadata = {
  title: "Data Deletion — Cargo Messenger Bot",
};

export default function DataDeletion() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-zinc-800 dark:text-zinc-200">
      <h1 className="text-2xl font-semibold">Data Deletion Instructions</h1>

      <p className="mt-6">
        If you've messaged our Messenger bot and would like any data associated with your
        conversation deleted, you can:
      </p>

      <ul className="mt-4 list-disc space-y-2 pl-5">
        <li>
          Email{" "}
          <a className="underline" href="mailto:yethihahtun1494@gmail.com">
            yethihahtun1494@gmail.com
          </a>{" "}
          with your name and the Facebook Page you messaged, requesting deletion.
        </li>
        <li>Unsubscribe/block the Page in Messenger to stop further contact at any time.</li>
      </ul>

      <p className="mt-6">
        We will delete any stored booking/quote request and conversation data tied to your
        request within 30 days.
      </p>
    </div>
  );
}
