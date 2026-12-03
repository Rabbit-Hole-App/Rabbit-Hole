"""Rabbit Hole Manim kit: the only API a generated scene sees (docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.3).

A scene does `from rh_kit import *` and writes one class `RHMotion(RHScene)`. The kit owns what the model must not:
- timing: `with self.beat(i):` starts beat i at its planned time, fails if the block runs longer than the beat's narration,
  and pads with a wait to the exact length (the lengths come from the render job, measured from the voice);
- colour: the Theme 2 palette only (rh_palette.py, generated per job from packages/web/src/tutor-diagrams/theme/palette.js), on a
  light or dark ground; Manim's own colour names are rebound to palette colours;
- placement: named anchors A1..F6 over the picture area, above the caption band;
- text: fixed sizes and a word limit; each beat's narration is burned in as a subtitle, in a box that contrasts with the scene.
"""
from contextlib import contextmanager

from manim import *  # noqa: F401,F403  (re-exported: the scene imports Manim through the kit only)
import manim as _m
import numpy as np  # noqa: F401

import rh_palette as _p

FPS = 30
BEATS = []  # [{"seconds": float, "caption": str}], filled by render_entry.py before the scene loads
TOLERANCE = 0.1  # a beat may run this much over its narration before the render fails
FONT = "Inter"

# ---- colours: the Theme 2 palette as Manim colour objects (interpolate_color and the colour methods need them, not hex strings:
# run 1, 2026-12-03, crashed on a string), for a light (cream) or a dark (near-black) scene. Manim's own names are rebound to palette colours.
# The names mean roles, so a scene reads the same on either ground: INK = main text and outlines, MUTED = secondary text,
# BACKGROUND = the ground, the *_INK names = the stronger weight of each colour for lines and highlighted text.
LIGHT, DARK = ManimColor(_p.GROUND), ManimColor(_p.INK)  # the palette's white and black, the same on both grounds
NIGHT = ManimColor(_p.NIGHT)  # a dark scene's ground: neutral near-black, not the brown ink (owner 2026-12-03)
FILLS = {k: ManimColor(v) for k, v in _p.FILLS.items()}
_SERIES = ("blue", "coral", "teal", "olive", "lavender", "mustard", "rose", "slate")
_INITS = {cls: cls.__init__ for cls in (_m.Mobject, _m.VMobject, _m.Text, _m.MarkupText, _m.MathTex, _m.Tex)}


def use_theme(theme):
    """Set the scene's ground: "light" (cream, the default) or "dark" (near-black). render_entry.py calls it before the scene loads."""
    g, dark = globals(), theme == "dark"
    bg, fg = (NIGHT, LIGHT) if dark else (LIGHT, DARK)
    # On ink the darker series weights disappear: the fills are the strong weight there.
    inks = [FILLS[k] for k in _SERIES] if dark else [ManimColor(v) for v in _p.SERIES_INK]
    g.update(THEME="dark" if dark else "light", BACKGROUND=bg, GROUND=bg, INK=fg,
             MUTED=ManimColor(_p.LINES["grid"]) if dark else ManimColor(_p.MUTED), WHITE=LIGHT, BLACK=DARK,
             # Subtitles sit in a box that contrasts with the scene: black on a light scene, white on a dark one (owner 2026-12-03).
             CAPTION_BOX=LIGHT if dark else DARK, CAPTION_TEXT=DARK if dark else LIGHT)
    for name, k in zip(("BLUE", "CORAL", "TEAL", "OLIVE", "LAVENDER", "MUSTARD", "ROSE", "SLATE"), _SERIES):
        g[name] = FILLS[k]
    g["ORANGE"] = FILLS["orange"]
    for name, c in zip(("BLUE_INK", "CORAL_INK", "TEAL_INK", "OLIVE_INK", "LAVENDER_INK", "MUSTARD_INK", "ROSE_INK", "SLATE_INK"), inks):
        g[name] = c
    g.update(RED=g["CORAL"], GREEN=g["TEAL"], PURPLE=g["LAVENDER"], YELLOW=g["MUSTARD"], GOLD=g["MUSTARD"], PINK=g["ROSE"],
             GRAY=g["SLATE"], GREY=g["SLATE"], MAROON=g["CORAL_INK"], PURE_RED=g["CORAL_INK"], PURE_GREEN=g["TEAL_INK"], PURE_BLUE=g["BLUE_INK"])
    for name in ("BLUE", "RED", "GREEN", "PURPLE", "YELLOW", "GOLD", "PINK", "GRAY", "GREY", "MAROON", "TEAL"):
        for v in "ABCDE":
            g[f"{name}_{v}"] = g[name]
    g.update(LIGHT_GRAY=g["MUTED"], LIGHT_GREY=g["MUTED"], DARK_GRAY=g["MUTED"], DARK_GREY=g["MUTED"])
    # Default colour: the ground's ink instead of Manim's white. Each class starts again from its original __init__, so a second call
    # never stacks (Mobject itself keeps no _original__init__ for set_default() to restore).
    for cls, init in _INITS.items():
        cls.__init__ = init
        cls.set_default(color=fg)


use_theme("light")

# ---- anchors: 6 columns A-F, 6 rows 1-6, over the picture area above the caption band ----
LEFT_X, RIGHT_X, TOP_Y, BOTTOM_Y = -6.6, 6.6, 3.55, -2.55
COLS, ROWS = "ABCDEF", 6
CELL_W, CELL_H = (RIGHT_X - LEFT_X) / len(COLS), (TOP_Y - BOTTOM_Y) / ROWS


