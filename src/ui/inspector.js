/**
 * Nova Studio — Panneaux latéraux (Bibliothèque, Modèles, Filtres, Transitions, IA, Musiques, WGSL)
 * et Inspecteur d'étalonnage temps réel.
 */

import { FILTER_PRESETS, TRANSITION_TYPES, DEFAULT_EFFECTS } from '../engine/webgpu-pipeline.js';
import { DEMO_VIDEO_SCENES, MUSIC_TRACKS } from '../engine/demo-media.js';
import { PROJECT_TEMPLATES } from '../state/project-state.js';
import {
  SUBTITLE_STYLES,
  runAutoRemoveSilences,
  generateAutoSubtitles,
  computeAiEnhanceProfile,
} from '../engine/ai-tools.js';

export class StudioPanelsUI {
  constructor(projectState, pipeline, notify) {
    this.state = projectState;
    this.pipeline = pipeline;
    this.notify = notify;
    this.activeTab = 'media';

    this.tabContentEl = document.getElementById('library-content');
    this.navButtons = Array.from(document.querySelectorAll('.tool-nav-btn'));
    this.uniformReadoutEl = document.getElementById('gpu-uniform-readout');

    this._bindNav();
    this._bindColorSliders();
    this.renderLibraryTab();
    this.syncSlidersFromState();
  }

