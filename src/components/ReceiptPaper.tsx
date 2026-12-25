// OfflineLedger — ReceiptPaper: the receipt itself, in black ink on white paper.
// This exact view is what gets shared as a picture, so everything on it must stand alone.
// It goes to the client: it covers this one payment only, never the total, what is left, or
// whether they are over it.
import React, { forwardRef, useState } from 'react';
import { Image, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Icon } from './ui';
import { darkColors, palette } from '../theme/colors';
import { fontWeight } from '../theme/typography';
import {
  amountInWords,
  formatCurrency,
  formatDate,
  formatTime,
} from '../utils/formatters';

export interface Receipt {
  receiptNumber: string;
  date: Date;
  amount: number;
  clientName: string;
  clientPhone: string;
}

export const ReceiptPaper = forwardRef<View, { receipt: Receipt }>(
  function Paper({ receipt }, ref) {
    const [size, setSize] = useState({ width: 0, height: 0 });
    const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setSize({ width: layout.width, height: layout.height });
    return (
      // The dark margin is part of the shared picture, so the cut edges show
      <View ref={ref} collapsable={false} style={styles.backdrop}>
        <View style={styles.paper} onLayout={measure} testID="receipt-paper">
          {/* First, so everything else is printed on top of it */}
          {size.height > 0 && <DiagonalMark {...size} />}

          <View style={styles.header}>
            {size.height > 0 && <DiagonalMark {...size} />}
            <Image source={require('../assets/logo.png')} style={styles.logo} />
            <View style={styles.headerText}>
              <Text style={styles.number}>{receipt.receiptNumber}</Text>
              <Text style={styles.headerDetail}>
                {formatDate(receipt.date)}
              </Text>
              <Text style={styles.headerDetail}>
                {formatTime(receipt.date)}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Amount paid</Text>
            <View style={styles.amountRow}>
              <Text style={styles.currency}>PKR</Text>
              <Text
                style={styles.amount}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCurrency(receipt.amount)}
              </Text>
            </View>
            <View style={styles.wordsRow}>
              <Text style={styles.words}>{amountInWords(receipt.amount)}</Text>
              <PaidStamp />
            </View>

            <View style={styles.client}>
              <Text style={styles.label}>Paid by</Text>
              <Text style={styles.value}>{receipt.clientName}</Text>
              {!!receipt.clientPhone && (
                <Text style={styles.detail}>{receipt.clientPhone}</Text>
              )}
            </View>
          </View>

          <TearLine />

          <Text style={styles.thanks}>
            Thank you for doing business with RB Co.
          </Text>

          {size.width > 0 && <CutEdge width={size.width} />}
        </View>
      </View>
    );
  },
);

/**
 * The company name as a highlighter stroke, corner to corner, behind the text. The black header
 * would cover it, so the header draws its own piece at the same position.
 */
function DiagonalMark({ width, height }: { width: number; height: number }) {
  // Past both corners, so the stroke's square ends are cut off by the paper's edge
  const length = Math.hypot(width, height) + MARK_THICKNESS * 2;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[
        styles.mark,
        {
          width: length,
          left: (width - length) / 2,
          top: (height - MARK_THICKNESS) / 2,
          transform: [{ rotate: `${-Math.atan2(height, width)}rad` }],
        },
      ]}
    >
      {[0, 1, 2].map(i => (
        <Text key={i} style={styles.markText} allowFontScaling={false}>
          RB Co.
        </Text>
      ))}
    </View>
  );
}

/** Small rubber stamp in green ink, slightly crooked like one pressed by hand. */
function PaidStamp() {
  return (
    <View style={styles.stamp}>
      <Icon name="checkmark-sharp" size={15} color={palette.white} />
      <Text style={styles.stampText} allowFontScaling={false}>
        Paid
      </Text>
    </View>
  );
}

