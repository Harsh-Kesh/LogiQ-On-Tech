/**
 * Production Validation Engine for LogiQ-On Tech
 * Enforces Australian Statutory Standards (ABN/ACN), Security Password Policies, and Email RFC RFC 5322
 */

// Australian Business Number (ABN) 11-digit ATO Checksum Validation Algorithm
export function isValidAbn(abn: string): boolean {
  const cleanAbn = abn.replace(/\s+/g, '');
  if (!/^\d{11}$/.test(cleanAbn)) return false;

  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const digits = cleanAbn.split('').map(Number);
  digits[0] -= 1; // Subtract 1 from first digit

  const sum = digits.reduce((acc, digit, idx) => acc + digit * weights[idx], 0);
  return sum % 89 === 0;
}

// Australian Company Number (ACN) 9-digit ASIC Checksum Validation Algorithm
export function isValidAcn(acn: string): boolean {
  const cleanAcn = acn.replace(/\s+/g, '');
  if (!/^\d{9}$/.test(cleanAcn)) return false;

  const weights = [8, 7, 6, 5, 4, 3, 2, 1];
  const digits = cleanAcn.split('').map(Number);
  const sum = digits.slice(0, 8).reduce((acc, digit, idx) => acc + digit * weights[idx], 0);
  const remainder = sum % 10;
  const complement = (10 - remainder) % 10;

  return complement === digits[8];
}

export function isValidAbnAcn(abnAcn: string): { valid: boolean; message?: string } {
  const clean = abnAcn.replace(/\s+/g, '');
  if (!clean) return { valid: false, message: 'ABN or ACN is required' };
  
  if (clean.length === 11) {
    if (!isValidAbn(clean)) {
      return { valid: false, message: 'Invalid Australian Business Number (ABN 11-digit ATO checksum failed)' };
    }
    return { valid: true };
  } else if (clean.length === 9) {
    if (!isValidAcn(clean)) {
      return { valid: false, message: 'Invalid Australian Company Number (ACN 9-digit ASIC checksum failed)' };
    }
    return { valid: true };
  }

  return { valid: false, message: 'ABN must be exactly 11 digits or ACN must be 9 digits' };
}

// Strict Email RFC 5322 Regex
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email.trim());
}

// Production Security Password Policy
export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

export function validatePasswordPolicy(password: string): PasswordValidationResult {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Must contain at least one uppercase letter (A-Z)');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Must contain at least one lowercase letter (a-z)');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Must contain at least one number (0-9)');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Must contain at least one special character (!@#$%^&*)');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Full Name Validation
export function isValidFullName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2) return false;
  return /^[a-zA-Z\s\-\'\.]+$/.test(trimmed);
}

// Company Name Validation
export function isValidCompanyName(companyName: string): boolean {
  const trimmed = companyName.trim();
  return trimmed.length >= 3;
}

// ---------------------------------------------------------------------------
// Shared field rules — pure functions, safe to import in client pages AND API
// routes so the browser and the server enforce exactly the same thing.
// Each returns an error message, or null when the value is valid.
// ---------------------------------------------------------------------------

export const AU_STATES = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'] as const;
export type AuState = (typeof AU_STATES)[number];

// Control characters (except tab/newline) never belong in user text.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

/** Trim + collapse internal whitespace. Use on single-line text before validating/saving. */
export function cleanText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function textError(
  value: string,
  label: string,
  opts: { required?: boolean; min?: number; max?: number } = {}
): string | null {
  const { required = true, min = 1, max = 200 } = opts;
  if (!value) return required ? `${label} is required.` : null;
  if (CONTROL_CHARS.test(value)) return `${label} contains invalid characters.`;
  if (value.length < min) return `${label} must be at least ${min} characters.`;
  if (value.length > max) return `${label} must be ${max} characters or fewer.`;
  return null;
}

