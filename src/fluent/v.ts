import { isValidIPv4, isValidIPv6, isValidLuhn } from '../core/validators/network.js';
import {
    BASE64_REGEX,
    CUID2_REGEX,
    E164_REGEX,
    EMAIL_REGEX,
    HEX_COLOR_REGEX,
    HEX_REGEX,
    JWT_REGEX,
    NANOID_REGEX,
    SLUG_REGEX,
    ULID_REGEX,
    URL_REGEX,
    URL_SECURE_REGEX,
    UUID_REGEX,
} from '../core/validators/patterns.js';

const MAX_FLUENT_DEPTH = 64;

export interface ValidationIssue {
    path: Array<string | number>;
    message: string;
    code: string;
}

export type SafeParseResult<T> =
    | { success: true; data: T }
    | { success: false; error: ValidationError; issues: ValidationIssue[] };

export class ValidationError extends Error {
    readonly issues: ValidationIssue[];

    constructor(issues: ValidationIssue[]) {
        super(
            issues
                .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
                .join('; '),
        );
        this.name = 'ValidationError';
        this.issues = issues;
    }
}

export interface StandardSchemaV1<Input = unknown, Output = Input> {
    readonly '~standard': {
        readonly version: 1;
        readonly vendor: 'superform-validator';
        readonly validate: (value: unknown) =>
            | { readonly value: Output; readonly issues?: never }
            | {
                  readonly issues: ReadonlyArray<{
                      readonly message: string;
                      readonly path?: ReadonlyArray<string | number>;
                  }>;
              }
            | Promise<
                  | { readonly value: Output; readonly issues?: never }
                  | {
                        readonly issues: ReadonlyArray<{
                            readonly message: string;
                            readonly path?: ReadonlyArray<string | number>;
                        }>;
                    }
              >;
        readonly types?: { readonly input: Input; readonly output: Output };
    };
}

type InternalResult<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] };

type StepFn<T> = (value: T, path: Array<string | number>) => InternalResult<T>;
type AsyncStepFn<T> = (
    value: T,
    path: Array<string | number>,
) => Promise<InternalResult<T>> | InternalResult<T>;

export abstract class BaseSchema<Output, Input = unknown> implements StandardSchemaV1<
    Input,
    Output
> {
    declare readonly _output: Output;
    declare readonly _input: Input;

    abstract _parseSync(input: unknown, path: Array<string | number>): InternalResult<Output>;

    async _parseAsync(
        input: unknown,
        path: Array<string | number>,
    ): Promise<InternalResult<Output>> {
        return this._parseSync(input, path);
    }

    parse(input: unknown): Output {
        const res = this._parseSync(input, []);
        if (!res.ok) throw new ValidationError(res.issues);
        return res.value;
    }

    safeParse(input: unknown): SafeParseResult<Output> {
        const res = this._parseSync(input, []);
        if (!res.ok) {
            return { success: false, error: new ValidationError(res.issues), issues: res.issues };
        }
        return { success: true, data: res.value };
    }

    async parseAsync(input: unknown): Promise<Output> {
        const res = await this._parseAsync(input, []);
        if (!res.ok) throw new ValidationError(res.issues);
        return res.value;
    }

    async safeParseAsync(input: unknown): Promise<SafeParseResult<Output>> {
        const res = await this._parseAsync(input, []);
        if (!res.ok) {
            return { success: false, error: new ValidationError(res.issues), issues: res.issues };
        }
        return { success: true, data: res.value };
    }

    optional(): BaseSchema<Output | undefined, Input | undefined> {
        return new OptionalSchema(this);
    }

    nullable(): BaseSchema<Output | null, Input | null> {
        return new NullableSchema(this);
    }

    default(defaultValue: Output | (() => Output)): BaseSchema<Output, Input | undefined> {
        return new DefaultSchema(this, defaultValue);
    }

    refine(
        predicate: (value: Output) => boolean | Promise<boolean>,
        message = 'Validation failed',
    ): BaseSchema<Output, Input> {
        return new RefinedSchema(this, predicate, message);
    }

    transform<NewOut>(fn: (value: Output) => NewOut | Promise<NewOut>): BaseSchema<NewOut, Input> {
        return new TransformSchema(this, fn);
    }

    get '~standard'(): StandardSchemaV1<Input, Output>['~standard'] {
        return {
            version: 1,
            vendor: 'superform-validator',
            validate: async (value: unknown) => {
                const res = await this._parseAsync(value, []);
                if (res.ok) return { value: res.value };
                return { issues: res.issues };
            },
        };
    }
}

