import Link from "next/link";

// header buttons on the PCs, hardware and software pages
export function PcPageActions({ canManage, location }: { canManage: boolean; location: string }) {
  return (
    <>
      <Link
        href={`/dashboard/inventory/labels?type=pc${location ? `&location=${location}` : ""}`}
        className="secondary-button"
      >
        Print PC labels
      </Link>
      {canManage ? (
        <Link
          href="/dashboard/inventory/hardware?view=pcs&update=1#update-pcs"
          className="primary-button"
        >
          Update many PCs
        </Link>
      ) : null}
    </>
  );
}
