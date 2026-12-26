import type { ValidationResponse } from '../core/validator-engine.js';

export interface CollectedError {
    field: string;
    rule: string;
    error: string;
}

export function collectErrors(
    results: Record<string, ValidationResponse>,
    parentPath = '',
): Record<string, CollectedError> {
    const errors: Record<string, CollectedError> = {};

    for (const [field, result] of Object.entries(results)) {
        const path = parentPath ? `${parentPath}.${field}` : field;

        if (!result.valid) {
            if (result.children) {
                Object.assign(errors, collectErrors(result.children, path));
            } else {
                errors[path] = {
                    field: path,
                    rule: `${result.rule}::${result.function}`,
                    error: result.error ?? 'Invalid value',
                };
            }
        }
    }

    return errors;
}
