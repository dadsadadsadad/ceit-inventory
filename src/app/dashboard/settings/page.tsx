import { PageHeader } from "@/app/components/page-header";

import { requireInventoryAccess } from "@/lib/inventory-auth";
import { mailConfigured } from "@/lib/notifications";
import { prisma } from "@/prisma";

import { AccountSettings } from "./_components/account-settings";
import { NotificationSettings } from "./_components/notification-settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · CEIT Inventory" };

export default async function SettingsPage() {
  const user = await requireInventoryAccess();
  const settings = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      notifyLater: true,
      notifyOn: true,
      summaryDay: true,
      summaryFrequency: true,
      summaryTime: true,
    },
  });

  return (
    <div className="page settings-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Settings"
          description="Your account, password and email notifications."
        />

        <AccountSettings email={user.email} username={user.username} />
        <NotificationSettings
          email={user.email}
          notifyOn={settings?.notifyOn ?? []}
          notifyLater={settings?.notifyLater ?? []}
          summaryDay={settings?.summaryDay ?? 1}
          summaryFrequency={settings?.summaryFrequency ?? "daily"}
          summaryTime={settings?.summaryTime ?? "morning"}
          mailReady={mailConfigured()}
        />
      </div>
    </div>
  );
}
