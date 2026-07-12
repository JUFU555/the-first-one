/**
 * Boot: canvas, loop, input, audio, scenes, iOS guards, PWA service worker.
 */

import { Loop } from "./engine/loop";
import { Renderer } from "./engine/renderer";
import { Input } from "./engine/input";
import { Audio } from "./engine/audio/audio";
import { clearSave, loadSave, defaultSave, writeSave } from "./engine/save";
import { TitleScene } from "./game/scenes/title";
import { PlayScene } from "./game/scenes/play";
import { SONGS } from "./data/music/songs";
import { drawText } from "./engine/font";

const DEBUG = new URLSearchParams(location.search).has("debug");

// ---- iOS guards: no scroll, no zoom, no callout --------------------------
document.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturestart" as keyof DocumentEventMap, (e) => e.preventDefault());
document.addEventListener("dblclick", (e) => e.preventDefault());

// portrait warning
function checkOrientation(): void {
  const portrait = window.innerHeight > window.innerWidth;
  document.body.classList.toggle("portrait", portrait);
}
window.addEventListener("resize", checkOrientation);
window.addEventListener("orientationchange", checkOrientation);
checkOrientation();

// ---- boot -----------------------------------------------------------------
const canvas = document.getElementById("screen") as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const input = new Input();
input.attachTouch();
const audio = new Audio();

// first gesture anywhere unlocks audio (iOS requirement)
window.addEventListener("pointerdown", () => audio.unlock(), { once: false });
window.addEventListener("keydown", () => audio.unlock(), { once: false });

let hasSave = false;
try {
  hasSave = localStorage.getItem("the_first_one_save") !== null;
} catch {
  hasSave = false;
}

let title: TitleScene | null = new TitleScene(hasSave);
let play: PlayScene | null = null;

// fps counter (debug)
let fps = 0;
let frames = 0;
let fpsAt = performance.now();

const loop = new Loop({
  update() {
    input.beginStep();
    if (title) {
      title.update(input);
      if (title.done) {
        if (title.done === "new") {
          clearSave();
          writeSave(defaultSave());
        } else {
          loadSave();
        }
        play = new PlayScene({
          input,
          audio,
          setHitstop: (f) => {
            loop.hitstop = Math.max(loop.hitstop, f);
          },
          debug: DEBUG,
        });
        title = null;
      }
      return;
    }
    play?.update();
  },
  render() {
    if (title) {
      title.render(renderer);
    } else {
      play?.render(renderer);
    }
    if (DEBUG) {
      frames++;
      const now = performance.now();
      if (now - fpsAt >= 1000) {
        fps = frames;
        frames = 0;
        fpsAt = now;
      }
      drawText(renderer.ctx, `${fps}FPS`, 316, 172, "#f8e060", { align: "right", shadow: "#0b0f1a" });
    }
    renderer.present();
  },
});

// title screen music once audio is unlocked
window.addEventListener(
  "pointerdown",
  () => {
    if (title) audio.music(SONGS.title);
  },
  { once: true },
);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") loop.resetClock();
});

loop.start();

// debugging handle (harmless in prod; used by dev tooling)
(window as unknown as Record<string, unknown>).__state = {
  input,
  get title() { return title; },
  get play() { return play; },
  loop,
};

// ---- PWA service worker ----------------------------------------------------
if ("serviceWorker" in navigator && !DEBUG && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