class OptionalSchema<T extends BaseSchema<unknown>> extends BaseSchema<
    T['_output'] | undefined,
    T['_input'] | undefined
> {
    constructor(private readonly inner: T) {
        super();
    }

    _parseSync(
        input: unknown,
        path: Array<string | number>,
    ): InternalResult<T['_output'] | undefined> {
        if (input === undefined) return { ok: true, value: undefined };
        return this.inner._parseSync(input, path);
    }

    async _parseAsync(
        input: unknown,
        path: Array<string | number>,
    ): Promise<InternalResult<T['_output'] | undefined>> {
        if (input === undefined) return { ok: true, value: undefined };
        return this.inner._parseAsync(input, path);
    }
}

class NullableSchema<T extends BaseSchema<unknown>> extends BaseSchema<
    T['_output'] | null,
    T['_input'] | null
> {
    constructor(private readonly inner: T) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T['_output'] | null> {
        if (input === null) return { ok: true, value: null };
        return this.inner._parseSync(input, path);
    }

    async _parseAsync(
        input: unknown,
        path: Array<string | number>,
    ): Promise<InternalResult<T['_output'] | null>> {
        if (input === null) return { ok: true, value: null };
        return this.inner._parseAsync(input, path);
    }
}

class DefaultSchema<T extends BaseSchema<unknown>> extends BaseSchema<
    T['_output'],
    T['_input'] | undefined
