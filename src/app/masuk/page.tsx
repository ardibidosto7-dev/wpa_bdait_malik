import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Masuk staf" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, user] = await Promise.all([searchParams, getSessionUser()]);

  if (user) redirect(user.role === "admin" ? "/admin" : "/kasir");

  return (
    <div className="mx-auto px-4 pt-6 md:max-w-md md:pt-12">
      <div className="rounded-3xl bg-ink px-5 py-6 text-cream">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">Area staf</p>
        <h1 className="mt-1.5 text-[24px] font-bold leading-tight">Masuk kasir &amp; admin</h1>
        <p className="mt-1.5 text-[12px] leading-relaxed text-cream/70">
          Gunakan username dan PIN yang diberikan pemilik. Jangan bagikan PIN ke pelanggan.
        </p>
      </div>

      <LoginForm next={next} />
    </div>
  );
}
