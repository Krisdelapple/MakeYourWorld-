let ac: AudioContext | null = null;
let on = true;
export const soundOn = () => on;
export function setSound(v: boolean) { on = v; try { localStorage.setItem("eyw-sound", v ? "1" : "0"); } catch { /* ignore */ } }
export function loadSound() { try { on = localStorage.getItem("eyw-sound") !== "0"; } catch { /* ignore */ } return on; }

/** Dry mechanical transients: mouse press/release and a softer keyboard switch. */
export function click(kind: "tap" | "paint" | "toggle" | "country" = "tap") {
  if (!on || typeof window === "undefined") return;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") void ac.resume();
    const t = ac.currentTime;
    const keyboard = kind === "toggle";
    const vary = 0.85 + Math.random() * 0.3; // small random pitch/volume variation per click
    const duration = keyboard ? 0.035 : 0.022;
    const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const seconds = i / ac.sampleRate;
      const noise = Math.random() * 2 - 1;
      low = low * 0.65 + noise * 0.35;
      const press = Math.exp(-seconds * (keyboard ? 180 : 330));
      const release = seconds > 0.009 ? 0.3 * Math.exp(-(seconds - 0.009) * 430) : 0;
      data[i] = (keyboard ? low : noise - low) * (press + release);
    }
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = (keyboard ? 1400 : kind === "country" ? 2100 : 2800) * vary;
    filter.Q.value = 0.7;
    gain.gain.value = (keyboard ? 0.16 : kind === "country" ? 0.1 : 0.12) * (0.9 + Math.random() * 0.2);
    source.connect(filter).connect(gain).connect(ac.destination);
    source.start(t);
  } catch { /* audio unavailable */ }
}
