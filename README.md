# Nova Studio

**Nova Studio** est une application de montage vidéo moderne, fluide et accessible à tous, propulsée par un pipeline de rendu **WebGPU / WGSL** temps réel et des outils d'**Intelligence Artificielle** intégrés.

---

## Aperçu de l'interface

### Espace de travail principal (Timeline multipiste, aperçu WebGPU & étalonnage)
![Interface principale de Nova Studio](docs/screenshots/nova-studio-overview.png)

### Assistant IA intégré (Suppression des silences, amélioration vidéo & sous-titres auto)
![Assistant IA Nova](docs/screenshots/nova-studio-ai.png)

### Inspecteur du Pipeline WebGPU & Shader WGSL en direct
![Pipeline WebGPU et Shader WGSL](docs/screenshots/nova-studio-wgsl.png)

---

## Fonctionnalités incluses dans le prototype

- **Pipeline WebGPU & Shaders WGSL** ([video-fx.wgsl](src/engine/shaders/video-fx.wgsl), [webgpu-pipeline.js](src/engine/webgpu-pipeline.js)) :
  - Étalonnage colorimétrique temps réel (exposition, contraste, saturation, température, vignette).
  - Filtres créatifs en un clic (*Cinéma Teal & Orange*, *Cyberpunk Néon*, *Film 90s*, *Noir & Blanc*, *Sunset*).
  - Effets spéciaux GPU (aberration chromatique, grain pellicule, netteté/clarté adaptative *Unsharp Mask*).
  - Transitions temps réel entre clips (*Fondu enchaîné*, *Balayage*, *Zoom Dynamique*, *Glitch*).
  - Repli automatique sur **Canvas 2D** si WebGPU n'est pas disponible sur le navigateur, avec inspecteur de pipeline et code WGSL intégré.
- **Timeline multipiste interactive** ([timeline.js](src/ui/timeline.js)) :
  - Pistes Vidéo, Sous-titres et Audio/Musique.
  - Lecture/Pause (`Espace`), scrubbing de la tête de lecture, découpe de clip (`S`), suppression (`Suppr`), zoom timeline et import de vidéos locales (`.mp4`, `.webm`).
  - Clips de démonstration animés 60 FPS intégrés pour tester immédiatement sans fichier externe.
- **Outils IA intégrés** ([ai-tools.js](src/engine/ai-tools.js)) :
  - **Suppression automatique des silences** par analyse d'enveloppe RMS (Web Audio API sur vos fichiers ou piste de démonstration).
  - **Sous-titres automatiques animés** avec 4 styles (*TikTok Pop*, *Cinéma*, *Cyber Néon*, *Minimal*).
  - **Amélioration vidéo IA** (contraste adaptatif, balance des couleurs et accentuation de netteté dans le shader WGSL).
- **Modèles personnalisables (Templates)** : *YouTube Intro Pro*, *Reel / TikTok Viral*, *Vlog Cinématique*, *Promo Produit*.
- **Musiques générées via Web Audio API** synchronisées avec la lecture et **Export vidéo WebM** via `MediaRecorder`.

---

## Structure du projet

```text
Nova Studio/
├── index.html                        # Interface principale de l'éditeur
├── server.py                         # Serveur local léger (Python 3, sans dépendances)
├── styles/
│   └── main.css                      # Design system sombre moderne
├── src/
│   ├── main.js                       # Boucle de rendu 60 FPS, lecture, raccourcis & export WebM
│   ├── engine/
│   │   ├── shaders/
│   │   │   └── video-fx.wgsl         # Shader WebGPU (étalonnage, filtres, FX, transitions, netteté IA)
│   │   ├── webgpu-pipeline.js        # Initialisation WebGPU, uniform buffer 64B & repli Canvas 2D
│   │   ├── demo-media.js             # Scènes vidéo procédurales 60 FPS & synthé musical Web Audio
│   │   └── ai-tools.js               # Détection de silences RMS, sous-titres auto & profil IA
│   ├── state/
│   │   └── project-state.js          # Gestion des pistes, clips, modèles et découpes
│   └── ui/
│       ├── timeline.js               # Rendu et interactions de la timeline multipiste
│       └── inspector.js              # Panneaux Bibliothèque, Modèles, IA, Musiques & WGSL
└── docs/
    └── screenshots/                  # Captures d'écran pour la documentation
```

---

## Lancer le prototype en local

Aucun build ni `node_modules` requis (Python 3 suffit) :

```bash
python server.py
```

Puis ouvrez [http://localhost:8080](http://localhost:8080) dans Chrome, Edge ou un navigateur compatible WebGPU.
