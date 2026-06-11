// Short, non-invasive audio confirmation using Web Audio API.
// Designed so a future setting can toggle this globally.

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
  try {
    localStorage.setItem("sia.sound", v ? "1" : "0");
  } catch {}
}

export function isSoundEnabled() {
  try {
    const v = localStorage.getItem("sia.sound");
    if (v === "0") enabled = false;
    if (v === "1") enabled = true;
  } catch {}
  return enabled;
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx?.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** Short two-tone confirmation chirp (~180ms). */
export function playConfirm() {
  if (!isSoundEnabled()) return;
  const ac = getCtx();
  if (!ac) return;
  try {
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.value = 0.0001;
    master.connect(ac.destination);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    const tone = (freq: number, t0: number, dur: number) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    };
    tone(880, now, 0.09);
    tone(1320, now + 0.07, 0.11);
  } catch {}
}
