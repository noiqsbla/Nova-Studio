/**
 * Nova Studio — Interface de la Timeline multipiste interactive
 * Gère la règle temporelle, le scrubbing de la tête de lecture, les pistes Vidéo / Sous-titres / Musique.
 */

export function formatTimecode(sec) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s % 1) * 30);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export class TimelineUI {
  constructor(projectState, onSeek) {
    this.state = projectState;
    this.onSeek = onSeek;

    this.tracksViewport = document.getElementById('timeline-tracks-viewport');
    this.rulerEl = document.getElementById('timeline-ruler');
    this.videoTrackEl = document.getElementById('track-video');
    this.subTrackEl = document.getElementById('track-subtitles');
    this.audioTrackEl = document.getElementById('track-audio');
    this.playheadEl = document.getElementById('timeline-playhead');
    this.timecodeEl = document.getElementById('timecode-display');
    this.durationEl = document.getElementById('duration-display');

    this.isScrubbing = false;
    this._bindScrubbing();
  }

  _bindScrubbing() {
    const scrubFromEvent = (e) => {
      const rect = this.rulerEl.getBoundingClientRect();
      const x = Math.max(0, e.clientX - rect.left);
      const t = Math.min(this.state.getTotalDuration(), x / this.state.zoomPxPerSec);
      this.onSeek(t);
    };

    this.rulerEl.addEventListener('pointerdown', (e) => {
      this.isScrubbing = true;
      this.rulerEl.setPointerCapture(e.pointerId);
      scrubFromEvent(e);
    });

    this.rulerEl.addEventListener('pointermove', (e) => {
      if (!this.isScrubbing) return;
      scrubFromEvent(e);
    });

    this.rulerEl.addEventListener('pointerup', (e) => {
      if (!this.isScrubbing) return;
      this.isScrubbing = false;
      this.rulerEl.releasePointerCapture(e.pointerId);
    });
  }

  render() {
    const totalDur = Math.max(12, Math.ceil(this.state.getTotalDuration() + 2));
    const px = this.state.zoomPxPerSec;
    const totalWidth = Math.max(820, totalDur * px);

    this.rulerEl.style.width = `${totalWidth}px`;
    this.videoTrackEl.style.width = `${totalWidth}px`;
    this.subTrackEl.style.width = `${totalWidth}px`;
    this.audioTrackEl.style.width = `${totalWidth}px`;

    // 1. Règle temporelle
    this.rulerEl.innerHTML = '';
    for (let s = 0; s <= totalDur; s++) {
      const tick = document.createElement('div');
      tick.className = 'ruler-tick';
      tick.style.left = `${s * px}px`;
      tick.innerHTML = `<span>${s}s</span>`;
      this.rulerEl.appendChild(tick);
    }

    // 2. Piste Vidéo
    this.videoTrackEl.innerHTML = '';
    this.state.videoClips.forEach((clip, idx) => {
      const el = document.createElement('div');
      el.className = `timeline-clip video-clip ${clip.id === this.state.selectedClipId ? 'selected' : ''}`;
      el.style.left = `${clip.start * px}px`;
      el.style.width = `${Math.max(24, clip.duration * px - 3)}px`;
      el.style.setProperty('--clip-accent', clip.color || '#7c3aed');
      el.innerHTML = `
        <div class="clip-label">${clip.title}</div>
        <div class="clip-meta">${clip.duration.toFixed(1)}s</div>
      `;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.state.selectedClipId = clip.id;
        this.state.emit('select');
      });
      this.videoTrackEl.appendChild(el);

      // Badge de transition entre deux clips
      if (idx < this.state.videoClips.length - 1 && this.state.effects.transitionType > 0) {
        const badge = document.createElement('div');
        badge.className = 'transition-node';
        badge.title = 'Transition GPU active';
        badge.style.left = `${(clip.start + clip.duration) * px - 11}px`;
        badge.textContent = '✦';
        this.videoTrackEl.appendChild(badge);
      }
    });

    // 3. Piste Sous-titres
    this.subTrackEl.innerHTML = '';
    this.state.subtitles.forEach((sub) => {
      const el = document.createElement('div');
      el.className = 'timeline-clip subtitle-clip';
      el.style.left = `${sub.start * px}px`;
      el.style.width = `${Math.max(36, sub.duration * px - 3)}px`;
      el.innerHTML = `<div class="clip-label">CC ${sub.text}</div>`;
      el.addEventListener('click', () => this.onSeek(sub.start + 0.05));
      this.subTrackEl.appendChild(el);
    });

    // 4. Piste Audio / Musique
    this.audioTrackEl.innerHTML = '';
    if (this.state.musicTrack) {
      const dur = this.state.getTotalDuration();
      const el = document.createElement('div');
      el.className = 'timeline-clip audio-clip';
      el.style.left = '0px';
      el.style.width = `${Math.max(80, dur * px)}px`;
      el.style.setProperty('--clip-accent', this.state.musicTrack.color);
      el.innerHTML = `
        <div class="clip-label">♪ ${this.state.musicTrack.title} • ${this.state.musicTrack.bpm} BPM</div>
        <div class="audio-wave-pattern"></div>
      `;
      this.audioTrackEl.appendChild(el);
    }

    this.updatePlayhead();
  }

  updatePlayhead() {
    const x = this.state.currentTime * this.state.zoomPxPerSec;
    this.playheadEl.style.transform = `translateX(${x}px)`;
    this.timecodeEl.textContent = formatTimecode(this.state.currentTime);
    this.durationEl.textContent = formatTimecode(this.state.getTotalDuration());
  }
}
