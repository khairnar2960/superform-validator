import { createDomRegistry } from './dom-registry.js';
import { validateFieldWith, type ValidationResponse } from './engine-core.js';
import type { RuleRegistry } from './registry-core.js';
import type { RuleFunctionSchema } from './rules/base-rule.js';
import { type ParsedSchema, parseSchemaWith, type RawSchema } from './schema-compiler.js';

export type ValidCallback = (valid: Record<string, unknown>) => void;
export type InvalidCallback = (invalid: Record<string, string>) => void;
export type AllowedEvents = 'blur' | 'change' | 'focus' | 'input';
export type InputElement = HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement | null;

export interface ValidatorOptions {
    errorElement?: keyof HTMLElementTagNameMap;
    errorClass?: string;
    errorId?: string;
}

export interface TransformedFileList {
    file: File;
    name: string;
    size: number;
    type: string;
    extension: string;
}

const escapeSelector = (value: string): string => {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(value);
    }
    return value.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
};

const transformFiles = (files: FileList): TransformedFileList[] => {
    return Array.from(files).map((file: File) => {
        const { name, size, type } = file;
        const ext = name.split('.');
        return {
            file,
            name,
            size,
            type,
            extension: (ext.length > 1 ? ext.at(-1) : '') as string,
        };
    });
};

class Validator {
    private form: HTMLFormElement;
    private rawSchema: RawSchema;
    private registry: RuleRegistry;
    private fields: ParsedSchema;
    private onValid: ValidCallback | null;
    private onError: InvalidCallback | null;
    private errors: Record<string, string>;

    private errorElement: keyof HTMLElementTagNameMap = 'div';
    private errorClass: string = 'validation-error';
    private errorId: string = '@{field}-error';

    constructor(
        form: HTMLFormElement | string,
        schema: RawSchema = {},
        onValid: ValidCallback | null = null,
        onError: InvalidCallback | null = null,
        options: ValidatorOptions = {},
    ) {
        this.form = this.resolveForm(form);
        this.rawSchema = schema;
        this.registry = createDomRegistry();
        this.fields = parseSchemaWith(schema, this.registry);
        this.onValid = onValid;
        this.onError = onError;
        this.errors = {};
        this.bind();
        this.parseOptions(options);
    }

    parseOptions(options: ValidatorOptions): void {
        if (options.errorElement) {
            this.errorElement = options.errorElement;
        }

        if (options.errorClass) {
            this.errorClass = options.errorClass;
        }

        if (options.errorId) {
            if (!/^([a-z-]+)?(@\{field\})([a-z-]+)?$/.test(options.errorId))
                throw new Error('Invalid template for error id');

            this.errorId = options.errorId;
        }
    }

    generateId(fieldName: string) {
        return String(this.errorId).replaceAll('@{field}', fieldName);
    }

    resolveForm(input: HTMLFormElement | string): HTMLFormElement {
        if ('string' === typeof input) {
            const node = document.querySelector(input);
            if (node && node.nodeName === 'FORM') return node as HTMLFormElement;
        } else if (input?.nodeType === 1 && input.nodeName === 'FORM') {
            return input;
        }
        throw new Error('Invalid form reference');
    }

    bind() {
        this.form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const { valid, validated = {} } = await this.validate();
            if (valid) {
                if ('function' === typeof this.onValid) {
                    this.onValid(validated);
                } else {
                    this.form.submit();
                }
            } else {
                this.scrollToFirstError();
                if ('function' === typeof this.onError) {
                    this.onError(this.errors);
                }
                this.renderErrors();
            }
        });
    }

    enableLiveValidation(events: AllowedEvents[] = ['blur', 'change']): this {
        for (const field in this.fields) {
            const elements = this.form.querySelectorAll(`[name="${escapeSelector(field)}"]`);
            events.forEach((event) => {
                elements.forEach((el) => {
                    el.addEventListener(event, () => {
                        this.validateField(field, this.collectFieldValues());
                        this.renderErrors();
                    });
                });
            });
        }
        return this;
    }

    collectFieldValues(): Record<string, unknown> {
        const formData = new FormData(this.form);
        const fieldValues: Record<string, unknown> = {};
        for (const field in this.fields) {
            const rule = this.fields[field];
            const hasArray = rule.some((r) => r.type === 'array');
            fieldValues[field] = hasArray ? formData.getAll(field) : formData.get(field);
        }
        return fieldValues;
    }

    async validateField(
        fieldName: string,
        fieldValues: Record<string, unknown> = {},
    ): Promise<ValidationResponse> {
        const formData = this.collectFieldValues();
        const el = this.form.querySelector(`[name="${escapeSelector(fieldName)}"]`) as InputElement;
        const rules = this.fields[fieldName] || [];
        if (!el || !rules.length) return { valid: true };

        const value =
            el instanceof HTMLInputElement
                ? el.type === 'file'
                    ? transformFiles(el.files as FileList)
                    : formData[fieldName]
                : formData[fieldName];

        const result: ValidationResponse = await validateFieldWith(
            value,
            [fieldName, rules],
            fieldValues,
            this.registry,
        );

        if (!result.valid) {
            this.errors[fieldName] = result?.error as string;
        } else {
            delete this.errors[fieldName];
        }
        return result;
    }

    async validate(): Promise<{ valid: boolean; validated: Record<string, unknown> }> {
        const validated: Record<string, unknown> = {};
        this.errors = {};
        const fieldValues = this.collectFieldValues();
        for (const fieldName in this.fields) {
            const { valid, processedValue = '' } = await this.validateField(fieldName, fieldValues);
            if (valid) {
                validated[fieldName] = processedValue;
            }
        }
        const isValid = Object.keys(this.errors).length === 0;

        return { valid: isValid, validated };
    }

    scrollToFirstError() {
        if (Object.keys(this.errors).length > 0) {
            const firstField = Object.keys(this.errors)[0];
            const el = this.form.querySelector(
                `[name="${escapeSelector(firstField)}"]`,
            ) as InputElement;
            if (el) {
                el.focus();
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    renderErrors() {
        const errorClass = this.errorClass;
        const errorElement = this.errorElement;
        for (const field in this.fields) {
            const fieldElement = this.form.querySelector(
                `[name="${escapeSelector(field)}"]`,
            ) as InputElement;
            let parentNode = fieldElement?.parentNode as Element | null;
            const isGroup = parentNode ? parentNode.classList.contains('input-group') : false;
            parentNode = parentNode || this.form;

            const id = this.generateId(field);
            const errorId = '#' + escapeSelector(id);
            const errorMessage = this.errors[field] || null;
            let element = this.form.querySelector(errorId);

            if (!errorMessage) {
                if (element) {
                    if (element.classList.contains(errorClass)) {
                        element.remove();
                    } else {
                        element.textContent = '';
                    }
                }
            } else {
                if (!element) {
                    element = document.createElement(errorElement);
                    element.id = id;
                    element.className = errorClass;

                    if (isGroup) {
                        parentNode.insertAdjacentElement('afterend', element);
                    } else {
                        parentNode.appendChild(element);
                    }
                }
                element.textContent = errorMessage;
            }
        }
    }

    reset() {
        this.form.reset();
        this.errors = {};
        this.renderErrors();
    }

    registerRule(schema: RuleFunctionSchema, type?: string) {
        this.registry.register(schema, type);
    }
}

export const init = (
    form: HTMLFormElement | string,
    schema: RawSchema = {},
    onValid: ValidCallback | null = null,
    onError: InvalidCallback | null = null,
    options: ValidatorOptions = {},
) => {
    return new Validator(form, schema, onValid, onError, options);
};