export function personNameError(value: string, label = 'Name'): string | null {
  const base = textError(value, label, { min: 2, max: 100 });
  if (base) return base;
  // Letters in any language, spaces, apostrophes, hyphens, full stops.
  if (!/^[\p{L}][\p{L}\p{M}' .-]*$/u.test(value)) return `${label} can only contain letters, spaces, apostrophes and hyphens.`;
  return null;
}

export function emailError(value: string, opts: { required?: boolean } = {}): string | null {
  if (!value) return opts.required === false ? null : 'Email is required.';
  if (value.length > 254 || !isValidEmail(value)) return 'Enter a valid email address.';
  return null;
}

/** Australian phone: mobile/landline (+61 or 0 prefix), 1300/1800, or 13xxxx. */
export function auPhoneError(value: string, opts: { required?: boolean } = {}): string | null {
  if (!value) return opts.required ? 'Phone is required.' : null;
  if (!/^[\d\s()+-]+$/.test(value)) return 'Phone can only contain digits, spaces, +, - and brackets.';
  const digits = value.replace(/[\s()-]/g, '');
  const ok =
    /^(?:\+61|0)[2-478]\d{8}$/.test(digits) || // 04xx xxx xxx, 02 xxxx xxxx, +61 4xx...
    /^1[38]00\d{6}$/.test(digits) || // 1300 / 1800
    /^13\d{4}$/.test(digits); // 13 xx xx
  return ok ? null : 'Enter a valid Australian phone number, e.g. 0412 345 678 or 02 9123 4567.';
}

const POSTCODE_RANGES: Record<AuState, [number, number][]> = {
  NSW: [[1000, 2599], [2619, 2899], [2921, 2999]],
  ACT: [[200, 299], [2600, 2618], [2900, 2920]],
  VIC: [[3000, 3999], [8000, 8999]],
  QLD: [[4000, 4999], [9000, 9999]],
  SA: [[5000, 5999]],
  WA: [[6000, 6999]],
  TAS: [[7000, 7999]],
  NT: [[800, 999]],
};

export function auPostcodeError(postcode: string, state?: string): string | null {
  if (!postcode) return 'Postcode is required.';
  if (!/^\d{4}$/.test(postcode)) return 'Postcode must be 4 digits.';
  if (state && (AU_STATES as readonly string[]).includes(state)) {
    const n = Number(postcode);
    if (!POSTCODE_RANGES[state as AuState].some(([lo, hi]) => n >= lo && n <= hi)) {
      return `${postcode} is not a ${state} postcode.`;
    }
  }
  return null;
}

export interface AuAddress { line1: string; line2?: string; suburb: string; state: string; postcode: string }

/** Field-keyed errors for a delivery address; empty object = valid. */
export function auAddressErrors(a: AuAddress): Partial<Record<keyof AuAddress, string>> {
  const e: Partial<Record<keyof AuAddress, string>> = {};
  const line1 = textError(a.line1, 'Street address', { min: 3, max: 120 });
  if (line1) e.line1 = line1;
  else if (!/\d/.test(a.line1) && !/\bp\.?\s*o\.?\s*box\b/i.test(a.line1)) e.line1 = 'Include the street number, e.g. 12 Smith St.';
  const line2 = textError(a.line2 || '', 'Address line 2', { required: false, max: 120 });
  if (line2) e.line2 = line2;
  const suburb = textError(a.suburb, 'Suburb', { min: 2, max: 60 });
  if (suburb) e.suburb = suburb;
  else if (!/^[\p{L}][\p{L}\p{M}' .-]*$/u.test(a.suburb)) e.suburb = 'Suburb can only contain letters, spaces, apostrophes and hyphens.';
  if (!(AU_STATES as readonly string[]).includes(a.state)) e.state = 'Select a state.';
  const pc = auPostcodeError(a.postcode, a.state);
  if (pc) e.postcode = pc;
  return e;
}

export function formatAuAddress(a: AuAddress): string {
  return [a.line1, a.line2, `${a.suburb} ${a.state} ${a.postcode}`].map((s) => cleanText(s)).filter(Boolean).join(', ');
}

/** Whole number within [min, max]. */
export function intError(value: unknown, label: string, min: number, max: number): string | null {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (String(value ?? '').trim() === '' || !Number.isInteger(n)) return `${label} must be a whole number.`;
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

/** Money amount with at most 2 decimals within [min, max]. */
export function moneyError(value: unknown, label: string, min = 0, max = 1_000_000, decimals = 2): string | null {
  const s = String(value ?? '').trim();
  if (!s) return `${label} is required.`;
  if (!new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(s)) return `${label} must be a number with up to ${decimals} decimal places.`;
  const n = Number(s);
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

/** Unit prices/costs are stored as Decimal(18,4), so allow up to 4 decimals (e.g. labels at $0.0125 each). */
export function priceError(value: unknown, label: string, min = 0, max = 1_000_000): string | null {
  return moneyError(value, label, min, max, 4);
}
