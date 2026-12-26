const IPV4_REGEX =
    /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/**
 * Validate whether an unknown value is a strict IPv4 address (each octet 0–255).
 */
export function isValidIPv4(value: unknown): boolean {
    return typeof value === 'string' && IPV4_REGEX.test(value);
}

/**
 * Validate whether an unknown value is a valid IPv6 address in linear time.
 */
export function isValidIPv6(value: unknown): boolean {
    if (typeof value !== 'string' || value.length === 0 || value.length > 45) return false;
    if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
    const parts = value.split('::');
    if (parts.length > 2) return false;
    const hextetRegex = /^[0-9a-fA-F]{1,4}$/;
    if (parts.length === 2) {
        const left = parts[0] ? parts[0].split(':') : [];
        const right = parts[1] ? parts[1].split(':') : [];
        if (left.some((h) => !hextetRegex.test(h)) || right.some((h) => !hextetRegex.test(h))) {
            return false;
        }
        return left.length + right.length < 8;
    }
    const groups = value.split(':');
    return groups.length === 8 && groups.every((h) => hextetRegex.test(h));
}

/**
 * Validate a credit card number using the Luhn checksum algorithm (13–19 digits).
 */
export function isValidLuhn(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    const digits = value.replace(/[\s-]/g, '');
    if (!/^\d{13,19}$/.test(digits)) return false;
    let sum = 0;
    let alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let n = parseInt(digits[i], 10);
        if (alt) {
            n *= 2;
            if (n > 9) n -= 9;
        }
        sum += n;
        alt = !alt;
    }
    return sum % 10 === 0;
}