> {
    constructor(
        private readonly inner: T,
        private readonly fallback: T['_output'] | (() => T['_output']),
    ) {
        super();
    }

    private getDefault(): T['_output'] {
        return typeof this.fallback === 'function'
            ? (this.fallback as () => T['_output'])()
            : this.fallback;
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T['_output']> {
        if (input === undefined) return { ok: true, value: this.getDefault() };
        return this.inner._parseSync(input, path);
    }

    async _parseAsync(
        input: unknown,
        path: Array<string | number>,
    ): Promise<InternalResult<T['_output']>> {
        if (input === undefined) return { ok: true, value: this.getDefault() };
        return this.inner._parseAsync(input, path);
    }
}

class RefinedSchema<Output, Input> extends BaseSchema<Output, Input> {
    constructor(
        private readonly inner: BaseSchema<Output, Input>,
        private readonly predicate: AsyncStepFn<Output> extends never
            ? never
            : (value: Output) => boolean | Promise<boolean>,
        private readonly message: string,
    ) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<Output> {
        const res = this.inner._parseSync(input, path);
        if (!res.ok) return res;
        const passed = this.predicate(res.value);
        if (passed instanceof Promise) {
            throw new Error('Async refine requires parseAsync() or safeParseAsync()');
        }
        return passed
            ? res
            : { ok: false, issues: [{ path, message: this.message, code: 'custom' }] };
    }

    async _parseAsync(
        input: unknown,
        path: Array<string | number>,
    ): Promise<InternalResult<Output>> {
        const res = await this.inner._parseAsync(input, path);
        if (!res.ok) return res;
        const passed = await this.predicate(res.value);
        return passed
            ? res
            : { ok: false, issues: [{ path, message: this.message, code: 'custom' }] };
    }
}

class TransformSchema<InOut, Out, Input> extends BaseSchema<Out, Input> {
    constructor(
        private readonly inner: BaseSchema<InOut, Input>,
        private readonly fn: (value: InOut) => Out | Promise<Out>,
    ) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<Out> {
        const res = this.inner._parseSync(input, path);
        if (!res.ok) return res;
        const out = this.fn(res.value);
        if (out instanceof Promise) {
            throw new Error('Async transform requires parseAsync() or safeParseAsync()');
        }
        return { ok: true, value: out };
    }

    async _parseAsync(input: unknown, path: Array<string | number>): Promise<InternalResult<Out>> {
        const res = await this.inner._parseAsync(input, path);
        if (!res.ok) return res;
        return { ok: true, value: await this.fn(res.value) };
    }
}

export class StringSchema extends BaseSchema<string> {
    private readonly steps: StepFn<string>[] = [];

    private addStep(step: StepFn<string>): this {
        this.steps.push(step);
        return this;
    }

    private check(fn: (v: string) => boolean, message: string, code = 'invalid_string'): this {
        return this.addStep((v, path) =>
            fn(v) ? { ok: true, value: v } : { ok: false, issues: [{ path, message, code }] },
        );
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<string> {
        if (typeof input !== 'string') {
            return {
                ok: false,
                issues: [{ path, message: 'Expected string', code: 'invalid_type' }],
            };
        }
        let cur = input;
        for (const step of this.steps) {
            const res = step(cur, path);
            if (!res.ok) return res;
            cur = res.value;
        }
        return { ok: true, value: cur };
    }

    trim(): this {
        return this.addStep((v) => ({ ok: true, value: v.trim() }));
    }

    lowercase(): this {
        return this.addStep((v) => ({ ok: true, value: v.toLowerCase() }));
    }

    uppercase(): this {
        return this.addStep((v) => ({ ok: true, value: v.toUpperCase() }));
    }

    min(n: number, message = `Must be at least ${n} characters`): this {
        return this.check((v) => v.length >= n, message, 'too_small');
    }

    max(n: number, message = `Must be at most ${n} characters`): this {
        return this.check((v) => v.length <= n, message, 'too_big');
    }

    length(n: number, message = `Must be exactly ${n} characters`): this {
        return this.check((v) => v.length === n, message, 'invalid_length');
    }

    nonempty(message = 'Must not be empty'): this {
        return this.min(1, message);
    }

    regex(pattern: RegExp, message = 'Invalid format'): this {
        return this.check((v) => pattern.test(v), message);
    }

    email(message = 'Invalid email address'): this {
        return this.regex(EMAIL_REGEX, message);
    }

    url(message = 'Invalid URL'): this {
        return this.regex(URL_REGEX, message);
    }

    urlSecure(message = 'URL must use HTTPS'): this {
        return this.regex(URL_SECURE_REGEX, message);
    }

    uuid(message = 'Invalid UUID'): this {
        return this.regex(UUID_REGEX, message);
    }

    ulid(message = 'Invalid ULID'): this {
        return this.regex(ULID_REGEX, message);
    }

    cuid2(message = 'Invalid CUID2'): this {
        return this.regex(CUID2_REGEX, message);
    }

    nanoid(message = 'Invalid NanoID'): this {
        return this.regex(NANOID_REGEX, message);
    }

    ip(message = 'Invalid IP address'): this {
        return this.check((v) => isValidIPv4(v) || isValidIPv6(v), message);
    }

    ipv4(message = 'Invalid IPv4 address'): this {
        return this.check((v) => isValidIPv4(v), message);
    }

    ipv6(message = 'Invalid IPv6 address'): this {
        return this.check((v) => isValidIPv6(v), message);
    }

    jwt(message = 'Invalid JWT'): this {
        return this.regex(JWT_REGEX, message);
    }

    base64(message = 'Invalid Base64 string'): this {
        return this.check((v) => v.length > 0 && BASE64_REGEX.test(v), message);
    }

    hex(message = 'Invalid hex string'): this {
        return this.regex(HEX_REGEX, message);
    }

    hexColor(message = 'Invalid hex color'): this {
        return this.regex(HEX_COLOR_REGEX, message);
    }

    creditCard(message = 'Invalid credit card number'): this {
        return this.check((v) => isValidLuhn(v), message);
    }

    e164(message = 'Invalid E.164 phone number'): this {
        return this.regex(E164_REGEX, message);
    }

    slug(message = 'Invalid slug'): this {
        return this.regex(SLUG_REGEX, message);
    }

    startsWith(prefix: string, message = `Must start with "${prefix}"`): this {
        return this.check((v) => v.startsWith(prefix), message);
    }

    endsWith(suffix: string, message = `Must end with "${suffix}"`): this {
        return this.check((v) => v.endsWith(suffix), message);
    }

    includes(substr: string, message = `Must include "${substr}"`): this {
        return this.check((v) => v.includes(substr), message);
    }
}

export class NumberSchema extends BaseSchema<number> {
    private readonly steps: StepFn<number>[] = [];

    constructor(private readonly coerce = false) {
        super();
    }

    private check(fn: (v: number) => boolean, message: string, code = 'invalid_number'): this {
        this.steps.push((v, path) =>
            fn(v) ? { ok: true, value: v } : { ok: false, issues: [{ path, message, code }] },
        );
        return this;
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<number> {
        let num: unknown = input;
        if (this.coerce && typeof input === 'string' && input.trim() !== '') {
            num = Number(input);
        }
        if (typeof num !== 'number' || Number.isNaN(num)) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected number', code: 'invalid_type' }],
            };
        }
        let val: number = num;
        for (const step of this.steps) {
            const res = step(val, path);
            if (!res.ok) return res;
            val = res.value;
        }
        return { ok: true, value: val };
    }

    int(message = 'Must be an integer'): this {
        return this.check((n) => Number.isInteger(n), message);
    }

    safe(message = 'Must be a safe integer'): this {
        return this.check((n) => Number.isSafeInteger(n), message);
    }

    finite(message = 'Must be a finite number'): this {
        return this.check((n) => Number.isFinite(n), message);
    }

    positive(message = 'Must be positive'): this {
        return this.check((n) => n > 0, message, 'too_small');
    }

    negative(message = 'Must be negative'): this {
        return this.check((n) => n < 0, message, 'too_big');
    }

    min(n: number, message = `Must be >= ${n}`): this {
        return this.check((val) => val >= n, message, 'too_small');
    }

    max(n: number, message = `Must be <= ${n}`): this {
        return this.check((val) => val <= n, message, 'too_big');
    }

    gt(n: number, message = `Must be > ${n}`): this {
        return this.check((val) => val > n, message, 'too_small');
    }

    gte(n: number, message = `Must be >= ${n}`): this {
        return this.min(n, message);
    }

    lt(n: number, message = `Must be < ${n}`): this {
        return this.check((val) => val < n, message, 'too_big');
    }

    lte(n: number, message = `Must be <= ${n}`): this {
        return this.max(n, message);
    }

    multipleOf(n: number, message = `Must be a multiple of ${n}`): this {
        return this.check((val) => val % n === 0, message);
    }
}

export class BooleanSchema extends BaseSchema<boolean> {
    constructor(private readonly coerce = false) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<boolean> {
        if (typeof input === 'boolean') return { ok: true, value: input };
        if (this.coerce) {
            if (input === 1 || (typeof input === 'string' && input.toLowerCase() === 'true')) {
                return { ok: true, value: true };
            }
            if (input === 0 || (typeof input === 'string' && input.toLowerCase() === 'false')) {
                return { ok: true, value: false };
            }
        }
        return { ok: false, issues: [{ path, message: 'Expected boolean', code: 'invalid_type' }] };
    }
}

export class DateSchema extends BaseSchema<Date> {
    private readonly steps: StepFn<Date>[] = [];

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<Date> {
        const d =
            input instanceof Date
                ? input
                : typeof input === 'string' || typeof input === 'number'
                  ? new Date(input)
                  : null;
        if (!d || Number.isNaN(d.getTime())) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected valid date', code: 'invalid_date' }],
            };
        }
        for (const step of this.steps) {
            const res = step(d, path);
            if (!res.ok) return res;
        }
        return { ok: true, value: d };
    }

    min(date: Date, message = `Date must be after ${date.toISOString()}`): this {
        this.steps.push((d, path) =>
            d >= date
                ? { ok: true, value: d }
                : { ok: false, issues: [{ path, message, code: 'too_small' }] },
        );
        return this;
    }

    max(date: Date, message = `Date must be before ${date.toISOString()}`): this {
        this.steps.push((d, path) =>
            d <= date
                ? { ok: true, value: d }
                : { ok: false, issues: [{ path, message, code: 'too_big' }] },
        );
        return this;
    }
}

