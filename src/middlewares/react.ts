import { useState, useCallback, useMemo, useRef } from 'react';
import { validate as validator } from '../core/validator-engine.js';
import { parseSchema, type ParsedSchema, type RawSchema } from '../core/schema-parser.js';
import type { AnySchema, InferSchema } from '../core/type-inference.js';
import { BaseSchema } from '../fluent/v.js';
import { getAt, setAt, unsetAt } from '../utils/path.js';

export type { AnySchema, InferSchema, RawSchema };

export type FieldPath<T extends AnySchema> = (keyof InferSchema<T> & string) | (string & {});

export type ReactValidationResult<T extends AnySchema = AnySchema> =
    | {
          valid: true;
          validated: InferSchema<T>;
          errors?: never;
      }
    | {
          valid: false;
          errors: Partial<Record<keyof InferSchema<T>, string>>;
          validated?: never;
      };

async function executeSchemaValidation<T extends AnySchema>(
    schema: T,
    parsedSchema: ParsedSchema | null,
    values: Record<string, unknown>,
): Promise<ReactValidationResult<T>> {
    if (schema instanceof BaseSchema) {
        const res = await schema.safeParseAsync(values || {});
        if (res.success) {
            return { valid: true, validated: res.data as InferSchema<T> };
        }
        const errors: Record<string, string> = {};
        for (const issue of res.issues) {
            const path = issue.path.join('.') || '_root';
            if (!errors[path]) errors[path] = issue.message;
        }
        return {
            valid: false,
            errors: errors as Partial<Record<keyof InferSchema<T>, string>>,
        };
    }

    const validatedMap = await validator(parsedSchema!, values || {});
    const invalid = Object.entries(validatedMap)
        .filter(([_, { valid }]) => valid === false)
        .map(([field, { error }]) => [field, error]);

    if (invalid.length) {
        return {
            valid: false,
            errors: Object.fromEntries(invalid) as Partial<Record<keyof InferSchema<T>, string>>,
        };
    }

    return {
        valid: true,
        validated: Object.fromEntries(
            Object.entries(validatedMap).map(([field, { processedValue }]) => [
                field,
                processedValue,
            ]),
        ) as InferSchema<T>,
    };
}

/**
 * Validate a plain values object against the provided schema (RawSchema or fluent v schema).
 */
export async function validate<T extends AnySchema>(
    schema: T,
    values: Record<string, unknown> = {},
): Promise<ReactValidationResult<T>> {
    const parsed = schema instanceof BaseSchema ? null : parseSchema(schema as RawSchema);
    return executeSchemaValidation<T>(schema, parsed, values);
}

const deepEqual = (a: unknown, b: unknown): boolean => {
    try {
        return JSON.stringify(a) === JSON.stringify(b);
    } catch {
        return a === b;
    }
};

function hasPreventDefault(e: unknown): e is { preventDefault: () => void } {
    return (
        typeof e === 'object' &&
        e !== null &&
        typeof (e as { preventDefault?: unknown }).preventDefault === 'function'
    );
}

function getEventTargetName(e: unknown): string | undefined {
    if (typeof e === 'object' && e !== null && 'target' in e) {
        const target = (e as { target?: unknown }).target;
        if (typeof target === 'object' && target !== null && 'name' in target) {
            const name = (target as { name?: unknown }).name;
            return typeof name === 'string' ? name : undefined;
        }
    }
    return undefined;
}

export function useValidator<T extends AnySchema>(schema: T) {
    const [errors, setErrors] = useState<Partial<Record<keyof InferSchema<T>, string>>>({});
    const [validated, setValidated] = useState<Partial<InferSchema<T>>>({});

    const parsedSchema = useMemo(
        () => (schema instanceof BaseSchema ? null : parseSchema(schema as RawSchema)),
        [schema],
    );

    const runValidate = useCallback(
        async (values: Record<string, unknown> = {}): Promise<ReactValidationResult<T>> => {
            const result = await executeSchemaValidation<T>(schema, parsedSchema, values);
            if (!result.valid) {
                setErrors(result.errors);
                setValidated({});
                return result;
            }
            setErrors({});
            setValidated(result.validated);
            return result;
        },
        [schema, parsedSchema],
    );

    const handleSubmit = useCallback(
        (
            onValid: (validated: InferSchema<T>) => void,
            onInvalid?: (errors: Partial<Record<keyof InferSchema<T>, string>>) => void,
        ) => {
            return async (e?: unknown, values?: Record<string, unknown>) => {
                if (hasPreventDefault(e)) e.preventDefault();
                const result = await runValidate(values || {});
                if (result.valid) {
                    onValid(result.validated);
                } else if (onInvalid) {
                    onInvalid(result.errors);
                }
            };
        },
        [runValidate],
    );

    const reset = useCallback(() => {
        setErrors({});
        setValidated({});
    }, []);

    return { errors, validated, validate: runValidate, handleSubmit, reset };
}