  _bindNav() {
    this.navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.navButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderLibraryTab();
      });
    });
  }

  _bindColorSliders() {
    const sliderDefs = [
      { id: 'fx-exposure', key: 'exposure', fmt: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)} EV` },
      { id: 'fx-contrast', key: 'contrast', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'fx-saturation', key: 'saturation', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'fx-temperature', key: 'temperature', fmt: (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}` },
      { id: 'fx-vignette', key: 'vignette', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'fx-chromatic', key: 'chromaticAberration', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'fx-grain', key: 'grain', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'fx-ai-enhance', key: 'aiEnhance', fmt: (v) => `${Math.round(v * 100)}%` },
    ];

    this.sliderDefs = sliderDefs;
    sliderDefs.forEach(({ id, key, fmt }) => {
      const input = document.getElementById(id);
      const valEl = document.getElementById(`${id}-val`);
      if (!input) return;
      input.addEventListener('input', () => {
        const val = parseFloat(input.value);
        this.state.setEffect(key, val);
        if (valEl) valEl.textContent = fmt(val);
      });
    });

    const resetBtn = document.getElementById('btn-reset-fx');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.state.setEffects({ ...DEFAULT_EFFECTS });
        this.syncSlidersFromState();
        this.renderLibraryTab();
        this.notify('Étalonnage réinitialisé.');
      });
    }
  }

  syncSlidersFromState() {
    if (!this.sliderDefs) return;
    this.sliderDefs.forEach(({ id, key, fmt }) => {
      const input = document.getElementById(id);
      const valEl = document.getElementById(`${id}-val`);
      const v = this.state.effects[key] ?? 0;
      if (input) input.value = v;
      if (valEl) valEl.textContent = fmt(v);
    });
  }

  updateGpuTelemetry() {
    if (!this.uniformReadoutEl) return;
    const snap = this.pipeline.getUniformSnapshot();
    this.uniformReadoutEl.innerHTML = `
      <div class="telemetry-row"><span>Moteur</span><strong>${this.pipeline.backend === 'webgpu' ? 'WebGPU WGSL' : 'Canvas 2D (Fallback)'}</strong></div>
      <div class="telemetry-row"><span>Cadence</span><strong>${this.pipeline.fps} FPS</strong></div>
      <div class="telemetry-row"><span>Preset / Trans.</span><strong>#${snap.filterPreset} / T${snap.transitionType} (${snap.transitionProgress})</strong></div>
      <div class="telemetry-row"><span>Netteté IA</span><strong>${Math.round(Number(snap.aiEnhance) * 100)}%</strong></div>
    `;
  }

  renderLibraryTab() {
    const el = this.tabContentEl;
    if (!el) return;

    if (this.activeTab === 'media') {
      el.innerHTML = `
        <div class="panel-header">
          <h3>Médias & Clips</h3>
          <p>Importez vos vidéos ou ajoutez des scènes de démo temps réel.</p>
        </div>
        <label class="upload-dropzone" for="file-import-input">
          <span class="upload-icon">＋</span>
          <strong>Importer une vidéo (.mp4, .webm)</strong>
          <small>Traitée localement sur votre GPU</small>
        </label>
        <div class="section-subtitle">Clips de démonstration (60 FPS)</div>
        <div class="card-grid">
          ${DEMO_VIDEO_SCENES.map(
            (s) => `
            <button class="media-card" data-add-scene="${s.id}">
              <div class="media-thumb" style="background: linear-gradient(135deg, ${s.palette[1]}, ${s.palette[2]})">
                <span class="thumb-dur">${s.duration.toFixed(1)}s</span>
              </div>
              <div class="media-info">
                <strong>${s.title}</strong>
                <span>${s.subtitle}</span>
              </div>
            </button>
          `
          ).join('')}
        </div>
      `;

      el.querySelectorAll('[data-add-scene]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const clip = this.state.addDemoClip(btn.dataset.addScene);
          this.notify(`Clip « ${clip.title} » ajouté à la timeline.`);
        });
      });
      return;
    }

    if (this.activeTab === 'templates') {
      el.innerHTML = `
        <div class="panel-header">
          <h3>Modèles personnalisables</h3>
          <p>Démarrez en un clic avec une séquence complète : clips, filtres, transitions et musique.</p>
        </div>
        <div class="stack-list">
          ${PROJECT_TEMPLATES.map(
            (tpl) => `
            <button class="feature-card" data-apply-template="${tpl.id}">
              <div class="feature-card-top">
                <strong>${tpl.name}</strong>
                <span class="pill">${tpl.tag}</span>
              </div>
              <p>${tpl.description}</p>
            </button>
          `
          ).join('')}
        </div>
      `;

      el.querySelectorAll('[data-apply-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.applyTemplate(btn.dataset.applyTemplate);
          this.syncSlidersFromState();
          this.notify('Modèle appliqué sur la timeline !');
        });
      });
      return;
    }

    if (this.activeTab === 'filters') {
      el.innerHTML = `
        <div class="panel-header">
          <h3>Filtres & LUTs GPU</h3>
          <p>Exécutés dans le fragment shader WGSL sans latence.</p>
        </div>
        <div class="preset-grid">
          ${FILTER_PRESETS.map(
            (p) => `
            <button class="preset-card ${this.state.effects.filterPreset === p.id ? 'active' : ''}" data-preset="${p.id}">
              <span class="preset-dot" style="background:${p.accent}"></span>
              <strong>${p.name}</strong>
              <small>${p.badge}</small>
            </button>
          `
          ).join('')}
        </div>
      `;

      el.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.setEffect('filterPreset', Number(btn.dataset.preset));
          this.renderLibraryTab();
        });
      });
      return;
    }

    if (this.activeTab === 'transitions') {
      el.innerHTML = `
        <div class="panel-header">
          <h3>Transitions WebGPU</h3>
          <p>Appliquées automatiquement à chaque raccord entre deux clips vidéo.</p>
        </div>
        <div class="stack-list">
          ${TRANSITION_TYPES.map(
            (tr) => `
            <button class="feature-card ${this.state.effects.transitionType === tr.id ? 'active' : ''}" data-trans="${tr.id}">
              <div class="feature-card-top">
                <strong>${tr.name}</strong>
                <span class="pill">${this.state.effects.transitionType === tr.id ? 'Actif' : 'Choisir'}</span>
              </div>
              <p>${tr.desc}</p>
            </button>
          `
          ).join('')}
        </div>
      `;

      el.querySelectorAll('[data-trans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.setEffect('transitionType', Number(btn.dataset.trans));
          this.renderLibraryTab();
          this.notify('Transition GPU mise à jour.');
        });
      });
      return;
    }

    if (this.activeTab === 'ai') {
      const enhanceOn = this.state.effects.aiEnhance > 0.1;
      el.innerHTML = `
        <div class="panel-header">
          <h3>Assistant IA Nova</h3>
          <p>Automatisez les tâches longues en un seul clic.</p>
        </div>
        <div class="stack-list">
          <div class="ai-action-card">
            <div>
              <strong>✂️ Supprimer les silences</strong>
              <p>Analyse RMS Web Audio pour couper automatiquement les temps morts (testez sur le clip Podcast ou votre vidéo).</p>
            </div>
            <button class="btn-primary" id="btn-ai-silences">Analyser & Couper</button>
          </div>

          <div class="ai-action-card">
            <div>
              <strong>✨ Amélioration Vidéo IA</strong>
              <p>Active le filtre de netteté adaptative (Unsharp Mask WGSL) et l'équilibre colorimétrique.</p>
            </div>
            <button class="btn-primary ${enhanceOn ? 'active-state' : ''}" id="btn-ai-enhance">
              ${enhanceOn ? 'Désactiver IA Enhance' : 'Activer IA Enhance'}
            </button>
          </div>

          <div class="ai-action-card">
            <div>
              <strong>💬 Sous-titres automatiques</strong>
              <p>Génère des sous-titres synchronisés et animés sur la timeline.</p>
              <div class="style-chips">
                ${SUBTITLE_STYLES.map(
                  (st) => `
                  <button class="chip ${this.state.subtitleStyle === st.id ? 'active' : ''}" data-sub-style="${st.id}">
                    ${st.name}
                  </button>
                `
                ).join('')}
              </div>
            </div>
            <button class="btn-primary" id="btn-ai-subtitles">Générer les sous-titres</button>
          </div>
        </div>
      `;

      el.querySelector('#btn-ai-silences').addEventListener('click', async () => {
        const res = await runAutoRemoveSilences(this.state);
        if (res.removedSeconds > 0) {
          const prevDur = Math.max(1, this.state.getTotalDuration());
          this.state.videoClips = res.videoClips;
          this.state.repackVideoClips();
          const newVidDur = this.state.videoClips.reduce((m, c) => Math.max(m, c.start + c.duration), 0);
          const ratio = newVidDur > 0 ? Math.min(1, newVidDur / prevDur) : 1;
          this.state.subtitles = this.state.subtitles.map((s) => ({
            ...s,
            start: Number((s.start * ratio).toFixed(2)),
            duration: Number(Math.max(0.8, s.duration * ratio).toFixed(2)),
          }));
          this.state.currentTime = Math.min(this.state.currentTime, this.state.getTotalDuration());
          this.state.emit('clips');
          this.notify(`IA : ${res.removedSeconds}s de silences supprimées (${res.cutsMade} segments conservés).`);
        } else {
          this.notify('Aucun silence détecté sur les clips actuels (ajoutez « Vlog Podcast Studio » ou un média vocal).');
        }
      });

      el.querySelector('#btn-ai-enhance').addEventListener('click', () => {
        const next = computeAiEnhanceProfile(this.state.effects);
        this.state.setEffects(next);
        this.syncSlidersFromState();
        this.renderLibraryTab();
        this.notify(next.aiEnhance > 0.1 ? 'Amélioration IA activée dans le shader !' : 'Amélioration IA désactivée.');
      });

      el.querySelectorAll('[data-sub-style]').forEach((chip) => {
        chip.addEventListener('click', () => {
          this.state.setSubtitleStyle(chip.dataset.subStyle);
          this.renderLibraryTab();
        });
      });

      el.querySelector('#btn-ai-subtitles').addEventListener('click', () => {
        const subs = generateAutoSubtitles(this.state, this.state.subtitleStyle);
        this.state.setSubtitles(subs, this.state.subtitleStyle);
        this.notify(`${subs.length} sous-titres générés automatiquement !`);
      });
      return;
    }

    if (this.activeTab === 'music') {
      el.innerHTML = `
        <div class="panel-header">
          <h3>Musiques libres de droits</h3>
          <p>Synthétisées via Web Audio API et synchronisées avec votre lecture.</p>
        </div>
        <div class="stack-list">
          ${MUSIC_TRACKS.map((m) => {
            const active = this.state.musicTrack?.id === m.id;
            return `
              <button class="feature-card ${active ? 'active' : ''}" data-music="${m.id}">
                <div class="feature-card-top">
                  <strong>♪ ${m.title}</strong>
                  <span class="pill">${m.bpm} BPM</span>
                </div>
                <p>${m.mood}</p>
              </button>
            `;
          }).join('')}
          <button class="feature-card ${!this.state.musicTrack ? 'active' : ''}" data-music="none">
            <div class="feature-card-top">
              <strong>🔇 Aucune musique</strong>
              <span class="pill">Muet</span>
            </div>
            <p>Retirer la piste musicale de la timeline.</p>
          </button>
        </div>
      `;

      el.querySelectorAll('[data-music]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.music === 'none' ? null : btn.dataset.music;
          this.state.setMusicTrack(id);
          this.renderLibraryTab();
          this.notify(id ? 'Piste musicale appliquée.' : 'Musique retirée.');
        });
      });
      return;
    }

    if (this.activeTab === 'shader') {
      const escaped = (this.pipeline.shaderSource || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      el.innerHTML = `
        <div class="panel-header">
          <h3>Pipeline WebGPU & WGSL</h3>
          <p>Backend : <strong>${this.pipeline.adapterInfo}</strong></p>
        </div>
        <div class="shader-meta">
          <code>src/engine/shaders/video-fx.wgsl</code>
          <span>Uniforms : 64 octets • 2 textures + sampler</span>
        </div>
        <pre class="shader-code"><code>${escaped}</code></pre>
      `;
    }
  }
}