export class LiteralSchema<T extends string | number | boolean | null> extends BaseSchema<T> {
    constructor(private readonly literal: T) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T> {
        if (input === this.literal) return { ok: true, value: this.literal };
        return {
            ok: false,
            issues: [
                {
                    path,
                    message: `Expected literal ${String(this.literal)}`,
                    code: 'invalid_literal',
                },
            ],
        };
    }
}

export class EnumSchema<T extends readonly [string, ...string[]]> extends BaseSchema<T[number]> {
    constructor(private readonly values: T) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T[number]> {
        if (typeof input === 'string' && this.values.includes(input)) {
            return { ok: true, value: input as T[number] };
        }
        return {
            ok: false,
            issues: [
                {
                    path,
                    message: `Expected one of: ${this.values.join(', ')}`,
                    code: 'invalid_enum',
                },
            ],
        };
    }
}

export class ArraySchema<T extends BaseSchema<unknown>> extends BaseSchema<T['_output'][]> {
    private readonly checks: StepFn<T['_output'][]>[] = [];

    constructor(private readonly itemSchema: T) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T['_output'][]> {
        if (path.length >= MAX_FLUENT_DEPTH) {
            return {
                ok: false,
                issues: [{ path, message: 'Maximum validation depth exceeded', code: 'max_depth' }],
            };
        }
        if (!Array.isArray(input)) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected array', code: 'invalid_type' }],
            };
        }
        const out: T['_output'][] = [];
        const issues: ValidationIssue[] = [];
        for (let i = 0; i < input.length; i++) {
            const res = this.itemSchema._parseSync(input[i], [...path, i]);
            if (!res.ok) issues.push(...res.issues);
            else out.push(res.value);
        }
        if (issues.length) return { ok: false, issues };
        for (const check of this.checks) {
            const res = check(out, path);
            if (!res.ok) return res;
        }
        return { ok: true, value: out };
    }

    min(n: number, message = `Must have at least ${n} items`): this {
        this.checks.push((arr, path) =>
            arr.length >= n
                ? { ok: true, value: arr }
                : { ok: false, issues: [{ path, message, code: 'too_small' }] },
        );
        return this;
    }

    max(n: number, message = `Must have at most ${n} items`): this {
        this.checks.push((arr, path) =>
            arr.length <= n
                ? { ok: true, value: arr }
                : { ok: false, issues: [{ path, message, code: 'too_big' }] },
        );
        return this;
    }

    nonempty(message = 'Array must not be empty'): this {
        return this.min(1, message);
    }

    unique(message = 'Array items must be unique'): this {
        this.checks.push((arr, path) =>
            new Set(arr).size === arr.length
                ? { ok: true, value: arr }
                : { ok: false, issues: [{ path, message, code: 'not_unique' }] },
        );
        return this;
    }
}

