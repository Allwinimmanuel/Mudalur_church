import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Image, Alert } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { EmptyState, SkeletonCard } from '../../src/components/UI';

interface Department {
  id: number;
  name: string;
  description?: string | null;
}

interface DepartmentMeta {
  schedule: string;
  leaders: string;
  reports: Array<{ title: string; date: string; summary: string; photoUrl?: string }>;
}

interface Membership {
  id: number;
  departmentId: number;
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

function parseMeta(description?: string | null): DepartmentMeta {
  if (!description) return { schedule: '', leaders: '', reports: [] };
  try {
    const parsed = JSON.parse(description);
    if (parsed && typeof parsed === 'object') {
      return {
        schedule: String(parsed.schedule || ''),
        leaders: String(parsed.leaders || ''),
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      };
    }
  } catch {
    // Plain text fallback
  }
  return { schedule: description, leaders: '', reports: [] };
}

export default function VolunteersScreen() {
  const { activeChurch } = useChurch();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [joinedIds, setJoinedIds] = useState<Set<number>>(new Set());
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    if (!activeChurch?.id) {
      setDepartments([]);
      setJoinedIds(new Set());
      setAssignments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dRes, mRes, aRes] = await Promise.all([
        apiFetch<{ departments: Department[] }>(`/api/volunteers/departments?churchId=${activeChurch.id}`),
        apiFetch<{ memberships: Membership[] }>(`/api/volunteers/my-memberships?churchId=${activeChurch.id}`),
        apiFetch<{ assignments: Assignment[] }>(`/api/volunteers/my-assignments?churchId=${activeChurch.id}`),
      ]);
      setDepartments(dRes.departments || []);
      setJoinedIds(new Set((mRes.memberships || []).map((m) => m.departmentId)));
      setAssignments(aRes.assignments || []);
    } catch {
      setDepartments([]);
      setJoinedIds(new Set());
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleJoin = async (deptId: number, isJoined: boolean) => {
    if (!activeChurch?.id) return;
    setBusyId(deptId);
    try {
      if (isJoined) {
        await apiFetch(`/api/volunteers/leave/${deptId}?churchId=${activeChurch.id}`, { method: 'DELETE' });
        setJoinedIds((prev) => {
          const next = new Set(prev);
          next.delete(deptId);
          return next;
        });
      } else {
        await apiFetch(`/api/volunteers/join?churchId=${activeChurch.id}`, {
          method: 'POST',
          body: JSON.stringify({ departmentId: deptId }),
        });
        setJoinedIds((prev) => new Set(prev).add(deptId));
        Alert.alert('Joined', 'You have joined this ministry group.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to update ministry membership.');
    } finally {
      setBusyId(null);
    }
  };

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
      <Text style={styles.heading}>Ministry Groups / ஊழியங்கள் ({departments.length})</Text>
      {departments.length === 0 ? (
        <EmptyState icon="people-outline" title="No Ministry Groups" subtitle="Ministry groups for your church will appear here." />
      ) : (
        departments.map((d) => {
          const meta = parseMeta(d.description);
          const isJoined = joinedIds.has(d.id);
          return (
            <View key={d.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.title}>{d.name}</Text>
                <TouchableOpacity
                  style={[styles.joinBtn, isJoined ? styles.joinedBtn : styles.notJoinedBtn]}
                  disabled={busyId === d.id}
                  onPress={() => handleToggleJoin(d.id, isJoined)}
                >
                  <Text style={styles.joinBtnText}>
                    {busyId === d.id ? '...' : isJoined ? 'Joined ✓' : 'Join / Volunteer'}
                  </Text>
                </TouchableOpacity>
              </View>
              {meta.schedule ? <Text style={styles.meta}>Schedule: {meta.schedule}</Text> : null}
              {meta.leaders ? <Text style={styles.meta}>Leaders: {meta.leaders}</Text> : null}
              {meta.reports.length > 0 && (
                <View style={styles.reportsBox}>
                  <Text style={styles.reportsHeading}>Past Events ({meta.reports.length})</Text>
                  {meta.reports.slice(0, 2).map((r, idx) => (
                    <View key={idx} style={styles.reportRow}>
                      {r.photoUrl ? <Image source={{ uri: r.photoUrl }} style={styles.reportPhoto} /> : null}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reportTitle}>{r.title} ({r.date})</Text>
                        {r.summary ? <Text style={styles.meta}>{r.summary}</Text> : null}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })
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
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1 },
  meta: { fontSize: 13, color: '#475569' },
  status: { fontSize: 12, fontWeight: '600', color: COLORS.navy },
  joinBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  notJoinedBtn: { backgroundColor: COLORS.navy },
  joinedBtn: { backgroundColor: '#15803d' },
  joinBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  reportsBox: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6 },
  reportsHeading: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  reportRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  reportPhoto: { width: 44, height: 44, borderRadius: 6 },
  reportTitle: { fontSize: 12, fontWeight: '600', color: COLORS.text },
});
