import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/prisma", () => ({ prisma: {} }));

import {
  borrowRequestWhere,
  pageLink,
  reportHref,
} from "@/app/dashboard/borrowing/borrowing-query";
import { inventoryWhere } from "@/lib/record-search";
import { itemTypeLabel } from "@/lib/labels";

describe("list filters", () => {
  it("limits ready to lend to equipment that can go out now", () => {
    expect(inventoryWhere({ available: "1" })).toEqual({
      AND: [
        {
          itemType: "ASSET",
          status: { in: ["OK", "WORKING"] },
          category: { isActive: true },
          location: { isActive: true },
        },
      ],
    });
    expect(inventoryWhere({ available: "yes" })).toEqual({});
  });

  it("counts return requests as on loan", () => {
    expect(borrowRequestWhere({ status: "ON_LOAN" })).toEqual({
      status: { in: ["BORROWED", "RETURN_REQUESTED"] },
    });
    expect(pageLink({ status: "ON_LOAN" }, 2)).toBe("/dashboard/borrowing?status=ON_LOAN&page=2");
    expect(reportHref({ status: "ON_LOAN" })).toContain("borrowingState=currently-borrowed");
  });

  it("names item types the way the forms do", () => {
    expect(itemTypeLabel("ASSET")).toBe("Equipment");
    expect(itemTypeLabel("SUPPLY")).toBe("Stock");
  });
});
