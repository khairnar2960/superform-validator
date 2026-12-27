/* @vitest-environment jsdom */
import React, { useEffect } from 'react';
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { DateTimeRule } from '../src/core/rules/datetime-rule';
import { BaseRule } from '../src/core/rules/base-rule';
import { extractParam } from '../src/core/param-extractor';
import { NumberRule } from '../src/core/rules/number-rules';
import { parseParam } from '../src/core/param-parser';
import { extractDateTime } from '../src/utils/date-time';
import { useValidator, useForm, validate as reactValidate } from '../src/middlewares/react';
import { v } from '../src/fluent/v';

describe('Coverage expansion: DateTimeRule, NumberRule, ParamParser, React', () => {
    it('covers DateTimeRule functions', async () => {
        const dt = new DateTimeRule();
        expect(
            (await dt.validate('valid', '2026-05-01 12:30:00', undefined, {} as any)).valid,
        ).toBe(true);
        expect((await dt.validate('valid', 'invalid', undefined, {} as any)).valid).toBe(false);
        expect(
            (
                await dt.validate(
                    'before',
                    '2026-05-01 10:00:00',
                    extractDateTime('2026-05-01 12:00:00'),
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect(
            (
                await dt.validate(
                    'after',
                    '2026-05-01 14:00:00',
                    extractDateTime('2026-05-01 12:00:00'),
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect(
            (
                await dt.validate(
                    'equals',
                    '2026-05-01 12:00:00',
                    extractDateTime('2026-05-01 12:00:00'),
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect(
            (
                await dt.validate(
                    'between',
                    '2026-05-01 12:00:00',
                    {
                        min: extractDateTime('2026-05-01 10:00:00'),
                        max: extractDateTime('2026-05-01 14:00:00'),
                    },
                    {} as any,
                )
            ).valid,
        ).toBe(true);
        expect((await dt.validate('past', '2000-01-01 00:00:00', undefined, {} as any)).valid).toBe(
            true,
        );
        expect(
            (await dt.validate('future', '2099-01-01 00:00:00', undefined, {} as any)).valid,
        ).toBe(true);
    });

    it('covers NumberRule functions', async () => {
        const n = new NumberRule();
        expect((await n.validate('positive', 5, undefined, {} as any)).valid).toBe(true);
        expect((await n.validate('negative', -5, undefined, {} as any)).valid).toBe(true);
        expect((await n.validate('min', 10, 5, {} as any)).valid).toBe(true);
        expect((await n.validate('max', 5, 10, {} as any)).valid).toBe(true);
        expect((await n.validate('between', 7, { min: 5, max: 10 }, {} as any)).valid).toBe(true);
        expect((await n.validate('multipleOf', 15, 5, {} as any)).valid).toBe(true);
    });

    it('covers parseParam edge cases', () => {
        expect(parseParam('false', 'single', 'boolean')).toBe(false);
        expect(parseParam('12:30', 'single', 'time')).toBeTruthy();
        expect(parseParam('2026-01-01 12:00', 'single', 'datetime')).toBeTruthy();
        expect(parseParam('a, b', 'single', 'array')).toEqual(['a', 'b']);
        expect(parseParam('1, 10', 'range', 'integer')).toEqual({ min: 1, max: 10 });
        expect(parseParam('a|b', 'list', 'string')).toEqual(['a', 'b']);
        expect(parseParam('2mb', 'fileSize', 'string')).toEqual({
            raw: '2mb',
            size: 2,
            unit: 'mb',
            bytes: 2 * 1024 * 1024,
        });
        expect(() => parseParam('bad', 'fileSize', 'string')).toThrow();
        expect(() => parseParam('abc', 'single', 'integer')).toThrow();
        expect(() => parseParam('abc', 'single', 'float')).toThrow();
    });

    it('covers React useValidator, register, handleBlur, reset, and fluent v.object', async () => {
        const fluentSchema = v.object({
            email: v.string().email(),
            age: v.number({ coerce: true }).int().min(18),
        });
        const ok = await reactValidate(fluentSchema, { email: 'a@b.com', age: '20' });
        expect(ok.valid).toBe(true);
        if (ok.valid) expect(ok.validated.age).toBe(20);

        const bad = await reactValidate(fluentSchema, { email: 'bad', age: '10' });
        expect(bad.valid).toBe(false);

        const onValid = vi.fn();
        const onInvalid = vi.fn();
        let validatorApi: any;
        let formApi: any;

        function Tester() {
            const val = useValidator({ name: 'require' } as const);
            const form = useForm(fluentSchema, {
                initialValues: { email: '', age: '' },
                validateOnChange: true,
                validateOnBlur: true,
            });
            useEffect(() => {
                validatorApi = val;
                formApi = form;
            }, [val, form]);
            return null;
        }

        render(React.createElement(Tester));

        await act(async () => {
            await validatorApi.handleSubmit(onValid, onInvalid)(undefined, {});
        });
        expect(onInvalid).toHaveBeenCalledTimes(1);

        await act(async () => {
            await validatorApi.handleSubmit(onValid, onInvalid)(undefined, { name: 'Alice' });
        });
        expect(onValid).toHaveBeenCalledWith({ name: 'Alice' });

        await act(async () => {
            validatorApi.reset();
            await formApi.handleChange({
                target: { name: 'email', value: 'user@test.com', type: 'text' },
            });
            await formApi.handleBlur('email');
            formApi.register('email');
            formApi.reset({ email: '', age: '' });
        });
        expect(formApi.values.email).toBe('');
    });

    it('covers BaseRule alias resolution, addValidationStep, pattern validation, and extractParam fallback', async () => {
        const rule = new BaseRule('customType', {
            name: 'alphaOnly',
            paramType: 'none',
            argumentType: 'string',
            aliases: ['alphaAlias'],
            validators: [{ pattern: /^[a-z]+$/, message: 'Letters only' }],
        });
        rule.addValidationStep('alphaOnly', {
            callback: (val) => String(val).length >= 2,
            message: 'Too short',
        });

        expect((await rule.validate('alphaAlias', 'abc', undefined, {})).valid).toBe(true);
        expect((await rule.validate('alphaOnly', '123', undefined, {})).valid).toBe(false);
        expect((await rule.validate('alphaOnly', 'a', undefined, {})).valid).toBe(false);
        await expect(rule.validate('missingFn', 'a', undefined, {})).rejects.toThrow();

        expect(extractParam('custom::rule!')).toEqual({
            name: 'custom::rule!',
            func: 'rule!',
            param: null,
        });
    });
});
