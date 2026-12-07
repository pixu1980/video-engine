"""Tests for scripts/tts_lib.py: the pure helpers extracted from the TTS CLI (plan step WS4-T5).

Run: python3 -m unittest discover -s tests/python -v
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import tts_lib  # noqa: E402


class AttachPunctTest(unittest.TestCase):
    def test_splits_a_block_into_equal_parts_by_length(self):
        words = [{"w": "via generale", "s": 0.0, "e": 1.0}]
        out = tts_lib.attach_punct(words, "via generale")
        self.assertEqual([w["w"] for w in out], ["via", "generale"])
        self.assertAlmostEqual(out[1]["e"], 1.0)

    def test_reattaches_punctuation_from_the_text(self):
        words = [{"w": "Fine", "s": 0.0, "e": 0.5}]
        out = tts_lib.attach_punct(words, "Fine.")
        self.assertEqual(out[0]["w"], "Fine.")

    def test_keeps_a_word_when_the_text_has_no_match(self):
        words = [{"w": "ok", "s": 0.0, "e": 0.5}]
        out = tts_lib.attach_punct(words, "something else")
        self.assertEqual(out[0]["w"], "ok")


class AttachDisplayTest(unittest.TestCase):
    def test_replaced_block_shows_the_original_on_the_first_word(self):
        spoken = [{"w": "Dipierre", "s": 0.0, "e": 0.4, "_k": 0}, {"w": "quattrocentoottantasette", "s": 0.4, "e": 1.0, "_k": 1}]
        out = tts_lib.attach_display(spoken, "DPR 487", "Dipierre quattrocentoottantasette")
        self.assertEqual(out[0]["d"], "DPR 487")
        self.assertEqual(out[1]["d"], "")

    def test_equal_word_keeps_no_display_field(self):
        words = [{"w": "Ciao", "s": 0.0, "e": 0.4, "_k": 0}]
        out = tts_lib.attach_display(words, "Ciao", "Ciao")
        self.assertNotIn("d", out[0])


class SplitLanguagesTest(unittest.TestCase):
    def test_plain_chunk_has_no_tag(self):
        self.assertEqual(tts_lib.split_languages("Ciao a tutti"), [(None, "Ciao a tutti")])

    def test_english_chunk_is_tagged(self):
        self.assertEqual(tts_lib.split_languages("[en]She works[/en]"), [("en", "She works")])

    def test_voice_tag_names_the_voice(self):
        self.assertEqual(tts_lib.split_languages("[voice:it-IT-DiegoNeural]Ciao[/voice]"), [("it-IT-DiegoNeural", "Ciao")])

    def test_leftover_punctuation_attaches_to_the_previous_piece(self):
        out = tts_lib.split_languages("[en]She works[/en]?")
        self.assertEqual(len(out), 1)
        self.assertTrue(out[0][1].endswith("?"))


class SegmentsFromWordsTest(unittest.TestCase):
    def test_splits_on_strong_punctuation(self):
        words = [{"w": "Uno.", "s": 0.0, "e": 0.4}, {"w": "Due", "s": 0.5, "e": 0.9}]
        segments = tts_lib.segments_from_words(words)
        self.assertEqual([s["text"] for s in segments], ["Uno.", "Due"])

    def test_segment_times_come_from_the_words(self):
        words = [{"w": "Uno.", "s": 0.0, "e": 0.4}, {"w": "Due.", "s": 0.5, "e": 0.9}]
        segments = tts_lib.segments_from_words(words)
        self.assertEqual(segments[1]["s"], 0.5)
        self.assertEqual(segments[1]["e"], 0.9)


class SurfaceTest(unittest.TestCase):
    def test_the_library_exposes_what_the_tools_import(self):
        for name in ("load_preprocessor", "synth", "attach_punct", "attach_display", "split_languages", "segments_from_words"):
            self.assertTrue(hasattr(tts_lib, name), "missing " + name)

    def test_importing_the_library_does_not_need_the_network(self):
        self.assertIsInstance(tts_lib.DEFAULT_PREPROCESSOR, str)


if __name__ == "__main__":
    unittest.main()


class SettingsTest(unittest.TestCase):
    """Per-block voice, rate and pitch (plan step WS4-T6)."""

    def setUp(self):
        import json
        import tempfile
        from pathlib import Path

        self.dir = tempfile.mkdtemp(prefix="jsv-settings-")
        self.file = Path(self.dir) / "settings.json"
        self.file.write_text(
            json.dumps(
                {
                    "rate": "-2%",
                    "blocks": [
                        {"index": 0, "voice": "en-US-AndrewNeural", "rate": "+4%"},
                        {"index": 2, "voice": "en-GB-SoniaNeural", "pitch": "+10Hz"},
                    ],
                }
            ),
            encoding="utf-8",
        )
        self.cli = {
            "voice": "it-IT-IsabellaNeural",
            "rate": "-8%",
            "pitch": "+0Hz",
            "enVoice": "en-GB-SoniaNeural",
            "esVoice": "es-ES-ElviraNeural",
            "esRate": "-10%",
        }

    def write(self, payload):
        self.file.write_text(payload, encoding="utf-8")
        return self.file

    def test_block_override_wins_over_settings_and_cli(self):
        settings = tts_lib.load_settings(self.file)
        self.assertEqual(
            tts_lib.resolve_voice(settings, 0, None, self.cli),
            {"voice": "en-US-AndrewNeural", "rate": "+4%", "pitch": "+0Hz"},
        )

    def test_settings_default_applies_when_the_block_is_silent(self):
        settings = tts_lib.load_settings(self.file)
        self.assertEqual(tts_lib.resolve_voice(settings, 1, None, self.cli)["rate"], "-2%")

    def test_block_wins_over_a_star_voice_tag(self):
        settings = tts_lib.load_settings(self.file)
        self.assertEqual(tts_lib.resolve_voice(settings, 2, "it-IT-DiegoNeural", self.cli)["voice"], "en-GB-SoniaNeural")

    def test_language_tag_picks_the_language_voice(self):
        settings = None
        self.assertEqual(tts_lib.resolve_voice(settings, 0, "en", self.cli)["voice"], "en-GB-SoniaNeural")
        self.assertEqual(tts_lib.resolve_voice(settings, 0, "es", self.cli)["rate"], "-10%")

    def test_unknown_setting_key_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            tts_lib.load_settings(self.write('{"voice":"it-IT-IsabellaNeural","bogus":1}'))
        self.assertIn("unknown key bogus", str(caught.exception))

    def test_bad_rate_in_a_block_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            tts_lib.load_settings(self.write('{"blocks":[{"index":1,"rate":"fast"}]}'))
        self.assertIn("rate is not a rate", str(caught.exception))

    def test_duplicate_index_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            tts_lib.load_settings(self.write('{"blocks":[{"index":1},{"index":1}]}'))
        self.assertIn("appears twice", str(caught.exception))

    def test_negative_index_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            tts_lib.load_settings(self.write('{"blocks":[{"index":-1}]}'))
        self.assertIn("non-negative integer", str(caught.exception))
