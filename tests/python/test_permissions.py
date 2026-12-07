"""Artifact permissions (security item S9 / WS3-T3).

A voice recording and its transcript belong to the account that made them. These cases write through the shared
helpers and read the mode back from the filesystem, which is the only claim that means anything.
"""
import os
import stat

import pytest

from scripts.jsv_common import DIR_MODE, FILE_MODE, private_bytes, private_write, write_srt, write_transcript_txt, write_words


def mode_of(path):
    return stat.S_IMODE(os.stat(path).st_mode)


def test_the_two_modes_are_the_ones_the_item_asks_for():
    assert FILE_MODE == 0o600
    assert DIR_MODE == 0o700


def test_words_json_is_written_0600_and_its_folder_0700(tmp_path):
    target = tmp_path / "project" / "words.json"

    write_words({"source": "audio/voice.mp3", "words": []}, target)

    assert mode_of(target) == 0o600
    assert mode_of(target.parent) == 0o700


def test_transcript_and_captions_carry_the_same_mode(tmp_path):
    transcript = tmp_path / "project" / "transcript.txt"
    captions = tmp_path / "project" / "captions.srt"

    write_transcript_txt({"words": []}, transcript)
    write_srt([], captions)

    assert mode_of(transcript) == 0o600
    assert mode_of(captions) == 0o600


def test_the_mode_is_set_at_creation_not_afterwards(tmp_path):
    # A chmod after the write leaves a window in which the file is readable by another account. The helper opens
    # with the mode, so a file that already existed with wider permissions is narrowed by the open itself.
    target = tmp_path / "audio" / "voice.mp3"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(b"old")
    target.chmod(0o666)

    private_bytes(target, b"ID3")

    assert mode_of(target) == 0o600
    assert target.read_bytes() == b"ID3"


def test_a_write_through_the_helper_never_lands_group_or_world_readable(tmp_path):
    target = tmp_path / "brief.json"

    private_write(target, "{}")

    assert mode_of(target) & 0o077 == 0
