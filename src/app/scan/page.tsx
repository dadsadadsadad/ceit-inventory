import type { Metadata } from "next";

import { PageHeader } from "@/app/components/page-header";

import { requireInventoryAccess } from "@/lib/inventory-auth";
import { inventoryLabelAppOrigin } from "@/lib/inventory-label-url";

import { QrScanner } from "./qr-scanner";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scan a QR code · CEIT Inventory" };

export default async function ScanPage() {
  await requireInventoryAccess();
  const trustedQrOrigin = inventoryLabelAppOrigin(
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  );

  return (
    <main className="page scan-page">
      <div className="page-narrow space-y-6">
        <PageHeader
          back={{ href: "/dashboard", label: "Dashboard" }}
          title="Scan a QR code"
          description="Point the camera at an item's QR label to open its record."
        />
        <QrScanner trustedQrOrigin={trustedQrOrigin} />
      </div>
    </main>
  );
}
