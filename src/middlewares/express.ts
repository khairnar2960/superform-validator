import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { validate } from '../core/validator-engine.js';
import { parseSchema, type RawSchema } from '../core/schema-parser.js';
import type { AnySchema, InferSchema } from '../core/type-inference.js';
import { BaseSchema } from '../fluent/v.js';
import { runFluentValidation } from '../core/unified-engine.js';
import { collectErrors } from '../utils/helpers.js';

export type { AnySchema, InferSchema, RawSchema };

export interface ValidResponse<T extends AnySchema = AnySchema> {
    valid: true;
    validated: InferSchema<T>;
}

export interface InvalidError {
    field: string;
    rule: string;
    error: string;
}

export interface InvalidResponse {
    valid: false;
    errors: Record<string, InvalidError>;
}

export type ValidationResult<T extends AnySchema = AnySchema> = ValidResponse<T> | InvalidResponse;

export interface ValidatedSchemas {
    body?: AnySchema;
    params?: AnySchema;
    query?: AnySchema;
}

export interface ValidatedRequest<
    TSchemas extends ValidatedSchemas = Record<string, never>,
    P = Record<string, string>,
    ResBody = unknown,
    ReqBody = unknown,
    ReqQuery = Record<string, unknown>,
> extends Omit<Request<P, ResBody, ReqBody, ReqQuery>, 'validated'> {
    validated: {
        [K in keyof TSchemas]: TSchemas[K] extends AnySchema ? InferSchema<TSchemas[K]> : never;
    };
}

export interface ResponseOptions {
    status: string;
    statusCode: number;
    message: string;
}

export interface ErrorOptions {
    emit: boolean;
    wrap: boolean;
    verbose: boolean;
}

export interface ValidateOptions {
    response: Partial<ResponseOptions>;
    errors: Partial<ErrorOptions>;
}

export interface JsonResponse {
    status: string;
    message: string;
    errors?: unknown[] | object;
}

declare module 'express-serve-static-core' {
    interface Request {
        validated: {
            body?: Record<string, unknown>;
            params?: Record<string, unknown>;
            query?: Record<string, unknown>;
        };
        validate: <T extends AnySchema>(
            schema: T,
            data: Record<string, unknown>,
        ) => Promise<ValidationResult<T>>;
        validateBody: <T extends AnySchema>(schema: T) => Promise<ValidationResult<T>>;
        validateParams: <T extends AnySchema>(schema: T) => Promise<ValidationResult<T>>;
        validateQuery: <T extends AnySchema>(schema: T) => Promise<ValidationResult<T>>;
    }
}

export type ParsedErrors = Record<string, string> | InvalidError[] | Record<string, string>[];

const parseGrouped = (
    errors: Record<string, InvalidError>,
    options: Partial<ValidateOptions> = {},
): ParsedErrors => {
    if (options?.errors?.verbose) {
        return Object.values(errors);
    }

    const data = Object.fromEntries(
        Object.entries(errors).map(([field, { error }]) => [field, error]),
    ) as Record<string, string>;

    if (options?.errors?.wrap) {
        return [data];
    }

    return data;
};

const runParsedValidation = async <T extends RawSchema>(
    parsed: ReturnType<typeof parseSchema>,
    data: Record<string, unknown> = {},
): Promise<ValidationResult<T>> => {
    const validated = await validate(parsed, data || {});
    const errors = collectErrors(validated);

    if (Object.keys(errors).length) {
        return { valid: false, errors };
    }

    return {
        valid: true,
        validated: Object.fromEntries(
            Object.entries(validated).map(([field, { processedValue }]) => [field, processedValue]),
        ) as InferSchema<T>,
    };
};

const validationHandler = async <T extends AnySchema>(
    schema: T,
    data: Record<string, unknown> = {},
): Promise<ValidationResult<T>> => {
    if (schema instanceof BaseSchema) {
        return runFluentValidation(schema, data) as Promise<ValidationResult<T>>;
    }
    return runParsedValidation<T & RawSchema>(parseSchema(schema as RawSchema), data) as Promise<
        ValidationResult<T>
    >;
};

export const plugin = (req: Request, _res: Response, next: NextFunction) => {
    req.validate = async <T extends AnySchema>(schema: T, data: Record<string, unknown>) =>
        await validationHandler(schema, data);
    req.validateBody = async <T extends AnySchema>(schema: T) =>
        await validationHandler(schema, req.body);
    req.validateParams = async <T extends AnySchema>(schema: T) =>
        await validationHandler(schema, req.params);
    req.validateQuery = async <T extends AnySchema>(schema: T) =>
        await validationHandler(schema, req.query);
    next();
};

const buildErrorResponse = (
    errors: Record<string, InvalidError>,
    res: Response,
    options: Partial<ValidateOptions>,
    defaultMessage: string,
) => {
    const response: JsonResponse = {
        status: options?.response?.status || 'error',
        message: options?.response?.message || defaultMessage,
    };

    if (false !== options?.errors?.emit) {
        response.errors = parseGrouped(errors, options);
    }

    return res.status(options?.response?.statusCode || 400).json(response);
};

const createValidationMiddleware = <T extends AnySchema>(
    source: 'body' | 'params' | 'query',
    defaultMessage: string,
    schema: T,
    options: Partial<ValidateOptions> = {},
) => {
    const parsed = schema instanceof BaseSchema ? null : parseSchema(schema as RawSchema);
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const input = (req[source] as Record<string, unknown>) || {};
            const validation =
                schema instanceof BaseSchema
                    ? ((await runFluentValidation(schema, input)) as ValidationResult<T>)
                    : ((await runParsedValidation(parsed!, input)) as ValidationResult<T>);

            if (!validation.valid) {
                buildErrorResponse(validation.errors, res, options, defaultMessage);
                return;
            }

            req.validated = { ...req.validated, [source]: validation.validated };
            next();
        } catch (err) {
            next(err);
        }
    };
};

export const validateBody = <T extends AnySchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createValidationMiddleware('body', 'Body validation failed', schema, options);

export const validateParams = <T extends AnySchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createValidationMiddleware('params', 'Parameters validation failed', schema, options);

export const validateQuery = <T extends AnySchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => createValidationMiddleware('query', 'Query validation failed', schema, options);

/**
 * Wrap a typed Express route handler so `req.validated` carries inferred schema types
 * without triggering TypeScript `strictFunctionTypes` contravariance errors.
 */
export function withValidated<
    TSchemas extends ValidatedSchemas,
    P = Record<string, string>,
    ResBody = unknown,
    ReqBody = unknown,
    ReqQuery = Record<string, unknown>,
>(
    handler: (
        req: ValidatedRequest<TSchemas, P, ResBody, ReqBody, ReqQuery>,
        res: Response<ResBody>,
        next: NextFunction,
    ) => unknown,
): RequestHandler<P, ResBody, ReqBody, ReqQuery> {
    return async (req, res, next) => {
        try {
            await handler(
                req as unknown as ValidatedRequest<TSchemas, P, ResBody, ReqBody, ReqQuery>,
                res,
                next,
            );
        } catch (err) {
            next(err);
        }
    };
}

const validator = {
    plugin,
    validateBody,
    validateParams,
    validateQuery,
    withValidated,
};

export default validator;
