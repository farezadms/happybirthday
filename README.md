<p align="center">
  <img src="<img width="1600" height="1088" alt="flower" src="https://github.com/user-attachments/assets/db378585-eb19-44e1-b842-1d96363d2efb" />" alt="ASCII Flower Bouquet" width="520">
</p>



# Happy Birthday - Interactive ASCII Greeting Web

A lightweight, static, interactive birthday greeting web application built with vanilla HTML, CSS, and JavaScript. Features multi-stage ASCII animations, pastel themes, a timeline of memories, a wishes drawer with an ASCII portrait/GIF renderer, and automated GitHub Pages deployment.

## Features

- **3D ASCII Envelope:** Interactive opening and reverse-closing envelope animation with fireworks.
- **ASCII Birthday Cake:** Interactive candle-blowing stage before revealing the main greeting.
- **Procedural ASCII Lily Bouquet:** Vector-rendered blooming lilies, 3D paper wrap, ribbon bow, palette switcher, and ambient background flowers.
- **Memories Timeline:** Scroll-driven SVG path, color morphing transitions, and zoomable lightbox gallery.
- **Wishes & ASCII Portrait:** Lantern night sky background, dancing ASCII celebration, expandable letter modal, polaroid collage, and a real-time true-color ASCII portrait renderer supporting both static images and animated GIFs.
- **6 Pastel Themes:** `rose`, `peach`, `lavender`, `sage`, `sky`, and `burgundy` (selectable via `data.js` or `?theme=<name>`).
- **Private Material Separation:** Supports pulling personal data (`data.js`, `foto/`, `music/`) from a separate private repository during GitHub Actions build without exposing private assets in the public repository.

## Project Structure

```text
.
├── index.html             # Main application entry
├── style.css              # Styling & 6 pastel themes
├── app.js                 # Core navigation, audio, timeline & modal logic
├── data.js                # Editable greeting text, theme & media paths
├── envelope-ascii.js      # 3D ASCII envelope & fireworks engine
├── bouquet.js             # Procedural ASCII lily bouquet, wrap & ribbon
├── bg-flowers.js          # Background 3D ASCII blooming flowers
├── lantern-bg.js          # Atmospheric ASCII night sky & lanterns
├── portrait-ascii.js      # True-color ASCII portrait & animated GIF engine
├── cake.html              # Interactive ASCII birthday cake stage
├── editor.html            # Browser-based content editor
└── .github/workflows/
    └── deploy-pages.yml   # GitHub Pages build & private material merge
```

## Quick Start

1. Clone this repository:
   ```bash
   git clone https://github.com/farezadms/happybirthday.git
   cd happybirthday
   ```
2. Edit `data.js` (or open `editor.html` via a local HTTP server) to customize the recipient name, greeting text, theme, photos, and music.
3. Serve the folder locally (e.g., `npx serve .` or `python -m http.server 8000`) and open `http://localhost:8000`.

## URL Parameters

- `?n=Name` — Override the recipient name dynamically.
- `?theme=rose|peach|lavender|sage|sky|burgundy` - Override the active color theme.
- `?t=0` — Jump directly to the flower bouquet stage.

## Deployment (GitHub Pages)

This repository includes `.github/workflows/deploy-pages.yml` for automatic deployment to GitHub Pages:

1. Go to **Settings -> Pages** and set **Source** to **GitHub Actions**.
2. *(Optional)* To keep personal photos, music, and `data.js` in a separate private repository:
   - Add a **Repository Variable** named `MATERIAL_REPO` with value `username/private-repo-name`.
   - Add a **Repository Secret** named `MATERIAL_TOKEN` with a Personal Access Token that has read access to that private repository.

## License

This project is licensed under the [MIT License](LICENSE).
