import { CustomFieldType, ItemType } from "@prisma/client";

import { FeedbackForm } from "@/app/components/feedback-form";
import { SubmitButton } from "@/app/components/submit-button";

import { customFieldLabels } from "@/lib/custom-fields";

import {
  createCustomField,
  deleteCustomField,
  setCustomFieldActive,
  updateCustomField,
} from "../custom-field-actions";
import { ActiveForm, DeleteForm, SetupRow } from "./setup-row";

type Category = { id: string; name: string };

type Field = {
  appliesTo: ItemType | null;
  categoryId: string | null;
  choices: string[];
  fieldType: CustomFieldType;
  id: string;
  isActive: boolean;
  label: string;
};

function ScopeFields({
  categories,
  field,
}: {
  categories: Category[];
  field?: Pick<Field, "appliesTo" | "categoryId">;
}) {
  return (
    <>
      <label>
        <span className="text-sm font-semibold">Applies to</span>
        <select
          name="appliesTo"
          defaultValue={field?.appliesTo ?? ""}
          className="field mt-2 w-full"
        >
          <option value="">Equipment and stock</option>
          <option value="ASSET">Equipment only</option>
          <option value="SUPPLY">Stock only</option>
        </select>
      </label>
      <label>
        <span className="text-sm font-semibold">Category</span>
        <select
          name="categoryId"
          defaultValue={field?.categoryId ?? ""}
          className="field mt-2 w-full"
        >
          <option value="">Every category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function NewCustomField({ categories }: { categories: Category[] }) {
  return (
    <details className="section-disclosure">
      <summary className="accent-link">Add extra field</summary>
      <FeedbackForm
        action={createCustomField}
        createPreview={{ titleField: "label", detailFields: ["fieldType"] }}
        className="mb-5 grid gap-4 sm:grid-cols-2"
      >
        <label>
          <span className="text-sm font-semibold">Field name *</span>
          <input
            required
            name="label"
            maxLength={60}
            className="field mt-2 w-full"
            placeholder="e.g. Funding source"
          />
        </label>
        <label>
          <span className="text-sm font-semibold">Kind of answer</span>
          <select name="fieldType" defaultValue="TEXT" className="field mt-2 w-full">
            {Object.values(CustomFieldType).map((type) => (
              <option key={type} value={type}>
                {customFieldLabels[type]}
              </option>
            ))}
          </select>
        </label>
        <ScopeFields categories={categories} />
        <label className="sm:col-span-2">
          <span className="text-sm font-semibold">Answers to choose from</span>
          <textarea
            name="choices"
            rows={3}
            className="field mt-2 w-full"
            placeholder={'For "Choose from a list" only. One per line.'}
          />
        </label>
        <div className="sm:col-span-2">
          <SubmitButton pendingLabel="Adding field..." className="primary-button">
            Add field
          </SubmitButton>
        </div>
      </FeedbackForm>
    </details>
  );
}

export function CustomFieldEditor({ categories, field }: { categories: Category[]; field: Field }) {
  const category = categories.find((entry) => entry.id === field.categoryId);
  const scope = [
    field.appliesTo === "ASSET"
      ? "Equipment"
      : field.appliesTo === "SUPPLY"
        ? "Stock"
        : "All items",
    category?.name,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SetupRow
      name={field.label}
      note={customFieldLabels[field.fieldType]}
      inactive={!field.isActive && "Hidden"}
      side={<span className="muted">{scope}</span>}
    >
      <FeedbackForm
        resetOnSuccess={false}
        action={updateCustomField}
        revision={JSON.stringify(field)}
        className="grid gap-4 sm:grid-cols-2"
      >
        <input type="hidden" name="id" value={field.id} />
        <label className="sm:col-span-2">
          <span className="text-sm font-semibold">Field name *</span>
          <input
            required
            name="label"
            defaultValue={field.label}
            maxLength={60}
            className="field mt-2 w-full"
          />
        </label>
        <ScopeFields categories={categories} field={field} />
        {field.fieldType === "CHOICE" ? (
          <label className="sm:col-span-2">
            <span className="text-sm font-semibold">Answers to choose from</span>
            <textarea
              name="choices"
              rows={3}
              defaultValue={field.choices.join("\n")}
              className="field mt-2 w-full"
            />
          </label>
        ) : null}
        <div className="sm:col-span-2">
          <SubmitButton pendingLabel="Saving..." className="secondary-button">
            Save field
          </SubmitButton>
        </div>
      </FeedbackForm>
      <ActiveForm
        action={setCustomFieldActive}
        id={field.id}
        isActive={field.isActive}
        label={field.isActive ? "Hide this field" : "Show this field again"}
        note={field.isActive && "Hidden fields keep their answers."}
      />
      <DeleteForm
        action={deleteCustomField}
        id={field.id}
        label="Delete field"
        name={field.label}
      />
    </SetupRow>
  );
}
