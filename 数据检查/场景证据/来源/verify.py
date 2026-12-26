"""Verify the original inputs at their custodian's site and report only digests and totals.
在原始资料所在的机器上核验输入，只输出摘要和统计结果。
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path, PurePosixPath
import json
import re

TABLES = {'EquipParamGoods': 'GoodsName', 'EquipParamWeapon': 'WeaponName',
          'EquipParamProtector': 'ProtectorName', 'EquipParamAccessory': 'AccessoryName',
          'EquipParamGem': 'GemName'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'Duplicate manifest key')
        result[key] = value
    return result


class Inputs:
    def __init__(self, root, entries):
        self.root = root.resolve(strict=True)
        self.files = entries
        self.used = set()
        require(isinstance(entries, dict) and entries, 'No input records')

    def read(self, key):
        require(key in self.files, 'Missing input record')
        ref = self.files[key]
        require(set(ref) == {'name', 'sha256'}, 'Unexpected source metadata')
        name = ref['name']
        relative = PurePosixPath(name)
        require(name and '\\' not in name and ':' not in name and not relative.is_absolute()
                and '..' not in relative.parts and name == relative.as_posix(), 'Invalid input name')
        file = self.root.joinpath(*relative.parts)
        require(file.resolve(strict=True) == file and file.is_file(), 'Linked or missing input')
        data = file.read_bytes()
        require(sha256(data).hexdigest() == ref['sha256'], 'Changed input')
        self.used.add(key)
        return data

    def document(self, key):
        return json.loads(self.read(key))


def verify_names(inputs):
    names = defaultdict(dict)
    records = inputs.document('names')['records']
    for row in records:
        require(type(row['id']) is int, 'Invalid localized text number')
        table = re.sub(r'(_dlc0[12])?\.fmg$', '', row['fmg'].replace('\\', '/').split('/')[-1])
        lang = {'engus': 'en', 'zhocn': 'zh'}.get(row['language'])
        if lang and table in TABLES.values():
            names[table, row['id']][lang] = row['text']
    identifiers = {}
    for row in inputs.document('entities')['entities']:
        require(row['id'] not in identifiers, 'Duplicate entity')
        identifiers[row['id']] = row['signifiers']
    counts = Counter(rowsWithIntegerIds=len(records))
    for kind in ('pickups', 'events', 'dialogue'):
        for event in inputs.document(kind)['bindings']:
            for item in event['items']:
                param = item.get('sourceParam')
                number = item.get('sourceParamId')
                if param is None:
                    # A missing number may use a single explicit entity mapping.
                    # 只有实体表中存在唯一的明确映射时，才允许补足缺少的编号。
                    require(number is None, 'Missing parameter table')
                    field, = [entry for entry in identifiers[item['item']] if entry['type'] == 'param']
                    param = field['param']
                    number, = field['rows']
                    counts['viaRegistry'] += 1
                require(type(number) is int, 'Invalid item number')
                original = names.get((TABLES[param], number))
                require(original, 'No localized entry')
                if kind == 'dialogue' and original != item['name']:
                    original = {lang: text.removeprefix('[ERROR]').strip() for lang, text in original.items()}
                    counts['dialoguePlaceholders'] += 1
                require(original == item['name'], 'Different localized entry')
                counts[kind] += 1
        require(counts[kind], 'Empty bindings')
    return counts


def verify_edges(inputs):
    seen = set()
    result = Counter()
    for row in inputs.document('topology')['structural_edges']:
        require(row['id'] not in seen, 'Repeated edge')
        seen.add(row['id'])
        values = row['raw_target_map_id']
        require(isinstance(values, list) and len(values) == 4 and
                all(type(n) is int and 0 <= n <= 255 for n in values), 'Invalid map bytes')
        require(row['target_has_wildcard_byte'] is (255 in values), 'Lost wildcard')
        expected = 'm' + '_'.join(f'{0 if n == 255 else n:02d}' for n in values)
        require(row['to_map_id'] == expected, 'Wrong destination')
        result['wildcard' if 255 in values else 'fixed'] += 1
    require(seen, 'No map connections')
    return result


def verify_blocks(inputs):
    document = inputs.document('references')
    blocks = document['blocks']
    require(not document['unresolvedReferences'] and blocks and len(blocks) == document['blockCount'],
            'Incomplete reference inventory')
    sources = {}
    ids = set()
    spanning = 0
    for row in blocks:
        key, name = row['sourceId'], row['blockId']
        require(name not in ids, 'Duplicate reference')
        ids.add(name)
        if key not in sources:
            snapshot = sha256(inputs.read('snapshot/' + key)).hexdigest()
            lines = inputs.read('text/' + key).decode('utf8').splitlines()
            sources[key] = snapshot, lines
        snapshot, lines = sources[key]
        require(snapshot == row['sourceSha256'], 'Wrong snapshot')
        start, width = row['ordinal'], row['lineSpan']
        require(type(start) is int and type(width) is int and width > 0 and 0 <= start <= len(lines) - width,
                'Invalid span')
        expected = ('\n'.join(lines[start:start + width]) + '\n').encode()
        require(expected == inputs.read('block/' + name) and len(expected) == row['bytes']
                and sha256(expected).hexdigest() == row['sha256'], 'Different quoted lines')
        spanning += width > 1
    return {'sources':len(sources), 'blocks':len(ids), 'spanning':spanning}


def verify(root, raw, digest):
    require(sha256(raw).hexdigest() == digest, 'Unknown inventory')
    manifest = json.loads(raw, object_pairs_hook=unique)
    require(set(manifest) == {'schema', 'files'} and manifest['schema'] == 'source-review@1', 'Unknown format')
    inputs = Inputs(root, manifest['files'])
    report = {'schema':'source-report@1', 'inventory':digest,
              'names':verify_names(inputs), 'maps':verify_edges(inputs), 'quotes':verify_blocks(inputs)}
    require(inputs.files.keys() == inputs.used, 'Unused inventory item')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('inventory', type=Path)
    parser.add_argument('digest')
    options = parser.parse_args()
    print(json.dumps(verify(options.root, options.inventory.read_bytes(), options.digest), sort_keys=True))
