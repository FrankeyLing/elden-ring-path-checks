"""Collect local dependencies without importing the target code.
只解析源码以追踪本地依赖，禁止导入目标程序。
"""

import ast
from collections import defaultdict
from hashlib import sha256
import posixpath
import re
import sys


CODE = {".py", ".js", ".mjs", ".cjs", ".ts", ".bat", ".ps1", ".cs", ".lua", ".html", ".css"}
SCRIPT = re.compile(r"^(?:[\w.-]+/)*[\w.-]+\.(?:py|js|cjs|mjs|ts|cs|lua|ps1|bat)$", re.I)
RESOURCE = re.compile(r"^(?:\./)?(?:\.local-(?:work|assets)/|data/|docs/|assets/|scripts/|tools/|[\w.-]+\.(?:jsonl?|csv|sqlite3|webp|md|gz|png|toml)$)", re.I)
PRIVATE = re.compile(r"(?i)(?:[a-z]:[\\/](?:users|documents|downloads|games|steam|programdata)[\\/]|/(?:home|users|mnt/[a-z]/users|root)/[\w.-]+|(?:192\.168|10\.\d{1,3})\.\d{1,3}\.\d{1,3})")
RISK = {
    "host-path-or-lan": PRIVATE,
    "private-input": re.compile(r"\.local-(?:work|assets|build)|ER_GAME_SNAPSHOT|private-artifacts|game-install|source-snapshots|local-snapshots|raw-extract", re.I),
    "credential-marker": re.compile(r"(?i)-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|(?<![\w])(?:gh[pousr]_|github_pat_|sk-(?:proj-)?)[a-z0-9_-]{20,}|(?:password|api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*['\"][^'\"]{10,}['\"]"),
    "host-automation": re.compile(r"\b(?:verified-jobs|DSH|DeepSeek.Harness)\b", re.I),
    "raw-evidence": re.compile(r"\b(?:AEG\d{3}_\d{3}_\d+|m\d\d_\d\d_\d\d_\d\d|EquipParamWeapon|ItemLotParam_(?:map|enemy))\b"),
    "outside-workspace": re.compile(r"(?:\.parent\.parent\.parent\b|\bROOT\.parent\b|\.parents\[[2-9]\]|(?:\.\./){2,})"),
    "network-reference": re.compile(r"(?i)https?://(?!localhost|127\.)"),
}


PRECHECK = {
    "host-path-or-lan": (":/", ":\\", "/home/", "/users/", "/mnt/", "/root/", "192.168.", "10."),
    "private-input": (".local-", "er_game_snapshot", "private-artifacts", "game-install", "source-snapshots", "local-snapshots", "raw-extract"),
    "credential-marker": ("-----begin ", "ghp_", "gho_", "ghu_", "ghs_", "ghr_", "github_pat_", "sk-", "password", "api", "client", "access"),
    "host-automation": ("verified-jobs", "dsh", "deepseek"),
    "raw-evidence": ("aeg", "m0", "m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8", "m9", "equipparamweapon", "itemlotparam_"),
    "outside-workspace": (".parent.parent.parent", "root.parent", ".parents[", "../../"),
    "network-reference": ("http://", "https://"),
}


def markers(source):
    lower = source.lower()
    for kind, pattern in RISK.items():
        if not any(token in lower for token in PRECHECK[kind]):
            continue
        match = pattern.search(source)
        if match:
            yield kind, source.count("\n", 0, match.start()) + 1


def clean(raw):
    if PRIVATE.search(raw) or RISK["credential-marker"].search(raw) or "://" in raw:
        return "<private-reference>"
    return raw.replace("\n", " ").replace("\r", " ").replace("\t", " ")[:160]


def parent(value):
    if "{" in value:
        return "{parent}"
    return posixpath.normpath(posixpath.join(value, ".."))


