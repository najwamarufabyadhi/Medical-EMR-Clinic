import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      redirectTo={params.redirectTo ?? "/dashboard"}
      urlError={params.error ?? null}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Suspense
        fallback={
          <div className="text-sm text-ink-secondary">Memuat halaman login...</div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
