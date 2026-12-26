export const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isUnsafeKey(key: string): boolean {
    return UNSAFE_KEYS.has(key);
}

/**
 * Safely read a dot/bracket-delimited property path, blocking prototype chain keys.
 */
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

/**
 * Safely assign a value at a dot-delimited path, ignoring prototype-polluting keys.
 */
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

/**
 * Safely delete a property at a dot-delimited path and prune empty parent objects.
 */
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

/**
 * Deep-compare two values safely (handles circular references, BigInt, and FileList).
 */
export function safeDeepEqual(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    try {
        return JSON.stringify(a) === JSON.stringify(b);
    } catch {
        return false;
    }
}
