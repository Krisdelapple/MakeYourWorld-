import { Globe2 } from "lucide-react";
import { tr, useLang } from "@/lib/translation";
export function LoadingScreen() {
  useLang();
  return <div role="status" className="loading-screen flex h-full min-h-64 flex-col items-center justify-center gap-4 bg-background text-foreground">
    <Globe2 className="loading-globe text-primary" size={56} />
    <span className="font-display text-2xl">Make Your World</span>
    <span className="text-sm text-muted-foreground">{tr("Carregando o mundo…")}</span>
  </div>;
}
