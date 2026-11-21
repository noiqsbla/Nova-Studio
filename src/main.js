/**
 * Nova Studio — Point d'entrée principal
 * Orchestre le pipeline WebGPU, la lecture temps réel, la timeline, les outils IA et l'export WebM.
 */

import { NovaWebGPUPipeline } from './engine/webgpu-pipeline.js';
import { ProceduralVideoRenderer, NovaAudioEngine } from './engine/demo-media.js';
import { ProjectState } from './state/project-state.js';
import { TimelineUI } from './ui/timeline.js';
import { StudioPanelsUI } from './ui/inspector.js';

const canvas = document.getElementById('preview-canvas');
const subtitleOverlay = document.getElementById('subtitle-overlay');
const gpuBadge = document.getElementById('gpu-status-badge');
const playBtn = document.getElementById('btn-play');
const muteBtn = document.getElementById('btn-mute');
const splitBtn = document.getElementById('btn-split');
const deleteBtn = document.getElementById('btn-delete');
const zoomSlider = document.getElementById('timeline-zoom');
const fileInput = document.getElementById('file-import-input');
const exportBtn = document.getElementById('btn-export');
const toastEl = document.getElementById('toast-notification');

let toastTimer = null;
function notify(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 3200);
}

async function bootstrap() {
  const state = new ProjectState();
  const pipeline = new NovaWebGPUPipeline(canvas);
  const videoRenderer = new ProceduralVideoRenderer(canvas.width, canvas.height);
  const audioEngine = new NovaAudioEngine();

  const initInfo = await pipeline.init();
  if (gpuBadge) {
    const isGpu = initInfo.backend === 'webgpu';
    gpuBadge.textContent = isGpu ? '⚡ WebGPU Actif' : '⚡ Pipeline WGSL (Repli 2D)';
    gpuBadge.title = initInfo.adapterInfo;
    gpuBadge.classList.toggle('webgpu-ok', isGpu);
  }

  const timeline = new TimelineUI(state, (seekTime) => {
    state.currentTime = seekTime;
    timeline.updatePlayhead();
    renderOnce();
  });

  const panels = new StudioPanelsUI(state, pipeline, notify);

  state.subscribe((reason) => {
    timeline.render();
    if (reason === 'music' && state.isPlaying) {
      if (state.musicTrack) audioEngine.start(state.musicTrack);
      else audioEngine.stop();
    }
    if (reason === 'template') {
      if (state.isPlaying && state.musicTrack) audioEngine.start(state.musicTrack);
    }
    renderOnce();
  });

  timeline.render();

  function setPlaying(playing) {
    state.isPlaying = playing;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Lecture';
    playBtn.classList.toggle('playing', playing);
    if (playing) {
      if (state.currentTime >= state.getTotalDuration() - 0.05) {
        state.currentTime = 0;
      }
      if (state.musicTrack) audioEngine.start(state.musicTrack);
    } else {
      audioEngine.stop();
    }
  }

  playBtn.addEventListener('click', () => setPlaying(!state.isPlaying));

  muteBtn.addEventListener('click', () => {
    const nextMuted = !audioEngine.muted;
    audioEngine.setMuted(nextMuted);
    muteBtn.textContent = nextMuted ? '🔇 Muet' : '🔊 Son';
  });

  splitBtn.addEventListener('click', () => {
    if (state.splitAtPlayhead()) {
      notify('Clip découpé à la tête de lecture.');
    } else {
      notify('Placez la tête de lecture au milieu d’un clip pour découper.');
    }
  });

  deleteBtn.addEventListener('click', () => {
    if (state.deleteSelectedClip()) {
      notify('Clip supprimé.');
    } else {
      notify('Sélectionnez un clip vidéo à supprimer.');
    }
  });

  zoomSlider.addEventListener('input', () => {
    state.zoomPxPerSec = Number(zoomSlider.value);
    timeline.render();
  });

  // Import de vidéos locales (.mp4, .webm, .mov)
  fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (!file.type.startsWith('video/')) {
        notify(`Format non vidéo ignoré : ${file.name}`);
        return;
      }
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.addEventListener('loadedmetadata', () => {
        state.addUploadedVideoClip(file, video, video.duration);
        notify(`Vidéo « ${file.name} » importée (${video.duration.toFixed(1)}s).`);
      });
    });
    fileInput.value = '';
  });

  // Raccourcis clavier pro (Espace = Lecture/Pause, S = Découper, Suppr = Supprimer)
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!state.isPlaying);
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (state.splitAtPlayhead()) notify('Clip découpé (S).');
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.deleteSelectedClip()) notify('Clip supprimé.');
    }
  });

  // Export WebM réel via MediaRecorder
  let isExporting = false;
  exportBtn.addEventListener('click', async () => {
    if (isExporting) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      notify('Export WebM non supporté par ce navigateur.');
      return;
    }

    isExporting = true;
    exportBtn.disabled = true;
    exportBtn.textContent = '⏳ Export en cours...';
    notify('Rendu de la séquence en WebM (5s d’aperçu)...');

    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nova-studio-export.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      isExporting = false;
      exportBtn.disabled = false;
      exportBtn.textContent = '⬇ Exporter WebM';
      notify('Export terminé : nova-studio-export.webm téléchargé !');
    };

    state.currentTime = 0;
    setPlaying(true);
    recorder.start();

    const exportMs = Math.min(5000, state.getTotalDuration() * 1000);
    setTimeout(() => {
      recorder.stop();
      setPlaying(false);
    }, exportMs);
  });

  function updateSubtitleOverlay(t) {
    const sub = state.getActiveSubtitle(t);
    if (!sub) {
      subtitleOverlay.className = 'subtitle-overlay hidden';
      subtitleOverlay.textContent = '';
      return;
    }
    subtitleOverlay.className = `subtitle-overlay style-${sub.style || state.subtitleStyle}`;
    subtitleOverlay.textContent = sub.text;
  }

  function renderOnce() {
    const ctxFrame = state.getActiveFrameContext(state.currentTime);
    let srcA = null;
    let srcB = null;
    if (ctxFrame.clipA) {
      srcA = videoRenderer.renderClipToCanvas(ctxFrame.clipA, ctxFrame.localTimeA, 'A');
    }
    if (ctxFrame.clipB && ctxFrame.transitionProgress > 0.001) {
      srcB = videoRenderer.renderClipToCanvas(ctxFrame.clipB, ctxFrame.localTimeB, 'B');
    }
    pipeline.renderFrame(srcA, srcB, state.effects, ctxFrame.transitionProgress, state.currentTime);
    updateSubtitleOverlay(state.currentTime);
  }

  let lastTs = performance.now();
  let telemetryTick = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.isPlaying) {
      state.currentTime += dt;
      const total = state.getTotalDuration();
      if (state.currentTime >= total) {
        state.currentTime = 0;
      }
      timeline.updatePlayhead();
    }

    renderOnce();

    telemetryTick++;
    if (telemetryTick % 15 === 0) {
      panels.updateGpuTelemetry();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

bootstrap();
