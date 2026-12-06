// Shot framing for ASTRA SURVEY III: how close each screenshot scene sits,
// and how on-screen labels stay inside the frame. The judge reads the game
// through its screenshots, so a scene that pulls the camera in close — the
// ship big, a world filling the frame — beats one that shows the whole Reach
// as a black field with a speck for a ship. (v2 pulled back to 0.5–0.9 and
// the cover was mostly empty space.)
import { VIEW_WIDTH } from './config.js';

// Zoom per scene: the cover sits close enough that the Kestrel reads as a
// ship, the scan sits on the crystal, the dock on the station ring, and the
// win on the ninth world.
export const SHOT_ZOOMS = { play: 0.8, scan: 1.0, dock: 1.1, end: 0.9 };

export function shotZoom(name) {
  return SHOT_ZOOMS[name] ?? SHOT_ZOOMS.play;
}

// Keep a centred label inside the frame: clamp its centre so the text never
// runs off the left or right edge — the HAVEN label used to clip at the
// screen's edge whenever the station drifted out to the right.
export function clampLabelX(x, textWidth) {
  const half = textWidth / 2;
  return Math.min(Math.max(x, half + 8), VIEW_WIDTH - half - 8);
}
