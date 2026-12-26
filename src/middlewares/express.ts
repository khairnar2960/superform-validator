import type { NextFunction, Request, Response } from 'express';
import { validate } from '../core/validator-engine.js';
import { parseSchema, type RawSchema } from '../core/schema-parser.js';
import type { InferSchema } from '../core/type-inference.js';
import { collectErrors } from '../utils/helpers.js';

export type { InferSchema, RawSchema };

export interface ValidResponse<T extends RawSchema = RawSchema> {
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

export type ValidationResult<T extends RawSchema = RawSchema> = ValidResponse<T> | InvalidResponse;

export interface ValidatedSchemas {
    body?: RawSchema;
    params?: RawSchema;
    query?: RawSchema;
}

export interface ValidatedRequest<
    TSchemas extends ValidatedSchemas = Record<string, never>,
    P = Record<string, string>,
    ResBody = unknown,
    ReqBody = unknown,
    ReqQuery = Record<string, unknown>,
> extends Request<P, ResBody, ReqBody, ReqQuery> {
    validated: {
        [K in keyof TSchemas]: TSchemas[K] extends RawSchema ? InferSchema<TSchemas[K]> : never;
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
    errors?: any[] | object;
}

declare module 'express-serve-static-core' {
    interface Request {
        validated: {
            body?: Record<string, any>;
            params?: Record<string, any>;
            query?: Record<string, any>;
        };
        validate: <T extends RawSchema>(
            schema: T,
            data: Record<string, any>,
        ) => Promise<ValidationResult<T>>;
        validateBody: <T extends RawSchema>(schema: T) => Promise<ValidationResult<T>>;
        validateParams: <T extends RawSchema>(schema: T) => Promise<ValidationResult<T>>;
        validateQuery: <T extends RawSchema>(schema: T) => Promise<ValidationResult<T>>;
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

const validationHandler = async <T extends RawSchema>(
    schema: T,
    data: Record<string, any> = {},
): Promise<ValidationResult<T>> => {
    const validated = await validate(parseSchema(schema), data || {});

    const errors = collectErrors(validated);

    if (Object.keys(errors).length) {
        return {
            valid: false,
            errors,
        };
    }

    return {
        valid: true,
        validated: Object.fromEntries(
            Object.entries(validated).map(([field, { processedValue }]) => [field, processedValue]),
        ) as InferSchema<T>,
    };
};

export const plugin = (req: Request, res: Response, next: NextFunction) => {
    req.validate = async <T extends RawSchema>(schema: T, data: Record<string, any>) =>
        await validationHandler(schema, data);
    req.validateBody = async <T extends RawSchema>(schema: T) =>
        await validationHandler(schema, req.body);
    req.validateParams = async <T extends RawSchema>(schema: T) =>
        await validationHandler(schema, req.params);
    req.validateQuery = async <T extends RawSchema>(schema: T) =>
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

export const validateBody = <T extends RawSchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const validation = await validationHandler(schema, req.body || {});

            if (!validation.valid) {
                buildErrorResponse(validation.errors, res, options, 'Body validation failed');
                return;
            }

            req.validated = { ...req.validated, body: validation.validated };
            next();
        } catch (err) {
            next(err);
        }
    };
};

export const validateParams = <T extends RawSchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const validation = await validationHandler(schema, req.params || {});

            if (!validation.valid) {
                buildErrorResponse(validation.errors, res, options, 'Parameters validation failed');
                return;
            }

            req.validated = { ...req.validated, params: validation.validated };
            next();
        } catch (err) {
            next(err);
        }
    };
};

export const validateQuery = <T extends RawSchema>(
    schema: T,
    options: Partial<ValidateOptions> = {},
) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const validation = await validationHandler(schema, req.query || {});

            if (!validation.valid) {
                buildErrorResponse(validation.errors, res, options, 'Query validation failed');
                return;
            }

            req.validated = { ...req.validated, query: validation.validated };
            next();
        } catch (err) {
            next(err);
        }
    };
};

const validator = {
    plugin,
    validateBody,
    validateParams,
    validateQuery,
};

export default validator;
