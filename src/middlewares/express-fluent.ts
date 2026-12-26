import type { NextFunction, Request, Response } from 'express';
import { runFluentValidation, type UnifiedValidationResult } from '../core/unified-engine.js';
import type { BaseSchema, InferFluent } from '../fluent/v.js';
import type { CollectedError } from '../utils/helpers.js';

export type { BaseSchema, InferFluent };

export interface ValidateOptions {
    response: Partial<{ status: string; statusCode: number; message: string }>;
    errors: Partial<{ emit: boolean; wrap: boolean; verbose: boolean }>;
}

export interface ValidatedFluentRequest<
    TSchemas extends {
        body?: BaseSchema<unknown>;
        params?: BaseSchema<unknown>;
        query?: BaseSchema<unknown>;
    } = Record<string, never>,
    P = Record<string, string>,
    ResBody = unknown,
    ReqBody = unknown,
    ReqQuery = Record<string, unknown>,
> extends Omit<Request<P, ResBody, ReqBody, ReqQuery>, 'validated'> {
    validated: {
        [K in keyof TSchemas]: TSchemas[K] extends BaseSchema<infer O> ? O : never;
    };
}

function formatErrors(
    errors: Record<string, CollectedError>,
    options: Partial<ValidateOptions>,
): Record<string, string> | CollectedError[] | Record<string, string>[] {
    if (options?.errors?.verbose) {
        return Object.values(errors);
    }
    const map = Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v.error]));
    return options?.errors?.wrap ? [map] : map;
}

function createFluentMiddleware<T extends BaseSchema<unknown>>(
    source: 'body' | 'params' | 'query',
    defaultMessage: string,
    schema: T,
    options: Partial<ValidateOptions> = {},
) {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = (req[source] as Record<string, unknown>) || {};
            const result: UnifiedValidationResult<T['_output']> = await runFluentValidation(
                schema,
                input,
            );
            if (!result.valid) {
                const payload: Record<string, unknown> = {
                    status: options?.response?.status || 'error',
                    message: options?.response?.message || defaultMessage,
                };
                if (options?.errors?.emit !== false) {
                    payload.errors = formatErrors(result.errors, options);
                }
                res.status(options?.response?.statusCode || 400).json(payload);
                return;
            }
            req.validated = {
                ...req.validated,
                [source]: result.validated as Record<string, unknown>,
            };
            next();
        } catch (err) {
            next(err);
        }
    };
}

/**
 * Express middleware validating `req.body` against a fluent `v` schema.
 */
export const validateBody = <T extends BaseSchema<unknown>>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createFluentMiddleware('body', 'Body validation failed', schema, options);

/**
 * Express middleware validating `req.params` against a fluent `v` schema.
 */
export const validateParams = <T extends BaseSchema<unknown>>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createFluentMiddleware('params', 'Parameters validation failed', schema, options);

/**
 * Express middleware validating `req.query` against a fluent `v` schema.
 */
export const validateQuery = <T extends BaseSchema<unknown>>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createFluentMiddleware('query', 'Query validation failed', schema, options);

export default { validateBody, validateParams, validateQuery };
