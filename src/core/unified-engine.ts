import { BaseSchema, type ValidationIssue } from '../fluent/v.js';
import type { CollectedError } from '../utils/helpers.js';

export type UnifiedValidationResult<TOut = Record<string, unknown>> =
    | {
          valid: true;
          validated: TOut;
          errors?: never;
          issues?: never;
      }
    | {
          valid: false;
          errors: Record<string, CollectedError>;
          issues?: ValidationIssue[];
          validated?: never;
      };

/**
 * Execute a fluent `BaseSchema` asynchronously and return a unified validation result.
 */
export async function runFluentValidation<T extends BaseSchema<unknown>>(
    schema: T,
    data: unknown,
): Promise<UnifiedValidationResult<T['_output']>> {
    const res = await schema.safeParseAsync(data);
    if (res.success) {
        return { valid: true, validated: res.data };
    }
    const errors: Record<string, CollectedError> = {};
    for (const issue of res.issues) {
        const path = issue.path.join('.') || '_root';
        if (!errors[path]) {
            errors[path] = { field: path, rule: issue.code, error: issue.message };
        }
    }
    return { valid: false, errors, issues: res.issues };
}
