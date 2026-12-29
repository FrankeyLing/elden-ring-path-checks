"""Pin the byte representation of records shared by authoring and maintenance.
核对制作与维护共用的记录字节。
"""
from hashlib import sha256
import unittest

from scripts.snapshot_reader import canonical_bytes, canonical_text, content_digest


class RecordIdentity(unittest.TestCase):
    def test_nested_keys_and_non_ascii(self):
        record = {"地点": ["雾门", {"层": 2, "入口": True}], "cost": 4.5}
        text = '{"cost":4.5,"地点":["雾门",{"入口":true,"层":2}]}'
        self.assertEqual(canonical_text(record), text)
        self.assertEqual(canonical_bytes(record), text.encode())
        self.assertEqual(content_digest(record), sha256(text.encode()).hexdigest())

    def test_endpoint_order_changes_identity(self):
        self.assertNotEqual(content_digest(["gate", "chest"]), content_digest(["chest", "gate"]))

    def test_nonfinite_cost_cannot_be_sealed(self):
        for value in (float("nan"), float("inf"), float("-inf")):
            with self.subTest(value=value), self.assertRaises(ValueError):
                content_digest({"links": [{"cost": value}]})
