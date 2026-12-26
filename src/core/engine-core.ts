import { ucFirst } from '../utils/case.js';
import { ErrorFormatter } from './error-formatter.js';
import { ProcessorFunc } from './processors/processor.js';
import type { RuleRegistry } from './registry-core.js';
import { type Field, RuleFunction } from './rules/base-rule.js';
import { isArray, isObject, isUndefined } from './rules/core-rules.js';
import type { FieldRule, ParsedSchema } from './schema-compiler.js';

export interface ValidationResponse {
    valid: boolean;
    error?: string;
    processedValue?: unknown;
    rule?: string;
    function?: string;
    children?: Record<string, ValidationResponse>;
}

const MAX_VALIDATION_DEPTH = 32;

function transformFieldValues(records: Record<string, unknown> = {}): Record<string, Field> {
    return Object.fromEntries(
        Object.entries(records).map(([name, value]) => {
            return [name, { name: ucFirst(name), value } as Field];
        }),
    );
}

function formatError(
    field: string,
    value: unknown,
    param: unknown,
    fields: Record<string, Field>,
    error?: string,
): string {
    return ErrorFormatter.format(error || 'Invalid @{field} value', {
        field: ucFirst(field),
        value,
        fields,
        param,
    });
}

/**
 * Validate a single field against its compiled rules using the given `RuleRegistry`.
 */
