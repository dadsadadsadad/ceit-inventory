import type { ReactNode } from "react";

import { FeedbackForm } from "@/app/components/feedback-form";
import { SubmitButton } from "@/app/components/submit-button";

type Action = (formData: FormData) => Promise<unknown>;

// a room, category or extra field that folds out for editing
export function SetupRow({
  children,
  inactive,
  name,
  note,
  side,
}: {
  children: ReactNode;
  inactive?: string | false;
  name: ReactNode;
  note?: string | null;
  side: ReactNode;
}) {
  return (
    <details className="section-disclosure setup-row">
      <summary className="flex">
        <span>
          <strong>{name}</strong>
          {note ? <span className="muted"> · {note}</span> : null}
        </span>
        {inactive ? <span className="status-pill status-pill-retired">{inactive}</span> : null}
        {side}
      </summary>
      {children}
    </details>
  );
}

export function ActiveForm({
  action,
  id,
  isActive,
  label,
  note,
}: {
  action: Action;
  id: string;
  isActive: boolean;
  label: string;
  note?: string | false;
}) {
  return (
    <FeedbackForm action={action} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="isActive" value={String(!isActive)} />
      <SubmitButton pendingLabel="Saving..." className="accent-link text-sm font-semibold">
        {label}
      </SubmitButton>
      {note ? <span className="muted text-sm">{note}</span> : null}
    </FeedbackForm>
  );
}

// blocked says why it can't be deleted yet
export function DeleteForm({
  action,
  blocked,
  id,
  label,
  name,
}: {
  action: Action;
  blocked?: string | false;
  id: string;
  label: string;
  name: string;
}) {
  if (blocked) {
    return <p className="divider muted mt-4 border-t pt-4 text-sm">{blocked}</p>;
  }
  return (
    <FeedbackForm action={action} className="divider mt-4 border-t pt-4">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1">
          <span className="text-sm font-semibold">Type DELETE to confirm</span>
          <input
            required
            name="confirmation"
            maxLength={16}
            className="field mt-2 w-full py-2"
            placeholder="DELETE"
            aria-label={`Type DELETE to remove ${name}`}
          />
        </label>
        <SubmitButton pendingLabel="Deleting..." className="danger-button py-2">
          {label}
        </SubmitButton>
      </div>
    </FeedbackForm>
  );
}
