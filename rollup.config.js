import terser from '@rollup/plugin-terser';
import pkg from './package.json' with { type: 'json' };
const { version } = pkg;

export default {
    input: 'dist/core/validator.js',
    output: [
        {
            file: 'dist/form-validator.js',
            format: 'umd',
            name: 'FormValidator',
            footer: `FormValidator.version = '${version}';`,
        },
        {
            file: 'dist/form-validator.min.js',
            format: 'umd',
            name: 'FormValidator',
            footer: `FormValidator.version = '${version}';`,
            plugins: [terser()],
        },
    ],
};
