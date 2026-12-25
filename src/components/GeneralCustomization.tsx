import { useEffect, useState } from "react";
import { Brush, Volume2, VolumeX } from "lucide-react";
import { ColorPicker } from "@/components/ColorPicker";
import { ColorSwatch } from "@/components/ColorSwatch";
import { tr, useLang } from "@/lib/translation";
import { loadRecent, pushRecent } from "@/lib/map-state";
import { loadSound, setSound } from "@/lib/sound";
import { THEMES, applyTheme, loadCustomTheme, saveCustomTheme, type CustomTheme } from "@/lib/world";

interface Props {
  showFps?: boolean | undefined;
  onShowFps?: ((value: boolean) => void) | undefined;
  recent?: string[] | undefined;
  onRecent?: ((color: string) => void) | undefined;
}

/** Site-wide appearance options shared by the home screen and the map editor. */
export function GeneralCustomization({ recent, onRecent }: Props) {
  useLang();
  const [theme, setTheme] = useState("light");
  const [customTheme, setCustomTheme] = useState<CustomTheme | null>(null);
  const [themeField, setThemeField] = useState<keyof CustomTheme | null>(null);
  const [sound, setSoundState] = useState(true);
  const [localRecent, setLocalRecent] = useState<string[]>([]);

  useEffect(() => {
    setTheme(applyTheme(localStorage.getItem("eyw-theme") ?? "dark"));
    setCustomTheme(loadCustomTheme());
    setSoundState(loadSound());
    if (!recent) setLocalRecent(loadRecent());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const editCustom = (key: keyof CustomTheme, value: string) => {
    if (!customTheme) return;
    const next = { ...customTheme, [key]: value };
    setCustomTheme(next);
    saveCustomTheme(next);
    setTheme(applyTheme("custom"));
  };
  const addRecent = (color: string) => {
    if (onRecent) onRecent(color);
    else setLocalRecent((current) => pushRecent(current, color));
  };
  const recentColors = recent ?? localRecent;

  return (
    <div className="tab-enter space-y-4">
      <div>
        <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Brush size={13} /> {tr("Temas")}</p>
        {THEMES.map((item) => (
          <button key={item.id} aria-pressed={theme === item.id} className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent ${theme === item.id ? "font-semibold text-primary" : ""}`} onClick={() => setTheme(applyTheme(item.id))}>
            <span className="theme-preview" aria-hidden="true"><span style={{ background: item.land }} /><span style={{ background: item.ocean }} /></span>
            {tr(item.name)}
          </button>
        ))}
        {customTheme && (
          <>
            <button aria-pressed={theme === "custom"} className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent ${theme === "custom" ? "font-semibold text-primary" : ""}`} onClick={() => setTheme(applyTheme("custom"))}>
              <span className="theme-preview" aria-hidden="true"><span style={{ background: customTheme.land }} /><span style={{ background: customTheme.ocean }} /></span>
              {tr("Tema personalizado")}
            </button>
            {theme === "custom" && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={tr("Cores do tema personalizado")}>
                  {([["land", tr("Terra")], ["ocean", tr("Oceano")], ["stroke", tr("Fronteiras")], ["text", tr("Letras")]] as const).map(([key, label]) => (
                    <div key={key} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <ColorSwatch color={customTheme[key]} label={label} selected={themeField === key} onPick={() => setThemeField(themeField === key ? null : key)} />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
                {themeField && <ColorPicker key={themeField} embedded title={{ land: tr("Terra"), ocean: tr("Oceano"), stroke: tr("Fronteiras"), text: tr("Letras") }[themeField]} value={customTheme[themeField]} recent={recentColors}
                  onPick={(color) => { editCustom(themeField, color); addRecent(color); }} onClose={() => setThemeField(null)} />}
              </div>
            )}
          </>
        )}
      </div>
      <button aria-pressed={sound} className="tool-btn w-full !justify-start" onClick={() => { setSound(!sound); setSoundState(!sound); }}>
        {sound ? <Volume2 size={15} /> : <VolumeX size={15} />} {tr("Som dos cliques")}: {sound ? tr("ligado") : tr("desligado")}
      </button>

    </div>
  );
}
