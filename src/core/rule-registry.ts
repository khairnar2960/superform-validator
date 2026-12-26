import { toCamelCase } from '../utils/case.js';
import { Processor, ProcessorFunc } from './processors/processor.js';
import { BaseRule, RuleFunction, type RuleFunctionSchema } from './rules/base-rule.js';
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

export interface RuleMeta {
    type: string;
    functionName: string;
    function: RuleFunction | ProcessorFunc | null;
    paramType: string;
    argumentType: string;
    rule: BaseRule | Processor | null;
}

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

export class RuleRegistry {
    readonly rules: Record<string, RuleMeta> = {};
    readonly preProcessors: Record<string, RuleMeta> = {};
    readonly postProcessors: Record<string, RuleMeta> = {};

    constructor(initialRules: Array<BaseRule | Processor> = []) {
        for (const rule of initialRules) {
            this.add(rule);
        }
    }

    add(rule: BaseRule | Processor): this {
        if (rule instanceof BaseRule) {
            rule.functions.forEach((func: RuleFunction) => {
                const fullName = `${rule.type}::${func.name}`;
                if (this.rules[fullName]) throw new Error('Duplicate rule entry ' + fullName);

                const ruleMeta: RuleMeta = {
                    type: rule.type,
                    functionName: func.name,
                    function: func,
                    paramType: func.paramType,
                    argumentType: func.argumentType.join('|'),
                    rule,
                };

                this.rules[fullName] = ruleMeta;
                func.aliases.forEach((alias) => {
                    if (this.rules[alias])
                        throw new Error('Duplicate rule entry ' + fullName + ' for alias ' + alias);
                    this.rules[alias] = ruleMeta;
                });
            });
        } else {
            rule.functions.forEach((func: ProcessorFunc) => {
                const { isPreprocessor } = rule;
                const fullName =
                    toCamelCase((isPreprocessor ? 'pre ' : '') + rule.type) +
                    `${func.name && func.name !== 'default' ? '::' + func.name : ''}`;

                if (this.rules[fullName]) throw new Error('Duplicate processor entry ' + fullName);

                const ruleMeta: RuleMeta = {
                    type: rule.type,
                    functionName: func.name || 'default',
                    function: func,
                    paramType: func.paramType,
                    argumentType: func.argumentType,
                    rule,
                };

                this.rules[fullName] = ruleMeta;
                if (isPreprocessor) this.preProcessors[fullName] = ruleMeta;
                else this.postProcessors[fullName] = ruleMeta;

                func.aliases.forEach((alias) => {
                    const normalized = toCamelCase((isPreprocessor ? 'pre ' : '') + alias);
                    if (this.rules[normalized]) {
                        throw new Error(
                            'Duplicate processor entry ' + fullName + ' for alias ' + normalized,
                        );
                    }
                    this.rules[normalized] = ruleMeta;
                    if (isPreprocessor) this.preProcessors[normalized] = ruleMeta;
                    else this.postProcessors[normalized] = ruleMeta;
                });
            });
        }
        return this;
    }

    register(schema: RuleFunctionSchema, type: string = 'string'): this {
        const func = new RuleFunction(schema);
        const fullName = `${type}::${func.name}`;
        if (this.rules[fullName]) throw new Error('Duplicate rule entry ' + fullName);

        const ruleMeta: RuleMeta = {
            type,
            functionName: func.name,
            function: func,
            paramType: func.paramType,
            argumentType: func.argumentType.join('|'),
            rule: null,
        };

        this.rules[fullName] = ruleMeta;
        func.aliases.forEach((alias) => {
            if (this.rules[alias])
                throw new Error('Duplicate rule entry ' + fullName + ' for alias ' + alias);
            this.rules[alias] = ruleMeta;
        });
        return this;
    }

    resolve(name: string): RuleMeta {
        return (
            this.rules[name] || {
                type: 'string',
                functionName: 'unknown',
                function: null,
                paramType: 'none',
                argumentType: 'string',
                rule: null,
            }
        );
    }

    clone(): RuleRegistry {
        const copy = new RuleRegistry();
        Object.assign(copy.rules, this.rules);
        Object.assign(copy.preProcessors, this.preProcessors);
        Object.assign(copy.postProcessors, this.postProcessors);
        return copy;
    }
}

export const defaultRegistry = new RuleRegistry(allRules);
export const ruleRegistry = defaultRegistry.rules;
export const preProcessors = defaultRegistry.preProcessors;
export const postProcessors = defaultRegistry.postProcessors;

export function registerRule(schema: RuleFunctionSchema, type: string = 'string') {
    defaultRegistry.register(schema, type);
}

export function resolveRule(name: string): RuleMeta {
    return defaultRegistry.resolve(name);
}
