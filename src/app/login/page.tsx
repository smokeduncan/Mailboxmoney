import { LoginForm } from "@/components/dashboard/LoginForm";
import "@/styles/dashboard.css";

export const metadata = {
  title: "Dashboard Login — Rankhackers.io",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    next?: string | string[];
  }>;
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function safeNextPath(value: string | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(firstValue(params.next));
  const errorCode = firstValue(params.error);

  return (
    <main className="login-page">
      <LoginForm nextPath={nextPath} errorCode={errorCode} />
    </main>
  );
}
