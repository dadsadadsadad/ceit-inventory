import { FeedbackForm } from "@/app/components/feedback-form";
import { OptimisticText } from "@/app/components/optimistic-state";
import { SubmitButton } from "@/app/components/submit-button";

import { plural } from "@/lib/plural";

import {
  createCategory,
  createLocation,
  deleteCategory,
  deleteLocation,
  setCategoryActive,
  setLocationActive,
  updateCategory,
  updateLocation,
} from "../actions";
import { ActiveForm, DeleteForm, SetupRow } from "./setup-row";
import { TagCodeInput } from "./tag-code-input";

type Kind = "category" | "room";
type Codes = { otherCode: string; usedCodes: string[] };

type SetupRecord = {
  _count: { items: number };
  assetTagCode: string | null;
  description: string | null;
  id: string;
  isActive: boolean;
  name: string;
  roomNumber?: string | null;
};

const kinds = {
  category: {
    create: createCategory,
    entity: "category",
    kept: "Items keep this category.",
    placeholder: "Desktop computers",
    remove: deleteCategory,
    setActive: setCategoryActive,
    title: "Category",
    update: updateCategory,
  },
  room: {
    create: createLocation,
    entity: "location",
    kept: "Items stay assigned here.",
    placeholder: "Computer Laboratory 1",
    remove: deleteLocation,
    setActive: setLocationActive,
    title: "Room",
    update: updateLocation,
  },
};

function RecordFields({
  kind,
  otherCode,
  record,
  usedCodes,
}: Codes & { kind: Kind; record?: SetupRecord }) {
  const { placeholder, title } = kinds[kind];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label>
        <span className="text-sm font-semibold">{title} name *</span>
        <input
          required
          name="name"
          defaultValue={record?.name}
          maxLength={255}
          className="field mt-2 w-full"
          placeholder={placeholder}
        />
      </label>
      {kind === "room" ? (
        <label>
          <span className="text-sm font-semibold">Room number</span>
          <input
            name="roomNumber"
            defaultValue={record?.roomNumber ?? ""}
            maxLength={100}
            className="field mt-2 w-full"
            placeholder="CEIT-201"
          />
        </label>
      ) : null}
      <TagCodeInput
        kind={kind}
        required={Boolean(record)}
        defaultValue={record?.assetTagCode ?? ""}
        usedCodes={usedCodes}
        otherCode={otherCode}
      />
      <label className={kind === "room" ? undefined : "sm:col-span-2"}>
        <span className="text-sm font-semibold">Description</span>
        <input
          name="description"
          defaultValue={record?.description ?? ""}
          maxLength={2_000}
          className="field mt-2 w-full"
        />
      </label>
    </div>
  );
}

export function NewRecord({ kind, ...codes }: Codes & { kind: Kind }) {
  const { create, title } = kinds[kind];
  const label = `Add ${title.toLowerCase()}`;
  return (
    <details className="section-disclosure">
      <summary className="accent-link">{label}</summary>
      <FeedbackForm
        action={create}
        createPreview={{ titleField: "name", detailFields: ["assetTagCode", "description"] }}
        className="mb-5 space-y-4"
      >
        <RecordFields kind={kind} {...codes} />
        <SubmitButton pendingLabel="Adding..." className="primary-button">
          {label}
        </SubmitButton>
      </FeedbackForm>
    </details>
  );
}

export function RecordEditor({
  kind,
  record,
  ...codes
}: Codes & { kind: Kind; record: SetupRecord }) {
  const { entity, kept, remove, setActive, title, update } = kinds[kind];
  const label = title.toLowerCase();
  const items = record._count.items;
  return (
    <SetupRow
      name={
        <OptimisticText entity={`${entity}:${record.id}`} field="name">
          {record.name}
        </OptimisticText>
      }
      note={kind === "room" ? record.roomNumber : record.description}
      inactive={!record.isActive && "Inactive"}
      side={
        <>
          <span className="tag-code-chip asset-code">
            <span className="sr-only">Tag code </span>
            {record.assetTagCode ?? "No code"}
          </span>
          <span className="setup-count muted">{plural(items, "record")}</span>
        </>
      }
    >
      <FeedbackForm
        resetOnSuccess={false}
        action={update}
        optimistic={{ entity: `${entity}:${record.id}`, fields: { name: "name" } }}
        revision={JSON.stringify(record)}
        className="space-y-4"
      >
        <input type="hidden" name="id" value={record.id} />
        <RecordFields kind={kind} record={record} {...codes} />
        <SubmitButton pendingLabel="Saving..." className="secondary-button">
          Save {label}
        </SubmitButton>
      </FeedbackForm>
      <ActiveForm
        action={setActive}
        id={record.id}
        isActive={record.isActive}
        label={`${record.isActive ? "Deactivate" : "Reactivate"} ${label}`}
        note={record.isActive && items > 0 && kept}
      />
      <DeleteForm
        action={remove}
        id={record.id}
        label={`Delete ${label}`}
        name={record.name}
        blocked={
          items > 0 &&
          `This ${label} has ${plural(items, "linked inventory record")} so it can't be deleted.`
        }
      />
    </SetupRow>
  );
}
