import { v, type StandardSchemaV1 } from 'superform-validator/fluent';

const CreatePostSchema = v.object({
    title: v.string().trim().min(3).max(120),
    slug: v.string().slug(),
    published: v.boolean().default(false),
});

async function validateWithStandardSchema<T extends StandardSchemaV1>(schema: T, payload: unknown) {
    const result = await schema['~standard'].validate(payload);
    if ('issues' in result && result.issues) {
        return { ok: false as const, issues: result.issues };
    }
    return { ok: true as const, value: result.value };
}

async function main() {
    console.log(
        await validateWithStandardSchema(CreatePostSchema, {
            title: '  SuperForm v3  ',
            slug: 'superform-v3',
        }),
    );
}

void main();
