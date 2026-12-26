import { describe, it, expectTypeOf } from 'vitest';
import type { InferSchema, RawSchema, SchemaField } from '../src/index';
import type { ValidatedRequest, ValidationResult } from '../src/middlewares/express';
import {
    validate as reactValidate,
    useForm,
    useValidator,
    type ReactValidationResult,
} from '../src/middlewares/react';

describe('TypeScript schema inference', () => {
    it('infers string-based schemas with as const', () => {
        const _userSchema = {
            email: 'require|email|case::lower',
            age: 'require|integer|cast::integer',
            isAdmin: 'boolean|cast::boolean',
            bio: 'string|maxLength(200)',
        } as const;

        type User = InferSchema<typeof _userSchema>;

        expectTypeOf<User>().toEqualTypeOf<{
            email: string;
            age: number;
            isAdmin?: boolean;
            bio?: string;
        }>();
    });

    it('infers object-based SchemaField schemas including nested schema & arrayOfSchema', () => {
        const _orderSchema = {
            orderId: { require: true, integer: true },
            role: { require: true, inList: ['admin', 'user'] },
            customer: {
                require: true,
                schema: {
                    name: { require: true, string: true },
                    vip: { boolean: true },
                },
            },
            items: {
                require: true,
                arrayOfSchema: {
                    sku: { require: true, string: true },
                    qty: { require: true, integer: true },
                },
            },
        } as const;

        expectTypeOf<typeof _orderSchema>().toExtend<RawSchema>();
        expectTypeOf<typeof _orderSchema.role>().toExtend<SchemaField>();

        type Order = InferSchema<typeof _orderSchema>;

        expectTypeOf<Order>().toEqualTypeOf<{
            orderId: number;
            role: string;
            customer: { name: string; vip?: boolean };
            items: { sku: string; qty: number }[];
        }>();
    });

    it('types Express ValidatedRequest and ValidationResult', () => {
        const _paramsSchema = { id: 'require|integer|cast::integer' } as const;
        const _bodySchema = { email: 'require|email', note: 'string' } as const;

        type Req = ValidatedRequest<{
            params: typeof _paramsSchema;
            body: typeof _bodySchema;
        }>;

        expectTypeOf<Req['validated']['params']>().toEqualTypeOf<{ id: number }>();
        expectTypeOf<Req['validated']['body']>().toEqualTypeOf<{
            email: string;
            note?: string;
        }>();

        type Res = ValidationResult<typeof _bodySchema>;
        expectTypeOf<Extract<Res, { valid: true }>['validated']>().toEqualTypeOf<{
            email: string;
            note?: string;
        }>();
    });

    it('types React validate, useValidator, and useForm', () => {
        const _formSchema = {
            email: 'require|email',
            age: 'require|integer|cast::integer',
        } as const;

        type Result = ReactValidationResult<typeof _formSchema>;
        expectTypeOf<Extract<Result, { valid: true }>['validated']>().toEqualTypeOf<{
            email: string;
            age: number;
        }>();

        expectTypeOf<
            typeof reactValidate<typeof _formSchema>
        >().returns.resolves.toEqualTypeOf<Result>();
        expectTypeOf<
            ReturnType<typeof useValidator<typeof _formSchema>>['validated']
        >().toEqualTypeOf<Partial<{ email: string; age: number }>>();
        expectTypeOf<ReturnType<typeof useForm<typeof _formSchema>>['validated']>().toEqualTypeOf<
            Partial<{ email: string; age: number }>
        >();
    });
});
