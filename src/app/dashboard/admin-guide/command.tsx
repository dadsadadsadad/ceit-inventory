"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

// a command to run in a terminal, with a copy button
export function Command({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard can be blocked, the command can still be selected by hand
    }
  }

  return (
    <div className="guide-command">
      <pre>
        <code>{children}</code>
      </pre>
      <button type="button" onClick={copy} className="guide-copy" aria-label={`Copy ${children}`}>
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
