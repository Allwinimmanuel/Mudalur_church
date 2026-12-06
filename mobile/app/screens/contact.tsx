import React from 'react';
import { View, ScrollView, StyleSheet, Linking, Text } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { AppCard, AppButton } from '../../src/components/UI';
import { useChurch } from '../../src/context/ChurchContext';

export default function ContactScreen() {
  const { activeChurch } = useChurch();
  const locationQuery = activeChurch
    ? `${activeChurch.name} ${activeChurch.city} ${activeChurch.state}`
    : 'Church Connect';
  const openMaps = () => {
    Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(locationQuery)}`);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AppCard>
        <Text style={styles.title}>{activeChurch?.name || 'Church Connect'}</Text>
        <Text style={styles.body}>
          {activeChurch
            ? `${activeChurch.city}, ${activeChurch.state}\nChurch ID: ${activeChurch.churchCode}`
            : 'Select or join a church to view its contact details.'}
        </Text>
        {activeChurch && <AppButton title="Open in Google Maps" onPress={openMaps} />}
      </AppCard>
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
