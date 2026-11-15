import Link from "next/link";
import { t } from "@/lib/i18n";

export default async function NotFound() {
  const m = await t();
  return (
    <main>
      <p className="wordmark">{m.brand}</p>
      <h1>{m.common.notFound}</h1>
      <Link className="button" href="/">
        {m.common.home}
      </Link>
    </main>
  );
}
