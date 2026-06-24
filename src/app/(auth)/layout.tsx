import { FileSignature } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-indigo-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <FileSignature size={22} />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900">Doc-Signer</span>
        </div>
        {children}
      </div>
    </div>
  );
}
