"""Match the installed Python and browser modules to the approved package archives.
逐文件比较实际安装的程序及工具与已核准的安装包。
"""
from __future__ import annotations

import argparse
import base64
import csv
from hashlib import sha256
from importlib.machinery import PathFinder
from importlib.metadata import distribution
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import sysconfig
import tarfile
import zipfile


def require(valid, label):
    if not valid:
        raise ValueError(label)


def archive_bytes(path, expected):
    data = path.read_bytes()
    require(sha256(data).hexdigest() == expected, f"Package digest changed: {path}")
    return io.BytesIO(data)


def path_parts(name):
    parts = name.split("/")
    require(not any(p in ("", ".", "..") or p.endswith((" ", ".")) for p in parts)
            and "\\" not in name and ":" not in name, f"Invalid path: {name}")
    return parts


def insert(files, name, content):
    path_parts(name)
    require(name.casefold() not in {key.casefold() for key in files}, f"Duplicate file: {name}")
    files[name] = content


def tree_files(root):
    require(root.is_dir() and root.resolve() == root.absolute(), f"Expected an independent directory: {root}")
    for folder, dirs, names in os.walk(root, onerror=lambda error: require(False, error)):
        for name in [*names, *dirs]:
            path = Path(folder) / name
            require(not path.is_symlink() and not path.is_junction(), f"Linked path: {path}")
        for name in names:
            path = Path(folder) / name
            require(path.is_file() and path.stat().st_nlink == 1, f"Shared file: {path}")
            yield path


def compare_tree(root, files):
    actual = set()
    for path in tree_files(root):
        key = path.relative_to(root).as_posix()
        require(key in files, f"Unexpected file: {key}")
        require(path.read_bytes() == files[key], f"Changed file: {key}")
        actual.add(key)
    require(actual == files.keys(), f"Missing files: {sorted(files.keys() - actual)}")


def verify_record(files, path):
    """Require an exact inventory, including the installer's own receipt.
    核对完整清单，包括安装器自身写入的回执。
    """
    rows = {}
    for name, checksum, length in csv.reader(io.StringIO(files[path].decode())):
        insert(rows, name, (checksum, length))
    require(rows.keys() == files.keys(), f"Wrong inventory in {path}: {rows.keys() ^ files.keys()}")
    for key, value in files.items():
        raw = base64.urlsafe_b64encode(sha256(value).digest()).decode().rstrip("=")
        pair = ("", "") if key == path else ("sha256=" + raw, str(len(value)))
        require(rows[key] == pair, f"Changed inventory record: {key}")


def wheel(root, path, expected):
    # A regular installer rewrites RECORD and adds two receipts, never a Python module.
    # 安装器会重写文件清单并添加两份回执，安装后不得出现包外模块。
    files = {}
    with zipfile.ZipFile(archive_bytes(path, expected)) as package:
        for member in package.infolist():
            insert(files, member.filename, package.read(member))
    record, = (k for k in files if k.endswith(".dist-info/RECORD"))
    verify_record(files, record)
    prefix = record.removesuffix("RECORD")
    files[record] = (root / record).read_bytes()
    insert(files, prefix + "INSTALLER", b"pip\n")
    insert(files, prefix + "REQUESTED", b"")
    verify_record(files, record)
    return files


def actual_path(name):
    # Resolve namespace packages without executing __init__ from the artifact under test.
    # 查找命名空间包时不执行待验包的初始化代码。
    parts = name.removesuffix(".py").replace("/__init__", "").split("/")
    search = None
    for part in parts:
        spec = PathFinder.find_spec(part, search)
        require(spec is not None, f"Missing import: {name}")
        search = spec.submodule_search_locations
    require(spec.origin, f"Missing module: {name}")
    return Path(spec.origin)


def python_packages(directory, lock):
    require(sys.flags.isolated and sys.dont_write_bytecode and sys.prefix != sys.base_prefix,
            "Use the dedicated virtual environment with -I -B")
    root = Path(sysconfig.get_path("purelib"))
    require(root.is_relative_to(sys.prefix), root)
    checked, reports = {}, []
    for line in lock.read_text(encoding="utf8").splitlines():
        match = re.fullmatch(r"([a-z0-9-]+)==([\w.]+) --hash=sha256:([0-9a-f]{64})", line)
        require(match, f"Expected pinned wheel: {line}")
        name, version, expected = match.groups()
        path = directory / f"{name.replace('-', '_')}-{version}-py3-none-any.whl"
        owned = wheel(root, path, expected)
        package = distribution(name)
        require(package.version == version and Path(package.locate_file("")) == root, name)
        for key, data in owned.items():
            insert(checked, key, data)
        reports.append({"package": name, "version": version, "sha256": expected,
                        "files": len(owned), "modules": sum(k.endswith(".py") for k in owned)})
    require(reports, "Empty lockfile")
    compare_tree(root, checked)
    for key in checked:
        if key.endswith(".py"):
            require(actual_path(key) == root / key, f"Unexpected import path: {key}")
    return reports


def browser_archive(archive, expected):
    files = {}
    with tarfile.open(fileobj=archive_bytes(archive, expected), mode="r:gz") as package:
        for item in package:
            require(item.isfile() and item.name.startswith("package/"), item.name)
            insert(files, item.name.removeprefix("package/"), package.extractfile(item).read())
    metadata = json.loads(files["package.json"])
    require(metadata["name"] == "@elden-ring-path/program", metadata["name"])
    return files, metadata


def browser_package(application, archive, expected):
    files, metadata = browser_archive(archive, expected)
    name = metadata["name"]
    folder = application.absolute() / "node_modules" / name
    compare_tree(folder, files)
    exports = {name + k[1:]: str(folder / v) for k, v in metadata["exports"].items()}
    require(exports and all(v.removeprefix("./") in files for v in metadata["exports"].values()), "Invalid exports")
    cmd = """import {fileURLToPath} from 'node:url';
    const names = process.argv.slice(1);
    console.log(JSON.stringify(Object.fromEntries(names.map(k => [k, fileURLToPath(import.meta.resolve(k))]))));"""
    locations = subprocess.check_output(["node", "--input-type=module", "-e", cmd, *exports], cwd=application)
    require(json.loads(locations) == exports, "Unexpected program export path")
    return {"package": name, "version": metadata["version"], "sha256": expected,
            "files": len(files), "modules": sum(key.endswith(".js") for key in files), "exports": len(exports)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wheels", type=Path, required=True)
    parser.add_argument("--lock", type=Path, required=True)
    parser.add_argument("--app", type=Path, required=True)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    args = parser.parse_args()
    reports = python_packages(args.wheels, args.lock)
    reports.append(browser_package(args.app, args.archive, args.sha256))
    print(json.dumps({"schema": "installed-packages@1", "packages": reports}, indent=2))


if __name__ == "__main__":
    main()
