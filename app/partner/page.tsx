import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PARTNER_COOKIE, verifyPartnerToken } from "@/lib/partner/session";
import PartnerSignOut from "@/components/partner/PartnerSignOut";

export const dynamic = "force-dynamic";

export const metadata = { title: "Partner · Centient" };

/**
 * The partner area (#245). Behind a SEP-10 session: no session, back to
 * sign-in. The campaign dashboard itself is #251.
 */
export default async function PartnerHome() {
  const token = (await cookies()).get(PARTNER_COOKIE)?.value;
  const session = token ? await verifyPartnerToken(token) : null;
  if (!session) redirect("/partner/sign-in");

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 bg-surface p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="font-headline text-2xl font-extrabold tracking-tighter text-primary">Your campaigns</h1>
        <PartnerSignOut />
      </header>
      <section className="rounded-3xl bg-surface-container-lowest p-6">
        <p className="font-body text-sm text-on-surface-variant">Signed in with</p>
        <p className="mt-1 break-all font-mono text-sm text-on-surface">{session.account}</p>
      </section>
    </main>
  );
}
