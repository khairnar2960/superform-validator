export const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isUnsafeKey(key: string): boolean {
    return UNSAFE_KEYS.has(key);
}

export function getAt(obj: unknown, path: string): unknown {
    if (!path || obj == null || typeof obj !== 'object') return undefined;
    const parts = path.replace(/\[(\w+)\]/g, '.$1').split('.');
    let cur: unknown = obj;
    for (const p of parts) {
        if (
            cur == null ||
            typeof cur !== 'object' ||
            isUnsafeKey(p) ||
            !Object.prototype.hasOwnProperty.call(cur, p)
        ) {
            return undefined;
        }
        cur = (cur as Record<string, unknown>)[p];
    }
    return cur;
}

export function setAt(obj: Record<string, unknown>, path: string, value: unknown): void {
    const parts = path.split('.');
    if (parts.some(isUnsafeKey)) return;
    const last = parts.pop();
    if (!last) return;
    let cur: Record<string, unknown> = obj;
    for (const p of parts) {
        if (
            cur[p] == null ||
            typeof cur[p] !== 'object' ||
            !Object.prototype.hasOwnProperty.call(cur, p)
        ) {
            cur[p] = {};
        }
        cur = cur[p] as Record<string, unknown>;
    }
    cur[last] = value;
}

export function unsetAt(obj: Record<string, unknown>, path: string): void {
    const parts = path.split('.');
    if (parts.some(isUnsafeKey)) return;
    const last = parts.pop();
    if (!last) return;
    let cur: Record<string, unknown> = obj;
    const stack: Array<{ parent: Record<string, unknown>; key: string }> = [];
    for (const p of parts) {
        if (
            cur == null ||
            typeof cur !== 'object' ||
            !Object.prototype.hasOwnProperty.call(cur, p)
        ) {
            return;
        }
        stack.push({ parent: cur, key: p });
        cur = cur[p] as Record<string, unknown>;
    }
    if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, last)) {
        delete cur[last];
    }
    for (let i = stack.length - 1; i >= 0; i--) {
        const { parent, key } = stack[i];
        const child = parent[key];
        if (child && typeof child === 'object' && Object.keys(child).length === 0) {
            delete parent[key];
        }
    }
}
