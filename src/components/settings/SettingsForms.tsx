"use client";
import { useActionState } from "react";
import { Card, Button, Input, Label } from "@/components/ui";
import { updateProfile, changePassword, updateAccount, type FormState } from "@/lib/actions/settings";

function Msg({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p className="text-sm text-danger">{state.error}</p>;
  if (state.success) return <p className="text-sm text-success">{state.success}</p>;
  return null;
}

export function ProfileForm({ user }: { user: { first_name?: string; last_name?: string; email: string } }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Profile</h2>
      <form action={action} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="first_name">First name</Label><Input id="first_name" name="first_name" defaultValue={user.first_name} required /></div>
          <div><Label htmlFor="last_name">Last name</Label><Input id="last_name" name="last_name" defaultValue={user.last_name} /></div>
        </div>
        <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" defaultValue={user.email} required /></div>
        <Msg state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button>
      </form>
    </Card>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Password</h2>
      <form action={action} className="space-y-4">
        <div><Label htmlFor="current_password">Current password</Label><Input id="current_password" name="current_password" type="password" required /></div>
        <div><Label htmlFor="new_password">New password</Label><Input id="new_password" name="new_password" type="password" required /></div>
        <Msg state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Change password"}</Button>
      </form>
    </Card>
  );
}

export function AccountForm({ account }: { account: { name: string; timezone: string } }) {
  const [state, action, pending] = useActionState(updateAccount, undefined);
  const zones = ["UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"];
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Workspace</h2>
      <form action={action} className="space-y-4">
        <div><Label htmlFor="name">Workspace name</Label><Input id="name" name="name" defaultValue={account.name} required /></div>
        <div>
          <Label htmlFor="timezone">Timezone</Label>
          <select id="timezone" name="timezone" defaultValue={account.timezone}
            className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm">
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </div>
        <Msg state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save workspace"}</Button>
      </form>
    </Card>
  );
}
