# Nova Studio

**Nova Studio** est un prototype fonctionnel d'application de montage vidéo moderne, fluide et accessible à tous, propulsé par un pipeline de rendu **WebGPU / WGSL** temps réel.

## Fonctionnalités incluses dans le prototype

- **Pipeline WebGPU & Shaders WGSL** ([video-fx.wgsl](src/engine/shaders/video-fx.wgsl), [webgpu-pipeline.js](src/engine/webgpu-pipeline.js)) :
  - Étalonnage colorimétrique temps réel (exposition, contraste, saturation, température, vignette).
  - Filtres créatifs en un clic (*Cinéma Teal & Orange*, *Cyberpunk Néon*, *Film 90s*, *Noir & Blanc*, *Coucher de soleil*).
  - Effets spéciaux GPU (aberration chromatique, grain pellicule, netteté/clarté adaptative).
  - Transitions temps réel entre clips (*Fondu enchaîné*, *Balayage*, *Zoom Dynamique*, *Glitch*).
  - Repli automatique sur **Canvas 2D** si WebGPU n'est pas disponible sur le navigateur, avec inspecteur de pipeline et code WGSL intégré.
- **Timeline multipiste interactive** :
  - Pistes Vidéo, Audio/Musique et Sous-titres.
  - Lecture/Pause, scrubbing de la tête de lecture, découpe de clip (`S`), suppression (`Suppr`), zoom timeline et import de vidéos/audios locaux (`.mp4`, `.webm`, `.mp3`, `.wav`).
  - Clips de démonstration animés en temps réel intégrés pour tester immédiatement sans fichier externe.
- **Outils IA intégrés** ([ai-tools.js](src/engine/ai-tools.js)) :
  - **Suppression automatique des silences** par analyse d'enveloppe RMS (Web Audio API sur vos fichiers ou piste de démonstration).
  - **Sous-titres automatiques animés** avec styles personnalisables (*Pop*, *Cinéma*, *Néon*, *Minimal*).
  - **Amélioration vidéo IA** (contraste adaptatif, balance des couleurs et accentuation de netteté dans le shader).
- **Modèles personnalisables (Templates)** : *Reel / TikTok Dynamique*, *YouTube Intro*, *Vlog Cinématique*, *Promo Produit*.
- **Musiques générées via Web Audio API** synchronisées avec la lecture et **Export vidéo WebM** via `MediaRecorder`.

## Lancer le prototype

Aucun build ni `node_modules` requis (Python 3 suffit) :

```bash
python server.py
```

Puis ouvrez [http://localhost:8080](http://localhost:8080) dans Chrome, Edge ou un navigateur compatible WebGPU.
