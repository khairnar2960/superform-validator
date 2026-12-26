import { BaseRule } from './base-rule.js';
import { isBoolean } from './core-rules.js';

export class BooleanRule extends BaseRule {
    constructor() {
        super('boolean', {
            name: 'valid',
            paramType: 'none',
            argumentType: 'any',
            aliases: ['boolean', 'bool'],
            validators: [
                {
                    callback: (value) => isBoolean(value),
                    message: '@{field} must be a valid boolean',
                },
            ],
        });

        this.registerFunction({
            name: 'strict',
            paramType: 'none',
            argumentType: 'boolean',
            aliases: ['strictBool'],
            validators: [
                {
                    callback: (value) => typeof value === 'boolean',
                    message: '@{field} must be a strict boolean',
                },
            ],
        });

        this.registerFunction({
            name: 'truthy',
            paramType: 'none',
            argumentType: 'boolean',
            aliases: ['truthy'],
            validators: [
                {
                    callback: (value) =>
                        value === true ||
                        value === 1 ||
                        (typeof value === 'string' &&
                            ['true', '1', 'yes', 'on'].includes(value.toLowerCase())),
                    message: '@{field} must be truthy',
                },
            ],
        });

        this.registerFunction({
            name: 'falsy',
            paramType: 'none',
            argumentType: 'boolean',
            aliases: ['falsy'],
            validators: [
                {
                    callback: (value) =>
                        value === false ||
                        value === 0 ||
                        (typeof value === 'string' &&
                            ['false', '0', 'no', 'off'].includes(value.toLowerCase())),
                    message: '@{field} must be falsy',
                },
            ],
        });
    }
}
