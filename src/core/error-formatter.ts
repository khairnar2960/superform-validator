'use strict';

import { getAt } from '../utils/path.js';

export class ErrorFormatter {
    /**
     * Format error message using placeholders, fallbacks, and modifiers
     * @param {string} template Error template string
     * @param {Record<string, unknown>} placeholders Placeholders object
     * @returns {string}
     */
    static format(
        template: string = 'Invalid value',
        placeholders: Record<string, unknown> = {},
    ): string {
        return template.replace(/@\{([^}]+)\}/g, (_, expression: string) => {
            try {
                const fallbackCandidates = expression
                    .split('||')
                    .map((part: string) => part.trim());

                let value: unknown;

                for (const candidate of fallbackCandidates) {
                    const [path, ...modifiers] = candidate
                        .split('|')
                        .map((part: string) => part.trim());

                    if (
                        (path.startsWith('"') && path.endsWith('"')) ||
                        (path.startsWith("'") && path.endsWith("'"))
                    ) {
                        value = path.slice(1, -1);
                    } else {
                        value = getAt(placeholders, path);
                    }

                    if (value !== undefined && value !== null) {
                        if (typeof value === 'string') {
                            let str = value;
                            for (const modifier of modifiers) {
                                str = this.applyModifier(str, modifier);
                            }
                            value = str;
                        }
                        break;
                    }
                }
                return Array.isArray(value) ? value.join(', ') : String(value ?? '');
            } catch {
                return '';
            }
        });
    }

    private static applyModifier(value: string, modifier: string): string {
        switch (modifier.toLowerCase()) {
            case 'trim':
                return value.trim();
            case 'upper':
                return value.toUpperCase();
            case 'lower':
                return value.toLowerCase();
            case 'capitalize':
                return value.charAt(0).toUpperCase() + value.slice(1);
            default:
                return value;
        }
    }
}
