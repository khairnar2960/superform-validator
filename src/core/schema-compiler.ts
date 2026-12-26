'use strict';

import { extractParam } from './param-extractor.js';
import { parseParam } from './param-parser.js';
import { ProcessorFunc } from './processors/processor.js';
import type { RuleRegistry } from './registry-core.js';
import type { RuleName, SchemaField } from './rule-name.js';
import { RuleFunction } from './rules/base-rule.js';
import { isObject } from './rules/core-rules.js';

export type FieldRule = {
    name: string;
    type: string;
    rule: RuleFunction | ProcessorFunc | null;
    param: unknown;
    message?: string;
};

export type ParsedSchema = Record<string, FieldRule[]>;

export type RawSchema = Record<string, SchemaField | string>;

function isValidCustomRule(param: unknown): param is {
    callback?: (...args: unknown[]) => boolean | Promise<boolean>;
    pattern?: RegExp;
    message?: string;
} {
    return (
        isObject(param) &&
        ('function' === typeof param?.callback || param?.pattern instanceof RegExp)
    );
}

function buildRegex(input: string): RegExp {
    const match = input.match(/^\/?(.+)\/:?([gimsuy]+)?$/);
    if (!match) throw new Error('Invalid regex format');
    const [_, pattern, flags = ''] = match;
    return new RegExp(pattern, flags);
}

/**
 * Compile a raw string/object schema using the provided `RuleRegistry` instance.
 */
export function parseSchemaWith(rawSchema: RawSchema, registry: RuleRegistry): ParsedSchema {
    const parsedSchema: ParsedSchema = {};

    for (const field of Object.keys(rawSchema)) {
        if (field === '__proto__' || field === 'constructor' || field === 'prototype') continue;
        const fieldRules: FieldRule[] = [];
        const schemaDef = rawSchema[field];

        if (typeof schemaDef === 'string') {
            const rules = schemaDef.split(/\|(?![^(]*\))/).map((rule) => rule.trim());
            rules.forEach((ruleStr) => {
                const { name, param: rawParam } = extractParam(ruleStr);
                if ('default' === name) {
                    fieldRules.push({ name, type: 'value', rule: null, param: rawParam });
                } else if ('custom' === name) {
                    fieldRules.push({
                        name,
                        type: 'pattern',
                        rule: null,
                        param: { pattern: buildRegex(rawParam || '') },
                    });
                } else {
                    const {
                        function: validator,
                        type,
                        paramType,
                        argumentType,
                    } = registry.resolve(name);
                    const param = parseParam(rawParam, paramType, argumentType);
                    fieldRules.push({ name, type, rule: validator, param });
                }
            });
        } else if (typeof schemaDef === 'object') {
            const { messages = {}, ...rules } = schemaDef as SchemaField;
            for (const ruleName of Object.keys(rules)) {
                if (
                    ruleName === 'messages' ||
                    ruleName === '__proto__' ||
                    ruleName === 'constructor' ||
                    ruleName === 'prototype'
                )
                    continue;

                const param = rules[ruleName as RuleName | 'custom'];

                if ('custom' === ruleName) {
                    if (!isValidCustomRule(param))
                        throw new Error('Invalid custom rule definition');

                    fieldRules.push({
                        name: ruleName,
                        type: param?.callback ? 'callback' : 'pattern',
                        rule: null,
                        param,
                        message: param?.message || 'Invalid @{field}',
                    });
                } else if ('default' === ruleName) {
                    fieldRules.push({
                        name: ruleName,
                        type: 'value',
                        rule: null,
                        param,
                    });
                } else if ('schema' === ruleName) {
                    const schema = parseSchemaWith(param as RawSchema, registry);
                    const message = messages[ruleName as RuleName];
                    fieldRules.push({
                        name: ruleName,
                        type: ruleName,
                        rule: null,
                        param: schema,
                        message,
                    });
                } else if ('arrayOfSchema' === ruleName) {
                    const schema = parseSchemaWith(param as RawSchema, registry);
                    const message = messages[ruleName as RuleName];
                    fieldRules.push({
                        name: ruleName,
                        type: ruleName,
                        rule: null,
                        param: schema,
                        message,
                    });
                } else {
                    const {
                        function: validator,
                        type,
                        paramType,
                        argumentType,
                    } = registry.resolve(ruleName);
                    const parsedParam = parseParam(
                        param === true ? null : String(param),
                        paramType,
                        argumentType,
                    );
                    const message = messages[ruleName as RuleName];
                    fieldRules.push({
                        name: ruleName,
                        type,
                        rule: validator,
                        param: parsedParam,
                        message,
                    });
                }
            }
        }

        parsedSchema[field] = fieldRules;
    }

    return parsedSchema;
}
