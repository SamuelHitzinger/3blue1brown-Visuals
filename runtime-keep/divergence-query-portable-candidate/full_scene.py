"""Original silent lesson assembly; pending native focus and whole-film review."""
from query_bridge import IntegratedLesson,IntegrationFocus


class DivergenceLesson(IntegratedLesson):
    def construct(self):
        self.init_lesson(0.)
        self.opening()
        self.run_mechanism()
        self.boundary_bridge();self.theorem();self.radial_example()
        self.sphere_surface();self.sphere_volume();self.reconstruct()
        self.finish_clock('enclosed-question','reconstruct-and-limits')


class OpeningFocus(IntegrationFocus):
    def construct(self):
        super().construct()
