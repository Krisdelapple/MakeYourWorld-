import { RemoteNavigation } from "@/components/RemoteNavigation";
import { FpsMonitor } from "@/components/FpsMonitor";
import { Link } from "@tanstack/react-router";
import { ArrowRight, FolderOpen, Shapes, Globe2, Map as MapIcon, Settings, Palette, PersonStanding } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AccessibilitySettings } from "@/components/AccessibilitySettings";
import { GeneralCustomization } from "@/components/GeneralCustomization";
import { loadLang, setLang, tr, useLang } from "@/lib/translation";
import { applyTheme, loadWorld, MAP_W, type Country } from "@/lib/world";

export function HomeScreen() {
  useLang();
  const [world, setWorld] = useState<{ countries: Country[]; height: number } | null>(null);
  const [settingsTab, setSettingsTab] = useState<"theme" | "access">("theme");
  const [dpad, setDpad] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  useEffect(() => {
    setLang(loadLang());
    setDpad(localStorage.getItem("eyw-dpad") === "true");
    applyTheme(localStorage.getItem("eyw-theme") ?? "dark");
    loadWorld().then(setWorld).catch(() => {});
  }, []);

  const actions = [
    { label: tr("Começar"), to: "/" as const, search: { view: "editor" } as const, icon: MapIcon },
    { label: tr("Meus mapas"), to: "/" as const, search: { view: "maps" } as const, icon: FolderOpen },
    { label: tr("Estúdio"), to: "/studio" as const, search: {}, icon: Shapes },
  ];

  return (
    <main className="home-screen relative flex min-h-dvh flex-col overflow-x-hidden bg-background text-foreground">
      <RemoteNavigation enabled={dpad} />
      {showFps && <FpsMonitor />}
      {world && <svg className="home-world absolute inset-0 h-full w-full" viewBox={`0 0 ${MAP_W} ${world.height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">{world.countries.map((country, index) => <path key={country.id} d={country.d} className={`home-country home-country-${index % 5}`} />)}</svg>}
      <div className="home-glow" aria-hidden="true" />
      <div className="home-data" aria-hidden="true"><span className="home-coordinate">00° / 180°</span><svg viewBox="0 0 600 200"><path d="M0 170H600M80 0V200M0 130 100 130 160 90 240 110 310 45 390 65 470 20 600 40" /><circle cx="310" cy="45" r="6" /><rect x="510" y="90" width="50" height="50" rx="6" /><path d="m400 155 25-40 25 40z" /></svg><span className="home-coordinate">01 — 02 — 03</span></div>
      <header className="relative z-10 flex items-center justify-between gap-3 px-5 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="home-brand-mark"><Globe2 size={24} /></span>
        </div>
        <Button variant="secondary" size="icon" aria-label={tr("Personalização")} title={tr("Personalização")} className="home-customize" onClick={() => setCustomizing(true)}><Settings size={18} /></Button>
      </header>

      <div className="home-layout relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:px-10">
        <section className="home-hero text-center lg:text-left">
          <h1 className="home-title font-display text-5xl font-semibold sm:text-7xl">Make Your<br />World</h1>
          <p className="mx-auto mt-6 max-w-md text-lg text-muted-foreground lg:mx-0">{tr("Um mundo de possibilidades, nas suas cores.")}</p>
          <div className="mt-7 flex justify-center gap-2 lg:justify-start" aria-hidden="true"><span /><span /><span /><span /></div>
        </section>

        <nav aria-label={tr("Navegação principal")} className="home-menu mx-auto w-full max-w-md p-4 sm:p-5">
          <div className="grid gap-3">
            {actions.map(({ label, to, search, icon: Icon }) => (
              <Button key={label} asChild size="lg" className="home-action">
                <Link to={to} search={search}><span className="home-action-icon"><Icon size={20} /></span><span>{label}</span><ArrowRight size={18} /></Link>
              </Button>
            ))}
          </div>
        </nav>
      </div>
      <footer className="relative z-10 px-6 pb-5 text-center text-xs text-muted-foreground">{tr("Versão {v}", { v: "1.9.5" })}</footer>

      <Dialog open={customizing} onOpenChange={setCustomizing}>
        <DialogContent className="max-h-[85dvh] max-w-[calc(100vw-2rem)] overflow-auto rounded-2xl border-border bg-card text-card-foreground sm:max-w-md sm:rounded-2xl">
          <DialogTitle className="font-display">{tr("Personalização")}</DialogTitle>
          <DialogDescription>{tr("Escolha o tema, o som e o idioma do site.")}</DialogDescription>
          <div role="tablist" aria-label={tr("Configurações")} className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {([["theme", "Personalização", Palette], ["access", "Acessibilidade", PersonStanding]] as const).map(([tab, label, Icon]) => <button key={tab} role="tab" aria-selected={settingsTab === tab} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-xs ${settingsTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} onClick={() => setSettingsTab(tab)}><Icon size={16} />{tr(label)}</button>)}
          </div>
          {settingsTab === "theme" ? <GeneralCustomization /> : <AccessibilitySettings showFps={showFps} onShowFps={setShowFps} dpad={dpad} onDpad={(on) => { setDpad(on); localStorage.setItem("eyw-dpad", String(on)); }} />}
        </DialogContent>
      </Dialog>
    </main>
  );
}
