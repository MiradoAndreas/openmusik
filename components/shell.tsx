"use client";
import {
  OrganizationSwitcher,
  OrganizationList,
  UserButton,
  useAuth,
} from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
export function Navigation() {
  const path = usePathname();
  const { orgId, isSignedIn } = useAuth();
  const [account, setAccount] = useState<{
    org: string;
    credits: number | null;
  }>();
  useEffect(() => {
    if (!orgId) return;
    const controller = new AbortController();
    function refresh() {
      fetch("/api/credits", { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((a) => setAccount(a))
        .catch(() => {});
    }
    refresh();
    window.addEventListener("songs-changed", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("songs-changed", refresh);
    };
  }, [orgId, path]);
  return (
    <>
      <nav className="flex flex-wrap items-center gap-5 px-[4%] py-5 border-b border-white/10">
        <strong className="text-xl">OpenMusik</strong>
        <Link href="/">Create</Link>
        <Link href="/library">Library</Link>
        <Link href="/billing">Billing</Link>
        <span className="ml-auto">
          {orgId &&
            account?.org === orgId &&
            (account.credits === null ? "Free" : account.credits + " credits")}
        </span>
        {isSignedIn ? (
          <>
            <OrganizationSwitcher hidePersonal />
            <UserButton />
          </>
        ) : (
          <Link href="/sign-in">Sign in</Link>
        )}
      </nav>
      {isSignedIn && !orgId && (
        <div className="grid justify-center p-6">
          <OrganizationList
            hidePersonal
            afterSelectOrganizationUrl="/"
            afterCreateOrganizationUrl="/"
          />
        </div>
      )}
    </>
  );
}
