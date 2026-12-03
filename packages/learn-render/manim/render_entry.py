"""Host-owned render entry (design 5.5; port of Math-To-Manim's src/astra/render_worker.py): the scene file is only loaded,
and delivery settings are forced here, so the scene cannot change size, frame rate, renderer, caching or output path.

    python3 -B render_entry.py <scene.py> <beats.json> <media dir>     writes <media dir>/video/scene.mp4 (silent)
"""
import json
import os
import runpy
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
scene_file, beats_file, media_dir = sys.argv[1:4]
sys.path.insert(0, os.path.dirname(os.path.abspath(scene_file)))  # rh_palette.py, written per job next to the scene
sys.path.insert(0, HERE)  # rh_kit

from manim import tempconfig  # noqa: E402

import rh_kit  # noqa: E402
from rh_palette import GROUND  # noqa: E402

rh_kit.BEATS[:] = json.load(open(beats_file, encoding="utf-8"))

with tempconfig({
    "pixel_width": 1920, "pixel_height": 1080, "frame_rate": rh_kit.FPS, "renderer": "cairo", "disable_caching": True,
    "media_dir": media_dir, "video_dir": os.path.join(media_dir, "video"), "images_dir": os.path.join(media_dir, "images"),
    "partial_movie_dir": os.path.join(media_dir, "partial"), "tex_dir": os.path.join(media_dir, "tex"),
    "text_dir": os.path.join(media_dir, "text"), "output_file": "scene", "format": "mp4", "write_to_movie": True,
    "save_last_frame": False, "background_color": GROUND, "verbosity": "WARNING", "progress_bar": "none",
}):
    scene_class = runpy.run_path(scene_file).get("RHMotion")
    if scene_class is None:
        sys.exit("the scene defines no RHMotion class")
    scene_class().render()
