import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../theme/colors';

export function AppCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function AppButton({
  title,
  onPress,
  variant = 'gold',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'gold' | 'navy';
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      style={[
        styles.btn,
        variant === 'navy' ? styles.btnNavy : styles.btnGold,
        disabled && { opacity: 0.6 },
      ]}
    >
      <Text style={[styles.btnText, variant === 'navy' && { color: COLORS.white }]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  subtitle,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.emptyBox}>
      <Ionicons name={icon} size={32} color={COLORS.gold} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    </View>
  );
}

export function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View style={[styles.skeleton, { opacity }]}>
      <View style={styles.skelLineLg} />
      <View style={styles.skelLineSm} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  btn: {
    borderRadius: RADIUS.button,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  btnGold: { backgroundColor: COLORS.gold },
  btnNavy: { backgroundColor: COLORS.navy },
  btnText: { color: COLORS.navy, fontWeight: '700', fontSize: 15 },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginTop: 8 },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },
  skeleton: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skelLineLg: { height: 14, width: '70%', backgroundColor: '#E2E8F0', borderRadius: 7, marginBottom: 8 },
  skelLineSm: { height: 10, width: '45%', backgroundColor: '#F1F5F9', borderRadius: 5 },
});