export type ObjectShape = Record<string, BaseSchema<unknown>>;

type OptionalKeysOf<T extends ObjectShape> = {
    [K in keyof T]: undefined extends T[K]['_output'] ? K : never;
}[keyof T];

type RequiredKeysOf<T extends ObjectShape> = Exclude<keyof T, OptionalKeysOf<T>>;

export type InferObjectShape<T extends ObjectShape> = {
    [K in RequiredKeysOf<T>]: T[K]['_output'];
} & {
    [K in OptionalKeysOf<T>]?: T[K]['_output'];
} extends infer O
    ? { [K in keyof O]: O[K] }
    : never;

export class ObjectSchema<T extends ObjectShape> extends BaseSchema<InferObjectShape<T>> {
    private mode: 'strip' | 'strict' | 'passthrough' = 'strip';

    constructor(readonly shape: T) {
        super();
    }

    strict(): this {
        this.mode = 'strict';
        return this;
    }

    passthrough(): this {
        this.mode = 'passthrough';
        return this;
    }

    strip(): this {
        this.mode = 'strip';
        return this;
    }

    extend<Ext extends ObjectShape>(extra: Ext): ObjectSchema<T & Ext> {
        return new ObjectSchema({ ...this.shape, ...extra });
    }

    pick<K extends keyof T>(keys: readonly K[]): ObjectSchema<Pick<T, K>> {
        const picked = {} as Pick<T, K>;
        for (const k of keys) picked[k] = this.shape[k];
        return new ObjectSchema(picked);
    }

