"use client";

import { useEffect, useRef } from "react";

const storageKey = "ceit-sign-in-name";

// a failed sign-in comes back as a redirect, so keep the name for this tab only
export function IdentifierInput({ failed }: { failed: boolean }) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = ref.current;
    if (!input) {
      return;
    }
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (failed && saved && !input.value) {
        input.value = saved;
        input.form?.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
      } else if (!failed) {
        sessionStorage.removeItem(storageKey);
      }
    } catch {}
    const remember = () => {
      try {
        sessionStorage.setItem(storageKey, input.value.trim());
      } catch {}
    };
    input.form?.addEventListener("submit", remember);
    return () => input.form?.removeEventListener("submit", remember);
  }, [failed]);

  return (
    <input
      ref={ref}
      required
      type="text"
      id="identifier"
      name="identifier"
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      maxLength={254}
      className="field mt-2 block w-full rounded-lg px-3 py-2.5 text-sm outline-none transition"
      placeholder="name@example.com or ceit.staff"
    />
  );
}
