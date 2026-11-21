/**
 * Nova Studio — État du projet, pistes multipistes, modèles personnalisables et opérations timeline.
 */

import { DEFAULT_EFFECTS } from '../engine/webgpu-pipeline.js';
import { DEMO_VIDEO_SCENES, MUSIC_TRACKS } from '../engine/demo-media.js';

export const PROJECT_TEMPLATES = [
  {
    id: 'tpl-youtube',
    name: 'YouTube Intro Pro',
    tag: '16:9 • Dynamique',
    description: 'Intro néon, séquence podcast, transitions fluides et sous-titres.',
    musicId: 'music-synth',
    subtitleStyle: 'pop',
    effects: {
      ...DEFAULT_EFFECTS,
      filterPreset: 1,
      transitionType: 1,
      contrast: 1.08,
      saturation: 1.1,
      vignette: 0.24,
    },
    scenes: ['scene-neon', 'scene-studio', 'scene-product'],
  },
  {
    id: 'tpl-reel',
    name: 'Reel / TikTok Viral',
    tag: 'Rythmé • Pop',
    description: 'Coupes rapides, zoom dynamique, style Cyberpunk et sous-titres Pop.',
    musicId: 'music-pop',
    subtitleStyle: 'neon',
    effects: {
      ...DEFAULT_EFFECTS,
      filterPreset: 2,
      transitionType: 3,
      contrast: 1.16,
      saturation: 1.24,
      chromaticAberration: 0.22,
      vignette: 0.28,
    },
    scenes: ['scene-neon', 'scene-product', 'scene-sunset'],
  },
  {
    id: 'tpl-vlog',
    name: 'Vlog Cinématique',
    tag: 'Doux • Chaleureux',
    description: 'Ambiance Lo-Fi, grain pellicule 90s, fondu enchaîné et sous-titres Cinéma.',
    musicId: 'music-lofi',
    subtitleStyle: 'cinema',
    effects: {
      ...DEFAULT_EFFECTS,
      filterPreset: 3,
      transitionType: 1,
      temperature: 0.14,
      grain: 0.2,
      vignette: 0.34,
    },
    scenes: ['scene-sunset', 'scene-studio', 'scene-sunset'],
  },
  {
    id: 'tpl-promo',
    name: 'Promo Produit',
    tag: 'Clean • Studio',
    description: 'Rendu net avec amélioration IA active, balayage propre et musique épique.',
    musicId: 'music-cinema',
    subtitleStyle: 'minimal',
    effects: {
      ...DEFAULT_EFFECTS,
      filterPreset: 0,
      transitionType: 2,
      aiEnhance: 0.8,
      contrast: 1.12,
      saturation: 1.12,
      vignette: 0.16,
    },
    scenes: ['scene-product', 'scene-neon', 'scene-product'],
  },
];

let clipSeq = 1;

export class ProjectState {
  constructor() {
    this.projectName = 'Mon Premier Montage — Nova Studio';
    this.effects = { ...DEFAULT_EFFECTS };
    this.videoClips = [];
    this.subtitles = [];
    this.musicTrack = MUSIC_TRACKS[0];
    this.subtitleStyle = 'pop';
    this.selectedClipId = null;
    this.currentTime = 0;
    this.isPlaying = false;
    this.zoomPxPerSec = 58;
    this.transitionDuration = 0.85;
    this.listeners = new Set();

    // Charger un montage de démonstration complet dès l'ouverture
    this.applyTemplate('tpl-youtube', false);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(reason = 'update') {
    for (const fn of this.listeners) fn(reason, this);
  }

  getTotalDuration() {
    const vidEnd = this.videoClips.reduce((max, c) => Math.max(max, c.start + c.duration), 0);
    const subEnd = this.subtitles.reduce((max, s) => Math.max(max, s.start + s.duration), 0);
    return Math.max(4, vidEnd, subEnd);
  }

  repackVideoClips() {
    let cursor = 0;
    for (const clip of this.videoClips) {
      clip.start = Number(cursor.toFixed(2));
      cursor += clip.duration;
    }
  }

  applyTemplate(templateId, emitChange = true) {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0];
    this.effects = { ...tpl.effects };
    this.subtitleStyle = tpl.subtitleStyle;
    this.musicTrack = MUSIC_TRACKS.find((m) => m.id === tpl.musicId) || MUSIC_TRACKS[0];

    let cursor = 0;
    this.videoClips = tpl.scenes.map((sceneId) => {
      const scene = DEMO_VIDEO_SCENES.find((s) => s.id === sceneId) || DEMO_VIDEO_SCENES[0];
      const clip = {
        id: `clip-${clipSeq++}`,
        mediaType: 'procedural',
        sceneId: scene.id,
        title: scene.title,
        color: scene.color,
        start: cursor,
        duration: scene.duration,
        trimStart: 0,
      };
      cursor += scene.duration;
      return clip;
    });

    this.selectedClipId = this.videoClips[0]?.id || null;
    this.subtitles = [
      {
        id: `sub-${clipSeq++}`,
        text: 'Créez des montages pro avec Nova Studio ✨',
        start: 0.4,
        duration: 3.4,
        style: this.subtitleStyle,
      },
      {
        id: `sub-${clipSeq++}`,
        text: 'Filtres, transitions & IA accélérés par WebGPU',
        start: 4.5,
        duration: 4.2,
        style: this.subtitleStyle,
      },
      {
        id: `sub-${clipSeq++}`,
        text: 'Simple, moderne et accessible à tous',
        start: 9.6,
        duration: 4.2,
        style: this.subtitleStyle,
      },
    ];
    this.currentTime = 0;
    if (emitChange) this.emit('template');
  }

