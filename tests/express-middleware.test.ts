import { describe, it, expect, vi } from 'vitest';
import { v } from '../src/fluent/v';
import expressValidator, {
    plugin,
    validateBody,
    validateParams,
    validateQuery,
    withValidated,
} from '../src/middlewares/express';

function createMockRes() {
    const res: any = {
        statusCode: 200,
        body: null,
        status(code: number) {
            this.statusCode = code;
            return this;
        },
        json(payload: any) {
            this.body = payload;
            return this;
        },
    };
    return res;
}

describe('Express middleware', () => {
    it('validateBody passes valid data and sets req.validated.body', async () => {
        const req: any = { body: { email: 'USER@EXAMPLE.COM' } };
        const res = createMockRes();
        const next = vi.fn();

        await validateBody({ email: 'require|email|case::lower' })(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.validated).toEqual({ body: { email: 'user@example.com' } });
    });

    it('validateBody returns 400 and formatted errors on invalid data', async () => {
        const req: any = { body: {} };
        const res = createMockRes();
        const next = vi.fn();

        await validateBody({ name: 'require' })(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(400);
        expect(res.body.status).toBe('error');
        expect(res.body.message).toBe('Body validation failed');
        expect(res.body.errors).toHaveProperty('name');
    });

    it('validateParams and validateQuery preserve existing req.validated keys when chained', async () => {
        const req: any = {
            params: { id: '42' },
            query: { page: '2' },
            body: { title: 'Hello' },
        };
        const res = createMockRes();
        const next = vi.fn();

        await validateParams({ id: 'require|integer|cast::integer' })(req, res, next);
        await validateQuery({ page: 'require|integer|cast::integer' })(req, res, next);
        await validateBody({ title: 'require' })(req, res, next);

        expect(next).toHaveBeenCalledTimes(3);
        expect(req.validated).toEqual({
            params: { id: 42 },
            query: { page: 2 },
            body: { title: 'Hello' },
        });
    });

    it('supports custom response/error options (verbose, wrap, emit: false)', async () => {
        const req: any = { query: {} };
        const res1 = createMockRes();
        await validateQuery(
            { q: 'require' },
            {
                response: { status: 'fail', statusCode: 422, message: 'Bad query' },
                errors: { verbose: true, wrap: true },
            },
        )(req, res1, vi.fn());

        expect(res1.statusCode).toBe(422);
        expect(res1.body.status).toBe('fail');
        expect(res1.body.message).toBe('Bad query');
        expect(Array.isArray(res1.body.errors)).toBe(true);

        const res2 = createMockRes();
        await validateBody({ name: 'require' }, { errors: { emit: false } })(
            { body: {} } as any,
            res2,
            vi.fn(),
        );
        expect(res2.body.errors).toBeUndefined();
    });

    it('forwards runtime errors to next(err)', async () => {
        const req: any = { body: { name: 'abc' } };
        const res = createMockRes();
        const next = vi.fn();

        await validateBody({
            name: {
                custom: {
                    callback: () => {
                        throw new Error('boom');
                    },
                    message: 'fail',
                },
            },
        } as any)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
    });

    it('supports fluent v.object schemas in validateBody', async () => {
        const schema = v.object({
            email: v.string().email(),
            age: v.number({ coerce: true }).int().min(18),
        });
        const req: any = { body: { email: 'a@b.com', age: '21', extra: 'stripped' } };
        const res = createMockRes();
        const next = vi.fn();

        await validateBody(schema)(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(req.validated.body).toEqual({ email: 'a@b.com', age: 21 });
    });

    it('plugin attaches req.validate, req.validateBody, req.validateParams, req.validateQuery', async () => {
        const req: any = {
            body: { name: 'Alice' },
            params: { id: '7' },
            query: { search: 'ok' },
        };
        const res = createMockRes();
        const next = vi.fn();

        plugin(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(expressValidator.plugin).toBe(plugin);

        expect(await req.validate({ a: 'require' }, { a: '1' })).toEqual({
            valid: true,
            validated: { a: '1' },
        });
        expect(await req.validateBody({ name: 'require' })).toEqual({
            valid: true,
            validated: { name: 'Alice' },
        });
        expect(await req.validateParams({ id: 'require|integer' })).toEqual({
            valid: true,
            validated: { id: '7' },
        });
        expect(await req.validateQuery({ search: 'require' })).toEqual({
            valid: true,
            validated: { search: 'ok' },
        });
    });

    it('withValidated preserves inferred req.validated types and forwards async errors to next', async () => {
        const bodySchema = { name: 'require|string' } as const;
        const middleware = validateBody(bodySchema);
        const handler = withValidated<{ body: typeof bodySchema }>((req, res) => {
            res.json({ name: req.validated.body.name });
        });

        const req = { body: { name: 'Alice' } } as any;
        const res = createMockRes();
        const next = vi.fn();
        await middleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);

        await handler(req, res, vi.fn());
        expect(res.body).toEqual({ name: 'Alice' });

        const boom = new Error('boom');
        const failingNext = vi.fn();
        const failing = withValidated<{ body: typeof bodySchema }>(async () => {
            throw boom;
        });
        await failing(req, res, failingNext);
        expect(failingNext).toHaveBeenCalledWith(boom);
    });
});
