export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const URL_REGEX =
    /\b(?:(?:https?|ftp):\/\/|www\.)[-a-z0-9+&@#/%?=~_|!:,.;]*[-a-z0-9+&@#/%=~_|]/i;
export const URL_SECURE_REGEX = /^https:\/\/.+/i;
export const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-7][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const ULID_REGEX = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
export const CUID2_REGEX = /^[a-z][a-z0-9]{20,32}$/;
export const NANOID_REGEX = /^[A-Za-z0-9_-]{21}$/;
export const JWT_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export const BASE64_REGEX = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
export const HEX_REGEX = /^(?:0x)?[0-9a-f]+$/i;
export const HEX_COLOR_REGEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export const E164_REGEX = /^\+[1-9]\d{1,14}$/;
export const SLUG_REGEX = /^[0-9a-zA-Z-]+$/;
