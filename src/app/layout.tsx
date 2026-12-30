import type { Metadata } from "next";
import Link from "next/link";
import { signOutAction } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hostel finder",
  description: "Find vacant hostel rooms near campus.",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en">
      <body>
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4">
            <Link href="/" className="link font-bold no-underline">
              Hostel finder
            </Link>
            <div className="flex items-center gap-4">
              {user?.role === "LANDLORD" && <Link href="/landlord" className="link">My properties</Link>}
              {user?.role === "ADMIN" && <Link href="/admin" className="link">Review</Link>}
              {user && <Link href="/account" className="link">Account</Link>}
              {user ? (
                <form action={signOutAction}>
                  <button className="link">Sign out</button>
                </form>
              ) : (
                <Link href="/login" className="link">Sign in</Link>
              )}
            </div>
          </nav>
        </header>
        <main className="stack mx-auto max-w-2xl px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
