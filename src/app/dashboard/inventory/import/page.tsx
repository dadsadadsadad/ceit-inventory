import { PageHeader } from "@/app/components/page-header";

import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";

import { ImportForm } from "./import-form";

export const metadata = { title: "Import inventory · CEIT Inventory" };

// big files take a while
export const maxDuration = 60;

export default async function ImportInventoryPage() {
  await requireInventoryManagementPageAccess();

  return (
    <div className="page import-page">
      <div className="page-narrow space-y-6">
        <PageHeader
          back={{ href: "/dashboard/inventory", label: "Inventory" }}
          title="Import inventory"
          description="Add items from a CSV or Excel file."
        />

        <ImportForm />
      </div>
    </div>
  );
}
