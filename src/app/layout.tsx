import type { Metadata } from "next";
import Link from "next/link";
import { signOutAction } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { unread } from "@/lib/messages";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hostel finder",
  description: "Find vacant hostel rooms near campus.",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const waiting = user ? await unread(user.id) : 0;
  return (
    <html lang="en">
      <body>
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-3 px-4">
            <Link href="/" className="link font-bold no-underline">
              Hostel finder
            </Link>
            <div className="flex flex-wrap items-center gap-x-4">
              {user?.role === "LANDLORD" && <Link href="/landlord" className="link">My properties</Link>}
              {user?.role === "ADMIN" && <Link href="/admin" className="link">Review</Link>}
              {user && user.role !== "ADMIN" && (
                <>
                  <Link href="/viewings" className="link">Viewings</Link>
                  <Link href="/messages" className="link">Messages{waiting > 0 && ` (${waiting})`}</Link>
                </>
              )}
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
