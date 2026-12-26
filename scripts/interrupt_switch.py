"""Stop the test child immediately before or after the official pointer write.
在正式维护命令写入指针前后立即结束独立的测试子进程。
"""

import os
from pathlib import Path
import sys
from unittest.mock import patch

from data_maintenance import activation
from data_maintenance.release_records import require
from scripts.data_change import build_parser, main


def interrupt(phase, arguments):
    command = build_parser().parse_args(arguments)
    root = command.root.resolve(strict=True)
    require(phase in {"before", "after"} and command.command in {"activate", "rollback"}
            and root.name == "install" and (root.parent / "upgrade/recipe.json").is_file()
            and (root / "ruins-second/failed-case.json").is_file(), "Expected an isolated upgrade fixture")
    original = activation.write

    def observe(path, value):
        pointer = path == root / activation.POINTER
        if pointer and phase == "before":
            os._exit(73)
        original(path, value)
        if pointer and phase == "after":
            os._exit(73)

    # Run the installed writer unmodified except for the timing of the child process exit.
    # 数据仍由安装的正式写入器落盘，测试只控制子进程退出时机。
    with patch.object(activation, "write", observe):
        main(arguments)
    raise RuntimeError("Writer did not reach the tested boundary")


if __name__ == "__main__":
    interrupt(sys.argv[1], sys.argv[2:])
