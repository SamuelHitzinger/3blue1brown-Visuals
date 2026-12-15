"""Exact active rotations about fixed world axes, acting on column vectors."""
import numpy as np

TIP = np.array([0.0, 0.0, 1.25])
BLUE_TIP = np.array([1.10, 0.0, 0.0])

def rx(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=float)

def ry(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=float)

def eased_fraction(t, start, end):
    u = np.clip((t - start) / (end - start), 0, 1)
    return u * u * (3 - 2 * u)

def orientation(t, events, trial):
    first, second = events[trial + '_first'], events[trial + '_second']
    a = np.pi / 2 * eased_fraction(t, *first)
    b = np.pi / 2 * eased_fraction(t, *second)
    return ry(b) @ rx(a) if trial == 'left' else rx(b) @ ry(a)

def verify():
    q = np.pi / 2
    left, right = ry(q) @ rx(q), rx(q) @ ry(q)
    expected_left = np.array([[0, 1, 0], [0, 0, -1], [-1, 0, 0]])
    expected_right = np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]])
    assert np.allclose(left, expected_left)
    assert np.allclose(right, expected_right)
    assert np.allclose(left @ TIP, [0, -1.25, 0])
    assert np.allclose(right @ TIP, [1.25, 0, 0])
    assert np.allclose(left @ BLUE_TIP, [0, 0, -1.10])
    assert np.allclose(right @ BLUE_TIP, [0, 1.10, 0])
    for a in np.linspace(0, q, 101):
        for matrix in [rx(a), ry(a), ry(a) @ rx(q), rx(a) @ ry(q)]:
            assert np.allclose(matrix.T @ matrix, np.eye(3), atol=1e-12)
            assert np.isclose(np.linalg.det(matrix), 1)
        assert np.allclose(ry(a) @ rx(q) @ TIP, [0, -1.25, 0])
        assert np.allclose(rx(a) @ ry(q) @ TIP, [1.25, 0, 0])
        assert np.isclose(np.linalg.norm(ry(a) @ rx(q) @ BLUE_TIP), 1.10)
        assert np.isclose(np.linalg.norm(rx(a) @ ry(q) @ BLUE_TIP), 1.10)
    assert not np.allclose(left, right)
    return {'left_matrix': left.tolist(), 'right_matrix': right.tolist(),
            'left_tip': (left @ TIP).tolist(), 'right_tip': (right @ TIP).tolist(),
            'left_blue_tip': (left @ BLUE_TIP).tolist(), 'right_blue_tip': (right @ BLUE_TIP).tolist(),
            'sampled_angles': 101, 'orthogonality_and_determinant': 'passed',
            'tip_on_second_axis_invariance': 'passed'}
