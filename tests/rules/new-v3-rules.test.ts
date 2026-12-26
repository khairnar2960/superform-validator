import { describe, it, expect } from 'vitest';
import { RuleRegistry, parseSchema, validate } from '../../src/index';
import { StringRule } from '../../src/core/rules/string-rule';
import { NumberRule } from '../../src/core/rules/number-rules';
import { IntegerRule } from '../../src/core/rules/integer-rule';
import { BooleanRule } from '../../src/core/rules/boolean-rule';
import { DateRule } from '../../src/core/rules/date-rule';
import { DateTimeRule } from '../../src/core/rules/datetime-rule';

describe('New v3.0.0 rules & RuleRegistry isolation', () => {
    it('validates strict IPv4 and IPv6 addresses', async () => {
        const s = new StringRule();
        expect((await s.validate('ipv4', '192.168.0.1', undefined, {} as any)).valid).toBe(true);
        expect((await s.validate('ipv4', '999.999.999.999', undefined, {} as any)).valid).toBe(
            false,
        );
        expect(
            (
                await s.validate(
                    'ipv6',
                    '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
                    undefined,
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect((await s.validate('ipv6', '::1', undefined, {} as any)).valid).toBe(true);
        expect((await s.validate('ipv6', 'a:1', undefined, {} as any)).valid).toBe(false);
    });

    it('validates modern IDs, tokens, encodings, Luhn creditCard, and E.164', async () => {
        const s = new StringRule();
        expect(
            (await s.validate('uuid', '0190f123-4567-7abc-8def-0123456789ab', undefined, {} as any))
                .valid,
        ).toBe(true);
        expect(
            (await s.validate('ulid', '01ARZ3NDEKTSV4RRFFQ69G5FAV', undefined, {} as any)).valid,
        ).toBe(true);
        expect(
            (await s.validate('cuid2', 'tz4a98xxat96iws9zmbrgj3a', undefined, {} as any)).valid,
        ).toBe(true);
        expect(
            (await s.validate('nanoid', 'V1StGXR8_Z5jdHi6B-myT', undefined, {} as any)).valid,
        ).toBe(true);
        expect((await s.validate('base64', 'SGVsbG8gd29ybGQ=', undefined, {} as any)).valid).toBe(
            true,
        );
        expect(
            (
                await s.validate(
                    'jwt',
                    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig',
                    undefined,
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect((await s.validate('hex', '0xdeadbeef', undefined, {} as any)).valid).toBe(true);
        expect((await s.validate('hexColor', '#1a2b3c', undefined, {} as any)).valid).toBe(true);
        expect(
            (await s.validate('creditCard', '4532015112830366', undefined, {} as any)).valid,
        ).toBe(true);
        expect(
            (await s.validate('creditCard', '4532015112830367', undefined, {} as any)).valid,
        ).toBe(false);
        expect((await s.validate('e164', '+14155552671', undefined, {} as any)).valid).toBe(true);
    });

    it('validates number::finite, integer::safe, boolean variants, and ISO dates', async () => {
        const n = new NumberRule();
        expect((await n.validate('finite', 42, undefined, {} as any)).valid).toBe(true);
        expect((await n.validate('finite', Infinity, undefined, {} as any)).valid).toBe(false);

        const i = new IntegerRule();
        expect((await i.validate('safe', 9007199254740991, undefined, {} as any)).valid).toBe(true);
        expect((await i.validate('safe', '9007199254740992', undefined, {} as any)).valid).toBe(
            false,
        );

        const b = new BooleanRule();
        expect((await b.validate('strict', true, undefined, {} as any)).valid).toBe(true);
        expect((await b.validate('truthy', 'yes', undefined, {} as any)).valid).toBe(true);
        expect((await b.validate('falsy', 'off', undefined, {} as any)).valid).toBe(true);

        const d = new DateRule();
        expect((await d.validate('iso', '2026-12-26', undefined, {} as any)).valid).toBe(true);
        expect((await d.validate('iso', '2026-13-40', undefined, {} as any)).valid).toBe(false);

        const dt = new DateTimeRule();
        expect((await dt.validate('iso', '2026-12-26T14:30:00Z', undefined, {} as any)).valid).toBe(
            true,
        );
        expect((await dt.validate('iso', 'not-a-datetime', undefined, {} as any)).valid).toBe(
            false,
        );
    });

    it('supports isolated RuleRegistry instances', async () => {
        const custom = new RuleRegistry();
        custom.register(
            {
                name: 'isEvenLen',
                paramType: 'none',
                argumentType: 'string',
                aliases: ['isEvenLen'],
                validators: [
                    {
                        callback: (val) => String(val).length % 2 === 0,
                        message: 'Even length only',
                    },
                ],
            },
            'string',
        );
        expect(custom.resolve('isEvenLen').functionName).toBe('isEvenLen');

        const res = await validate(parseSchema({ code: 'require|hex' }), { code: '0xff' });
        expect(res.code.valid).toBe(true);
    });
});
