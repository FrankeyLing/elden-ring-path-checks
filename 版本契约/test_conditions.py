"""Run the shared evaluator against independently recorded outcomes.
用独立记录的预期核对已安装的条件求值器。
"""

import json
from pathlib import Path
import unittest

from condition_contract import evaluate_condition


class ConditionCases(unittest.TestCase):
    def test_requirements(self):
        cases = json.loads(Path(__file__).with_name("conditions.json").read_bytes())
        self.assertEqual(len(cases), 22)
        self.assertEqual(len({case["name"] for case in cases}), len(cases))
        for case in cases:
            with self.subTest(name=case["name"]):
                state = case.get("context", {})
                result = evaluate_condition(
                    case["condition"],
                    known_entity_ids=set(state["knownEntityIds"]) if "knownEntityIds" in state else None,
                    facts=state.get("facts"),
                    phases=state.get("phases"),
                    active_condition_ids=set(state.get("activeConditionIds", [])),
                )
                self.assertEqual(result["state"], case["expected"])
