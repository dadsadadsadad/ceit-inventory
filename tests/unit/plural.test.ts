import { describe, expect, it } from "vitest";

import { plural } from "@/lib/plural";

describe("plural", () => {
  it("uses the singular only for exactly one", () => {
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(0, "day")).toBe("0 days");
    expect(plural(3, "day")).toBe("3 days");
  });

  it("takes an irregular plural and groups thousands", () => {
    expect(plural(2, "category", "categories")).toBe("2 categories");
    expect(plural(1204, "record")).toBe("1,204 records");
  });
});
