// RB Co. — Helper formatters & validators

/** Extracts up to 2 initials from a full name */
export function getInitials(name: string): string {
  // Skip words that don't start with a letter or number, such as "(Lahore)"
  const parts = name.trim().split(/\s+/).filter(part => /^[\p{L}\p{N}]/u.test(part));
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/** Muted enough to sit on black, with white initials readable on every one */
const AVATAR_COLORS = [
  '#3A4F8F', // blue
  '#2F6B57', // green
  '#7A4B6E', // plum
  '#80552C', // bronze
  '#356A80', // teal
  '#625399', // violet
  '#8A4747', // brick
  '#55662F', // olive
];

export function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(name.length - 1 - i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/** Read a typed amount, accepting thousands separators ("25,000"). NaN if it isn't a number. */
export function parseAmount(input: string): number {
  const cleaned = input.replace(/[,\s]/g, '');
  return cleaned === '' ? NaN : Number(cleaned);
}

/** Short receipt number taken from when the entry was made */
export function receiptNumber(date: Date | number): string {
  return `REC-${new Date(date).getTime().toString().slice(-6)}`;
}

/** Whether a search such as "123456", "REC-123456" or "1234" matches a receipt number */
export function matchesReceipt(query: string, number: string): boolean {
  const id = query.trim().replace(/^(rec|inv)[\s-]*/i, '');
  return number.replace('REC-', '').includes(id);
}

/** Format a currency amount as a readable string */
export function formatCurrency(amount: number): string {
  return amount.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Compact currency formatter for list items and badges.
 * Converts numbers into compact K/M/B units with points handled cleanly:
 * - 950 -> "950"
 * - 1,500 -> "1.5K"
 * - 100,000 -> "100K"
 * - 1,250,000 -> "1.25M"
 * - 1,000,000,000 -> "1B"
 */
export function formatCompactCurrency(amount: number): string {
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (absAmount < 1000) {
    return `${sign}${absAmount.toLocaleString('en-PK', { maximumFractionDigits: 1 })}`;
  }

  const lookup = [
    { value: 1e12, symbol: 'T' },
    { value: 1e9, symbol: 'B' },
    { value: 1e6, symbol: 'M' },
    { value: 1e3, symbol: 'K' },
  ];

  const item = lookup.find(l => absAmount >= l.value);
  if (!item) return `${sign}${absAmount}`;

  const formatted = (absAmount / item.value)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1');

  return `${sign}${formatted}${item.symbol}`;
}

/** Format a Date as "Jan 15, 2025" */
export function formatDate(date: Date | number): string {
  return new Date(date).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Format a Date as "02:45 PM" */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/** Format a Date with Day, Date, and Time, e.g. "Monday, Jan 15, 2025 at 02:45 PM" */
export function formatDateTimeDay(date: Date | number | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'number' ? new Date(date) : date;
  const dayName = d.toLocaleDateString('en-PK', { weekday: 'long' });
  const formattedDate = d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = d.toLocaleTimeString('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${dayName}, ${formattedDate} at ${formattedTime}`;
}

/**
 * Longest text each input takes, dashes included. Passed as `maxLength`, so the keyboard
 * stops there. Trimming afterwards instead shows the extra digit for a moment.
 */
export const INPUT_LIMITS = {
  phone: '0300-1234567'.length,
  cnic: '42201-1234567-1'.length,
  amount: '999,999,999.99'.length,
  name: 60,
  email: 100,
  address: 200,
  description: 80,
} as const;

/** Auto-format Pakistani phone number (e.g. 03xx-xxxxxxx) */
export function formatPhoneInput(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4, 11)}`;
}

/** Validate Pakistani phone number format */
export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  // Valid Pakistani phone numbers: 11 digits starting with 03 (e.g. 03xx-xxxxxxx) or 12 digits starting with 923
  return /^03\d{9}$/.test(digits) || /^923\d{9}$/.test(digits);
}

/** Auto-format CNIC number (e.g. 3330333333333 -> 33303-3333333-3) */
export function formatCnicInput(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
}

/** Validate CNIC number format (13 digits / 55555-7777777-1) */
export function isValidCnic(cnic: string): boolean {
  if (!cnic.trim()) return true; // CNIC is optional
  const digits = cnic.replace(/\D/g, '');
  return digits.length === 13;
}

const ONES = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES: [number, string][] = [
  [10000000, 'crore'],
  [100000, 'lakh'],
  [1000, 'thousand'],
  [100, 'hundred'],
];

function wholeInWords(n: number): string {
  for (const [scale, name] of SCALES) {
    if (n >= scale) {
      const rest = n % scale;
      const head = `${wholeInWords(Math.floor(n / scale))} ${name}`;
      return rest ? `${head} ${wholeInWords(rest)}` : head;
    }
  }
  if (n < 20) return ONES[n];
  return n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[Math.floor(n / 10)];
}

/** 125000 → "One lakh twenty-five thousand rupees only" */
export function amountInWords(amount: number): string {
  const paisa = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(paisa / 100);
  const parts: string[] = [];
  if (rupees || !paisa) {
    parts.push(`${rupees ? wholeInWords(rupees) : 'zero'} ${rupees === 1 ? 'rupee' : 'rupees'}`);
  }
  if (paisa % 100) parts.push(`${wholeInWords(paisa % 100)} paisa`);
  const words = `${parts.join(' and ')} only`;
  return words.charAt(0).toUpperCase() + words.slice(1);
}
