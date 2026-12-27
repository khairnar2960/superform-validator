import { Buffer } from 'node:buffer';
import { writeFileSync } from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { build } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Bundle src/core/rule-registry.ts in memory so type generation has no circular dependency on dist/
const bundled = await build({
    entryPoints: [path.join(__dirname, '../src/core/rule-registry.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
});

const code = bundled.outputFiles[0].text;
const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const { ruleRegistry } = await import(dataUrl);

const args = {
    any: 'unknown',
    fieldName: 'string',
    number: 'number',
    integer: 'number',
    float: 'number',
    string: 'string',
    date: 'string',
    time: 'string',
    datetime: 'string',
};

let types = '';

for (const [name, rule] of Object.entries(ruleRegistry)) {
    const { argumentType, paramType } = rule.function;
    const argType = !Array.isArray(argumentType) ? [argumentType] : argumentType;
    let type;
    if (paramType === 'none') {
        type = 'boolean';
    } else if (paramType === 'single') {
        type = argType.map((t) => args[t]).join(' | ');
    } else if (paramType === 'list') {
        type = argType.map((t) => `readonly ${args[t]}[]`).join(' | ');
    } else if (paramType === 'range') {
        type = argType.map((t) => `readonly [${args[t]}, ${args[t]}]`).join(' | ');
    } else if (paramType === 'fieldEquals') {
        type = argType.map(() => '`${string}=${string}`').join(' | ');
    } else {
        type = argType.map((t) => args[t]).join(' | ');
    }
    const key = name.includes('::') ? `'${name}'` : name;
    types += `    ${key}?: ${type};\n`;
}

const ruleNames = `// Auto-generated from src/core/rule-registry.ts via \`npm run build:schemaTypes\`
import type { ValidationStep } from './rules/base-rule.js';

export interface SchemaRuleNames {
${types}}

export type RuleName<K = keyof SchemaRuleNames> = K;

export type SchemaField = SchemaRuleNames & {
    optional?: boolean;
    default?: unknown;
    custom?: ValidationStep;
    schema?: Record<string, SchemaField | string>;
    arrayOfSchema?: Record<string, SchemaField | string>;
    messages?: {
        [key in RuleName]?: string;
    };
};
`;

const outFile = path.join(__dirname, '../src/core/rule-name.ts');
writeFileSync(outFile, ruleNames);