/** Dashes between two half-round notches, where a stub would tear off. */
function TearLine() {
  return (
    <View style={styles.tear}>
      <View style={[styles.notch, styles.notchLeft]} />
      {Array.from({ length: 24 }, (_, i) => (
        <View key={i} style={styles.dash} />
      ))}
      <View style={[styles.notch, styles.notchRight]} />
    </View>
  );
}

/** Zigzag bottom edge, like paper cut from a receipt roll. */
function CutEdge({ width }: { width: number }) {
  const count = Math.round(width / 16);
  const step = width / count;
  const side = step / Math.SQRT2;
  return (
    <>
      {Array.from({ length: count + 1 }, (_, i) => (
        <View
          key={i}
          style={[
            styles.tooth,
            {
              width: side,
              height: side,
              left: i * step - side / 2,
              bottom: 2 - side / 2,
            },
          ]}
        />
      ))}
      <View style={styles.edgeStrip} />
    </>
  );
}

const MARK_THICKNESS = 76;
const NOTCH = 22;
const INSET = 22;

const styles = StyleSheet.create({
  backdrop: {
    marginHorizontal: -12,
    padding: 12,
    backgroundColor: darkColors.surface,
  },
  paper: {
    overflow: 'hidden',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    backgroundColor: palette.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: INSET,
    paddingVertical: 16,
    marginBottom: 20,
    overflow: 'hidden',
    backgroundColor: palette.black,
  },
  logo: { width: 76, height: 76, borderRadius: 38, marginLeft: -8 },
  headerText: { alignItems: 'flex-end' },
  number: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: fontWeight.bold,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  headerDetail: { fontSize: 13, lineHeight: 19, color: palette.gray200 },

  section: { paddingHorizontal: INSET },
  label: { fontSize: 13, lineHeight: 19, color: palette.gray600 },
  value: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: fontWeight.bold,
    color: palette.black,
    fontVariant: ['tabular-nums'],
  },
  detail: { fontSize: 13, lineHeight: 19, color: palette.gray700 },

  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 2,
  },
  currency: {
    fontSize: 20,
    fontWeight: fontWeight.semibold,
    color: palette.black,
  },
  amount: {
    flexShrink: 1,
    fontSize: 54,
    lineHeight: 62,
    letterSpacing: -2,
    fontWeight: fontWeight.bold,
    color: palette.black,
    fontVariant: ['tabular-nums'],
  },
  wordsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  words: { flex: 1, fontSize: 14, lineHeight: 20, color: palette.gray700 },
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 1,
    paddingLeft: 7,
    paddingRight: 10,
    paddingVertical: 3,
    borderRadius: 7,
    backgroundColor: palette.greenInk,
    transform: [{ rotate: '-5deg' }],
  },
  stampText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: fontWeight.bold,
    color: palette.white,
  },
  client: { marginTop: 14 },

  tear: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: NOTCH,
    marginVertical: 14,
    paddingHorizontal: INSET,
  },
  notch: {
    position: 'absolute',
    top: 0,
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
    backgroundColor: darkColors.surface,
  },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
  dash: { width: 7, height: 1.5, backgroundColor: palette.gray400 },

  thanks: {
    marginTop: 2,
    marginBottom: 30,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    color: palette.gray600,
  },

  mark: {
    position: 'absolute',
    height: MARK_THICKNESS,
    paddingHorizontal: MARK_THICKNESS,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(128, 128, 128, 0.16)',
  },
  markText: {
    fontSize: 48,
    lineHeight: 60,
    fontWeight: fontWeight.bold,
    letterSpacing: -1,
    color: 'rgba(128, 128, 128, 0.24)',
  },
  // Covers the hairline of paper left below the teeth by pixel rounding
  edgeStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 3,
    backgroundColor: darkColors.surface,
  },
  tooth: {
    position: 'absolute',
    transform: [{ rotate: '45deg' }],
    backgroundColor: darkColors.surface,
  },
});
