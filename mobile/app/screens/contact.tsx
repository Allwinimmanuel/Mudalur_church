import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Linking } from 'react-native';
import { COLORS } from '../../src/theme/colors';

export default function ContactScreen() {
  const openMaps = () => {
    Linking.openURL('https://maps.google.com/?q=CSI+St+Michael+and+All+Angels+Church+Mudalur+Tamil+Nadu');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>Church Address</Text>
        <Text style={styles.body}>
          C.S.I. St. Michael &amp; All Angels Church{'\n'}
          Mudalur, Sathankulam Taluk{'\n'}
          Thoothukudi District, Tamil Nadu 628702, India
        </Text>
        <TouchableOpacity style={styles.btn} onPress={openMaps}>
          <Text style={styles.btnText}>Open in Google Maps</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.navy, marginBottom: 8 },
  body: { fontSize: 14, color: COLORS.text, lineHeight: 22, marginBottom: 16 },
  btn: { backgroundColor: COLORS.gold, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: COLORS.navy, fontWeight: '700', fontSize: 14 },
});