def key(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return key(node.value) + "." + node.attr
    return ""


class Project:
    def __init__(self, names):
        self.names = set(names)
        self.module = {}
        self.basenames = defaultdict(set)
        for name in names:
            self.basenames[posixpath.basename(name)].add(name)
            if name.endswith(".py"):
                path = name[:-3].replace("/", ".").removesuffix(".__init__")
                self.module[path] = name
        self.edges = set()
        self.entries = set()
        self.bodies = defaultdict(list)
        self.errors = []

    def resolve(self, source, name):
        path = name.replace("\\", "/")
        parent = posixpath.dirname(source)
        if name in {"__file__", "."}:
            return source
        if "{" in path:
            return ""
        if path.startswith("/"):
            path = path[1:]
        for candidate in (posixpath.join(parent, path), path, posixpath.join("scripts", path)):
            candidate = posixpath.normpath(candidate)
            if candidate in self.names:
                return candidate
            if candidate.endswith(".js"):
                ts = candidate[:-3].replace("core/dist/", "core/") + ".ts"
                if ts in self.names:
                    return ts
        hits = self.basenames.get(path, set())
        return next(iter(hits)) if len(hits) == 1 else ""

    def add(self, name, line, kind, raw, target="", note=""):
        self.edges.add((name, line, kind, clean(str(raw)), target, note))

    def inspect(self, name, text):
        if name.endswith(".py"):
            tree = ast.parse(text, filename=name)
            visitor = Python(self, name)
            visitor.visit(tree)
        else:
            inspect_text(self, name, text)


class Python(ast.NodeVisitor):
    def __init__(self, project, name):
        self.project = project
        self.name = name
        self.parent = posixpath.dirname(name)
        self.symbols = {"__file__": name}
        self.commands = set()

    def value(self, node, level=0):
        def sub(item):
            return self.value(item, level + 1)
        if level >= 12 or node is None:
            return "{expr}"
        if isinstance(node, ast.Constant):
            return str(node.value)
        if isinstance(node, ast.Name):
            return self.symbols.get(node.id, "{" + node.id + "}")
        if isinstance(node, ast.Attribute) and node.attr == "parent":
            return parent(sub(node.value))
        if isinstance(node, ast.Subscript) and isinstance(node.value, ast.Attribute) and node.value.attr == "parents":
            value = sub(node.value.value)
            if isinstance(node.slice, ast.Constant) and isinstance(node.slice.value, int) and 0 <= node.slice.value < 8:
                for _ in range(node.slice.value + 1):
                    value = parent(value)
                return value
        if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.Add)):
            prefix, suffix = sub(node.left), sub(node.right)
            if len(prefix) + len(suffix) < 480:
                if isinstance(node.op, ast.Div):
                    return posixpath.normpath(posixpath.join(prefix, suffix))
                return prefix + suffix
        if isinstance(node, ast.JoinedStr):
            return "".join(sub(v.value) if isinstance(v, ast.FormattedValue) else sub(v) for v in node.values)[:320]
        if isinstance(node, ast.Call):
            func = key(node.func)
            if func in {"Path", "pathlib.Path", "str", "os.path.abspath", "os.fspath"} and node.args:
                return sub(node.args[0])
            if func == "os.path.dirname" and node.args:
                return parent(sub(node.args[0]))
            if func == "os.path.join" and node.args:
                return posixpath.normpath(posixpath.join(*(sub(arg) for arg in node.args)))
            if isinstance(node.func, ast.Attribute) and node.func.attr in {"resolve", "absolute", "expanduser"}:
                return sub(node.func.value)
        return "{" + (key(node) or type(node).__name__) + "}"

    def add(self, node, kind, raw, note=""):
        destination = self.project.resolve(self.name, raw)
        self.project.add(self.name, node.lineno, kind, raw, destination, note)

    def imported(self, node, module, mode="import"):
        if module.partition(".")[0] in sys.stdlib_module_names:
            return
        target = self.project.module.get(module)
        if not target and "." not in module:
            target = self.project.resolve(self.name, module + ".py")
        if not target and "." in module:
            target = self.project.resolve(self.name, module.replace(".", "/") + ".py")
        if target:
            self.project.add(self.name, node.lineno, mode, module, target)
        elif module not in {"", "__future__", "scripts"}:
            self.project.add(self.name, node.lineno, "external-module", module)

    def visit_Import(self, node):
        for alias in node.names:
            self.imported(node, alias.name)

    def visit_ImportFrom(self, node):
        module = node.module or ""
        if node.level:
            if node.level > len(self.parent.split("/")) or not self.parent:
                self.project.add(self.name, node.lineno, "escape", "." * node.level + module)
                return
            base = self.parent.split("/")[:len(self.parent.split("/")) - node.level + 1]
            module = ".".join([*base, module]).rstrip(".")
        self.imported(node, module)
        for alias in node.names:
            submodule = f"{module}.{alias.name}"
            if submodule in self.project.module:
                self.imported(node, submodule)

    def visit_Assign(self, node):
        if len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            var = node.targets[0].id
            val = self.value(node.value)
            if val.startswith("../") or val == "..":
                self.add(node, "escape", val)
            if len(val) < 300 and (var.isupper() or isinstance(node.value, (ast.BinOp, ast.JoinedStr))
                                  or isinstance(node.value, ast.Call) and key(node.value.func).endswith("Path")):
                self.symbols[var] = val
                if RESOURCE.match(val) and ("/" in val or ".json" in val):
                    self.add(node, "binding", val)
        self.generic_visit(node)

    def visit_If(self, node):
        if isinstance(node.test, ast.Compare) and key(node.test.left) == "__name__":
            self.project.entries.add((self.name, node.lineno, "python"))
        self.generic_visit(node)

    def visit_FunctionDef(self, node):
        # Compare executable statements only. Equal tiny helpers remain separate from substantive copies.
        # 函数比对排除说明文字，短函数与较长重复实现分开报告。
        body = node.body[1:] if ast.get_docstring(node, clean=False) is not None else node.body
        if body:
            serialized = ast.dump(ast.Module(body=body, type_ignores=[]), include_attributes=False)
            token = sha256(serialized.encode()).hexdigest()
            self.project.bodies[token].append((self.name, node.lineno, node.name, node.end_lineno-node.lineno+1))
        if node.name in {"run", "run_cli", "run_script", "script", "invoke"}:
            self.commands.add(node.name)
        previous = self.symbols
        self.symbols = previous.copy()
        self.generic_visit(node)
        self.symbols = previous

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_Constant(self, node):
        if isinstance(node.value, str) and len(node.value) < 300:
            val = node.value.replace("\\", "/")
            if re.fullmatch(r"scripts\.\w+", val):
                self.add(node, "command-module", val, "module literal")
            if SCRIPT.fullmatch(val):
                self.add(node, "script-reference", val)
            elif RESOURCE.match(val):
                self.add(node, "resource-reference", val)

    def visit_Call(self, node):
        f = key(node.func)
        short = f.rsplit(".", 1)[-1]
        args = list(node.args)
        first = self.value(args[0]) if args else "{dynamic}"
        if short in {"spec_from_file_location", "SourceFileLoader"} and len(args) > 1:
            self.add(node, "load-path", self.value(args[1]), short)
        elif short in {"import_module", "__import__"}:
            if "{" in first:
                self.add(node, "dynamic-module", first, short)
            else:
                self.imported(node, first, "dynamic-import")
        elif short in {"exec_module", "exec", "eval", "run_path", "run_module", "compile"} and f != "re.compile":
            self.add(node, "dynamic-code", first, short)
        elif f.startswith("subprocess.") and short in {"run", "Popen", "check_call", "check_output", "call", "getoutput"} or f in {"os.system", "os.popen"}:
            command = args[0] if args else None
            if isinstance(command, (ast.List, ast.Tuple)) and command.elts:
                exe = self.value(command.elts[0])
                self.add(node, "process", exe, short)
                values = [self.value(argument) for argument in command.elts]
                if "-m" in values and values.index("-m") + 1 < len(values):
                    self.add(node, "command-module", values[values.index("-m") + 1], short)
                for argument in command.elts[1:]:
                    token = self.value(argument)
                    if token.endswith((".py", ".mjs", ".cjs", ".js", ".ps1", ".bat")):
                        self.add(node, "command-script", token, short)
            else:
                self.add(node, "process", first, short)
        elif short in self.commands or (f.endswith(".submit") and args and key(args[0]) in self.commands):
            arg = self.value(args[1]) if f.endswith(".submit") and len(args) > 1 else first
            if arg.endswith((".py", ".mjs", ".cjs", ".js", ".ps1", ".bat")):
                self.add(node, "command-script", arg, short)
        elif short in {"open", "connect"} and (short == "open" or f == "sqlite3.connect"):
            receiver = isinstance(node.func, ast.Attribute) and f not in {"io.open", "gzip.open", "bz2.open", "os.open", "sqlite3.connect"}
            literal = self.value(node.func.value) if receiver else first
            index = 0 if receiver else 1
            mode = self.value(args[index]) if len(args) > index else "r"
            mode = next((self.value(k.value) for k in node.keywords if k.arg == "mode"), mode)
            if f == "sqlite3.connect":
                op = "database"
            elif "{" in mode:
                op = "open"
            else:
                op = "write" if re.search("[wax+]", mode) else "read"
            self.add(node, op, literal, short)
        elif short in {"read_bytes", "read_text", "write_bytes", "write_text", "unlink", "rmdir", "mkdir", "glob", "rglob", "iterdir"} and isinstance(node.func, ast.Attribute):
            op = "read" if short.startswith("read") or short in {"glob", "rglob", "iterdir"} else "write"
            self.add(node, op, self.value(node.func.value), short)
        elif short in {"read_json", "load_json", "read_manifest", "read_csv", "read_jsonl", "read"} and args:
            if short != "read" or not isinstance(node.func, ast.Attribute):
                self.add(node, "read", first, short)
        elif short in {"write_json", "write_json_atomic", "save_json", "write_csv", "write_jsonl", "write"} and args:
            if short != "write" or not isinstance(node.func, ast.Attribute):
                self.add(node, "write", first, short)
        elif f in {"os.replace", "os.rename", "shutil.move", "shutil.copy", "shutil.copy2", "shutil.copyfile", "shutil.copytree"} and len(args) > 1:
            self.add(node, "read", first, short)
            self.add(node, "write", self.value(args[1]), short)
        elif f in {"os.remove", "os.unlink", "shutil.rmtree"}:
            self.add(node, "write", first, short)
        elif f in {"sys.path.insert", "sys.path.append"}:
            self.add(node, "module-path", self.value(args[-1]), short)
        self.generic_visit(node)


