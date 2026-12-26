'use strict';

import { defaultRegistry, type RuleRegistry } from './rule-registry.js';
import {
    parseSchemaWith,
    type FieldRule,
    type ParsedSchema,
    type RawSchema,
} from './schema-compiler.js';

export { parseSchemaWith, type FieldRule, type ParsedSchema, type RawSchema };

/**
 * Compile a raw string/object schema using the default (or provided) `RuleRegistry`.
 */
export function parseSchema(
    rawSchema: RawSchema,
    registry: RuleRegistry = defaultRegistry,
): ParsedSchema {
    return parseSchemaWith(rawSchema, registry);
}
