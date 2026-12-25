import { Checkbox } from "@/components/ui/checkbox";
import { LANGS, setLang, tr, useLang } from "@/lib/translation";

export function AccessibilitySettings({ showFps, onShowFps, dpad, onDpad }: { showFps: boolean; onShowFps: (on: boolean) => void; dpad: boolean; onDpad: (on: boolean) => void }) {
  const lang = useLang();
  return <div className="space-y-4">
    {([{ id: "show-fps", label: "Mostrar FPS", checked: showFps, change: onShowFps }, { id: "show-dpad", label: "Ativar D-pad", checked: dpad, change: onDpad }]).map((item) => <label key={item.id} htmlFor={item.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-secondary px-3 text-sm text-secondary-foreground">
      {tr(item.label)}<Checkbox id={item.id} checked={item.checked} onCheckedChange={(v) => item.change(v === true)} />
    </label>)}
    <p className="text-xs text-muted-foreground">{tr("Use as setas no controle direcional; no controle remoto, navegue até uma seta e pressione OK.")}</p>
    <div><p className="mb-2 text-sm font-semibold">{tr("Idioma")}</p><div role="group" aria-label={tr("Idioma")} className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {LANGS.map((item) => <button key={item.id} aria-pressed={lang === item.id} onClick={() => setLang(item.id)} className={`min-h-11 rounded-lg text-xs font-semibold ${lang === item.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{item.name}</button>)}
    </div></div>
  </div>;
}
