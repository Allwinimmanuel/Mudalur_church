import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../src/theme/colors';

const SLIDES = [
  {
    icon: 'business-outline' as const,
    title: 'Connect With Your Church',
    desc: 'Join your Primary & Secondary churches across India using your Unique Church ID.',
  },
  {
    icon: 'list-outline' as const,
    title: 'Weekly Order of Service',
    desc: 'Follow the published worship programme, hymns, Bible readings, and service timings.',
  },
  {
    icon: 'book-outline' as const,
    title: 'Bible, Songs & Prayer',
    desc: 'Read the Tamil Holy Bible, sing 861 Aaradhanai Geethangal hymns, and submit prayer requests.',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [idx, setIdx] = useState(0);

  const finish = async () => {
    await AsyncStorage.setItem('cc_onboarding_done', '1');
    router.replace('/(tabs)');
  };

  const slide = SLIDES[idx];

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.skipBtn} onPress={finish}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      <View style={styles.center}>
        <View style={styles.iconCircle}>
          <Ionicons name={slide.icon} size={48} color={COLORS.gold} />
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.desc}>{slide.desc}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === idx && styles.dotActive]} />
          ))}
        </View>

        <TouchableOpacity
          style={styles.nextBtn}
          onPress={() => (idx < SLIDES.length - 1 ? setIdx(idx + 1) : finish())}
        >
          <Text style={styles.nextText}>
            {idx < SLIDES.length - 1 ? 'Next' : 'Get Started'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy, padding: 24, justifyContent: 'space-between' },
  skipBtn: { alignSelf: 'flex-end', marginTop: 32, padding: 8 },
  skipText: { color: COLORS.goldLight, fontWeight: '600', fontSize: 14 },
  center: { alignItems: 'center', paddingHorizontal: 12 },
  iconCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: COLORS.navyLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.gold,
    marginBottom: 28,
  },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.white, textAlign: 'center' },
  desc: { fontSize: 15, color: '#CBD5E1', textAlign: 'center', marginTop: 12, lineHeight: 22 },
  footer: { marginBottom: 24 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotActive: { width: 22, backgroundColor: COLORS.gold },
  nextBtn: { backgroundColor: COLORS.gold, borderRadius: RADIUS.button, paddingVertical: 15, alignItems: 'center' },
  nextText: { color: COLORS.navy, fontWeight: '700', fontSize: 16 },
});