    omit<K extends keyof T>(keys: readonly K[]): ObjectSchema<Omit<T, K>> {
        const copy = { ...this.shape } as Record<string, BaseSchema<unknown>>;
        for (const k of keys) delete copy[k as string];
        return new ObjectSchema(copy as Omit<T, K>);
    }

    partial(): ObjectSchema<{ [K in keyof T]: BaseSchema<T[K]['_output'] | undefined> }> {
        const next: Record<string, BaseSchema<unknown>> = {};
        for (const k of Object.keys(this.shape)) {
            next[k] = this.shape[k].optional();
        }
        return new ObjectSchema(
            next as { [K in keyof T]: BaseSchema<T[K]['_output'] | undefined> },
        );
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<InferObjectShape<T>> {
        if (path.length >= MAX_FLUENT_DEPTH) {
            return {
                ok: false,
                issues: [{ path, message: 'Maximum validation depth exceeded', code: 'max_depth' }],
            };
        }
        if (typeof input !== 'object' || input === null || Array.isArray(input)) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected object', code: 'invalid_type' }],
            };
        }
        const record = input as Record<string, unknown>;
        const out: Record<string, unknown> = {};
        const issues: ValidationIssue[] = [];

        for (const key of Object.keys(this.shape)) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
            const val = Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
            const res = this.shape[key]._parseSync(val, [...path, key]);
            if (!res.ok) issues.push(...res.issues);
            else if (res.value !== undefined || Object.prototype.hasOwnProperty.call(record, key)) {
                out[key] = res.value;
            }
        }

        if (this.mode !== 'strip') {
            for (const key of Object.keys(record)) {
                if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
                if (!Object.prototype.hasOwnProperty.call(this.shape, key)) {
                    if (this.mode === 'strict') {
                        issues.push({
                            path: [...path, key],
                            message: `Unrecognized key "${key}"`,
                            code: 'unrecognized_keys',
                        });
                    } else {
                        out[key] = record[key];
                    }
                }
            }
        }

        if (issues.length) return { ok: false, issues };
        return { ok: true, value: out as InferObjectShape<T> };
    }
}

export class RecordSchema<V extends BaseSchema<unknown>> extends BaseSchema<
    Record<string, V['_output']>
> {
    constructor(private readonly valueSchema: V) {
        super();
    }

    _parseSync(
        input: unknown,
        path: Array<string | number>,
    ): InternalResult<Record<string, V['_output']>> {
        if (typeof input !== 'object' || input === null || Array.isArray(input)) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected object', code: 'invalid_type' }],
            };
        }
        const record = input as Record<string, unknown>;
        const out: Record<string, V['_output']> = {};
        const issues: ValidationIssue[] = [];
        for (const key of Object.keys(record)) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
            const res = this.valueSchema._parseSync(record[key], [...path, key]);
            if (!res.ok) issues.push(...res.issues);
            else out[key] = res.value;
        }
        if (issues.length) return { ok: false, issues };
        return { ok: true, value: out };
    }
}

export class TupleSchema<
    T extends readonly [BaseSchema<unknown>, ...BaseSchema<unknown>[]],
