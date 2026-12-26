"""Exercise source boundaries with a small imaginary source.
用虚构的小型来源检验核对边界。
"""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest

from verify import verify


def sample():
    display = {'en': 'Pear', 'zh': '梨'}
    slot = {'item':'fruit', 'name':display, 'sourceParam':'EquipParamGoods', 'sourceParamId':1}
    gift = {**slot, 'sourceParamId':2}
    fallback = {'item':'fruit', 'name':display}
    text = b'stand here\nturn left\n'
    snapshot = b'imaginary archive'
    return {
        'names':{'records':[
            {'id':i, 'fmg':'GoodsName_dlc01.fmg', 'language':lang, 'text':prefix + name}
            for i, prefix in ((1,''), (2,'[ERROR]')) for lang, name in (('zhocn','梨'), ('engus','Pear'))]},
        'entities':{'entities':[{'id':'fruit', 'signifiers':[
            {'type':'param', 'param':'EquipParamGoods', 'rows':[1]}]}]},
        'pickups':{'bindings':[{'items':[fallback]}]},
        'events':{'bindings':[{'items':[slot]}]},
        'dialogue':{'bindings':[{'items':[gift]}]},
        'topology':{'structural_edges':[{'id':'crossing', 'raw_target_map_id':[1,2,3,255],
                                         'target_has_wildcard_byte':True, 'to_map_id':'m01_02_03_00'}]},
        'references':{'unresolvedReferences':[], 'blockCount':1, 'blocks':[
            {'blockId':'turn', 'sourceId':'story', 'sourceSha256':sha256(snapshot).hexdigest(),
             'ordinal':1, 'lineSpan':2, 'bytes':len(text), 'sha256':sha256(text).hexdigest()}]},
        'snapshot/story':snapshot, 'text/story':b'heading\n' + text, 'block/turn':text,
    }


class Verification(unittest.TestCase):
    def setUp(self):
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)

    def replay(self, records, change=None):
        files = {}
        for index, (key, payload) in enumerate(records.items()):
            data = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
            path = self.root / str(index)
            path.write_bytes(data)
            files[key] = {'name':path.name, 'sha256':sha256(data).hexdigest()}
        if change:
            change(files)
        raw = json.dumps({'schema':'source-review@1','files':files}).encode()
        return verify(self.root, raw, sha256(raw).hexdigest())

    def test_independent_example(self):
        result = self.replay(sample())
        self.assertEqual(result['names']['viaRegistry'], 1)
        self.assertEqual(result['names']['dialoguePlaceholders'], 1)
        self.assertEqual(result['maps']['wildcard'], 1)
        self.assertEqual(result['quotes']['spanning'], 1)

    def test_inventory_membership(self):
        with self.assertRaisesRegex(ValueError, 'Missing input'):
            self.replay(sample(), lambda files: files.update(other=files.pop('text/story')))
        with self.assertRaisesRegex(ValueError, 'Unused inventory'):
            self.replay({**sample(), 'extra': b'hidden'})
        with self.assertRaisesRegex(ValueError, 'Changed input'):
            self.replay(sample(), lambda files: files['names'].update(sha256='0' * 64))
        with self.assertRaisesRegex(ValueError, 'Unknown inventory'):
            verify(self.root, b'{}', '0' * 64)

    def test_no_external_paths(self):
        for path in ('../outside', 'bad/../0', '/root', 'drive:name', 'links\\outside'):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, 'Invalid input name'):
                self.replay(sample(), lambda files: files['names'].update(name=path))

    def test_sources_do_not_follow_the_candidate(self):
        records = sample()
        records['topology']['structural_edges'][0]['target_has_wildcard_byte'] = False
        with self.assertRaisesRegex(ValueError, 'Lost wildcard'):
            self.replay(records)
        records = sample()
        records['references']['blocks'][0]['ordinal'] = 0
        with self.assertRaisesRegex(ValueError, 'Different quoted lines'):
            self.replay(records)
        records = sample()
        records['events']['bindings'][0]['items'][0]['sourceParamId'] = 2
        with self.assertRaisesRegex(ValueError, 'Different localized entry'):
            self.replay(records)
