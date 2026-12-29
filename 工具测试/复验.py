"""Run the tool checks against the selected checkout.
使用指定的工具仓源码复验制作流程。
"""
import os
from pathlib import Path
import runpy
import sys
import unittest


def main():
    tools = Path(os.environ["ELDEN_SOURCE"]).resolve(strict=True)
    if not tools.samefile(Path.cwd()):
        raise RuntimeError("Run from the selected tools checkout")
    # Prefer the two source roots over any installed tools or authoring package.
    # 优先读取工具仓和制作组件源码，避免误用已安装的旧版工具。
    roots = [tools, tools / "authoring"]
    if program := os.environ.get("ELDEN_PROGRAM"):
        root = Path(program).resolve(strict=True)
        if not (root / "player_entity_read_model.py").is_file():
            raise RuntimeError("Missing player runtime in ELDEN_PROGRAM")
        roots.append(root)
    sys.path[:0] = map(str, roots)

    here = Path(__file__).resolve().parent
    if sys.argv[1:] and sys.argv[1] == "--snapshot":
        del sys.argv[1]
        runpy.run_path(str(here / "事件" / "verify_snapshot.py"), run_name="__main__")
        return

    groups = sorted({case.parent for case in here.glob("*/test_*.py")})
    suite = unittest.TestSuite(unittest.TestLoader().discover(str(group), "test_*.py")
                               for group in groups)
    if not suite.countTestCases():
        raise RuntimeError("Missing Python test cases")
    if not unittest.TextTestRunner().run(suite).wasSuccessful():
        raise SystemExit(1)


if __name__ == "__main__":
    main()
