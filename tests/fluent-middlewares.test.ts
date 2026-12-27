/* @vitest-environment jsdom */
import React, { useEffect } from 'react';
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { v } from '../src/fluent/v';
import { defineRule, defineProcessor, createRegistry } from '../src/index';
import {
    validateBody,
    validateParams,
    validateQuery,
    withValidatedFluent,
    type ValidatedFluentRequest,
} from '../src/middlewares/express-fluent';
import { validate as reactFluentValidate, useForm } from '../src/middlewares/react-fluent';

function mockRes() {
    return {
        statusCode: 200,
        body: null as any,
        status(code: number) {
            this.statusCode = code;
            return this;
        },
        json(payload: any) {
            this.body = payload;
            return this;
        },
    };
}

describe('Functional helpers & tree-shakeable fluent middlewares', () => {
    it('supports defineRule, defineProcessor, and createRegistry', () => {
        const r = defineRule('customStr', {
            name: 'nonEmpty',
            paramType: 'none',
            argumentType: 'string',
            aliases: ['nonEmptyCustom'],
            validators: [
                {
                    callback: (val) => typeof val === 'string' && val.length > 0,
                    message: 'Required',
                },
            ],
        });
        const p = defineProcessor('customTrim', true, {
            paramType: 'none',
            argumentType: 'string',
            aliases: ['trimCustom'],
            processors: [(val) => (typeof val === 'string' ? val.trim() : val)],
        });
        const reg = createRegistry([r, p]);
        expect(reg.resolve('nonEmptyCustom').functionName).toBe('nonEmpty');
        expect(reg.preProcessors['preTrimCustom']).toBeDefined();
    });

    it('express-fluent validateBody/Params/Query validates, merges req.validated, and formats errors', async () => {
        const paramsSchema = v.object({ id: v.number({ coerce: true }).int() });
        const querySchema = v.object({ page: v.number({ coerce: true }).int().default(1) });
        const bodySchema = v.object({ email: v.string().trim().lowercase().email() });

        const req = {
            params: { id: '10' },
            query: {},
            body: { email: '  A@B.COM ' },
        } as unknown as ValidatedFluentRequest<{
            params: typeof paramsSchema;
            query: typeof querySchema;
            body: typeof bodySchema;
        }>;
        const res = mockRes();
        const next = vi.fn();

        await validateParams(paramsSchema)(req as any, res as any, next);
        await validateQuery(querySchema)(req as any, res as any, next);
        await validateBody(bodySchema)(req as any, res as any, next);

        expect(next).toHaveBeenCalledTimes(3);
        expect(req.validated).toEqual({
            params: { id: 10 },
            query: { page: 1 },
            body: { email: 'a@b.com' },
        });

        const badRes = mockRes();
        await validateBody(bodySchema, {
            response: { status: 'fail', statusCode: 422, message: 'Invalid' },
            errors: { verbose: true },
        })({ body: { email: 'bad' } } as any, badRes as any, vi.fn());
        expect(badRes.statusCode).toBe(422);
        expect(Array.isArray(badRes.body.errors)).toBe(true);
    });

    it('react-fluent validate and useForm work end-to-end', async () => {
        const schema = v.object({
            email: v.string().email(),
            age: v.number({ coerce: true }).int().min(18),
        });

        const ok = await reactFluentValidate(schema, { email: 'a@b.com', age: '22' });
        expect(ok.valid).toBe(true);
        if (ok.valid) expect(ok.validated.age).toBe(22);

        const bad = await reactFluentValidate(schema, { email: 'bad', age: '10' });
        expect(bad.valid).toBe(false);

        let api: any;
        const onValid = vi.fn();
        function Tester() {
            const form = useForm(schema, {
                initialValues: { email: '', age: '' },
                validateOnChange: true,
                validateOnBlur: true,
            });
            useEffect(() => {
                api = form;
            }, [form]);
            return null;
        }
        render(React.createElement(Tester));

        await act(async () => {
            await api.handleChange({
                target: { name: 'email', value: 'user@test.com', type: 'text' },
            });
        });
        await act(async () => {
            await api.setFieldValue('age', '25');
        });
        await act(async () => {
            await api.handleBlur('email');
            await api.handleSubmit(onValid)();
        });

        expect(onValid).toHaveBeenCalledWith({ email: 'user@test.com', age: 25 });
        expect(api.watch('email')).toBe('user@test.com');

        await act(async () => {
            api.unregister('age');
            api.reset({ email: '', age: '' });
        });
        expect(api.values.email).toBe('');
    });

    it('withValidatedFluent types req.validated and forwards async errors to next', async () => {
        const bodySchema = v.object({ name: v.string() });
        const middleware = validateBody(bodySchema);
        const handler = withValidatedFluent<{ body: typeof bodySchema }>((req, res) => {
            res.json({ name: req.validated.body.name });
        });

        const req = { body: { name: 'Bob' } } as any;
        const res = mockRes();
        const next = vi.fn();
        await middleware(req, res as any, next);
        expect(next).toHaveBeenCalledTimes(1);

        await handler(req, res as any, vi.fn());
        expect(res.body).toEqual({ name: 'Bob' });

        const boom = new Error('fluent boom');
        const failingNext = vi.fn();
        const failing = withValidatedFluent<{ body: typeof bodySchema }>(async () => {
            throw boom;
        });
        await failing(req, res as any, failingNext);
        expect(failingNext).toHaveBeenCalledWith(boom);
    });
});
