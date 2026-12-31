"""Verify height sampling against small synthetic floors and holes.
用合成地面和孔洞核验高度采样。
"""
from base64 import b64decode
from unittest import TestCase
from unittest.mock import patch

import numpy as np

from cartography.geometry.hypsometry import samples


def render(faces, levels, heights, valid=None):
    counts = np.array([len(face) for face in faces])
    mask = np.ones(len(faces), dtype=bool) if valid is None else np.array(valid)
    flat = np.concatenate(faces).astype(float)
    before = flat.copy()
    result = samples(flat, counts, np.array(levels), mask, heights)
    np.testing.assert_array_equal(flat, before)
    return result


def unpack(tile):
    x, z, width, height, encoded = tile
    raw = b64decode(encoded, validate=True)
    return x, z, np.frombuffer(raw, dtype=np.uint8).reshape(height, width).tolist()


def floor(y):
    return [[0, y, 0], [4, y, 0], [4, y, 4], [0, y, 4]]


class HeightSamples(TestCase):
    def test_barycentric_rows_run_toward_increasing_z(self):
        ramp = [[2, 12, 4], [6, 14, 4], [2, 16, 8]]
        expected = (2, 4, [[96, 100, 104], [104, 108, 0], [112, 0, 0]])
        for vertices in (ramp, ramp[::-1]):
            self.assertEqual(unpack(render([vertices], [1], [12])[0]), expected)

    def test_quantisation_and_overlaps(self):
        # Each band chooses its own upper surface, independent of face order.
        # 每个高度带独立选择最高面，面片顺序不应改变采样结果。
        faces = [floor(-7.75), floor(9.25), floor(3), floor(22)]
        for order in ([0, 1, 2, 3], [3, 2, 1, 0]):
            bands = render([faces[i] for i in order], [[-1, 0, 0, 1][i] for i in order], [12, 0, -12])
            for tile, code in zip(bands, (136, 133, 113), strict=True):
                self.assertEqual(unpack(tile), (0, 0, [[code] * 3] * 3))

    def test_overflow_never_exposes_a_lower_surface(self):
        for y in (-24, 40):
            self.assertEqual(render([floor(y)], [0], [0]), [None])
        self.assertEqual(render([floor(2), floor(40)], [0, 0], [0]), [None])
        for height, value in ((-23.75, 1), (39.75, 255), (.125, 96), (.375, 98)):
            self.assertEqual(unpack(render([floor(height)], [0], [0])[0])[2][0][0], value)

    def test_reentrant_boundary_and_hole(self):
        # The inward corner cuts through the diagonal of a naive triangle fan.
        # 内凹拐角穿过普通扇形的对角线，外侧格点必须留空。
        face = [[6, 0, 0], [6, 0, 2], [2, 0, 2], [2, 0, 6], [0, 0, 6], [0, 0, 0]]
        image = unpack(render([face], [0], [0])[0])[2]
        self.assertEqual(image, [[96] * 4] * 2 + [[96, 96, 0, 0]] * 2)
        second = [[x + 8, y, z] for x, y, z in floor(0)]
        image = unpack(render([floor(0), second], [0, 0], [0])[0])[2]
        self.assertEqual(image, [[96, 96, 96, 0, 96, 96, 96]] * 3)

    def test_empty_band_and_invalid_faces(self):
        small = [[.1, 2, .1], [1.9, 2, .1], [.1, 2, 1.9]]
        self.assertEqual(render([small, floor(3)], [0, 0], [0, 12], [True, False]), [None, None])
        self.assertEqual(render([floor(0)], [0], [0], [False]), [None])
        with self.assertRaises(ValueError):
            render([floor(0)], [0, 1], [0])

    def test_batch_boundaries_and_crop(self):
        face = [[1, 0, .1], [7, 0, .1], [7, 0, 7.9], [1, 0, 7.9]]
        with patch("cartography.geometry.hypsometry._BATCH", 2):
            self.assertEqual(unpack(render([face], [0], [0])[0]), (2, 2, [[96] * 3] * 3))
        with patch("cartography.geometry.hypsometry._MAX_CELLS", 8), self.assertRaises(ValueError):
            render([face], [0], [0])
