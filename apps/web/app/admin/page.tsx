import type { Metadata } from "next";
import Link from "next/link";
import { bundledContent, contentKindNames, contentKinds } from "@surrender/shared/content";
import { contentStore } from "@/lib/content";
import { isFounder } from "@/lib/dashboard";
import { importBundled } from "./actions";
import { AdminSignIn } from "./sign-in";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Content", robots: { index: false } };

/** The content admin page: what's in the database, and the one-time import. */
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; imported?: string }>;
}) {
  const { error, imported } = await searchParams;
  if (!(await isFounder())) return <AdminSignIn error={error ?? false} />;

  const counts = new Map((await contentStore().counts()).map((c) => [c.kind, c]));
  const shipped = new Map<string, number>();
  for (const item of bundledContent()) shipped.set(item.kind, (shipped.get(item.kind) ?? 0) + 1);

  return (
    <main className="wide">
      <h1>Content</h1>
      <p>
        Changes reach the app within six hours of saving, with no app release. Unpublishing an item
        removes it from the app.
      </p>
      {imported !== undefined && (
        <p role="status">
          Added {imported} item{imported === "1" ? "" : "s"} from the app.
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Kind</th>
            <th>In the database</th>
            <th>Published</th>
            <th>Shipped in the app</th>
          </tr>
        </thead>
        <tbody>
          {contentKinds.map((kind) => (
            <tr key={kind}>
              <td>
                <Link href={`/admin/${kind}`}>{contentKindNames[kind]}</Link>
              </td>
              <td>{counts.get(kind)?.total ?? 0}</td>
              <td>{counts.get(kind)?.published ?? 0}</td>
              <td>{shipped.get(kind) ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={importBundled}>
        <p>
          Import adds everything the app ships with that isn&apos;t in the database yet, as
          published. It never changes an item that is already there, so it is safe to run again.
        </p>
        <button className="button" type="submit">
          Import from the app
        </button>
      </form>
    </main>
  );
}