def _cell(name):
    name = str(name).upper()
    if len(name) != 2 or name[0] not in COLS or not name[1].isdigit() or not 1 <= int(name[1]) <= ROWS:
        raise ValueError(f"unknown anchor {name!r}: use A1..F6 (column A-F left to right, row 1-6 top to bottom)")
    return COLS.index(name[0]), int(name[1]) - 1


def anchor(name):
    """The centre point of a cell, e.g. anchor("C3")."""
    c, r = _cell(name)
    return np.array([LEFT_X + (c + 0.5) * CELL_W, TOP_Y - (r + 0.5) * CELL_H, 0.0])


def area(first, last):
    """(centre, width, height) of the rectangle spanning two cells, e.g. area("A1", "C4")."""
    (c0, r0), (c1, r1) = _cell(first), _cell(last)
    c0, c1, r0, r1 = min(c0, c1), max(c0, c1), min(r0, r1), max(r0, r1)
    w, h = (c1 - c0 + 1) * CELL_W, (r1 - r0 + 1) * CELL_H
    centre = np.array([LEFT_X + c0 * CELL_W + w / 2, TOP_Y - r0 * CELL_H - h / 2, 0.0])
    return centre, w, h


# ---- text ----
WORD_LIMIT = 12


def _words(text):
    if len(str(text).split()) > WORD_LIMIT:
        raise ValueError(f"on-screen text {text!r} is over {WORD_LIMIT} words: keep text short, the narration explains")
    return str(text)


def title(text, color=None):
    return Text(_words(text), font=FONT, font_size=44, weight=MEDIUM, color=color or INK)


def label(text, color=None, size=30):
    return Text(_words(text), font=FONT, font_size=min(size, 36), color=color or INK)


def formula(tex, color=None, size=44):
    return MathTex(tex, font_size=min(size, 60), color=color or INK)


def _caption(text):
    words, lines, line = str(text).split(), [], ""
    for w in words:  # wrap at about 70 characters, at most two lines
        if line and len(line) + 1 + len(w) > 70:
            lines.append(line)
            line = w
        else:
            line = f"{line} {w}".strip()
    lines.append(line)
    cap = Text("\n".join(lines[:2]), font=FONT, font_size=26, color=CAPTION_TEXT, line_spacing=0.8)
    if cap.width > 12.2:
        cap.scale_to_fit_width(12.2)
    box = RoundedRectangle(corner_radius=0.12, width=cap.width + 0.6, height=cap.height + 0.34, fill_color=CAPTION_BOX, fill_opacity=0.92, stroke_width=0)
    return VGroup(box, cap.move_to(box)).move_to([0, -3.32, 0])


class BeatError(Exception):
    pass


class RHScene(Scene):
    """The scene base: cream ground, beats, anchors."""

    def setup(self):
        super().setup()
        self.camera.background_color = BACKGROUND
        self._beat = 0

    def _planned_start(self, i):
        return sum(b["seconds"] for b in BEATS[:i])

    def time_left(self):
        """Seconds left in the current beat."""
        return self._beat_end - self.renderer.time

    @contextmanager
    def beat(self, i):
        if i != self._beat:
            raise BeatError(f"self.beat({i}) used out of order: the next beat is {self._beat}; use beats 0..{len(BEATS) - 1} once each, in order")
        if i >= len(BEATS):
            raise BeatError(f"self.beat({i}) does not exist: this video has {len(BEATS)} beats (0..{len(BEATS) - 1})")
        start, seconds = self._planned_start(i), BEATS[i]["seconds"]
        if self.renderer.time > start + TOLERANCE:
            raise BeatError(f"animations ran outside the beats before beat {i} ({self.renderer.time:.2f} s, planned start {start:.2f} s): put every play and wait inside a `with self.beat(i):` block")
        self._beat_end = start + seconds
        cap = _caption(BEATS[i]["caption"])
        self.add(cap)
        t0 = self.renderer.time
        yield
        used = self.renderer.time - t0
        if used > seconds + TOLERANCE:
            raise BeatError(f"beat {i} animates for {used:.2f} s but its narration lasts {seconds:.2f} s: shorten run_time values or remove animations in beat {i} (use self.time_left())")
        pad = self._beat_end - self.renderer.time
        if pad > 0.5 / FPS:
            self.wait(pad)
        self.remove(cap)
        self._beat += 1

    def place(self, mobject, cell, scale=None):
        """Move a mobject to the centre of a cell; optional scale factor."""
        if scale:
            mobject.scale(scale)
        return mobject.move_to(anchor(cell))

    def place_in(self, mobject, first, last, grow=False):
        """Fit a mobject inside the rectangle spanning two cells (shrinks to fit; grows only with grow=True)."""
        centre, w, h = area(first, last)
        factor = min((w * 0.92) / max(mobject.width, 1e-6), (h * 0.92) / max(mobject.height, 1e-6))
        if factor < 1 or grow:
            mobject.scale(factor)
        return mobject.move_to(centre)

    def tear_down(self):
        super().tear_down()
        if self._beat != len(BEATS):
            raise BeatError(f"the scene used beats 0..{self._beat - 1} but the video has {len(BEATS)} beats: write a `with self.beat(i):` block for every beat")
