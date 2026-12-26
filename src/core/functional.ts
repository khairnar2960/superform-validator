import { Processor, type ProcessorFuncSchema } from './processors/processor.js';
import { RuleRegistry } from './rule-registry.js';
import { BaseRule, type RuleFunctionSchema } from './rules/base-rule.js';

/**
 * Define a rule group from one or more rule function schemas without subclassing BaseRule.
 */
export function defineRule<TValue = unknown, TParam = unknown>(
    type: string,
    ...functions: RuleFunctionSchema<TValue, TParam>[]
): BaseRule {
    if (functions.length === 0) {
        throw new Error(`defineRule("${type}") requires at least one rule function`);
    }
    const [first, ...rest] = functions;
    const rule = new BaseRule(type, first as unknown as RuleFunctionSchema);
    for (const fn of rest) {
        rule.registerFunction(fn);
    }
    return rule;
}

/**
 * Define a pre/post-processor group from processor function schemas without subclassing Processor.
 */
export function defineProcessor<TValue = unknown, TParam = unknown>(
    type: string,
    isPreprocessor: boolean,
    ...functions: ProcessorFuncSchema<TValue, TParam>[]
): Processor {
    const processor = new Processor(type, isPreprocessor);
    for (const fn of functions) {
        processor.registerFunction(fn);
    }
    return processor;
}

/**
 * Create an isolated RuleRegistry populated with the given rules and processors.
 */
export function createRegistry(items: Array<BaseRule | Processor> = []): RuleRegistry {
    return new RuleRegistry(items);
}
