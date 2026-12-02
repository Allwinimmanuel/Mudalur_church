import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../src/theme/colors';

export default function AboutScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.badge}>EST. 1797 • TIRUNELVELI DIOCESE</Text>
        <Text style={styles.title}>C.S.I. St. Michael &amp; All Angels Church, Mudalur</Text>
        <Text style={styles.body}>
          Founded in 1797, C.S.I. St. Michael &amp; All Angels Church in Mudalur, Thoothukudi
          District, Tamil Nadu, is one of the historic Christian congregations in South India,
          rooted in faith, worship, fellowship, and community service.
        </Text>
      </View>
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
