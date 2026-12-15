import os
import tempfile
import unittest
from unittest.mock import patch
import numpy as np
from manim import tempconfig
from studio.spatial_meshes import GridPlane


class GridPlaneTests(unittest.TestCase):
    def test_two_planes_keep_their_own_shader_basis_and_pixel_scale(self):
        with tempfile.TemporaryDirectory() as cache, tempconfig({"renderer":"opengl"}):
            first=GridPlane([1,0,0],[0,1,0],cache_dir=cache,pixel_scale=1,resolution=(2,2))
            before=first.get_shader_wrapper()
            second=GridPlane([1,0,0],[0,0,1],cache_dir=cache,pixel_scale=2,resolution=(2,2))
            after=first.get_shader_wrapper()
            self.assertEqual(before.shader_folder,after.shader_folder)
            self.assertNotEqual(after.shader_folder,second.get_shader_wrapper().shader_folder)
            self.assertEqual(before.program_code,after.program_code)
            self.assertIn("*1.2*2.0",second.get_shader_wrapper().program_code["fragment_shader"])

    def test_pixel_scale_uses_environment_and_rejects_invalid_values(self):
        with tempfile.TemporaryDirectory() as cache, tempconfig({"renderer":"opengl"}), patch.dict(os.environ,{"EXPLANATION_RENDER_SCALE":"2"}):
            plane=GridPlane([1,0,0],[0,1,0],cache_dir=cache,resolution=(2,2))
            self.assertIn("*1.2*2.0",plane.get_shader_wrapper().program_code["fragment_shader"])
            for invalid in [0,-1,np.nan,np.inf]:
                with self.assertRaises(ValueError):
                    GridPlane([1,0,0],[0,1,0],cache_dir=cache,pixel_scale=invalid,resolution=(2,2))


if __name__=="__main__":
    unittest.main()
