// OfflineLedger — Icon (single icon family for the whole app)
import React from 'react';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { darkColors } from '../../theme/colors';

interface IconProps {
  name: string;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 22, color = darkColors.textPrimary }: IconProps) {
  return <Ionicons name={name} size={size} color={color} />;
}
