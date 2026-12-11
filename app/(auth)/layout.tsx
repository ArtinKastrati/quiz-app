import { Brand } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Brand href="/login" />
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
