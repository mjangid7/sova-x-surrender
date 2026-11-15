import { Placeholder } from "@/components/Placeholder";
import { useI18n } from "@/lib/i18n";

export default function Us() {
  const { m } = useI18n();
  return <Placeholder title={m.app.usTitle} />;
}
