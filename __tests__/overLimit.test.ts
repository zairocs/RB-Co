import { overLimitAmounts } from '../src/utils/overLimit';

// Written oldest first here; the app lists newest first
const over = (amounts: number[], total: number) =>
  Object.fromEntries(
    overLimitAmounts(amounts.map((amount, i) => ({ id: `p${i}`, amount })).reverse(), total),
  );

test('payments up to and exactly at the total are regular', () => {
  expect(over([10000, 15000], 25000)).toEqual({});
  expect(over([0.1, 0.2], 0.3)).toEqual({});
});

test('the payment that crosses the total is over by the difference, later ones in full', () => {
  expect(over([20000, 8000, 5000], 25000)).toEqual({ p1: 3000, p2: 5000 });
});

test('nothing is over when no total was agreed', () => {
  expect(over([5000], 0)).toEqual({});
});
