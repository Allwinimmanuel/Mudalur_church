import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { AppCard } from '../../src/components/UI';
import { useChurch } from '../../src/context/ChurchContext';

export default function AboutScreen() {
  const { activeChurch } = useChurch();
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AppCard>
        <Text style={styles.badge}>{activeChurch?.churchCode || 'CHURCH CONNECT'}</Text>
        <Text style={styles.title}>{activeChurch?.name || 'Church Connect'}</Text>
        <Text style={styles.body}>
          {activeChurch
            ? `Welcome to ${activeChurch.name} (${activeChurch.churchCode}) in ${activeChurch.city}, ${activeChurch.state}.`
            : 'Church Connect — Multi-Church Member Portal. Join your church using your Church ID or invitation link.'}
        </Text>
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  badge: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  title: { fontSize: 19, fontWeight: '700', color: COLORS.navy, marginTop: 6 },
  body: { fontSize: 14, color: COLORS.text, lineHeight: 22, marginTop: 12 },
});
