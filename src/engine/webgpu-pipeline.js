/**
 * Nova Studio — Moteur de rendu WebGPU (avec repli automatique Canvas 2D)
 * Charge le shader WGSL `src/engine/shaders/video-fx.wgsl`, gère les textures vidéo
 * et le buffer d'uniforms 64 octets pour le rendu temps réel 60 FPS.
 */

export const DEFAULT_EFFECTS = {
  exposure: 0.0,
  contrast: 1.0,
  saturation: 1.0,
  temperature: 0.0,
  vignette: 0.18,
  chromaticAberration: 0.0,
  grain: 0.06,
  aiEnhance: 0.0,
  filterPreset: 0,
  transitionType: 1,
};

export const FILTER_PRESETS = [
  { id: 0, name: 'Original', badge: 'Naturel', accent: '#94a3b8' },
  { id: 1, name: 'Cinéma', badge: 'Teal & Orange', accent: '#f59e0b' },
  { id: 2, name: 'Cyberpunk', badge: 'Néon', accent: '#c084fc' },
  { id: 3, name: 'Vintage 90s', badge: 'Pellicule', accent: '#fb923c' },
  { id: 4, name: 'Noir & Blanc', badge: 'Contraste', accent: '#e2e8f0' },
  { id: 5, name: 'Sunset', badge: 'Chaud', accent: '#f43f5e' },
];

export const TRANSITION_TYPES = [
  { id: 0, name: 'Coupe sèche', desc: 'Passage instantané' },
  { id: 1, name: 'Fondu enchaîné', desc: 'Crossfade fluide GPU' },
  { id: 2, name: 'Balayage', desc: 'Wipe directionnel doux' },
  { id: 3, name: 'Zoom Dynamique', desc: 'Zoom + aberration' },
  { id: 4, name: 'Glitch', desc: 'Distorsion numérique' },
];

export class NovaWebGPUPipeline {
  constructor(canvas) {
    this.canvas = canvas;
    this.backend = 'initializing';
    this.adapterInfo = 'Initialisation...';
    this.shaderSource = '';
    this.width = canvas.width || 1280;
    this.height = canvas.height || 720;

    // Ressources WebGPU
    this.device = null;
    this.context = null;
    this.pipeline = null;
    this.sampler = null;
    this.uniformBuffer = null;
    this.uniformData = new Float32Array(16); // 64 bytes alignés
    this.texA = null;
    this.texB = null;
    this.bindGroup = null;

    // Repli Canvas 2D
    this.ctx2d = null;
    this.frameCount = 0;
    this.lastFpsTime = performance.now();
    this.fps = 60;
  }

  async init() {
    // 1. Charger le code WGSL réel (aussi affiché dans l'inspecteur shader)
    try {
      const resp = await fetch('./src/engine/shaders/video-fx.wgsl');
      this.shaderSource = await resp.text();
    } catch (err) {
      console.warn('Impossible de charger video-fx.wgsl:', err);
      this.shaderSource = '// Erreur de chargement du shader WGSL';
    }

    // 2. Tenter d'initialiser WebGPU
    if ('gpu' in navigator && this.shaderSource.includes('@fragment')) {
      try {
        const adapter = await navigator.gpu.requestAdapter({
          powerPreference: 'high-performance',
        });
        if (!adapter) throw new Error('Aucun adaptateur WebGPU disponible');

        this.device = await adapter.requestDevice();
        this.context = this.canvas.getContext('webgpu');
        if (!this.context) throw new Error('Contexte WebGPU indisponible sur ce canvas');

        const format = navigator.gpu.getPreferredCanvasFormat();
        this.context.configure({
          device: this.device,
          format,
          alphaMode: 'premultiplied',
        });

        const shaderModule = this.device.createShaderModule({
          label: 'Nova Studio Video FX WGSL',
          code: this.shaderSource,
        });

        // Vérifier les erreurs de compilation WGSL
        if (shaderModule.getCompilationInfo) {
          const info = await shaderModule.getCompilationInfo();
          const errors = info.messages.filter((m) => m.type === 'error');
          if (errors.length > 0) {
            throw new Error(`Erreur WGSL: ${errors.map((e) => e.message).join('; ')}`);
          }
        }

        this.pipeline = this.device.createRenderPipeline({
          label: 'Nova Studio Render Pipeline',
          layout: 'auto',
          vertex: {
            module: shaderModule,
            entryPoint: 'vs_main',
          },
          fragment: {
            module: shaderModule,
            entryPoint: 'fs_main',
            targets: [{ format }],
          },
          primitive: {
            topology: 'triangle-list',
          },
        });

        this.sampler = this.device.createSampler({
          magFilter: 'linear',
          minFilter: 'linear',
          addressModeU: 'clamp-to-edge',
          addressModeV: 'clamp-to-edge',
        });

        this.uniformBuffer = this.device.createBuffer({
          label: 'Nova EffectUniforms (64B)',
          size: 64,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        this._allocateTextures(this.width, this.height);

        const info = adapter.info || {};
        this.adapterInfo = [info.vendor, info.architecture, info.description]
          .filter(Boolean)
          .join(' • ') || 'GPU WebGPU Actif';
        this.backend = 'webgpu';
        return { backend: this.backend, adapterInfo: this.adapterInfo };
      } catch (err) {
        console.warn('[Nova WebGPU] Bascule sur le moteur Canvas 2D:', err.message);
      }
    }

    // 3. Repli automatique Canvas 2D (garantit que le prototype tourne partout)
    this.ctx2d = this.canvas.getContext('2d');
    this.backend = 'canvas2d-fallback';
    this.adapterInfo = 'Canvas 2D (Repli automatique — shader WGSL prêt pour WebGPU)';
    return { backend: this.backend, adapterInfo: this.adapterInfo };
  }

  _allocateTextures(width, height) {
    this.texA?.destroy?.();
    this.texB?.destroy?.();

    const desc = {
      size: [width, height, 1],
      format: 'rgba8unorm',
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    };

    this.texA = this.device.createTexture({ ...desc, label: 'VideoSourceA' });
    this.texB = this.device.createTexture({ ...desc, label: 'VideoSourceB' });

    this.bindGroup = this.device.createBindGroup({
      label: 'Nova FX BindGroup',
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.sampler },
        { binding: 1, resource: this.texA.createView() },
        { binding: 2, resource: this.texB.createView() },
        { binding: 3, resource: { buffer: this.uniformBuffer } },
      ],
    });
  }

