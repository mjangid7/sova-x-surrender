import { Placeholder } from "@/components/Placeholder";
import { useI18n } from "@/lib/i18n";

export default function Learn() {
  const { m } = useI18n();
  return <Placeholder title={m.app.learnTitle} />;
}
