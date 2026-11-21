/**
 * Nova Studio — Générateur de médias de démonstration (Vidéo procédurale & Musique Web Audio)
 * Permet de tester immédiatement tous les shaders, transitions, filtres et outils IA sans fichier externe.
 */

export const DEMO_VIDEO_SCENES = [
  {
    id: 'scene-neon',
    title: 'Intro Neon City',
    subtitle: 'Plan large futuriste • 60 fps',
    duration: 5.0,
    color: '#7c3aed',
    palette: ['#090d1f', '#3b0764', '#06b6d4', '#f43f5e'],
  },
  {
    id: 'scene-studio',
    title: 'Vlog Podcast Studio',
    subtitle: 'Voix + silences détectables IA',
    duration: 5.5,
    color: '#2563eb',
    palette: ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'],
  },
  {
    id: 'scene-product',
    title: 'Produit 3D Showcase',
    subtitle: 'Éclairage studio dynamique',
    duration: 4.5,
    color: '#059669',
    palette: ['#052e16', '#064e3b', '#34d399', '#a7f3d0'],
  },
  {
    id: 'scene-sunset',
    title: 'B-Roll Horizon Doré',
    subtitle: 'Plan cinématique coucher de soleil',
    duration: 5.0,
    color: '#d97706',
    palette: ['#1c1917', '#7c2d12', '#fb923c', '#fde047'],
  },
];

export const MUSIC_TRACKS = [
  {
    id: 'music-lofi',
    title: 'Lo-Fi Midnight Beats',
    bpm: 86,
    mood: 'Chill / Vlog',
    color: '#0ea5e9',
    notes: [261.63, 311.13, 392.0, 466.16, 349.23, 415.3, 523.25, 392.0],
    wave: 'triangle',
  },
  {
    id: 'music-synth',
    title: 'Nova Synthwave Pulse',
    bpm: 118,
    mood: 'Énergique / Tech',
    color: '#a855f7',
    notes: [220.0, 261.63, 329.63, 440.0, 293.66, 349.23, 440.0, 523.25],
    wave: 'sawtooth',
  },
  {
    id: 'music-cinema',
    title: 'Horizon Cinématique',
    bpm: 72,
    mood: 'Épique / Documentaire',
    color: '#f59e0b',
    notes: [196.0, 246.94, 293.66, 392.0, 220.0, 261.63, 329.63, 392.0],
    wave: 'sine',
  },
  {
    id: 'music-pop',
    title: 'Creator Upbeat Pop',
    bpm: 124,
    mood: 'Reel / TikTok',
    color: '#ec4899',
    notes: [329.63, 392.0, 493.88, 587.33, 440.0, 523.25, 659.25, 587.33],
    wave: 'triangle',
  },
];

export class ProceduralVideoRenderer {
  constructor(width = 1280, height = 720) {
    this.width = width;
    this.height = height;
    this.canvasA = document.createElement('canvas');
    this.canvasA.width = width;
    this.canvasA.height = height;
    this.ctxA = this.canvasA.getContext('2d');

    this.canvasB = document.createElement('canvas');
    this.canvasB.width = width;
    this.canvasB.height = height;
    this.ctxB = this.canvasB.getContext('2d');
  }

  renderClipToCanvas(clip, localTime, target = 'A') {
    const canvas = target === 'A' ? this.canvasA : this.canvasB;
    const ctx = target === 'A' ? this.ctxA : this.ctxB;

    // Si c'est un vrai fichier vidéo importé par l'utilisateur
    if (clip.mediaType === 'video' && clip.videoEl && clip.videoEl.readyState >= 2) {
      const targetTime = Math.max(0, Math.min(clip.videoEl.duration || 0, clip.trimStart + localTime));
      if (Math.abs(clip.videoEl.currentTime - targetTime) > 0.12) {
        clip.videoEl.currentTime = targetTime;
      }
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, this.width, this.height);
      const vw = clip.videoEl.videoWidth || this.width;
      const vh = clip.videoEl.videoHeight || this.height;
      const scale = Math.min(this.width / vw, this.height / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(clip.videoEl, (this.width - dw) / 2, (this.height - dh) / 2, dw, dh);
      return canvas;
    }

    // Sinon, rendu procédural cinématique 60fps
    this._drawProceduralScene(ctx, clip.sceneId || 'scene-neon', localTime, clip.title);
    return canvas;
  }

