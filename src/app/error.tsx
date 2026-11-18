"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ApplicationError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("CEIT Inventory route error", error);
  }, [error]);

  return (
    <main className="page system-page grid min-h-screen place-items-center">
      <section className="card w-full max-w-lg rounded-lg p-7 text-center">
        <h1 className="title text-3xl">This page didn&apos;t load</h1>
        <p className="muted mt-3 text-sm leading-6">
          Try again. If it keeps happening, go back to the dashboard and check whether your change
          was saved.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={retry} className="primary-button">
            Try again
          </button>
          <Link href="/dashboard" className="secondary-button">
            Go to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
