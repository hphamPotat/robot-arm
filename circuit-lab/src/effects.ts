/** Cartoon explosions, smoke and beeps. All of it is only pixels and sound. */

interface Bit {
  x: number; y: number; vx: number; vy: number; life: number; age: number; size: number;
  kind: "spark" | "smoke" | "flash" | "word"; color: string; text?: string;
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

export class Effects {
  sound = true;
  private bits: Bit[] = [];
  private ctx: CanvasRenderingContext2D;
  private audio?: AudioContext;
  private beep?: { osc: OscillatorNode; gain: GainNode };

  constructor(private canvas: HTMLCanvasElement, private shaken: HTMLElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  explode(x: number, y: number, word: string): void {
    this.bits.push({ x, y, vx: 0, vy: calm.matches ? 0 : -22, life: 1.5, age: 0, size: 38, kind: "word", color: "#fff3d6", text: word });
    if (!calm.matches) {
      this.bits.push({ x, y, vx: 0, vy: 0, life: 0.35, age: 0, size: 95, kind: "flash", color: "#ffe9a8" });
      for (let i = 0; i < 46; i++) {
        const angle = Math.random() * Math.PI * 2, speed = 90 + Math.random() * 330;
        this.bits.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80, life: 0.5 + Math.random() * 0.7, age: 0,
          size: 2 + Math.random() * 4, kind: "spark", color: ["#ffd66b", "#ff9a3d", "#ff5a3a", "#fff3d6"][i % 4],
        });
      }
      for (let i = 0; i < 14; i++) this.smoke(x, y, 60);
      this.shaken.classList.remove("shake");
      void this.shaken.offsetWidth;
      this.shaken.classList.add("shake");
    }
    this.bang();
  }

  /** A single puff, used as a warning while something overheats. */
  smoke(x: number, y: number, spread = 12): void {
    if (calm.matches) return;
    this.bits.push({
      x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * spread, vy: -25 - Math.random() * 40,
      life: 1 + Math.random(), age: 0, size: 6 + Math.random() * 9, kind: "smoke", color: "#d9d6cf",
    });
  }

  frame(dt: number): void {
    const { canvas, ctx } = this;
    const scale = devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    this.bits = this.bits.filter((b) => (b.age += dt) < b.life);
    for (const b of this.bits) {
      const t = b.age / b.life;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === "spark") b.vy += 520 * dt;
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.kind === "smoke" ? (1 - t) * 0.4 : 1 - t * t;
      if (b.kind === "word") {
        ctx.font = `900 ${b.size * Math.min(1, 0.5 + b.age * 5)}px "Arial Black", Impact, sans-serif`;
        ctx.textAlign = "center";
        ctx.lineJoin = "round";
        ctx.lineWidth = 9;
        ctx.strokeStyle = "#c2371a";
        ctx.strokeText(b.text!, b.x, b.y - 30);
        ctx.fillText(b.text!, b.x, b.y - 30);
        continue;
      }
      const r = b.kind === "smoke" ? b.size * (1 + t * 1.8) : b.kind === "flash" ? b.size * (0.4 + t) : b.size * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private bang(): void {
    if (!this.sound) return;
    const audio = (this.audio ??= new AudioContext());
    const length = 0.5 * audio.sampleRate;
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const low = audio.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 900;
    const gain = audio.createGain();
    gain.gain.value = 0.35;
    source.connect(low).connect(gain).connect(audio.destination);
    source.start();
  }

  setBeep(on: boolean): void {
    on &&= this.sound;
    if (on === !!this.beep) return;
    if (on) {
      const audio = (this.audio ??= new AudioContext());
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = "square";
      osc.frequency.value = 880;
      gain.gain.value = 0.02;
      osc.connect(gain).connect(audio.destination);
      osc.start();
      this.beep = { osc, gain };
    } else {
      this.beep!.osc.stop();
      this.beep = undefined;
    }
  }
}