  addDemoClip(sceneId) {
    const scene = DEMO_VIDEO_SCENES.find((s) => s.id === sceneId) || DEMO_VIDEO_SCENES[0];
    const start = this.videoClips.reduce((max, c) => Math.max(max, c.start + c.duration), 0);
    const clip = {
      id: `clip-${clipSeq++}`,
      mediaType: 'procedural',
      sceneId: scene.id,
      title: scene.title,
      color: scene.color,
      start: Number(start.toFixed(2)),
      duration: scene.duration,
      trimStart: 0,
    };
    this.videoClips.push(clip);
    this.selectedClipId = clip.id;
    this.emit('clips');
    return clip;
  }

  addUploadedVideoClip(file, videoEl, duration) {
    const start = this.videoClips.reduce((max, c) => Math.max(max, c.start + c.duration), 0);
    const safeDur = Math.max(1.0, Math.min(60, Number((duration || 6).toFixed(2))));
    const clip = {
      id: `clip-${clipSeq++}`,
      mediaType: 'video',
      title: file.name.replace(/\.[^.]+$/, ''),
      color: '#ec4899',
      start: Number(start.toFixed(2)),
      duration: safeDur,
      trimStart: 0,
      file,
      videoEl,
    };
    this.videoClips.push(clip);
    this.selectedClipId = clip.id;
    this.emit('clips');
    return clip;
  }

  splitAtPlayhead() {
    const t = this.currentTime;
    const idx = this.videoClips.findIndex((c) => t > c.start + 0.25 && t < c.start + c.duration - 0.25);
    if (idx === -1) return false;

    const clip = this.videoClips[idx];
    const leftDur = Number((t - clip.start).toFixed(2));
    const rightDur = Number((clip.duration - leftDur).toFixed(2));

    const leftClip = { ...clip, duration: leftDur };
    const rightClip = {
      ...clip,
      id: `clip-${clipSeq++}`,
      title: `${clip.title} (2)`,
      start: Number(t.toFixed(2)),
      duration: rightDur,
      trimStart: Number((clip.trimStart + leftDur).toFixed(2)),
    };

    this.videoClips.splice(idx, 1, leftClip, rightClip);
    this.selectedClipId = rightClip.id;
    this.emit('clips');
    return true;
  }

  deleteSelectedClip() {
    if (!this.selectedClipId) return false;
    const before = this.videoClips.length;
    this.videoClips = this.videoClips.filter((c) => c.id !== this.selectedClipId);
    if (this.videoClips.length === before) return false;
    this.repackVideoClips();
    this.selectedClipId = this.videoClips[0]?.id || null;
    this.currentTime = Math.min(this.currentTime, this.getTotalDuration());
    this.emit('clips');
    return true;
  }

  setEffect(key, value) {
    this.effects[key] = value;
    this.emit('effects');
  }

  setEffects(nextEffects) {
    this.effects = { ...nextEffects };
    this.emit('effects');
  }

  setMusicTrack(trackId) {
    this.musicTrack = MUSIC_TRACKS.find((m) => m.id === trackId) || null;
    this.emit('music');
  }

  setSubtitles(subs, styleId) {
    if (styleId) this.subtitleStyle = styleId;
    this.subtitles = subs.map((s) => ({ ...s, style: this.subtitleStyle }));
    this.emit('subtitles');
  }

  setSubtitleStyle(styleId) {
    this.subtitleStyle = styleId;
    this.subtitles = this.subtitles.map((s) => ({ ...s, style: styleId }));
    this.emit('subtitles');
  }

  /**
   * Retourne le clip actif à l'instant `t`, ainsi que le clip suivant et le progrès de transition [0..1]
   * si la tête de lecture se trouve dans la zone de transition entre deux clips.
   */
  getActiveFrameContext(t) {
    for (let i = 0; i < this.videoClips.length; i++) {
      const clip = this.videoClips[i];
      const end = clip.start + clip.duration;
      if (t >= clip.start && t <= end) {
        const nextClip = this.videoClips[i + 1] || null;
        let transitionProgress = 0;
        if (nextClip && this.effects.transitionType > 0) {
          const transWindow = Math.min(this.transitionDuration, clip.duration * 0.4, nextClip.duration * 0.4);
          if (end - t < transWindow) {
            transitionProgress = Math.max(0, Math.min(1, 1 - (end - t) / transWindow));
          }
        }
        return {
          clipA: clip,
          localTimeA: t - clip.start,
          clipB: nextClip,
          localTimeB: transitionProgress * this.transitionDuration,
          transitionProgress,
        };
      }
    }
    const last = this.videoClips[this.videoClips.length - 1] || null;
    return { clipA: last, localTimeA: last ? last.duration : 0, clipB: null, localTimeB: 0, transitionProgress: 0 };
  }

  getActiveSubtitle(t) {
    return this.subtitles.find((s) => t >= s.start && t <= s.start + s.duration) || null;
  }
}
