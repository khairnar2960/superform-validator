import { describe, it, expect, expectTypeOf } from 'vitest';
import { v, ValidationError, type InferFluent } from '../src/fluent/index';

describe('Fluent v schema builder & Standard Schema', () => {
    it('validates strings and transforms', () => {
        const emailSchema = v.string().trim().lowercase().email();
        expect(emailSchema.parse('  USER@Example.COM ')).toBe('user@example.com');
        expect(emailSchema.safeParse('not-an-email').success).toBe(false);
        expect(emailSchema.safeParse(123).success).toBe(false);

        expect(v.string().min(2).max(5).length(3).parse('abc')).toBe('abc');
        expect(
            v.string().startsWith('pre_').endsWith('_end').includes('mid').parse('pre_mid_end'),
        ).toBe('pre_mid_end');
        expect(v.string().slug().parse('hello-world-1')).toBe('hello-world-1');
        expect(v.string().hexColor().parse('#ff00aa')).toBe('#ff00aa');
        expect(v.string().jwt().parse('aaa.bbb.ccc')).toBe('aaa.bbb.ccc');
        expect(v.string().base64().parse('aGVsbG8=')).toBe('aGVsbG8=');
        expect(v.string().e164().parse('+14155552671')).toBe('+14155552671');
    });

    it('validates numbers, booleans, dates, literals, and enums', () => {
        const ageSchema = v.number({ coerce: true }).int().safe().finite().min(18).max(120);
        expect(ageSchema.parse('25')).toBe(25);
        expect(ageSchema.safeParse('10').success).toBe(false);
        expect(ageSchema.safeParse(12.5).success).toBe(false);

        expect(v.boolean({ coerce: true }).parse('true')).toBe(true);
        expect(v.boolean({ coerce: true }).parse('false')).toBe(false);
        expect(v.boolean().safeParse('true').success).toBe(false);

        const d = v.date().parse('2026-01-01T00:00:00Z');
        expect(d).toBeInstanceOf(Date);

        expect(v.literal('admin').parse('admin')).toBe('admin');
        expect(v.enum(['read', 'write'] as const).parse('read')).toBe('read');
    });

    it('validates objects (strip, strict, passthrough, extend, pick, omit, partial)', () => {
        const userSchema = v.object({
            name: v.string().min(2),
            role: v.enum(['user', 'admin'] as const).default('user'),
            bio: v.string().optional(),
        });

        type User = InferFluent<typeof userSchema>;
        expectTypeOf<User>().toEqualTypeOf<{
            name: string;
            role: 'user' | 'admin';
            bio?: string;
        }>();

        expect(userSchema.parse({ name: 'Alice', extra: 'drop' })).toEqual({
            name: 'Alice',
            role: 'user',
        });

        expect(userSchema.strict().safeParse({ name: 'Alice', extra: 'x' }).success).toBe(false);
        expect(userSchema.passthrough().parse({ name: 'Alice', extra: 'keep' })).toEqual({
            name: 'Alice',
            role: 'user',
            extra: 'keep',
        });

        const picked = userSchema.pick(['name']);
        expect(picked.parse({ name: 'Bob', role: 'admin' })).toEqual({ name: 'Bob' });
        expect(userSchema.omit(['bio']).partial().parse({})).toEqual({});
        expect(userSchema.extend({ age: v.number() }).parse({ name: 'Alice', age: 20 }).age).toBe(
            20,
        );
    });

    it('validates arrays, records, tuples, unions, and discriminated unions', () => {
        expect(v.array(v.string()).min(1).max(3).unique().parse(['a', 'b'])).toEqual(['a', 'b']);
        expect(v.array(v.string()).unique().safeParse(['a', 'a']).success).toBe(false);
        expect(v.record(v.number()).parse({ a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
        expect(v.tuple([v.string(), v.number()]).parse(['x', 1])).toEqual(['x', 1]);
        expect(v.union([v.string(), v.number()]).parse(42)).toBe(42);

        const eventSchema = v.discriminatedUnion('type', [
            v.object({ type: v.literal('click'), x: v.number() }),
            v.object({ type: v.literal('key'), code: v.string() }),
        ]);
        expect(eventSchema.parse({ type: 'click', x: 10 })).toEqual({ type: 'click', x: 10 });
        expect(eventSchema.safeParse({ type: 'unknown' }).success).toBe(false);
    });

    it('supports async refine/transform and Standard Schema v1 (~standard)', async () => {
        const schema = v
            .string()
            .refine(async (val) => val !== 'taken', 'Already taken')
            .transform(async (val) => val.toUpperCase());

        expect(await schema.parseAsync('alice')).toBe('ALICE');
        const bad = await schema.safeParseAsync('taken');
        expect(bad.success).toBe(false);

        expect(() => schema.parse('alice')).toThrow();
        expect(() => v.string().min(5).parse('hi')).toThrow(ValidationError);

        const std = v.object({ id: v.number().int() })['~standard'];
        expect(std.version).toBe(1);
        expect(std.vendor).toBe('superform-validator');
        expect(await std.validate({ id: 1 })).toEqual({ value: { id: 1 } });
        const stdErr = await std.validate({ id: 'bad' });
        expect(stdErr.issues?.length).toBeGreaterThan(0);
    });

    it('guards against deeply nested stack-overflow DoS', () => {
        let schema: any = v.object({ leaf: v.string() });
        let data: any = { leaf: 'ok' };
        for (let i = 0; i < 70; i++) {
            schema = v.object({ child: schema });
            data = { child: data };
        }
        const res = schema.safeParse(data);
        expect(res.success).toBe(false);
        if (!res.success) {
            expect(res.issues.some((i) => i.code === 'max_depth')).toBe(true);
        }
    });
});