# Keep lexical matches separate from confirmed imports and executable destinations.
# 词法匹配单列，避免把说明文字中的文件名当成执行记录。
JS_IMPORT = re.compile(
    r"\b(?:import|export)\s+(?:[\w\s,{}*]+?\sfrom\s+)?['\"]([^'\"\r\n]+)['\"]"
    r"|\b(require|import|Worker)\(\s*([^,\n)]+)"
)
JS_CALL = re.compile(r"\b(fetch|readFile(?:Sync)?|writeFile(?:Sync)?|spawn(?:Sync)?|execFile(?:Sync)?|execSync|appendFile(?:Sync)?|readJson|writeJson|createReadStream|createWriteStream|readText|loadJson|importScripts|localStorage\.\w+|indexedDB\.open)\(\s*([^,\n)]*)")
REF = re.compile(r"""["'`]((?:[./\w-]+/)*[\w.-]+\.(?:py|js|ts|mjs|cjs|bat|ps1|json|jsonl|csv|css|sqlite3|webp)|(?:/data/|/api/)[^\s'"`]{1,90})["'`]""")
ASSET = re.compile(r"(?:src|href)=['\"]([^'\"#?]+)", re.I)
SHELL = re.compile(r"\b(python(?:3)?|node|npm|powershell|Start-Process|dotnet|7z|git|call)\s+([^\n;&|]*)", re.I)
SHELL_IO = re.compile(r"\b(Set-Content|Add-Content|Get-Content|New-Item|Remove-Item|Copy-Item|Move-Item|Out-File|File\.(?:Read\w+|Write\w+|Open|Delete)|Directory\.\w+|io.open)\b[\s(]+([^,)\r\n]+)")


