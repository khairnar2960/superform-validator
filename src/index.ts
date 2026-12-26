export { registerRule } from './core/rule-registry.js';
export {
    parseSchema,
    type RawSchema,
    type FieldRule,
    type ParsedSchema,
} from './core/schema-parser.js';
export { validateField, validate, type ValidationResponse } from './core/validator-engine.js';
export type { RuleName, SchemaField, SchemaRuleNames } from './core/rule-name.js';
export type { InferFieldType, InferSchema } from './core/type-inference.js';
