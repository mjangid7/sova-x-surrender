import { Placeholder } from "@/components/Placeholder";
import { useI18n } from "@/lib/i18n";

export default function Coach() {
  const { m } = useI18n();
  return <Placeholder title={m.app.coachTitle} />;
}
