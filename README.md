<<<<<<< HEAD
# seoul-voxel-atlas
=======
# Seoul Voxel Atlas

Interactive 3D voxel topography map of Seoul with land-use zone filters, 25-Gu district focus, architectural Han River bridges, Hologram mode, and a flat Seoul Metro transit view.

## Overview

Seoul Voxel Atlas is a browser-based 3D geographic visualization built with Three.js and Vite. Click any block, landmark, or district pin to inspect elevation and spotlight its 3D boundary, or pivot straight into a flat transit board without leaving the viewport.

## Highlights

- **3D Voxel Topography**: Continuous elevation across Seoul's 25 Gus (81 Dongs) and surrounding Gyeonggi/Incheon peaks, with 12 voxel landmarks and 9 architectural Han River bridges.
- **Pure-Geography Zone Filters**: Toggle or solo `GREEN`, `COMMERCE`, `HOUSING`, and `NONE` by color without removing terrain elevation.
- **Live Density & Slicing**: Switch between `1×` (`128×112`) and `5×` (`252×220`) grids at runtime with elevation scale and cut-plane sliders.
- **Diorama, Hologram & Metro Modes**: Switch between warm beige diorama, dark blue volumetric hologram, and a flat top-down Seoul Metro map (Lines 1, 2, 3, 4, 5, 7, and 9).

## Installation

```bash
npm install
```

Requires **Node.js 18+** and a modern WebGL-capable desktop or mobile browser.

## Usage

Launch locally:

```bash
npm run dev
```

Or build and preview the production bundle:

```bash
npm run build && npm run preview
```

Drag to orbit, scroll/pinch to zoom, click blocks or district pins to focus, and click the compass to align North-Up.

| Key | Action |
| --- | --- |
| `H` / `B` | Toggle Hologram mode |
| `M` | Toggle flat top-down Metro mode |
| `1`–`4` | Toggle `GREEN`, `COMMERCE`, `HOUSING`, `NONE` zone colors |
| `G` | Cycle admin overlays (`OFF`, `25 GU`, `81 DONG`) |
| `R` / `L` / `S` | Toggle auto-spin, landmark callouts, or 3D station markers |
| `Space` / `Esc` | Reset camera or clear selection |

## Feedback

Please use the Issues tab to report bugs, request features, or share feedback.
>>>>>>> a159332 (Initial commit: Seoul Voxel Atlas)