  _drawProceduralScene(ctx, sceneId, t, title) {
    const w = this.width;
    const h = this.height;
    const scene = DEMO_VIDEO_SCENES.find((s) => s.id === sceneId) || DEMO_VIDEO_SCENES[0];
    const [bg1, bg2, acc1, acc2] = scene.palette;

    // Fond dégradé animé
    const grad = ctx.createLinearGradient(
      w * (0.2 + Math.sin(t * 0.6) * 0.15),
      0,
      w * (0.8 + Math.cos(t * 0.5) * 0.15),
      h
    );
    grad.addColorStop(0, bg1);
    grad.addColorStop(0.55, bg2);
    grad.addColorStop(1, '#05070d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (sceneId === 'scene-neon') {
      // Grille perspective synthwave + orbes lumineuses
      ctx.save();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.28)';
      ctx.lineWidth = 2;
      const horizon = h * 0.56;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 35, horizon);
        ctx.lineTo(w / 2 + i * 210, h);
        ctx.stroke();
      }
      for (let r = 0; r < 10; r++) {
        const p = ((r / 10 + t * 0.28) % 1);
        const y = horizon + Math.pow(p, 2.2) * (h - horizon);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Soleil néon
      const sunGrad = ctx.createRadialGradient(w / 2, horizon - 55, 10, w / 2, horizon - 55, 175);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(0.45, acc2);
      sunGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w / 2, horizon - 55, 175, 0, Math.PI * 2);
      ctx.fill();

      // Silhouettes urbaines
      ctx.fillStyle = '#070b18';
      for (let b = 0; b < 22; b++) {
        const bx = b * 62 - 20;
        const bh = 60 + ((b * 47) % 130);
        ctx.fillRect(bx, horizon - bh, 50, bh);
      }
      ctx.restore();
    } else if (sceneId === 'scene-studio') {
      // Studio Podcast avec onde audio réactive et bokeh chaud
      for (let i = 0; i < 12; i++) {
        const bx = ((i * 137 + t * 28) % (w + 160)) - 80;
        const by = 110 + Math.sin(i * 1.7 + t * 0.7) * 90 + (i % 3) * 140;
        const rad = 40 + (i % 4) * 26;
        const g = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
        g.addColorStop(0, i % 2 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(245,158,11,0.24)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Micro stylisé + égaliseur vocal
      ctx.save();
      const bars = 42;
      const barW = 14;
      const gap = 8;
      const totalW = bars * (barW + gap);
      const startX = (w - totalW) / 2;
      // Simule des silences entre 1.6s-2.5s et 3.8s-4.4s
      const isSilent = (t > 1.6 && t < 2.5) || (t > 3.8 && t < 4.4);
      for (let i = 0; i < bars; i++) {
        const env = Math.sin((i / bars) * Math.PI);
        const amp = isSilent
          ? 8
          : 26 + Math.abs(Math.sin(t * 9 + i * 0.65) * Math.cos(t * 4.2 - i * 0.3)) * 170 * env;
        const x = startX + i * (barW + gap);
        const bgBar = ctx.createLinearGradient(x, h / 2 - amp, x, h / 2 + amp);
        bgBar.addColorStop(0, acc1);
        bgBar.addColorStop(1, acc2);
        ctx.fillStyle = bgBar;
        ctx.beginPath();
        ctx.roundRect(x, h / 2 - amp / 2, barW, amp, 7);
        ctx.fill();
      }
      ctx.restore();
    } else if (sceneId === 'scene-product') {
      // Anneaux géométriques 3D en rotation
      ctx.save();
      ctx.translate(w / 2, h / 2);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(t * (0.35 + i * 0.08) * (i % 2 === 0 ? 1 : -1));
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.55)' : 'rgba(167, 243, 208, 0.3)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 120 + i * 38, 65 + i * 24, i * 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const core = ctx.createRadialGradient(-24, -24, 12, 0, 0, 115);
      core.addColorStop(0, '#ecfdf5');
      core.addColorStop(0.4, acc1);
      core.addColorStop(1, '#064e3b');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, 100 + Math.sin(t * 2.5) * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Horizon doré + montagnes + reflets d'eau
      const horizon = h * 0.58;
      const sunX = w * 0.52 + Math.sin(t * 0.3) * 40;
      const sunY = horizon - 35;
      const sun = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
      sun.addColorStop(0, '#fef08a');
      sun.addColorStop(0.35, '#fb923c');
      sun.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
      ctx.fill();

      // Montagnes en couches
      ctx.fillStyle = '#291512';
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      for (let x = 0; x <= w; x += 80) {
        const y = horizon - 30 - Math.abs(Math.sin(x * 0.005 + 1.2)) * 120;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, horizon);
      ctx.closePath();
      ctx.fill();

      // Reflets océan
      ctx.fillStyle = '#140c10';
      ctx.fillRect(0, horizon, w, h - horizon);
      for (let i = 0; i < 18; i++) {
        const ry = horizon + 12 + i * 16;
        const rw = 240 - i * 9 + Math.sin(t * 3 + i) * 28;
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.35 - i * 0.016).toFixed(2)})`;
        ctx.fillRect(sunX - rw / 2, ry, rw, 5);
      }
    }

    // Badge discret de scène en haut à gauche (dans la source)
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.52)';
    ctx.beginPath();
    ctx.roundRect(28, 26, 290, 44, 12);
    ctx.fill();
    ctx.fillStyle = acc1;
    ctx.beginPath();
    ctx.arc(50, 48, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText(title || scene.title, 68, 54);
    ctx.restore();
  }
}

/**
 * Synthétiseur Web Audio léger pour lire les pistes musicales synchronisées avec la timeline.
 */
export class NovaAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.muted = false;
    this.timerId = null;
    this.step = 0;
    this.activeTrack = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.16;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.03);
    }
  }

  start(track) {
    this.stop();
    if (!track) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    this.activeTrack = track;
    this.isPlaying = true;
    const stepMs = (60 / track.bpm) * 500; // croches

    const triggerNote = () => {
      if (!this.isPlaying || !this.activeTrack) return;
      const now = ctx.currentTime;
      const freq = track.notes[this.step % track.notes.length];
      this.step++;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = track.wave || 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.28, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 0.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + stepMs / 1000);
    };

    triggerNote();
    this.timerId = setInterval(triggerNote, stepMs);
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
