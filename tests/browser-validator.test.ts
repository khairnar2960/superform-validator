/* @vitest-environment jsdom */
import { describe, it, expect } from 'vitest';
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
});
