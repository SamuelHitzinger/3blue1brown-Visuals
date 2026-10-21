import {defineConfig} from 'vitest/config';

// Optional native WebGPU checks; deliberately separate from portable unit tests.
export default defineConfig({test:{include:['test/gpu.smoke.ts','test/gpu-recovery.gpu.ts','test/models.gpu.ts','test/mixed-assets.gpu.ts','test/depth-focus.gpu.ts','test/image.gpu.ts','test/atoms.gpu.ts'],testTimeout:30000,hookTimeout:30000}});
