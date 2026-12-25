import { formatCnicInput, formatPhoneInput, INPUT_LIMITS, amountInWords, formatDate, parseAmount, receiptNumber } from '../src/utils/formatters';

test('parseAmount keeps the full value of "25,000"', () => {
  expect(parseAmount('25,000')).toBe(25000);
  expect(parseAmount(' 1,250.5 ')).toBe(1250.5);
  expect(parseAmount('')).toBeNaN();
  expect(parseAmount('12abc')).toBeNaN();
});

test('receipts accept both dates and timestamps', () => {
  const at = new Date(1789328126352);
  expect(receiptNumber(at)).toBe('REC-126352');
  expect(receiptNumber(at.getTime())).toBe('REC-126352');
  expect(formatDate(at.getTime())).toBe(formatDate(at));
});

test.each([
  [0, 'Zero rupees only'],
  [1, 'One rupee only'],
  [500, 'Five hundred rupees only'],
  [7519, 'Seven thousand five hundred nineteen rupees only'],
  [125000, 'One lakh twenty-five thousand rupees only'],
  [12345678, 'One crore twenty-three lakh forty-five thousand six hundred seventy-eight rupees only'],
  [10.5, 'Ten rupees and fifty paisa only'],
  [0.5, 'Fifty paisa only'],
])('writes %s in words', (amount, words) => {
  expect(amountInWords(amount)).toBe(words);
});

test.each([
  ['phone', formatPhoneInput, '03001234567', '0300-1234567'],
  ['cnic', formatCnicInput, '4220112345671', '42201-1234567-1'],
] as const)('typing a whole %s never goes past its limit, so no digit is dropped', (key, format, digits, full) => {
  let text = '';
  for (const digit of digits) {
    expect(text.length).toBeLessThan(INPUT_LIMITS[key]); // The keyboard still accepts a digit
    text = format(text + digit);
  }
  expect(text).toBe(full);
  expect(text).toHaveLength(INPUT_LIMITS[key]); // ...and none after the last one
});
