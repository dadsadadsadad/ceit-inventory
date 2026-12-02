"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition, type FormEvent, type ReactNode } from "react";

const typingDelayMs = 350;

// drop blanks and reset to page 1
function queryFromForm(form: HTMLFormElement) {
  const query = new URLSearchParams();
  for (const [key, value] of new FormData(form).entries()) {
    if (typeof value === "string" && value.trim() !== "" && key !== "page") {
      query.append(key, value.trim());
    }
  }
  return query.toString();
}

// sync fields back from the url on back/forward
function applyQueryToForm(form: HTMLFormElement, query: URLSearchParams) {
  for (const element of Array.from(form.elements)) {
    if (
      !(
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement
      ) ||
      !element.name ||
      element.type === "hidden" ||
      element.type === "submit" ||
      element.type === "button"
    ) {
      continue;
    }
    const values = query.getAll(element.name);
    if (element instanceof HTMLInputElement && element.type === "checkbox") {
      element.checked = values.includes(element.value);
    } else if (element instanceof HTMLInputElement && element.type === "radio") {
      element.checked = values.length ? values.includes(element.value) : element.defaultChecked;
    } else if (element instanceof HTMLSelectElement) {
      // default is the empty option, otherwise the first one
      const options = Array.from(element.options);
      const wanted = values[0] ?? "";
      element.value = options.some((option) => option.value === wanted)
        ? wanted
        : ((options.find((option) => option.value === "") ?? options[0])?.value ?? "");
    } else {
      element.value = values[0] ?? "";
    }
  }
}

// filters apply on change (text after a short pause) and live in the url
export function FilterForm({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const parameters = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastQuery = useRef<string>(parameters.toString());
  const [pending, startTransition] = useTransition();

  function apply() {
    window.clearTimeout(timer.current);
    const form = formRef.current;
    if (!form) {
      return;
    }
    const query = queryFromForm(form);
    if (query === lastQuery.current) {
      return;
    }
    lastQuery.current = query;
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  useEffect(() => {
    const current = parameters.toString();
    if (current === lastQuery.current) {
      return;
    }
    lastQuery.current = current;
    // url changed from somewhere else, drop the pending search so it doesn't undo it
    window.clearTimeout(timer.current);
    if (formRef.current) {
      applyQueryToForm(formRef.current, new URLSearchParams(current));
    }
  }, [parameters]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // the clear button only shows when one of the fields is in the url
  useEffect(() => {
    const form = formRef.current;
    const fields = Array.from(form?.elements ?? []).filter(
      (element) => !(element instanceof HTMLInputElement && element.type === "hidden"),
    );
    form?.toggleAttribute(
      "data-filtered",
      fields.some((field) => parameters.has(field.getAttribute("name") ?? "")),
    );
  }, [parameters]);

  // on phones the chips scroll sideways, keep the picked one in view
  useEffect(() => {
    const rows = Array.from(formRef.current?.querySelectorAll<HTMLElement>(".filter-chips") ?? []);
    const mark = () => {
      for (const row of rows) {
        row.toggleAttribute("data-overflow", row.scrollWidth > row.clientWidth);
      }
    };
    mark();
    for (const row of rows) {
      const picked = row.querySelector("input:checked")?.closest("label");
      if (picked && row.hasAttribute("data-overflow")) {
        row.scrollLeft +=
          picked.getBoundingClientRect().left - row.getBoundingClientRect().left - 8;
      }
    }
    window.addEventListener("resize", mark);
    return () => window.removeEventListener("resize", mark);
  }, []);

  // "/" jumps to the search box unless someone is already typing
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select, [role=dialog]"))
      ) {
        return;
      }
      const field = formRef.current?.querySelector<HTMLInputElement>('input[name="q"]');
      if (!field || field.offsetParent === null) {
        return;
      }
      event.preventDefault();
      field.focus();
      field.select();
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  function handleInput(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    // debounce text inputs only
    if (["text", "search", "number", "tel", "email"].includes(target.type)) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(apply, typingDelayMs);
    }
  }

  function handleChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLInputElement &&
        ["checkbox", "radio", "date", "datetime-local"].includes(target.type))
    ) {
      apply();
    }
  }

  return (
    <form
      ref={formRef}
      role="search"
      aria-label={label}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      className={className}
      onInput={handleInput}
      onChange={handleChange}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      {children}
    </form>
  );
}

export function ClearFiltersButton({
  children = "Clear",
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={(event) => {
        const form = event.currentTarget.form;
        if (!form) {
          return;
        }
        for (const element of Array.from(form.elements)) {
          if (element instanceof HTMLInputElement) {
            if (
              element.type === "hidden" ||
              element.type === "button" ||
              element.type === "submit"
            ) {
              continue;
            }
            if (element.type === "checkbox" || element.type === "radio") {
              element.checked = element.type === "radio" && element.value === "";
            } else {
              element.value = "";
            }
          } else if (
            element instanceof HTMLSelectElement ||
            element instanceof HTMLTextAreaElement
          ) {
            element.value = "";
          }
        }
        form.requestSubmit();
      }}
    >
      {children}
    </button>
  );
}
