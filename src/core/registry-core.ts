import { toCamelCase } from '../utils/case.js';
import { Processor, ProcessorFunc } from './processors/processor.js';
import { BaseRule, RuleFunction, type RuleFunctionSchema } from './rules/base-rule.js';

export interface RuleMeta {
    type: string;
    functionName: string;
    function: RuleFunction | ProcessorFunc | null;
    paramType: string;
    argumentType: string;
    rule: BaseRule | Processor | null;
}

/**
 * Isolated registry mapping rule/processor names and aliases to their runtime implementations.
 */
export class RuleRegistry {
    readonly rules: Record<string, RuleMeta> = {};
    readonly preProcessors: Record<string, RuleMeta> = {};
    readonly postProcessors: Record<string, RuleMeta> = {};

    constructor(initialRules: Array<BaseRule | Processor> = []) {
        for (const rule of initialRules) {
            this.add(rule);
        }
    }

    /**
     * Add a BaseRule or Processor instance (and its aliases) to this registry.
     */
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

    /**
     * Register a single custom rule function into this registry.
     */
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

    /**
     * Resolve a rule or processor by full name or alias.
     */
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

    /**
     * Create a shallow clone of this registry for isolated customization.
     */
    clone(): RuleRegistry {
        const copy = new RuleRegistry();
        Object.assign(copy.rules, this.rules);
        Object.assign(copy.preProcessors, this.preProcessors);
        Object.assign(copy.postProcessors, this.postProcessors);
        return copy;
    }
}