export async function validateFieldWith(
    value: unknown,
    fieldRules: [string, FieldRule[]],
    fieldValues: Record<string, unknown>,
    registry: RuleRegistry,
    depth = 0,
): Promise<ValidationResponse> {
    if (depth > MAX_VALIDATION_DEPTH) {
        return {
            valid: false,
            rule: 'schema',
            function: 'maxDepth',
            error: `Maximum validation depth (${MAX_VALIDATION_DEPTH}) exceeded`,
        };
    }

    const fields: Record<string, Field> = transformFieldValues(fieldValues);
    const [field, rules] = fieldRules;

    rules.forEach((rule) => {
        if (registry.preProcessors[rule.name]) {
            const processor = registry.preProcessors[rule.name].function as ProcessorFunc | null;
            value = processor?.process(value, rule.param);
        }
    });

    const defaultRule = rules.find((rule) => rule.name === 'default');
    const requireRule = rules.find((rule) => rule.name.startsWith('require'));
    const requireOrNull = rules.find((rule) => rule.name === 'requireOrNull');
    const isRequire = !!requireRule;
    const isOptional = rules.some((rule) => rule.name === 'optional') || !isRequire;

    if (isUndefined(value) && defaultRule) {
        value = defaultRule.param;
    }

    if ((isOptional && isUndefined(value)) || (requireOrNull && null === value)) {
        return { valid: true, processedValue: value };
    }

    if (isRequire && isUndefined(value)) {
        const rule: RuleFunction = (requireRule as FieldRule).rule as RuleFunction;
        const result = await rule.validate(value, requireRule?.param, fields);

        if (result.valid) {
            return { valid: true, processedValue: value };
        }

        return {
            valid: false,
            rule: (requireRule as FieldRule).type,
            function: (requireRule as FieldRule).name,
            error: formatError(
                field,
                value,
                result.param,
                fields,
                requireRule.message ?? result.error,
            ),
        };
    }

    for (const fieldRule of rules) {
        if (fieldRule.rule instanceof RuleFunction) {
            const result = await fieldRule.rule.validate(value, fieldRule.param, fields);
            if (!result.valid) {
                return {
                    valid: false,
                    rule: fieldRule.type,
                    function: fieldRule.name,
                    error: formatError(
                        field,
                        value,
                        fieldRule.param,
                        fields,
                        fieldRule.message ?? result.error,
                    ),
                };
            }
        } else if (fieldRule.name === 'custom') {
            const customParam = fieldRule.param as {
                message?: string;
                callback?: (
                    v: unknown,
                    p: unknown,
                    f: Record<string, Field>,
                ) => Promise<boolean> | boolean;
                pattern?: RegExp;
            };
            const message = customParam?.message;
            if (fieldRule.type === 'callback') {
                const callbackResponse = await customParam?.callback?.(value, null, fields);
                if (!callbackResponse) {
                    return {
                        valid: false,
                        rule: 'custom',
                        function: 'callback',
                        error: formatError(field, value, null, fields, message),
                    };
                }
            } else if (!(customParam?.pattern as RegExp).test(String(value))) {
                return {
                    valid: false,
                    rule: 'custom',
                    function: 'pattern',
                    error: formatError(
                        field,
                        value,
                        customParam?.pattern,
                        fields,
                        message || '@{field} do not match with require pattern',
                    ),
                };
            }
        } else if (fieldRule.name === 'schema' && isObject(fieldRule.param)) {
            const validations = await validateWith(
                fieldRule.param as ParsedSchema,
                isObject(value) ? value : {},
                registry,
                depth + 1,
            );

            const hasErrors = Object.values(validations).some((v) => !v.valid);
            if (hasErrors) {
                return {
                    valid: false,
                    rule: 'schema',
                    function: 'schema',
                    children: validations,
                    error: formatError(
                        field,
                        value,
                        null,
                        fields,
                        fieldRule.message ?? '@{field} schema validation failed',
                    ),
                };
            }

            value = Object.fromEntries(
                Object.entries(validations).map(([k, v]) => [k, v.processedValue]),
            );
        } else if (fieldRule.name === 'arrayOfSchema' && isObject(fieldRule.param)) {
            if (!isArray(value)) {
                return {
                    valid: false,
                    rule: 'array',
                    function: 'arrayOfSchema',
                    error: formatError(field, value, null, fields, '@{field} must be an array'),
                };
            }

            if (!value.every((item: unknown) => isObject(item))) {
                return {
                    valid: false,
                    rule: 'array',
                    function: 'arrayOfSchema',
                    error: formatError(
                        field,
                        value,
                        null,
                        fields,
                        '@{field} must be an array of object',
                    ),
                };
            }

            const itemSchema: ParsedSchema = fieldRule.param as ParsedSchema;
            const children: Record<string, ValidationResponse> = {};
            const processedItems: unknown[] = [];
            let anyError = false;

            for (let i = 0; i < value.length; i++) {
                const item = (value[i] as Record<string, unknown>) || {};
                const validations = await validateWith(itemSchema, item, registry, depth + 1);
                const itemHasErrors = Object.values(validations).some((v) => !v.valid);

                if (itemHasErrors) {
                    anyError = true;
                    children[String(i)] = {
                        valid: false,
                        children: validations,
                    } as ValidationResponse;
                } else {
                    const processed = Object.fromEntries(
                        Object.entries(validations).map(([k, v]) => [k, v.processedValue]),
                    );
                    children[String(i)] = {
                        valid: true,
                        processedValue: processed,
                    } as ValidationResponse;
                    processedItems.push(processed);
                }
            }

            if (anyError) {
                return {
                    valid: false,
                    rule: 'array',
                    function: 'arrayOfSchema',
                    children,
                    error: formatError(
                        field,
                        value,
                        null,
                        fields,
                        fieldRule.message ?? '@{field} array item schema validation failed',
                    ),
                };
            }

            value = processedItems;
        }
    }

    rules.forEach((rule) => {
        if (registry.postProcessors[rule.name]) {
            const processor = registry.postProcessors[rule.name].function as ProcessorFunc | null;
            value = processor?.process(value, rule.param);
        }
    });

    return { valid: true, processedValue: value };
}

/**
 * Validate a data object against a compiled `ParsedSchema` using the given `RuleRegistry`.
 */
export async function validateWith(
    schema: ParsedSchema,
    fieldValues: Record<string, unknown> = {},
    registry: RuleRegistry,
    depth = 0,
): Promise<Record<string, ValidationResponse>> {
    const validations: Record<string, ValidationResponse> = {};

    for (const field of Object.keys(schema)) {
        if (field === '__proto__' || field === 'constructor' || field === 'prototype') continue;
        const fieldRules: FieldRule[] = schema[field];
        const value = Object.prototype.hasOwnProperty.call(fieldValues, field)
            ? fieldValues[field]
            : undefined;
        const fieldValidation: ValidationResponse = await validateFieldWith(
            value,
            [field, fieldRules],
            fieldValues,
            registry,
            depth,
        );
        validations[field] = fieldValidation;
    }

    return validations;
}
