import unittest

from build import SEED, estimate_bodyweight, read_gains, upgrade_v1

POINTS = [("2025-08-10", 73.3), ("2025-09-09", 74.5), ("2026-02-19", 76.7)]


class BodyweightTest(unittest.TestCase):
    def test_between_weighins_is_on_the_line(self):
        self.assertEqual(estimate_bodyweight(POINTS, "2025-08-25"), 73.9)

    def test_outside_uses_the_nearest(self):
        self.assertEqual(estimate_bodyweight(POINTS, "2025-06-17"), 73.3)
        self.assertEqual(estimate_bodyweight(POINTS, "2026-05-01"), 76.7)

    def test_gains_section(self):
        text = "# Gains\n- 2026\n    - 15.02 76kg\n        arms 37cm\n    - 1 dec 78kg\n# Templates\n"
        self.assertEqual(read_gains(text), [("2026-02-15", 76.0), ("2026-12-01", 78.0)])


if __name__ == "__main__":
    unittest.main()


class UpgradeV1Test(unittest.TestCase):
    def test_v1_gets_the_library_and_no_workouts(self):
        base = upgrade_v1({"app": "impulse", "version": 1, "events": [{"id": 1}], "presets": []})
        self.assertEqual(base["version"], 2)
        self.assertEqual(base["events"], [{"id": 1}])
        self.assertEqual({e["id"] for e in base["exercises"]}, set(SEED))
        self.assertEqual(base["workouts"], [])
