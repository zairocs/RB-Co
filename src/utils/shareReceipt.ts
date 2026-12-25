// OfflineLedger — Share a receipt as a picture
import { RefObject } from 'react';
import { findNodeHandle, NativeModules, View } from 'react-native';

export async function shareReceiptImage(
  paper: RefObject<View | null>,
  receiptNumber: string,
): Promise<void> {
  const tag = findNodeHandle(paper.current);
  const native = NativeModules.ReceiptShareModule;
  if (tag === null) throw new Error('The receipt is not ready yet. Please try again.');
  if (!native) throw new Error('This version of the app can’t share pictures. Install the latest one.');
  await native.shareView(tag, `RB-Co-${receiptNumber}`, `RB Co. receipt ${receiptNumber}`);
}
