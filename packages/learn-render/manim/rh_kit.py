"""Rabbit Hole Manim kit: the only API a generated scene sees (docs/superpowers/specs/2026-12-03-motion-manim-design.md 5.3).

A scene does `from rh_kit import *` and writes one class `RHMotion(RHScene)`. The kit owns what the model must not:
- timing: `with self.beat(i):` starts beat i at its planned time, fails if the block runs longer than the beat's narration,
  and pads with a wait to the exact length (the lengths come from the render job, measured from the voice);
- colour: the Theme 2 palette only (rh_palette.py, generated per job from packages/web/src/tutor-diagrams/theme/palette.js);
  Manim's own colour names are rebound to palette colours;
- placement: named anchors A1..F6 over the picture area, above the caption band;
- text: fixed sizes and a word limit; each beat's narration is burned in as a caption.
"""
from contextlib import contextmanager

from manim import *  # noqa: F401,F403  (re-exported: the scene imports Manim through the kit only)
import manim as _m
import numpy as np  # noqa: F401

import rh_palette as _p

# Manim colour objects, not hex strings: interpolate_color and the colour methods need them (run 1, 2026-12-03, crashed on a string).
GROUND, INK, MUTED = (ManimColor(_p.GROUND), ManimColor(_p.INK), ManimColor(_p.MUTED))
FILLS = {k: ManimColor(v) for k, v in _p.FILLS.items()}
SERIES_INK = [ManimColor(v) for v in _p.SERIES_INK]

FPS = 30
BEATS = []  # [{"seconds": float, "caption": str}], filled by render_entry.py before the scene loads
TOLERANCE = 0.1  # a beat may run this much over its narration before the render fails
FONT = "Inter"

# ---- colours: palette names, and Manim's names rebound to the nearest palette colour ----
BLUE, CORAL, TEAL, OLIVE, LAVENDER, MUSTARD, ROSE, SLATE, ORANGE = (
    FILLS[k] for k in ("blue", "coral", "teal", "olive", "lavender", "mustard", "rose", "slate", "orange"))
BLUE_INK, CORAL_INK, TEAL_INK, OLIVE_INK, LAVENDER_INK, MUSTARD_INK, ROSE_INK, SLATE_INK = SERIES_INK
RED, GREEN, PURPLE, YELLOW, GOLD, PINK, GRAY, GREY, MAROON = CORAL, TEAL, LAVENDER, MUSTARD, MUSTARD, ROSE, SLATE, SLATE, CORAL_INK
WHITE, BLACK = GROUND, INK
for _name in ("BLUE", "RED", "GREEN", "PURPLE", "YELLOW", "GOLD", "PINK", "GRAY", "GREY", "MAROON", "TEAL"):
    for _v in "ABCDE":
        globals()[f"{_name}_{_v}"] = globals()[_name]
LIGHT_GRAY = LIGHT_GREY = DARK_GRAY = DARK_GREY = MUTED
PURE_RED, PURE_GREEN, PURE_BLUE = CORAL_INK, TEAL_INK, BLUE_INK

# Default ink instead of Manim's white (the ground is cream).
for _cls in (_m.Mobject, _m.VMobject, _m.Text, _m.MarkupText, _m.MathTex, _m.Tex):
    _cls.set_default(color=INK)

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


def title(text, color=INK):
    return Text(_words(text), font=FONT, font_size=44, weight=MEDIUM, color=color)


def label(text, color=INK, size=30):
    return Text(_words(text), font=FONT, font_size=min(size, 36), color=color)


def formula(tex, color=INK, size=44):
    return MathTex(tex, font_size=min(size, 60), color=color)


def _caption(text):
    words, lines, line = str(text).split(), [], ""
    for w in words:  # wrap at about 70 characters, at most two lines
        if line and len(line) + 1 + len(w) > 70:
            lines.append(line)
            line = w
        else:
            line = f"{line} {w}".strip()
    lines.append(line)
    cap = Text("\n".join(lines[:2]), font=FONT, font_size=26, color=MUTED, line_spacing=0.8)
    if cap.width > 12.8:
        cap.scale_to_fit_width(12.8)
    return cap.move_to([0, -3.3, 0])


class BeatError(Exception):
    pass


class RHScene(Scene):
    """The scene base: cream ground, beats, anchors."""

    def setup(self):
        super().setup()
        self.camera.background_color = GROUND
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
