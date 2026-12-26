import { defineConfig } from 'tsup';

export default defineConfig({
    entry: {
        index: 'src/index.ts',
        dom: 'src/dom.ts',
        'fluent/index': 'src/fluent/index.ts',
        'middlewares/express': 'src/middlewares/express.ts',
        'middlewares/react': 'src/middlewares/react.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    splitting: false,
    sourcemap: false,
    clean: false,
    treeshake: true,
    external: ['express', 'react', 'react-dom'],
});
