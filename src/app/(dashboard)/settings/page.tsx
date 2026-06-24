import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { ProfileForm, PasswordForm, AccountForm } from "@/components/settings/SettingsForms";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const account = await store.findAccount(user.account_id);
  return (
    <div className="mx-auto max-w-2xl px-8 py-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Settings</h1>
      <div className="space-y-5">
        <ProfileForm user={{ first_name: user.first_name, last_name: user.last_name, email: user.email }} />
        <PasswordForm />
        <AccountForm account={{ name: account?.name ?? "Workspace", timezone: account?.timezone ?? "UTC" }} />
      </div>
    </div>
  );
}
