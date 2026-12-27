import {
    createRegistry,
    defineProcessor,
    defineRule,
    parseSchema,
    validate,
} from 'superform-validator';

const trimPre = defineProcessor('trim', true, {
    name: 'trim',
    paramType: 'none',
    argumentType: 'string',
    aliases: ['trim'],
    processors: [(val) => (typeof val === 'string' ? val.trim() : val)],
});

const customStringRules = defineRule('string', {
    name: 'slugPrefix',
    paramType: 'single',
    argumentType: 'string',
    aliases: ['slugPrefix'],
    validators: [
        {
            callback: (val, prefix: string) => typeof val === 'string' && val.startsWith(prefix),
            message: '@{field} must start with @{param}',
        },
    ],
});

const registry = createRegistry([trimPre, customStringRules]);

async function main() {
    const compiled = parseSchema({ handle: 'trim|slugPrefix(sf_)' }, registry);
    const result = await validate(compiled, { handle: '  sf_v3_user  ' });
    console.log(result);
}

void main();