> extends BaseSchema<{
    [K in keyof T]: T[K] extends BaseSchema<infer O> ? O : never;
}> {
    constructor(private readonly items: T) {
        super();
    }

    _parseSync(
        input: unknown,
        path: Array<string | number>,
    ): InternalResult<{ [K in keyof T]: T[K] extends BaseSchema<infer O> ? O : never }> {
        if (!Array.isArray(input) || input.length !== this.items.length) {
            return {
                ok: false,
                issues: [
                    {
                        path,
                        message: `Expected tuple of length ${this.items.length}`,
                        code: 'invalid_type',
                    },
                ],
            };
        }
        const out: unknown[] = [];
        const issues: ValidationIssue[] = [];
        for (let i = 0; i < this.items.length; i++) {
            const res = this.items[i]._parseSync(input[i], [...path, i]);
            if (!res.ok) issues.push(...res.issues);
            else out.push(res.value);
        }
        if (issues.length) return { ok: false, issues };
        return {
            ok: true,
            value: out as { [K in keyof T]: T[K] extends BaseSchema<infer O> ? O : never },
        };
    }
}

export class UnionSchema<
    T extends readonly [BaseSchema<unknown>, ...BaseSchema<unknown>[]],
> extends BaseSchema<T[number]['_output']> {
    constructor(private readonly options: T) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T[number]['_output']> {
        for (const option of this.options) {
            const res = option._parseSync(input, path);
            if (res.ok) return res;
        }
        return {
            ok: false,
            issues: [{ path, message: 'Invalid union value', code: 'invalid_union' }],
        };
    }
}

export class DiscriminatedUnionSchema<
    K extends string,
    T extends readonly [ObjectSchema<ObjectShape>, ...ObjectSchema<ObjectShape>[]],
> extends BaseSchema<T[number]['_output']> {
    constructor(
        private readonly discriminator: K,
        private readonly options: T,
    ) {
        super();
    }

    _parseSync(input: unknown, path: Array<string | number>): InternalResult<T[number]['_output']> {
        if (typeof input !== 'object' || input === null || Array.isArray(input)) {
            return {
                ok: false,
                issues: [{ path, message: 'Expected object', code: 'invalid_type' }],
            };
        }
        const tag = (input as Record<string, unknown>)[this.discriminator];
        for (const option of this.options) {
            const discSchema = option.shape[this.discriminator];
            if (discSchema && discSchema._parseSync(tag, [...path, this.discriminator]).ok) {
                return option._parseSync(input, path);
            }
        }
        return {
            ok: false,
            issues: [
                {
                    path: [...path, this.discriminator],
                    message: `Invalid discriminator value for "${this.discriminator}"`,
                    code: 'invalid_union_discriminator',
                },
            ],
        };
    }
}

class UnknownSchema extends BaseSchema<unknown> {
    _parseSync(input: unknown): InternalResult<unknown> {
        return { ok: true, value: input };
    }
}

export type infer<T extends BaseSchema<unknown>> = T['_output'];

export const v = {
    string: () => new StringSchema(),
    number: (opts?: { coerce?: boolean }) => new NumberSchema(opts?.coerce),
    boolean: (opts?: { coerce?: boolean }) => new BooleanSchema(opts?.coerce),
    date: () => new DateSchema(),
    literal: <T extends string | number | boolean | null>(val: T) => new LiteralSchema(val),
    enum: <T extends readonly [string, ...string[]]>(values: T) => new EnumSchema(values),
    array: <T extends BaseSchema<unknown>>(item: T) => new ArraySchema(item),
    object: <T extends ObjectShape>(shape: T) => new ObjectSchema(shape),
    record: <V extends BaseSchema<unknown>>(valueSchema: V) => new RecordSchema(valueSchema),
    tuple: <T extends readonly [BaseSchema<unknown>, ...BaseSchema<unknown>[]]>(items: T) =>
        new TupleSchema(items),
    union: <T extends readonly [BaseSchema<unknown>, ...BaseSchema<unknown>[]]>(options: T) =>
        new UnionSchema(options),
    discriminatedUnion: <
        K extends string,
        T extends readonly [ObjectSchema<ObjectShape>, ...ObjectSchema<ObjectShape>[]],
    >(
        discriminator: K,
        options: T,
    ) => new DiscriminatedUnionSchema(discriminator, options),
    unknown: () => new UnknownSchema(),
};

export type InferFluent<T extends BaseSchema<unknown>> = T['_output'];
