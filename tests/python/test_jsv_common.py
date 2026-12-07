"""Tests for scripts/jsv_common.py: cue grouping, SRT timing and display words.

Run: python3 -m unittest discover -s tests/python -t . -v
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import jsv_common  # noqa: E402


class SrtTimeTest(unittest.TestCase):
    def test_zero(self):
        self.assertEqual(jsv_common.srt_time(0), "00:00:00,000")

    def test_rounding_to_milliseconds(self):
        self.assertEqual(jsv_common.srt_time(1.23456), "00:00:01,235")

    def test_past_one_hour(self):
        self.assertEqual(jsv_common.srt_time(3725.5), "01:02:05,500")


class WordsToCuesTest(unittest.TestCase):
    def words(self):
        return [
            {"w": "Hello", "s": 0.0, "e": 0.4},
            {"w": "world.", "s": 0.4, "e": 0.9},
            {"w": "Second", "s": 2.0, "e": 2.4},
            {"w": "line", "s": 2.4, "e": 2.8},
        ]

    def test_breaks_on_long_gap(self):
        cues = jsv_common.words_to_cues(self.words())
        self.assertEqual(len(cues), 2)
        self.assertEqual(cues[0]["text"], "Hello world.")
        self.assertEqual(cues[1]["s"], 2.0)

    def test_breaks_after_strong_punctuation(self):
        words = [{"w": "Done.", "s": 0.0, "e": 0.5}, {"w": "Next", "s": 0.6, "e": 1.0}]
        cues = jsv_common.words_to_cues(words)
        self.assertEqual([c["text"] for c in cues], ["Done.", "Next"])

    def test_breaks_on_max_chars(self):
        words = [{"w": "aaaaaaaaaa", "s": i, "e": i + 0.5} for i in range(5)]
        cues = jsv_common.words_to_cues(words, max_chars=25)
        self.assertGreater(len(cues), 1)
        for cue in cues:
            self.assertLessEqual(len(cue["text"]), 25)


class DisplayWordsTest(unittest.TestCase):
    def test_uses_display_text(self):
        words = [{"w": "Dipierre", "d": "DPR", "s": 0.0, "e": 0.5}]
        self.assertEqual(jsv_common.display_words(words)[0]["w"], "DPR")

    def test_empty_display_extends_previous(self):
        words = [
            {"w": "Dipierre", "d": "DPR 487", "s": 0.0, "e": 0.5},
            {"w": "quattrocentoottantasette", "d": "", "s": 0.5, "e": 1.2},
        ]
        out = jsv_common.display_words(words)
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["w"], "DPR 487")
        self.assertEqual(out[0]["e"], 1.2)


class SentencesTest(unittest.TestCase):
    def test_splits_on_punctuation_and_length(self):
        words = [{"w": "One.", "s": 0.0, "e": 0.2}] + [{"w": "w", "s": 0.3, "e": 0.4}] * 30
        out = jsv_common.sentences(words, max_len=22)
        self.assertEqual(out[0]["text"], "One.")
        self.assertEqual([len(x["text"].split()) for x in out], [1, 22, 8])


if __name__ == "__main__":
    unittest.main()
