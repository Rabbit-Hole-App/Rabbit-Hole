"""Static check of a generated Manim scene, before any render (design 5.4; port of Math-To-Manim's Astra allowlist,
src/astra/rendering.py:18-39, extended for the kit). Not the security boundary: the render sandbox is. This catches the
mistakes cheaply and gives the Author repair line-numbered findings.

    python3 check.py <scene.py> <beat count>     prints {"ok": bool, "findings": ["line N: ..."]}; exit 0 when ok
"""
import ast
import json
import re
import sys

ALLOWED_MODULES = {"rh_kit", "numpy", "math"}
BANNED_CALLS = {"open", "eval", "exec", "compile", "__import__", "getattr", "setattr", "delattr", "globals", "locals",
                "vars", "input", "breakpoint", "exit", "quit", "help", "type", "memoryview", "super", "use_theme"}
BANNED_ATTRS = {"load", "save", "savez", "savez_compressed", "savetxt", "loadtxt", "genfromtxt", "fromfile", "tofile",
                "memmap", "fromregex", "renderer", "file_writer", "camera", "set_default"}
BANNED_NAMES = {"config", "os", "sys", "subprocess"}
COLOR_KWARGS = {"color", "fill_color", "stroke_color", "background_stroke_color"}
HEX = re.compile(r"#[0-9a-fA-F]{3,8}\b")
POSITION_CALLS = {"move_to", "shift", "set_x", "set_y"}
KIT_METHODS = {"setup", "tear_down", "render", "beat", "place", "place_in", "time_left", "wait", "play", "add", "remove"}


def is_number(n):
    return isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) or (
        isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub) and is_number(n.operand))


def raw_point(n):
    """A literal coordinate: [1, 2, 0], (1, 2, 0) or np.array([...]) of plain numbers."""
    if isinstance(n, (ast.List, ast.Tuple)):
        return len(n.elts) >= 2 and all(is_number(e) for e in n.elts)
    if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == "array" and n.args:
        return raw_point(n.args[0])
    return False


def check(source, beats):
    findings = []
    at = lambda node, msg: findings.append(f"line {getattr(node, 'lineno', 0)}: {msg}")
    try:
        tree = ast.parse(source)
        compile(source, "scene.py", "exec")
    except SyntaxError as e:
        return [f"line {e.lineno}: syntax error: {e.msg}"]

    classes = [n for n in tree.body if isinstance(n, ast.ClassDef)]
    if len(classes) != 1 or classes[0].name != "RHMotion" or [ast.unparse(b) for b in classes[0].bases] != ["RHScene"]:
        findings.append("line 1: the file must define exactly one class, `class RHMotion(RHScene):`, and no other classes")
    else:
        methods = [f for f in classes[0].body if isinstance(f, ast.FunctionDef)]
        if not any(f.name == "construct" for f in methods):
            at(classes[0], "RHMotion needs a `def construct(self):` method")
        for f in methods:
            if f.name in KIT_METHODS:
                at(f, f"RHMotion must not define {f.name}(): the kit owns it")

    used_beats = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            mods = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            for m in mods:
                if m.split(".")[0] not in ALLOWED_MODULES:
                    at(node, f"import of {m!r} is not allowed: import only `from rh_kit import *`, numpy and math")
        elif isinstance(node, ast.Attribute):
            if node.attr.startswith("__"):
                at(node, f"dunder attribute {node.attr!r} is not allowed")
            elif node.attr in BANNED_ATTRS:
                at(node, f"`.{node.attr}` is not allowed in a scene")
        elif isinstance(node, ast.Name):
            if node.id.startswith("__") or node.id in BANNED_NAMES:
                at(node, f"name {node.id!r} is not allowed in a scene")
        elif isinstance(node, ast.Call):
            f = node.func
            if isinstance(f, ast.Name) and f.id in BANNED_CALLS:
                at(node, f"call to {f.id}() is not allowed")
            if isinstance(f, ast.Attribute) and f.attr in POSITION_CALLS and node.args and (raw_point(node.args[0]) or (f.attr in {"set_x", "set_y"} and is_number(node.args[0]))):
                at(node, f"{f.attr}() with a raw coordinate: place objects with self.place(m, 'B3'), self.place_in(m, 'A1', 'C4'), anchor('C3'), next_to or arrange")
            if isinstance(f, ast.Name) and f.id in {"ManimColor", "rgb_to_color", "hex_to_rgb", "rgb_to_hex"}:
                at(node, f"{f.id}() is not allowed: use the kit's palette names (INK, MUTED, BLUE, CORAL, TEAL, ...)")
            for kw in node.keywords:
                if kw.arg in COLOR_KWARGS and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                    at(kw.value, f"{kw.arg}={kw.value.value!r}: use a palette name (INK, MUTED, BLUE, CORAL, TEAL, ...), not a string")
        elif isinstance(node, ast.Constant) and isinstance(node.value, str) and HEX.search(node.value):
            at(node, "hex colour strings are not allowed: use the kit's palette names")
        elif isinstance(node, (ast.With, ast.AsyncWith)):
            for item in node.items:
                c = item.context_expr
                if isinstance(c, ast.Call) and isinstance(c.func, ast.Attribute) and c.func.attr == "beat":
                    if len(c.args) == 1 and isinstance(c.args[0], ast.Constant) and isinstance(c.args[0].value, int):
                        used_beats.append((c.args[0].value, node))
                    else:
                        at(node, "self.beat() takes one literal beat number, e.g. `with self.beat(0):`")
        elif isinstance(node, (ast.Global, ast.Nonlocal)):
            at(node, "global and nonlocal are not allowed")

    numbers = [n for n, _ in sorted(used_beats, key=lambda b: (b[1].lineno, b[1].col_offset))]
    if numbers != list(range(beats)):
        findings.append(f"line 1: the scene must use `with self.beat(i):` once for each beat 0..{beats - 1}, in order; it uses {numbers}")
    return findings


if __name__ == "__main__":
    src = open(sys.argv[1], encoding="utf-8").read()
    found = check(src, int(sys.argv[2]))
    print(json.dumps({"ok": not found, "findings": found}))
    sys.exit(0 if not found else 1)
