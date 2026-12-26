import { validateFieldWith, validateWith, type ValidationResponse } from './engine-core.js';
import { defaultRegistry, type RuleRegistry } from './rule-registry.js';
import type { FieldRule, ParsedSchema } from './schema-compiler.js';

export { validateFieldWith, validateWith, type ValidationResponse };

/**
 * Validate a single field against its compiled rules using the default (or provided) `RuleRegistry`.
 */
export async function validateField(
    value: unknown,
    fieldRules: [string, FieldRule[]],
    fieldValues: Record<string, unknown>,
    depth = 0,
    registry: RuleRegistry = defaultRegistry,
): Promise<ValidationResponse> {
    return validateFieldWith(value, fieldRules, fieldValues, registry, depth);
}

/**
 * Validate a data object against a compiled `ParsedSchema` using the default (or provided) `RuleRegistry`.
 */
export async function validate(
    schema: ParsedSchema,
    fieldValues: Record<string, unknown> = {},
    depth = 0,
    registry: RuleRegistry = defaultRegistry,
): Promise<Record<string, ValidationResponse>> {
    return validateWith(schema, fieldValues, registry, depth);
}
