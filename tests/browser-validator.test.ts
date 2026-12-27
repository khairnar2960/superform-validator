/* @vitest-environment jsdom */
import { describe, it, expect, vi } from 'vitest';
import { init } from '../src/core/validator';

describe('Browser DOM Validator', () => {
    it('renders error messages as textContent (prevents DOM XSS)', async () => {
        document.body.innerHTML = `
            <form id="xssForm">
                <div>
                    <input type="text" name="username" value="<img src=x onerror=alert(1)>" />
                </div>
            </form>
        `;
        const form = document.getElementById('xssForm') as HTMLFormElement;
        const v = init(form, {
            username: {
                alpha: true,
                messages: { alpha: 'Invalid value: @{value}' },
            },
        });

        const result = await v.validate();
        expect(result.valid).toBe(false);
        v.renderErrors();

        const errorEl = form.querySelector('#username-error') as HTMLElement;
        expect(errorEl).toBeTruthy();
        expect(errorEl.textContent).toBe('Invalid value: <img src=x onerror=alert(1)>');
        expect(errorEl.querySelector('img')).toBeNull();
    });

    it('handles field names with CSS special characters without throwing', async () => {
        document.body.innerHTML = `
            <form id="bracketForm">
                <div>
                    <input type="text" name="user[email]" value="not-an-email" />
                </div>
            </form>
        `;
        const form = document.getElementById('bracketForm') as HTMLFormElement;
        const v = init(form, { 'user[email]': 'require|email' });

        const result = await v.validate();
        expect(result.valid).toBe(false);
        expect(() => v.renderErrors()).not.toThrow();

        const errorEl = form.querySelector('.validation-error') as HTMLElement;
        expect(errorEl).toBeTruthy();
        expect(errorEl.textContent).toContain('email');

        v.reset();
        expect(form.querySelector('.validation-error')).toBeNull();
    });

    it('supports selector init, options, live validation, input-group, submit callbacks, and registerRule', async () => {
        document.body.innerHTML = `
            <form id="liveForm">
                <div class="input-group">
                    <input type="text" name="email" value="bad" />
                </div>
            </form>
        `;
        const scrollMock = vi.fn();
        const input = document.querySelector('[name="email"]') as HTMLInputElement;
        input.scrollIntoView = scrollMock;

        const onValid = vi.fn();
        const onError = vi.fn();

        const v = init('#liveForm', { email: 'require|email' }, onValid, onError, {
            errorElement: 'span',
            errorClass: 'err-msg',
            errorId: 'err-@{field}',
        });

        v.registerRule({
            name: 'alwaysOk',
            paramType: 'none',
            argumentType: 'string',
            aliases: ['alwaysOk'],
            validators: [{ callback: () => true, message: 'ok' }],
        });

        v.enableLiveValidation(['blur']);
        input.dispatchEvent(new Event('blur'));
        await new Promise((r) => setTimeout(r, 10));

        const form = document.getElementById('liveForm') as HTMLFormElement;
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await new Promise((r) => setTimeout(r, 10));
        expect(onError).toHaveBeenCalledTimes(1);
        expect(form.querySelector('span.err-msg')).toBeTruthy();

        input.value = 'valid@example.com';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await new Promise((r) => setTimeout(r, 10));
        expect(onValid).toHaveBeenCalledWith({ email: 'valid@example.com' });

        expect(() => init('#missingForm')).toThrow('Invalid form reference');
        expect(() => init('#liveForm', {}, null, null, { errorId: 'bad-template' })).toThrow(
            'Invalid template for error id',
        );
    });
});
