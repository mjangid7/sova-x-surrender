import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bundledContent, contentKindNames, isContentKind } from "@surrender/shared/content";
import { contentStore } from "@/lib/content";
import { isFounder } from "@/lib/dashboard";
import { AdminSignIn } from "../../sign-in";
import { Editor } from "./editor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Content", robots: { index: false } };

const when = (at: string) => new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

/** One item: edit it, publish or unpublish it, and see its earlier versions. */
export default async function Item({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!isContentKind(kind)) notFound();
  if (!(await isFounder())) return <AdminSignIn error={false} />;

  if (id === "new") {
    // Start from a shipped item of this kind, so the shape is there to follow.
    const example = bundledContent().find((i) => i.kind === kind)?.data ?? {};
    return (
      <main className="wide">
        <p>
          <Link href={`/admin/${kind}`}>{contentKindNames[kind]}</Link>
        </p>
        <h1>Add one</h1>
        <Editor
          kind={kind}
          id={null}
          data={JSON.stringify(example, null, 2)}
          published={false}
          version={null}
        />
      </main>
    );
  }

  const [item, history] = await Promise.all([
    contentStore().get(kind, id),
    contentStore().history(kind, id),
  ]);
  if (!item) notFound();

  return (
    <main className="wide">
      <p>
        <Link href={`/admin/${kind}`}>{contentKindNames[kind]}</Link>
      </p>
      <h1>{id}</h1>
      <p>
        Version {item.version}, saved {when(item.updated_at)} by {item.updated_by}.
      </p>
      <Editor
        kind={kind}
        id={id}
        data={JSON.stringify(item.data, null, 2)}
        published={item.published}
        version={item.version}
      />
      {history.length > 0 && (
        <section>
          <h2>Earlier versions</h2>
          <p>To go back to one, copy its content into the editor above and save.</p>
          {history.map((h) => (
            <details key={h.version}>
              <summary>
                Version {h.version}, {h.published ? "published" : "draft"}, saved{" "}
                {when(h.updated_at)} by {h.updated_by}
              </summary>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>
                {JSON.stringify(h.data, null, 2)}
              </pre>
            </details>
          ))}
        </section>
      )}
    </main>
  );
}