def inspect_text(project, name, text):
    extension = name.rsplit(".", 1)[-1]
    js = extension in {"js", "ts", "mjs", "cjs", "html"}
    shell = extension in {"bat", "ps1", "cs", "lua"}
    if name in {"core/package.json", "package.json"}:
        import json
        package = json.loads(text)
        for alias, path in package.get("exports", {}).items():
            line = text.count("\n", 0, text.index(path)) + 1
            project.add(name, line, "export", path, project.resolve(name, path), alias)
        for alias, command in package.get("scripts", {}).items():
            line = text.count("\n", 0, text.index(command)) + 1
            project.entries.add((name, line, alias))
            project.add(name, line, "process", command, note=alias)
        for key in ("dependencies", "devDependencies", "peerDependencies"):
            for package_name, version in package.get(key, {}).items():
                line = text.count("\n", 0, text.index(package_name)) + 1
                project.add(name, line, "external-module", package_name, note=version)
        return
    if js:
        for m in JS_IMPORT.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            pkg, fn, arg = m.groups()
            if pkg is None and arg.strip()[:1] not in {"'", '"', "`"}:
                project.add(name, line, "dynamic-module", arg, note=fn)
                continue
            pkg = pkg or arg.strip().strip("'\"`")
            target = project.resolve(name, pkg)
            mode = "import" if not fn or fn == "require" else "dynamic-import"
            if not target and not pkg.startswith((".", "/")):
                mode = "external-module"
            project.add(name, line, mode, pkg, target, fn or "static")

    for line, body in enumerate(text.splitlines(), 1):
        if (js or shell) and body.lstrip().startswith(("//", "#", "REM ")):
            continue
        if extension == "html":
            for url in ASSET.findall(body):
                if url.startswith("data:"):
                    continue
                project.add(name, line, "asset", url, project.resolve(name, url))
        if js:
            for fn, arg in JS_CALL.findall(body):
                token = arg.strip().strip("'\"`")
                if fn.startswith(("spawn", "exec")):
                    op = "process"
                elif fn.startswith(("write", "append", "createWrite")):
                    op = "write"
                elif fn.startswith(("indexedDB", "localStorage")):
                    op = "browser-store"
                elif fn == "fetch":
                    op = "fetch"
                elif fn == "importScripts":
                    op = "dynamic-import"
                else:
                    op = "read"
                project.add(name, line, op, token, project.resolve(name, token), fn)
            if "require.main === module" in body or "import.meta.main" in body:
                project.entries.add((name, line, "node"))
        if shell:
            for command, args in SHELL.findall(body):
                project.add(name, line, "process", command, note=extension)
                for token in re.findall(r"[\w.-]+\.(?:py|bat|ps1|js|mjs|cjs)\b", args):
                    project.add(name, line, "command-script", token, project.resolve(name, token), command)
            for fn, arg in SHELL_IO.findall(body):
                op = "read" if fn.startswith(("Get", "File.Read")) else "open" if fn.endswith("open") else "write"
                project.add(name, line, op, arg, project.resolve(name, arg), fn)
        for token in REF.findall(body):
            kind = "script-reference" if SCRIPT.match(token) else "resource-reference"
            project.add(name, line, kind, token, project.resolve(name, token))
