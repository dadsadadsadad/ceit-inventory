import Link from "next/link";

import { EmptyState } from "@/app/components/empty-state";
import { PageHeader } from "@/app/components/page-header";

// keeps the sidebar so staff aren't stuck
export default function DashboardNotFound() {
  return (
    <div className="page">
      <div className="page-inner space-y-6">
        <PageHeader title="Page not found" />
        <EmptyState
          title="The link may be wrong, or the record was deleted."
          action={
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/inventory" className="primary-button">
                Search the inventory
              </Link>
              <Link href="/dashboard" className="secondary-button">
                Go to dashboard
              </Link>
            </div>
          }
        >
          Retired items stay in the inventory with the Retired status.
        </EmptyState>
      </div>
    </div>
  );
}
