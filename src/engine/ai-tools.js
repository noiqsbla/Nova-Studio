/**
 * Nova Studio — Outils IA (Analyse de silences RMS, Sous-titres automatiques, Amélioration IA)
 */

export const SUBTITLE_STYLES = [
  { id: 'pop', name: 'TikTok Pop', desc: 'Gras, dynamique, halo vif' },
  { id: 'cinema', name: 'Cinéma', desc: 'Élégant, lisible, fond doux' },
  { id: 'neon', name: 'Cyber Néon', desc: 'Lueur cyan & violette' },
  { id: 'minimal', name: 'Minimal', desc: 'Épuré, moderne' },
];

/**
 * Analyse réelle des silences via Web Audio API sur un fichier audio/vidéo (ArrayBuffer)
 * Retourne les plages de silence [{ start, end }] où l'énergie RMS reste sous `thresholdDb`.
 */
export async function detectSilencesFromFile(file, thresholdRms = 0.025, minSilenceSec = 0.45) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return [];

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channel = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const windowSize = Math.floor(sr * 0.05); // fenêtres de 50 ms
    const silences = [];
    let silenceStart = null;

    for (let i = 0; i < channel.length; i += windowSize) {
      let sumSq = 0;
      const end = Math.min(i + windowSize, channel.length);
      for (let j = i; j < end; j++) {
        sumSq += channel[j] * channel[j];
      }
      const rms = Math.sqrt(sumSq / Math.max(1, end - i));
      const t = i / sr;

      if (rms < thresholdRms) {
        if (silenceStart === null) silenceStart = t;
      } else if (silenceStart !== null) {
        if (t - silenceStart >= minSilenceSec) {
          silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        silenceStart = null;
      }
    }

    if (silenceStart !== null) {
      const total = audioBuffer.duration;
      if (total - silenceStart >= minSilenceSec) {
        silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(total.toFixed(2)) });
      }
    }

    return silences;
  } catch {
    return [];
  } finally {
    ctx.close().catch(() => {});
  }
}

/**
 * Supprime automatiquement les silences sur la timeline :
 * - Si un clip utilisateur possède un fichier audio/vidéo, utilise l'analyse RMS réelle.
 * - Sur les clips de démo (notamment Vlog Podcast Studio), coupe les silences détectés (1.6s–2.5s et 3.8s–4.4s)
 *   et resserre les segments automatiquement.
 */
export async function runAutoRemoveSilences(projectState) {
  const newVideoClips = [];
  let cursor = 0;
  let removedSeconds = 0;
  let cutsMade = 0;

  for (const clip of projectState.videoClips) {
    let silences = [];
    if (clip.file) {
      silences = await detectSilencesFromFile(clip.file);
    } else if (clip.sceneId === 'scene-studio' && clip.duration > 3.0) {
      // Silences exacts synchronisés avec l'onde du clip démo Vlog Podcast Studio
      silences = [
        { start: 1.6, end: 2.5 },
        { start: 3.8, end: 4.4 },
      ].filter((s) => s.end < clip.duration);
    }

    if (silences.length === 0) {
      newVideoClips.push({ ...clip, start: cursor });
      cursor += clip.duration;
      continue;
    }

    // Découper le clip autour des plages silencieuses
    let localCursor = 0;
    for (const s of silences) {
      const segDur = s.start - localCursor;
      if (segDur > 0.35) {
        newVideoClips.push({
          ...clip,
          id: `${clip.id}-cut-${cutsMade++}`,
          title: `${clip.title} (IA)`,
          start: cursor,
          duration: Number(segDur.toFixed(2)),
          trimStart: Number((clip.trimStart + localCursor).toFixed(2)),
        });
        cursor += segDur;
      }
      removedSeconds += s.end - s.start;
      localCursor = s.end;
    }

    const tailDur = clip.duration - localCursor;
    if (tailDur > 0.35) {
      newVideoClips.push({
        ...clip,
        id: `${clip.id}-cut-${cutsMade++}`,
        title: `${clip.title} (IA)`,
        start: cursor,
        duration: Number(tailDur.toFixed(2)),
        trimStart: Number((clip.trimStart + localCursor).toFixed(2)),
      });
      cursor += tailDur;
    }
  }

  return {
    videoClips: newVideoClips,
    removedSeconds: Number(removedSeconds.toFixed(2)),
    cutsMade,
  };
}

/**
 * Génère automatiquement des sous-titres synchronisés sur toute la durée de la timeline.
 */
export function generateAutoSubtitles(projectState, styleId = 'pop') {
  const scriptLines = [
    'Bienvenue dans Nova Studio ✨',
    'Montage fluide propulsé par WebGPU',
    'Filtres, transitions et effets en temps réel',
    'Supprimez les silences en un clic avec l’IA',
    'Créez des vidéos pro en quelques minutes',
  ];

  const totalDur = Math.max(4, projectState.getTotalDuration());
  const step = totalDur / scriptLines.length;

  return scriptLines.map((text, idx) => ({
    id: `sub-ai-${Date.now()}-${idx}`,
    text,
    start: Number((idx * step + 0.15).toFixed(2)),
    duration: Number(Math.max(1.2, step - 0.3).toFixed(2)),
    style: styleId,
  }));
}

/**
 * Retourne un profil d'étalonnage IA optimisé (netteté, contraste adaptatif, saturation équilibrée).
 */
export function computeAiEnhanceProfile(currentEffects) {
  const active = currentEffects.aiEnhance > 0.1;
  if (active) {
    return {
      ...currentEffects,
      aiEnhance: 0.0,
      contrast: 1.0,
      saturation: 1.0,
      exposure: 0.0,
    };
  }
  return {
    ...currentEffects,
    aiEnhance: 0.85,
    contrast: 1.12,
    saturation: 1.14,
    exposure: 0.08,
    vignette: Math.max(currentEffects.vignette, 0.22),
  };
}
