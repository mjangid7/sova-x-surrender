import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { contentKindNames, isContentKind } from "@surrender/shared/content";
import { contentStore } from "@/lib/content";
import { isFounder } from "@/lib/dashboard";
import { AdminSignIn } from "../sign-in";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Content", robots: { index: false } };

/** Every item of one kind, with a search box. */
export default async function KindList({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  if (!(await isFounder())) return <AdminSignIn error={false} />;
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const rows = (await contentStore().list(kind)).filter(
    (r) => !q || r.id.includes(q) || r.label.toLowerCase().includes(q),
  );

  return (
    <main className="wide">
      <p>
        <Link href="/admin">Content</Link>
      </p>
      <h1>{contentKindNames[kind]}</h1>
      <form method="get" className="actions">
        <label className="field">
          <span>Search</span>
          <input type="search" name="q" defaultValue={q} />
        </label>
        <Link className="button-quiet" href={`/admin/${kind}/new`}>
          Add one
        </Link>
      </form>
      <table>
        <thead>
          <tr>
            <th>Id</th>
            <th>Title</th>
            <th>State</th>
            <th>Version</th>
            <th>Saved</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/admin/${kind}/${r.id}`}>{r.id}</Link>
              </td>
              <td>{r.label}</td>
              <td>{r.published ? "Published" : "Draft"}</td>
              <td>{r.version}</td>
              <td>
                {new Date(r.updated_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p>Nothing here yet.</p>}
    </main>
  );
}
