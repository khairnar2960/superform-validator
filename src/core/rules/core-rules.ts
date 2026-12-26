export const isString = (value: unknown): value is string => 'string' === typeof value;

export const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export const isObject = (value: unknown): value is Record<string, unknown> =>
    null !== value && !isArray(value) && 'object' === typeof value;

export const isUndefined = (value: unknown): value is undefined => 'undefined' === typeof value;

export const isEmpty = (value: unknown): boolean => {
    if (isString(value) || isArray(value)) return value.length === 0;
    if (isObject(value)) return Object.keys(value).length === 0;
    return value === null || value === undefined;
};

export const isArrayOrObject = (value: unknown): value is unknown[] | Record<string, unknown> =>
    isArray(value) || isObject(value);

export const isJson = (value: string): boolean => {
    try {
        return isArrayOrObject(JSON.parse(value));
    } catch (_error) {
        return false;
    }
};

export const isBoolean = (value: unknown): value is boolean => 'boolean' === typeof value;

export const isNumber = (value: unknown): value is number =>
    'number' === typeof value && Number.isFinite(value);

export const isInteger = (value: unknown): value is number => Number.isInteger(value);

export const isFloat = (value: unknown): value is number =>
    isNumber(value) && !Number.isInteger(value);

export type TypeOfArray =
    | 'undefined'
    | 'null'
    | 'string'
    | 'number'
    | 'integer'
    | 'float'
    | 'boolean'
    | 'array'
    | 'object';

export const typeChecks: Record<TypeOfArray, (input: unknown) => boolean> = {
    undefined: (v) => typeof v === 'undefined',
    null: (v) => v === null,
    string: isString,
    number: isNumber,
    boolean: isBoolean,
    integer: isInteger,
    float: isFloat,
    array: isArray,
    object: isObject,
};

export const isTypeOf = (input: unknown, type: TypeOfArray): boolean => {
    return typeChecks[type]?.(input) ?? false;
};

export const isArrayOf = (input: unknown, type: TypeOfArray): boolean => {
    if (!isArray(input)) return false;
    for (const el of input) {
        if (!isTypeOf(el, type)) {
            return false;
        }
    }
    return true;
};

export const isLatitude = (input: unknown): boolean =>
    typeof input === 'number' && input >= -90 && input <= 90;
export const isLongitude = (input: unknown): boolean =>
    typeof input === 'number' && input >= -180 && input <= 180;
