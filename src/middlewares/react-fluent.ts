import { useState, useCallback, useMemo, useRef } from 'react';
import { runFluentValidation } from '../core/unified-engine.js';
import type { BaseSchema, InferFluent } from '../fluent/v.js';
import { getAt, safeDeepEqual, setAt, unsetAt } from '../utils/path.js';

export type { BaseSchema, InferFluent };

export type FluentFieldPath<T extends BaseSchema<unknown>> =
    (keyof InferFluent<T> & string) | (string & {});

export type FluentReactResult<T extends BaseSchema<unknown>> =
    | { valid: true; validated: InferFluent<T>; errors?: never }
    | { valid: false; errors: Partial<Record<keyof InferFluent<T>, string>>; validated?: never };

function toErrorMap<T extends BaseSchema<unknown>>(
    errors: Record<string, { error: string }>,
): Partial<Record<keyof InferFluent<T>, string>> {
    return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v.error])) as Partial<
        Record<keyof InferFluent<T>, string>
    >;
}

/**
 * Validate a plain object against a fluent `v` schema for React apps.
 */
export async function validate<T extends BaseSchema<unknown>>(
    schema: T,
    values: Record<string, unknown> = {},
): Promise<FluentReactResult<T>> {
    const res = await runFluentValidation(schema, values);
    if (res.valid) return { valid: true, validated: res.validated };
    return { valid: false, errors: toErrorMap<T>(res.errors) };
}

function hasPreventDefault(e: unknown): e is { preventDefault: () => void } {
    return (
        typeof e === 'object' &&
        e !== null &&
        typeof (e as { preventDefault?: unknown }).preventDefault === 'function'
    );
}

/**
 * Lightweight React form state hook backed by a fluent `v` schema.
 */
export function useForm<T extends BaseSchema<unknown>>(
    schema: T,
    options: {
        initialValues?: Record<string, unknown>;
        validateOnChange?: boolean;
        validateOnBlur?: boolean;
    } = {},
) {
    const { initialValues = {}, validateOnChange = false, validateOnBlur = true } = options;
    const [values, setValues] = useState<Record<string, unknown>>(initialValues);
    const [errors, setErrors] = useState<Partial<Record<keyof InferFluent<T>, string>>>({});
    const [validated, setValidated] = useState<Partial<InferFluent<T>>>({});
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [dirty, setDirty] = useState<Record<string, boolean>>({});
    const initialRef = useRef<Record<string, unknown>>(initialValues);

    const runValidate = useCallback(
        async (vals: Record<string, unknown> = values): Promise<FluentReactResult<T>> => {
            const res = await validate(schema, vals);
            if (!res.valid) {
                setErrors(res.errors);
                setValidated({});
                return res;
            }
            setErrors({});
            setValidated(res.validated);
            return res;
        },
        [schema, values],
    );

    const setFieldValue = useCallback(
        async (name: FluentFieldPath<T>, value: unknown) => {
            const next = { ...values };
            setAt(next, name, value);
            setValues(next);
            const initialVal = getAt(initialRef.current, name);
            setDirty((prev) => ({
                ...prev,
                [name]: !safeDeepEqual(value, initialVal),
            }));
            if (validateOnChange) await runValidate(next);
        },
        [validateOnChange, runValidate, values],
    );

    const unregister = useCallback(
        (name: FluentFieldPath<T>) => {
            const nextValues = { ...values };
            unsetAt(nextValues, name);
            setValues(nextValues);
            const nextErrors = { ...errors } as Record<string, unknown>;
            unsetAt(nextErrors, name);
            setErrors(nextErrors as Partial<Record<keyof InferFluent<T>, string>>);
        },
        [values, errors],
    );

    const watch = useCallback(
        (name?: FluentFieldPath<T>) => (name ? getAt(values, name) : values),
        [values],
    );

    const handleChange = useCallback(
        async (e: unknown) => {
            if (typeof e !== 'object' || e === null || !('target' in e)) return;
            const target = (e as { target: HTMLInputElement }).target;
            if (!target?.name) return;
            const val =
                target.type === 'checkbox'
                    ? target.checked
                    : target.type === 'file'
                      ? target.files
                      : target.value;
            await setFieldValue(target.name, val);
        },
        [setFieldValue],
    );

    const handleBlur = useCallback(
        async (eOrName?: unknown) => {
            const name =
                typeof eOrName === 'string'
                    ? eOrName
                    : typeof eOrName === 'object' && eOrName !== null && 'target' in eOrName
                      ? ((eOrName as { target?: { name?: string } }).target?.name ?? undefined)
                      : undefined;
            if (!name) return;
            setTouched((prev) => ({ ...prev, [name]: true }));
            if (validateOnBlur) await runValidate(values);
        },
        [validateOnBlur, runValidate, values],
    );

    const register = useCallback(
        (name: keyof InferFluent<T>) => ({
            name: String(name),
            value: getAt(values, String(name)) ?? '',
            onChange: (e: unknown) => handleChange(e),
            onBlur: (e: unknown) => handleBlur(e),
        }),
        [values, handleChange, handleBlur],
    );

    const handleSubmit = useCallback(
        (
            onValid: (validated: InferFluent<T>) => void,
            onInvalid?: (errors: Partial<Record<keyof InferFluent<T>, string>>) => void,
        ) =>
            async (e?: unknown) => {
                if (hasPreventDefault(e)) e.preventDefault();
                const res = await runValidate(values);
                if (res.valid) onValid(res.validated);
                else if (onInvalid) onInvalid(res.errors);
            },
        [runValidate, values],
    );

    const reset = useCallback((nextValues: Record<string, unknown> = {}) => {
        setValues(nextValues);
        setErrors({});
        setValidated({});
        setTouched({});
        setDirty({});
        if (Object.keys(nextValues).length) initialRef.current = nextValues;
    }, []);

    const control = useMemo(
        () => ({
            register,
            setValue: setFieldValue,
            getValues: () => values,
            unregister,
            watch,
            handleBlur,
            trigger: async (n?: FluentFieldPath<T>) => {
                const res = await runValidate(values);
                if (n) return res.valid ? true : !res.errors[n as keyof InferFluent<T>];
                return res.valid;
            },
            formState: {
                values,
                errors: errors as Record<string, string>,
                touched,
                dirty,
            },
        }),
        [
            register,
            setFieldValue,
            values,
            unregister,
            watch,
            handleBlur,
            runValidate,
            errors,
            touched,
            dirty,
        ],
    );

    return {
        values,
        errors,
        validated,
        touched,
        register,
        setFieldValue,
        handleChange,
        handleBlur,
        handleSubmit,
        validate: () => runValidate(values),
        control,
        unregister,
        watch,
        reset,
    };
}
