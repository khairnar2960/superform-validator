/**
 * Build a standardized validation error message template (`@{field} must be ...`).
 */
export const mustBe = (desc: string): string => `@{field} must be ${desc}`;

/**
 * Build a standardized validation error message template (`@{field} must have ...`).
 */
export const mustHave = (desc: string): string => `@{field} must have ${desc}`;
