"""Rows copied from docs/## Workouts.md. Run: python3 -m unittest discover -s scripts/import-log"""

import unittest

from cells import Band, parse_rest, parse_row


def summary(sets_cell, reps, weight, rest=""):
    p = parse_row(sets_cell, reps, weight, rest)
    return [
        (s.warmup, [(g.reps, g.seconds, g.side, g.kg, g.bands) for g in s.segments]) for s in p.sets
    ], p


G2 = Band("G", "2")


class ParseRowTest(unittest.TestCase):
    def test_one_value_for_all_sets(self):
        sets, p = summary("3", "12", "BW", "2")
        self.assertEqual(sets, [(False, [(12, None, "both", None, [])])] * 3)
        self.assertEqual(p.rest_sec, 120)

    def test_warmups_line_up_with_their_loads(self):
        sets, _ = summary("4", "8w 15 10 10", "(5) 5.5 5 5")
        self.assertEqual([(w, g[0][0], g[0][3]) for w, g in sets],
                         [(True, 8, 5.0), (False, 15, 5.5), (False, 10, 5.0), (False, 10, 5.0)])

    def test_total_with_added_part(self):
        sets, p = summary("4", "6w 6w 7 8", "79(warmup) 91 (+12)", "3")
        self.assertEqual([(w, g[0][3]) for w, g in sets], [(True, 79.0), (True, 79.0), (False, 91.0), (False, 91.0)])
        self.assertEqual(p.issues, [])

    def test_drop_onto_a_band(self):
        sets, _ = summary("2", "12 8 + 4 2B", "BW")
        self.assertEqual(sets[1], (False, [(8, None, "both", None, []), (4, None, "both", None, [G2])]))

    def test_two_wrapped_bands_in_one_set(self):
        sets, _ = summary("3", "12", "2B2x + 1B2x")
        self.assertEqual(sets[0][1][0][4], [Band("G", "2", 2), Band("G", "1", 2)])

    def test_red_band_written_as_punane(self):
        sets, _ = summary("3", "8 8 8", "P2B - G2B - G2B")
        self.assertEqual([g[0][4] for _, g in sets], [[Band("R", "2")], [G2], [G2]])

    def test_left_right(self):
        sets, _ = summary("2", "10/10", "4/3")
        self.assertEqual(sets[0], (False, [(10, None, "left", 4.0, []), (10, None, "right", 3.0, [])]))

    def test_minutes_per_side(self):
        sets, _ = summary("1", "5L / 5R min", "")
        self.assertEqual(sets, [(False, [(None, 300, "left", None, []), (None, 300, "right", None, [])])])

    def test_hands_and_feet_add_up(self):
        sets, _ = summary("3", "(12) 15 15", "2K/4J - 4J - 0")
        self.assertEqual([(w, g[0][3]) for w, g in sets], [(True, 6.0), (False, 4.0), (False, None)])

    def test_target_range_and_failed_reps(self):
        sets, p = summary("3", "0 0 0 (2-4)", "2B", "3")
        self.assertEqual(p.target, (2, 4))
        self.assertEqual([g[0][0] for _, g in sets], [0, 0, 0])

    def test_crossed_out_set_did_not_happen(self):
        sets, _ = summary("3", "8 8 ~~12~~", "4")
        self.assertEqual([g[0][0] for _, g in sets], [8, 8])

    def test_bodyweight_in_weight_cell(self):
        _, p = summary("3", "15", "BW 76")
        self.assertEqual(p.bodyweight_kg, 76.0)

    def test_reps_in_sets_column(self):
        sets, _ = summary("8 8 8", "2B", "")
        self.assertEqual(sets, [(False, [(8, None, "both", None, [G2])])] * 3)

    def test_sets_without_reps_written(self):
        sets, p = summary("3", "- - - (3-5)", "BW")
        self.assertEqual(len(sets), 3)
        self.assertEqual(p.target, (3, 5))

    def test_dashes_between_sets(self):
        sets, _ = summary("3", "12 - 12 - 12", "BW")
        self.assertEqual([g[0][0] for _, g in sets], [12, 12, 12])

    def test_text_is_left_for_the_note(self):
        sets, p = summary("", "all exercises", "")
        self.assertEqual(sets, [])
        self.assertEqual(p.issues, ["reps: all exercises"])

    def test_times(self):
        sets, _ = summary("3", "30s", "")
        self.assertEqual(sets[0][1][0][1], 30)
        sets, _ = summary("", "3 min", "")
        self.assertEqual(sets[0][1][0][1], 180)


class RestTest(unittest.TestCase):
    def test_rest(self):
        self.assertEqual(parse_rest("2"), 120)
        self.assertEqual(parse_rest("2:30"), 150)
        self.assertEqual(parse_rest("30s"), 30)
        self.assertEqual(parse_rest("3 2"), 180)
        self.assertIsNone(parse_rest("SS"))


if __name__ == "__main__":
    unittest.main()
