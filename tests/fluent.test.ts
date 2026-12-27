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

    it('covers remaining StringSchema, NumberSchema, DateSchema, Nullable, Unknown, and error branches', async () => {
        expect(v.string().nonempty().uppercase().parse('hi')).toBe('HI');
        expect(v.string().url().parse('https://example.com')).toBe('https://example.com');
        expect(v.string().urlSecure().parse('https://example.com')).toBe('https://example.com');
        expect(v.string().ulid().parse('01ARZ3NDEKTSV4RRFFQ69G5FAV')).toBe(
            '01ARZ3NDEKTSV4RRFFQ69G5FAV',
        );
        expect(v.string().cuid2().parse('tz4a98xxat96iws9zmbrgj3a')).toBe(
            'tz4a98xxat96iws9zmbrgj3a',
        );
        expect(v.string().nanoid().parse('V1StGXR8_Z5jdHi6B-myT')).toBe('V1StGXR8_Z5jdHi6B-myT');
        expect(v.string().ip().parse('192.168.1.1')).toBe('192.168.1.1');
        expect(v.string().ipv4().parse('10.0.0.1')).toBe('10.0.0.1');
        expect(v.string().ipv6().parse('::1')).toBe('::1');
        expect(v.string().hex().parse('0xff')).toBe('0xff');
        expect(v.string().creditCard().parse('4532015112830366')).toBe('4532015112830366');

        expect(v.number().positive().gt(0).gte(1).lt(10).lte(9).multipleOf(3).parse(6)).toBe(6);
        expect(v.number().negative().parse(-3)).toBe(-3);
        expect(v.number().safeParse(NaN).success).toBe(false);

        const minDate = new Date('2026-01-01T00:00:00Z');
        const maxDate = new Date('2026-12-31T23:59:59Z');
        expect(v.date().min(minDate).max(maxDate).parse('2026-06-01T00:00:00Z')).toBeInstanceOf(
            Date,
        );
        expect(v.date().min(minDate).safeParse('2025-01-01').success).toBe(false);
        expect(v.date().max(maxDate).safeParse('2027-01-01').success).toBe(false);
        expect(v.date().safeParse('not-a-date').success).toBe(false);

        const nullableStr = v.string().nullable();
        expect(nullableStr.parse(null)).toBeNull();
        expect(await nullableStr.parseAsync(null)).toBeNull();
        expect(v.unknown().parse({ any: 1 })).toEqual({ any: 1 });
        expect(v.tuple([v.string()]).safeParse(['a', 'b']).success).toBe(false);
        expect(v.record(v.number()).safeParse('not-obj').success).toBe(false);
    });
});
