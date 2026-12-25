// OfflineLedger — How much of a view the keyboard covers, in dp (0 when it is closed).
// Measured on screen, so it is right whether or not Android resizes the window.
import { RefObject, useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';

export function useKeyboardOverlap(ref: RefObject<View | null>): number {
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', e => {
      ref.current?.measureInWindow((_x, y, _w, height) => {
        setOverlap(Math.max(0, y + height - e.endCoordinates.screenY));
      });
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setOverlap(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [ref]);

  return overlap;
}
