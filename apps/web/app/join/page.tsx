import { t } from "@/lib/i18n";
import { JoinForm } from "./JoinForm";

export const dynamic = "force-dynamic";

export default async function JoinPage() {
  return (
    <main>
      <JoinForm m={await t()} />
    </main>
  );
}
