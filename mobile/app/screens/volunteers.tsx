import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { EmptyState, SkeletonCard } from '../../src/components/UI';

interface Department {
  id: number;
  name: string;
  description?: string | null;
}

interface Assignment {
  id: number;
  title: string;
  assignmentDate: string;
  startTime?: string | null;
  endTime?: string | null;
  status: string;
  department?: { name: string };
}

export default function VolunteersScreen() {
  const { activeChurch } = useChurch();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setDepartments([]);
    setAssignments([]);
    if (!activeChurch?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      apiFetch<{ departments: Department[] }>(`/api/volunteers/departments?churchId=${activeChurch.id}`),
      apiFetch<{ assignments: Assignment[] }>(`/api/volunteers/my-assignments?churchId=${activeChurch.id}`),
    ])
      .then(([dRes, aRes]) => {
        if (cancelled) return;
        setDepartments(dRes.departments || []);
        setAssignments(aRes.assignments || []);
      })
      .catch(() => {
        if (!cancelled) {
          setDepartments([]);
          setAssignments([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeChurch?.id]);

  if (loading) {
    return (
      <View style={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Volunteer Departments ({departments.length})</Text>
      {departments.length === 0 ? (
        <EmptyState icon="people-outline" title="No Departments" subtitle="Volunteer departments for your church will appear here." />
      ) : (
        departments.map((d) => (
          <View key={d.id} style={styles.card}>
            <Text style={styles.title}>{d.name}</Text>
            {d.description ? <Text style={styles.meta}>{d.description}</Text> : null}
          </View>
        ))
      )}

      <Text style={styles.heading}>My Upcoming Assignments ({assignments.length})</Text>
      {assignments.length === 0 ? (
        <EmptyState icon="calendar-outline" title="No Assignments" subtitle="Your upcoming volunteer assignments will appear here." />
      ) : (
        assignments.map((a) => (
          <View key={a.id} style={styles.card}>
            <Text style={styles.title}>{a.title}</Text>
            <Text style={styles.meta}>
              {a.department?.name || 'Department'} • {new Date(a.assignmentDate).toLocaleDateString()} {a.startTime ? `• ${a.startTime}` : ''}
            </Text>
            <Text style={styles.status}>{a.status}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  heading: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 10, marginTop: 8 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 15, fontWeight: '600', color: COLORS.navy },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  status: { fontSize: 12, fontWeight: '600', color: COLORS.navy, marginTop: 6 },
});