export interface Control<T extends AnySchema> {
    register: (name: keyof InferSchema<T>) => {
        name: string;
        value: unknown;
        onChange: (e: unknown) => void;
        onBlur: (e: unknown) => void;
    };
    setValue: (name: FieldPath<T>, value: unknown) => Promise<void> | void;
    unregister?: (name: FieldPath<T>) => void;
    watch?: (name?: FieldPath<T>) => unknown;
    getValues: () => Record<string, unknown>;
    trigger: (name?: FieldPath<T>) => Promise<boolean>;
    handleBlur?: (name: FieldPath<T>) => Promise<void> | void;
    formState: {
        values: Record<string, unknown>;
        errors: Record<string, string>;
        touched: Record<string, boolean>;
        dirty?: Record<string, boolean>;
    };
}

export function useForm<T extends AnySchema>(
    schema: T,
    options: {
        initialValues?: Record<string, unknown>;
        validateOnChange?: boolean;
        validateOnBlur?: boolean;
    } = {},
) {
    const { initialValues = {}, validateOnChange = false, validateOnBlur = true } = options;

    const [values, setValues] = useState<Record<string, unknown>>(initialValues);
    const [errors, setErrors] = useState<Partial<Record<keyof InferSchema<T>, string>>>({});
    const [validated, setValidated] = useState<Partial<InferSchema<T>>>({});
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [dirty, setDirty] = useState<Record<string, boolean>>({});
    const initialRef = useRef<Record<string, unknown>>(initialValues);

    const parsedSchema = useMemo(
        () => (schema instanceof BaseSchema ? null : parseSchema(schema as RawSchema)),
        [schema],
    );

    const runValidate = useCallback(
        async (vals: Record<string, unknown> = values): Promise<ReactValidationResult<T>> => {
            const result = await executeSchemaValidation<T>(schema, parsedSchema, vals);
            if (!result.valid) {
                setErrors(result.errors);
                setValidated({});
                return result;
            }
            setErrors({});
            setValidated(result.validated);
            return result;
        },
        [schema, parsedSchema, values],
    );

    const setFieldValue = useCallback(
        async (name: FieldPath<T>, value: unknown) => {
            const next = { ...values };
            setAt(next, name, value);
            setValues(next);
            const initialVal = getAt(initialRef.current, name);
            const isDirty = !deepEqual(value, initialVal);
            setDirty((prev) => ({ ...prev, [name]: isDirty }));
            if (validateOnChange) {
                await runValidate(next);
            }
        },
        [validateOnChange, runValidate, values],
    );

    const unregister = useCallback(
        (name: FieldPath<T>) => {
            const nextValues = { ...values };
            unsetAt(nextValues, name);
            setValues(nextValues);

            const nextErrors = { ...errors } as Record<string, unknown>;
            unsetAt(nextErrors, name);
            setErrors(nextErrors as Partial<Record<keyof InferSchema<T>, string>>);

            const nextValidated = { ...validated } as Record<string, unknown>;
            unsetAt(nextValidated, name);
            setValidated(nextValidated as Partial<InferSchema<T>>);

            const nextTouched = { ...touched };
            unsetAt(nextTouched, name);
            setTouched(nextTouched);

            const nextDirty = { ...dirty };
            if (nextDirty[name]) delete nextDirty[name];
            setDirty(nextDirty);
        },
        [values, errors, validated, touched, dirty],
    );

    const watch = useCallback(
        (name?: FieldPath<T>) => {
            if (!name) return values;
            return getAt(values, name);
        },
        [values],
    );

    const handleChange = useCallback(
        async (e: unknown) => {
            if (typeof e !== 'object' || e === null || !('target' in e)) return;
            const target = (e as { target: HTMLInputElement }).target;
            const name = target?.name;
            if (!name) return;
            let value: unknown = target.value;
            if (target.type === 'checkbox') value = target.checked;
            else if (target.type === 'file') value = target.files;
            await setFieldValue(name, value);
        },
        [setFieldValue],
    );

    const handleBlur = useCallback(
        async (eOrName?: unknown) => {
            const name = typeof eOrName === 'string' ? eOrName : getEventTargetName(eOrName);
            if (!name) return;
            setTouched((prev) => ({ ...prev, [name]: true }));
            const curVal = getAt(values, name);
            const initialVal = getAt(initialRef.current, name);
            setDirty((prev) => ({ ...prev, [name]: !deepEqual(curVal, initialVal) }));
            if (validateOnBlur) {
                await runValidate(values);
            }
        },
        [validateOnBlur, runValidate, values],
    );

    const register = useCallback(
        (name: keyof InferSchema<T>) => {
            const stringName = String(name);
            return {
                name: stringName,
                value: getAt(values, stringName) ?? '',
                onChange: (e: unknown) => handleChange(e),
                onBlur: (e: unknown) => handleBlur(e),
            };
        },
        [values, handleChange, handleBlur],
    );

    const handleSubmit = useCallback(
        (
            onValid: (validated: InferSchema<T>) => void,
            onInvalid?: (errors: Partial<Record<keyof InferSchema<T>, string>>) => void,
        ) => {
            return async (e?: unknown) => {
                if (hasPreventDefault(e)) e.preventDefault();
                const result = await runValidate(values);
                if (result.valid) {
                    onValid(result.validated);
                } else if (onInvalid) {
                    onInvalid(result.errors);
                }
            };
        },
        [runValidate, values],
    );

    const validateForm = useCallback(async () => runValidate(values), [runValidate, values]);

    const reset = useCallback((nextValues: Record<string, unknown> = {}) => {
        setValues(nextValues);
        setErrors({});
        setValidated({});
        setTouched({});
        setDirty({});
        if (nextValues && Object.keys(nextValues).length) initialRef.current = nextValues;
    }, []);

    const control = useMemo<Control<T>>(() => {
        return {
            register: (n: keyof InferSchema<T>) => register(n),
            setValue: (n: FieldPath<T>, v: unknown) => setFieldValue(n, v),
            getValues: () => values,
            unregister: (n: FieldPath<T>) => unregister(n),
            watch: (n?: FieldPath<T>) => watch(n),
            handleBlur: (n: FieldPath<T>) => handleBlur(n),
            trigger: async (n?: FieldPath<T>) => {
                const res = await runValidate(values);
                if (n) {
                    if (res.valid) return true;
                    return !res.errors[n as keyof InferSchema<T>];
                }
                return res.valid;
            },
            formState: {
                values,
                errors: errors as Record<string, string>,
                touched,
                dirty,
            },
        };
    }, [
        register,
        setFieldValue,
        values,
        errors,
        touched,
        dirty,
        unregister,
        watch,
        handleBlur,
        runValidate,
    ]);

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
        validate: validateForm,
        control,
        unregister,
        watch,
        reset,
    };
}

export function useController<T extends AnySchema>(params: {
    name: keyof InferSchema<T>;
    control: Control<T>;
}) {
    const { name, control } = params;

    const value = control.formState.values?.[name as string];
    const error = control.formState.errors?.[name as string];
    const touched = control.formState.touched?.[name as string];
    const isDirty = control.formState.dirty?.[name as string] || false;

    const onChange = (eOrValue: unknown) => {
        if (typeof eOrValue === 'object' && eOrValue !== null && 'target' in eOrValue) {
            const target = (eOrValue as { target: HTMLInputElement }).target;
            const val = target.type === 'checkbox' ? target.checked : target.value;
            control.setValue(name as FieldPath<T>, val);
        } else {
            control.setValue(name as FieldPath<T>, eOrValue);
        }
    };

    const onBlur = () => {
        if (control && typeof control.handleBlur === 'function') {
            control.handleBlur(name as FieldPath<T>);
        } else if (control && typeof control.trigger === 'function') {
            control.trigger(name as FieldPath<T>);
        }
    };

    return {
        field: {
            name: name as string,
            value: value ?? '',
            onChange,
            onBlur,
        },
        fieldState: {
            error,
            touched: Boolean(touched),
            isDirty: Boolean(isDirty),
        },
    };
}