  /**
   * Rend une frame vidéo (sourceA + sourceB optionnelle en transition) avec tous les effets.
   */
  renderFrame(sourceA, sourceB, effects, transitionProgress = 0, timeSec = 0) {
    this._tickFps();

    const u = this.uniformData;
    u[0] = effects.exposure;
    u[1] = effects.contrast;
    u[2] = effects.saturation;
    u[3] = effects.temperature;
    u[4] = effects.vignette;
    u[5] = effects.chromaticAberration;
    u[6] = effects.grain;
    u[7] = effects.aiEnhance;
    u[8] = transitionProgress;
    u[9] = effects.transitionType;
    u[10] = timeSec;
    u[11] = effects.filterPreset;
    u[12] = this.width;
    u[13] = this.height;
    u[14] = 0;
    u[15] = 0;

    if (this.backend === 'webgpu' && this.device && this.pipeline) {
      this._renderWebGPU(sourceA, sourceB);
    } else if (this.ctx2d) {
      this._renderFallback2D(sourceA, sourceB, effects, transitionProgress);
    }
  }

  _renderWebGPU(sourceA, sourceB) {
    if (sourceA) {
      this.device.queue.copyExternalImageToTexture(
        { source: sourceA },
        { texture: this.texA },
        [this.width, this.height]
      );
    }
    if (sourceB) {
      this.device.queue.copyExternalImageToTexture(
        { source: sourceB },
        { texture: this.texB },
        [this.width, this.height]
      );
    }

    this.device.queue.writeBuffer(this.uniformBuffer, 0, this.uniformData);

    const encoder = this.device.createCommandEncoder();
    const view = this.context.getCurrentTexture().createView();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view,
          clearValue: { r: 0.04, g: 0.05, b: 0.08, a: 1.0 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });

    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(3, 1, 0, 0);
    pass.end();

    this.device.queue.submit([encoder.finish()]);
  }

  _renderFallback2D(sourceA, sourceB, fx, t) {
    const ctx = this.ctx2d;
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // Filtres CSS équivalents pour aperçu fluide en mode repli
    const brightness = Math.pow(2, fx.exposure) * (1 + fx.aiEnhance * 0.06);
    const contrast = fx.contrast * (1 + fx.aiEnhance * 0.18);
    const saturate = fx.saturation * (fx.filterPreset === 4 ? 0 : 1 + fx.aiEnhance * 0.12);
    const sepia = fx.filterPreset === 3 ? 0.35 : fx.filterPreset === 5 ? 0.22 : 0;
    const hue = fx.temperature * 18 + (fx.filterPreset === 2 ? 22 : 0);

    ctx.filter = `brightness(${brightness.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${saturate.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue.toFixed(1)}deg)`;

    if (sourceA) {
      ctx.drawImage(sourceA, 0, 0, w, h);
    }

    if (sourceB && t > 0.001 && fx.transitionType !== 0) {
      ctx.save();
      if (fx.transitionType === 1) {
        ctx.globalAlpha = t;
        ctx.drawImage(sourceB, 0, 0, w, h);
      } else if (fx.transitionType === 2) {
        ctx.beginPath();
        ctx.rect(0, 0, w * t, h);
        ctx.clip();
        ctx.drawImage(sourceB, 0, 0, w, h);
      } else if (fx.transitionType === 3) {
        const s = 1.3 - 0.3 * t;
        ctx.globalAlpha = t;
        ctx.translate(w / 2, h / 2);
        ctx.scale(s, s);
        ctx.drawImage(sourceB, -w / 2, -h / 2, w, h);
      } else {
        ctx.globalAlpha = t;
        const shift = Math.sin(t * Math.PI) * 24;
        ctx.drawImage(sourceB, shift, 0, w, h);
      }
      ctx.restore();
    }

    ctx.filter = 'none';

    // Vignette
    if (fx.vignette > 0.01) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.65);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(fx.vignette * 0.78).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  _tickFps() {
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastFpsTime >= 500) {
      this.fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsTime));
      this.frameCount = 0;
      this.lastFpsTime = now;
    }
  }

  getUniformSnapshot() {
    return {
      exposure: this.uniformData[0].toFixed(2),
      contrast: this.uniformData[1].toFixed(2),
      saturation: this.uniformData[2].toFixed(2),
      temperature: this.uniformData[3].toFixed(2),
      vignette: this.uniformData[4].toFixed(2),
      chromaticAberration: this.uniformData[5].toFixed(2),
      grain: this.uniformData[6].toFixed(2),
      aiEnhance: this.uniformData[7].toFixed(2),
      transitionProgress: this.uniformData[8].toFixed(2),
      transitionType: Math.round(this.uniformData[9]),
      filterPreset: Math.round(this.uniformData[11]),
    };
  }
}
