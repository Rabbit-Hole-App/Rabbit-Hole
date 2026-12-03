"""Host-owned render entry (design 5.5; port of Math-To-Manim's src/astra/render_worker.py): the scene file is only loaded,
and delivery settings are forced here, so the scene cannot change size, frame rate, renderer, caching or output path.

    python3 -B render_entry.py <scene.py> <scene.json> <media dir>     writes <media dir>/video/scene.mp4 (silent)
    scene.json: {"theme": "light" | "dark", "beats": [{"seconds", "caption"}]}
"""
import json
import os
import runpy
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
scene_file, beats_file, media_dir = sys.argv[1:4]
sys.path.insert(0, os.path.dirname(os.path.abspath(scene_file)))  # rh_palette.py, written per job next to the scene
sys.path.insert(0, HERE)  # rh_kit

from manim import tempconfig  # noqa: E402

import rh_kit  # noqa: E402
spec = json.load(open(beats_file, encoding="utf-8"))
rh_kit.use_theme(spec.get("theme", "light"))
rh_kit.BEATS[:] = spec["beats"]

with tempconfig({
    "pixel_width": 1920, "pixel_height": 1080, "frame_rate": rh_kit.FPS, "renderer": "cairo", "disable_caching": True,
    "media_dir": media_dir, "video_dir": os.path.join(media_dir, "video"), "images_dir": os.path.join(media_dir, "images"),
    "partial_movie_dir": os.path.join(media_dir, "partial"), "tex_dir": os.path.join(media_dir, "tex"),
    "text_dir": os.path.join(media_dir, "text"), "output_file": "scene", "format": "mp4", "write_to_movie": True,
    "save_last_frame": False, "background_color": rh_kit.BACKGROUND, "verbosity": "INFO", "progress_bar": "none",
}):
    try:
        scene_class = runpy.run_path(scene_file).get("RHMotion")
        if scene_class is None:
            raise SystemExit("the scene defines no RHMotion class")
        scene_class().render()
    except BaseException:  # noqa: BLE001
        # Exit at once: after a failed animation Manim's movie writer thread keeps the interpreter alive until the time limit
        # (run 1, 2026-12-03: a crash in the first frame of beat 3 looked like a 6-minute render).
        traceback.print_exc()
        sys.stderr.flush()
        os._exit(1)
