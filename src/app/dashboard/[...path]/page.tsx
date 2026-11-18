import { notFound } from "next/navigation";

// unknown staff addresses get the not-found page inside the dashboard, with the sidebar
export default function UnknownDashboardPage() {
  notFound();
}
