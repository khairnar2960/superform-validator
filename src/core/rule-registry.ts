import { RuleRegistry, type RuleMeta } from './registry-core.js';
import { type RuleFunctionSchema } from './rules/base-rule.js';
import { FieldRule } from './rules/field-rules.js';
import { IntegerRule } from './rules/integer-rule.js';
import { FloatRule } from './rules/float-rule.js';
import { StringRule } from './rules/string-rule.js';
import { BooleanRule } from './rules/boolean-rule.js';
import { DateRule } from './rules/date-rule.js';
import { TimeRule } from './rules/time-rule.js';
import { DateTimeRule } from './rules/datetime-rule.js';
import { FileRule } from './rules/file-rules.js';
import { ArrayRule } from './rules/array-rules.js';
import { Trimmer } from './processors/trimmer.js';
import { CaseConverter } from './processors/case-converter.js';
import { CastingProcessor } from './processors/casting.js';
import { MathProcessor } from './processors/math.js';
import { ObjectRule } from './rules/object-rules.js';
import { NumberRule } from './rules/number-rules.js';

export { RuleRegistry, type RuleMeta };

export const allRules = [
    new FieldRule(),
    new NumberRule(),
    new IntegerRule(),
    new FloatRule(),
    new StringRule(),
    new BooleanRule(),
    new DateRule(),
    new TimeRule(),
    new DateTimeRule(),
    new FileRule(),
    new ArrayRule(),
    new Trimmer(),
    new Trimmer(true),
    new CaseConverter(),
    new CaseConverter(true),
    new CastingProcessor(),
    new CastingProcessor(true),
    new MathProcessor(),
    new ObjectRule(),
];

export const defaultRegistry = new RuleRegistry(allRules);
export const ruleRegistry = defaultRegistry.rules;
export const preProcessors = defaultRegistry.preProcessors;
export const postProcessors = defaultRegistry.postProcessors;

/**
 * Register a custom rule function into the default global registry.
 */
export function registerRule(schema: RuleFunctionSchema, type: string = 'string') {
    defaultRegistry.register(schema, type);
}

/**
 * Resolve a rule or processor from the default global registry.
 */
export function resolveRule(name: string): RuleMeta {
    return defaultRegistry.resolve(name);
}
