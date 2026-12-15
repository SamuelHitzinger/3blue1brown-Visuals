"""Original silent lesson assembly; pending native focus and whole-film review."""
from prelude import *


class DivergenceLesson(OpeningMixin,BoundaryFocus):
    def construct(self):
        self.init_lesson(0.)
        self.opening()
        self.run_mechanism()
        self.boundary_bridge();self.theorem();self.radial_example()
        self.sphere_surface();self.sphere_volume();self.reconstruct()
        self.finish_clock('enclosed-question','reconstruct-and-limits')


class OpeningFocus(OpeningMixin,BoundaryFocus):
    def construct(self):
        self.init_lesson(0.)
        self.opening()
        self.run_mechanism(stop_after='shared-face')
        self.finish_clock('enclosed-question','shared-face')
