/**
 * All World 1 dialogue. Written for a 9-11 year old: real jokes, no baby talk.
 * The hero was never a hero — he was just the first one to show up.
 */

import type { DialogueScript } from "../../game/dialogue";

export const DIALOGUE: Record<string, DialogueScript> = {
  // ---------------- BYTE, the pixel dog (intro) ----------------
  byte_intro: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "BYTE", text: "A HUMAN?! AN ACTUAL HUMAN?!", next: "b" },
      b: { kind: "line", who: "BYTE", text: "THE LOADING SCREEN SAID A HERO WOULD COME. THAT WAS... 9999 DAYS AGO.", next: "c" },
      c: { kind: "choice", who: "BYTE", text: "ARE YOU THE HERO?", options: [
        { label: "NO. I'M JUST A KID.", next: "d" },
        { label: "UH... MAYBE?", next: "d2" },
      ] },
      d: { kind: "line", who: "BYTE", text: "EVEN BETTER. HEROES ARE OVERRATED. YOU'RE THE FIRST ONE TO EVER SHOW UP. THAT MAKES THE JOB YOURS.", next: "e" },
      d2: { kind: "line", who: "BYTE", text: "'MAYBE' IS THE MOST HERO ANSWER I'VE EVER HEARD. YOU'RE THE FIRST ONE TO SHOW UP, SO THE JOB'S YOURS.", next: "e" },
      e: { kind: "line", who: "BYTE", text: "SEE THAT SWORD IN THE STONE? THE CREATORS LEFT IT. IT'S CALLED THE PATCH BLADE.", next: "f" },
      f: { kind: "line", who: "BYTE", text: "IT COPIES THE POWER OF ANYTHING IT DEFEATS. BEAT SOMETHING STRONG AND YOU GET STRONG. INSTANTLY.", next: "g" },
      g: { kind: "line", who: "BYTE", text: "I'D GRAB IT MYSELF BUT I HAVE NO THUMBS. GO ON. B BUTTON TO SWING.", next: "h" },
      h: { kind: "action", action: { do: "setFlag", flag: "met_byte" }, next: null },
    },
  },
  byte_after: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "BYTE", text: "TIP: TAP R WHILE STANDING STILL TO PARRY. WHEN A MONSTER FLASHES WHITE, THAT'S YOUR MOMENT.", next: "b" },
      b: { kind: "line", who: "BYTE", text: "AND R WHILE MOVING IS A ROLL. YOU CAN'T BE HIT MID-ROLL. I'D DEMONSTRATE BUT... NO THUMBS.", next: null },
    },
  },

  // ---------------- PLACEHOLDER PETE ----------------
  pete_default: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "PLACEHOLDER PETE", text: "WELCOME TO PETE'S! FINEST SHOP IN THE UNFINISHED FOREST!", next: "b" },
      b: { kind: "choice", who: "PLACEHOLDER PETE", text: "WHAT'LL IT BE?", options: [
        { label: "BUY [ITEM_NAME]", next: "c" },
        { label: "BUY [SPRITE MISSING]", next: "d" },
        { label: "ASK ABOUT SECRETS", next: "e" },
      ] },
      c: { kind: "line", who: "PLACEHOLDER PETE", text: "AH, [ITEM_NAME]! COSTS [PRICE] COINS. THE CREATORS NEVER FILLED THAT IN, SO... IT'S FREE! IT'S ALSO NOTHING.", next: "b" },
      d: { kind: "line", who: "PLACEHOLDER PETE", text: "EXCELLENT TASTE. I CAN'T SEE IT EITHER. NOBODY CAN. THAT'S WHAT MISSING MEANS.", next: "b" },
      e: { kind: "line", who: "PLACEHOLDER PETE", text: "SECRETS? WELL. THE CREATORS LEFT CRACKS IN THE WORLD. CRACKED BLOCKS BREAK IF YOU HIT THEM.", next: "f" },
      f: { kind: "line", who: "PLACEHOLDER PETE", text: "AND BETWEEN YOU AND ME... MY BACK WALL SOUNDS HOLLOW. I'M TOO SCARED TO CHECK. NOT MY PROBLEM.", next: "g" },
      g: { kind: "action", action: { do: "setFlag", flag: "pete_hint" }, next: null },
    },
  },

  // ---------------- THE DOORKEEPER (riddle) ----------------
  doorkeeper: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "THE DOORKEEPER", text: "HALT. BEYOND ME SLEEPS THE THING THAT EATS THE FOREST.", next: "b" },
      b: { kind: "line", who: "THE DOORKEEPER", text: "ANSWER MY RIDDLE, FIRST ONE, OR REMAIN A LAST ONE.", next: "r" },
      r: {
        kind: "riddle", who: "THE DOORKEEPER",
        text: "I HAVE KEYS BUT OPEN NO LOCKS. I HAVE A SPACE BUT NO ROOM. YOU CAN ENTER, BUT NOT GO IN. WHAT AM I?",
        options: ["A HAUNTED HOUSE", "A KEYBOARD", "A TREASURE CHEST", "A MAP"],
        correct: 1,
        onCorrect: "yes",
        onWrong: "no",
      },
      yes: { kind: "line", who: "THE DOORKEEPER", text: "...CORRECT. A KEYBOARD. THE CREATORS TYPED THIS WHOLE WORLD ON ONE, YOU KNOW. THEY NEVER FINISHED.", next: "yes2" },
      yes2: { kind: "line", who: "THE DOORKEEPER", text: "PASS, FIRST ONE. BRING NOTHING BUT YOUR BLADE. THE BUG GIVES NOTHING, AND NOTHING WORKS ON IT BUT YOU.", next: "open" },
      open: { kind: "action", action: { do: "setFlag", flag: "riddle_door_open" }, next: null },
      no: { kind: "line", who: "THE DOORKEEPER", text: "HA! HAHAHA! HA! ...NO. GO THINK ABOUT IT. I'VE GOT ETERNITY.", next: null },
    },
  },

  // ---------------- signs & moments ----------------
  sign_spawn: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "OLD SIGN", text: "WELCOME TO SPAWN MEADOW. POPULATION: YOU, A DOG, AND SEVERAL MISTAKES.", next: null },
    },
  },
  sword_pickup: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "???", text: "THE PATCH BLADE ACCEPTS YOU.", next: "b" },
      b: { kind: "line", who: "???", text: "IT REMEMBERS EVERY VERSION OF EVERYTHING. DEFEAT SOMETHING, AND IT PATCHES THEIR STRENGTH INTO YOU.", next: "c" },
      c: { kind: "action", action: { do: "setFlag", flag: "has_sword" }, next: null },
    },
  },
  cartridge_found: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "GOLDEN CARTRIDGE", text: "A PIECE OF THE GOLDEN CARTRIDGE! COLLECT THEM ALL AND MAYBE... THE GAME GETS FINISHED?", next: null },
    },
  },
  boss_door_locked: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "STONE DOOR", text: "THE DOOR IS SEALED. SOMETHING ENORMOUS IS CHEWING ON THE OTHER SIDE.", next: null },
    },
  },
  victory: {
    start: "a",
    nodes: {
      a: { kind: "line", who: "BYTE", text: "YOU DID IT! THE FOREST STOPPED UN-LOADING! YOU... YOU REALLY ARE THE FIRST ONE.", next: "b" },
      b: { kind: "line", who: "BYTE", text: "THE BUG DROPPED NOTHING, BY THE WAY. TOLD YOU. BOSSES GIVE YOU NOTHING. YOU EARNED ALL OF IT YOURSELF.", next: "c" },
      c: { kind: "line", who: "BYTE", text: "BEYOND THE FOREST IS THE GLITCH GLACIER... BUT THAT'S FOR ANOTHER UPDATE. TO BE CONTINUED!", next: "d" },
      d: { kind: "action", action: { do: "setFlag", flag: "world1_done" }, next: null },
    },
  },
};

export function script(id: string): DialogueScript {
  const s = DIALOGUE[id];
  if (!s) throw new Error(`unknown dialogue script ${id}`);
  return s;
}
