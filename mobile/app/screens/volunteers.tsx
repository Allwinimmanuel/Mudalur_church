import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Image, Alert, Modal } from 'react-native';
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
  messages: Array<{ title: string; body: string; sentAt?: string }>;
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
  const [statusMap, setStatusMap] = useState<Map<number, 'PENDING' | 'APPROVED'>>(new Map());
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);

  const loadAll = useCallback(async () => {
    if (!activeChurch?.id) {
      setDepartments([]);
      setStatusMap(new Map());
      setAssignments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dRes, mRes, aRes] = await Promise.all([
        apiFetch<{ departments: Department[] }>(`/api/volunteers/departments?churchId=${activeChurch.id}`),
        apiFetch<{ memberships: Array<Membership & { status?: 'PENDING' | 'APPROVED' }> }>(`/api/volunteers/my-memberships?churchId=${activeChurch.id}`),
        apiFetch<{ assignments: Assignment[] }>(`/api/volunteers/my-assignments?churchId=${activeChurch.id}`),
      ]);
      setDepartments(dRes.departments || []);
      const nextMap = new Map<number, 'PENDING' | 'APPROVED'>();
      for (const m of mRes.memberships || []) {
        nextMap.set(m.departmentId, m.status === 'PENDING' ? 'PENDING' : 'APPROVED');
      }
      setStatusMap(nextMap);
      setAssignments(aRes.assignments || []);
    } catch {
      setDepartments([]);
      setStatusMap(new Map());
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleJoin = async (deptId: number, currentStatus?: 'PENDING' | 'APPROVED') => {
    if (!activeChurch?.id) return;
    if (currentStatus === 'PENDING') {
      Alert.alert('Pending Approval', 'Your join request is waiting for Admin approval.');
      return;
    }
    setBusyId(deptId);
    try {
      if (currentStatus === 'APPROVED') {
        await apiFetch(`/api/volunteers/leave/${deptId}?churchId=${activeChurch.id}`, { method: 'DELETE' });
        setStatusMap((prev) => {
          const next = new Map(prev);
          next.delete(deptId);
          return next;
        });
      } else {
        const res = await apiFetch<{ pending?: boolean; status?: 'PENDING' | 'APPROVED' }>(`/api/volunteers/join?churchId=${activeChurch.id}`, {
          method: 'POST',
          body: JSON.stringify({ departmentId: deptId }),
        });
        const newStatus = res?.pending || res?.status === 'PENDING' ? 'PENDING' : 'APPROVED';
        setStatusMap((prev) => new Map(prev).set(deptId, newStatus));
        Alert.alert(
          newStatus === 'PENDING' ? 'Request Sent' : 'Joined',
          newStatus === 'PENDING'
            ? 'Your join request has been sent for Admin approval.'
            : 'You have joined this ministry group.'
        );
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
          const status = statusMap.get(d.id);
          return (
            <TouchableOpacity
              key={d.id}
              style={styles.card}
              activeOpacity={0.85}
              onPress={() => {
                if (status !== 'APPROVED') {
                  Alert.alert('Approval Required', 'You can view full ministry details once Admin approves your join request.');
                  return;
                }
                setSelectedDept(d);
              }}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.title}>{d.name}</Text>
                <TouchableOpacity
                  style={[
                    styles.joinBtn,
                    status === 'APPROVED'
                      ? styles.joinedBtn
                      : status === 'PENDING'
                        ? { backgroundColor: '#D97706' }
                        : styles.notJoinedBtn,
                  ]}
                  disabled={busyId === d.id}
                  onPress={() => handleToggleJoin(d.id, status)}
                >
                  <Text style={styles.joinBtnText}>
                    {busyId === d.id
                      ? '...'
                      : status === 'APPROVED'
                        ? 'Approved ✓'
                        : status === 'PENDING'
                          ? 'Pending Approval'
                          : 'Join / Volunteer'}
                  </Text>
                </TouchableOpacity>
              </View>
              {meta.schedule ? <Text style={styles.meta}>Schedule: {meta.schedule}</Text> : null}
              {meta.leaders ? <Text style={styles.meta}>Leaders: {meta.leaders}</Text> : null}
              {(meta.messages || []).length > 0 ? (
                <Text style={[styles.meta, { color: '#0369A1', fontWeight: '700' }]}>
                  Messages ({(meta.messages || []).length}) · Tap to view
                </Text>
              ) : null}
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
            </TouchableOpacity>
          );
        })
      )}

      <Modal visible={Boolean(selectedDept)} animationType="slide" transparent onRequestClose={() => setSelectedDept(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, maxHeight: '85%' }}>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.navy }}>{selectedDept?.name}</Text>
              {selectedDept ? (() => {
                const m = parseMeta(selectedDept.description);
                return (
                  <>
                    <Text style={{ fontSize: 13, color: '#334155' }}>Schedule: {m.schedule || 'Weekly schedule TBD'}</Text>
                    <Text style={{ fontSize: 13, color: '#334155' }}>Leaders: {m.leaders || 'Leader TBD'}</Text>
                    {(m.messages || []).length > 0 ? (
                      <>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.navy, marginTop: 6 }}>
                          Group Messages ({m.messages.length})
                        </Text>
                        {m.messages.map((msg: { title: string; body: string; sentAt?: string }, idx: number) => (
                          <View key={idx} style={{ backgroundColor: '#EFF6FF', padding: 10, borderRadius: 10, gap: 2 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.navy }}>{msg.title}</Text>
                            <Text style={{ fontSize: 12, color: '#334155' }}>{msg.body}</Text>
                            {msg.sentAt ? (
                              <Text style={{ fontSize: 11, color: '#64748B' }}>{String(msg.sentAt).slice(0, 10)}</Text>
                            ) : null}
                          </View>
                        ))}
                      </>
                    ) : null}
                    <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.navy, marginTop: 6 }}>
                      Past Event Reports ({m.reports?.length || 0})
                    </Text>
                    {(m.reports || []).length === 0 ? (
                      <Text style={{ fontSize: 12, color: '#64748B' }}>No past event reports yet.</Text>
                    ) : (
                      (m.reports || []).map((r: any, idx: number) => (
                        <View key={idx} style={{ backgroundColor: '#F8FAFC', padding: 10, borderRadius: 10, gap: 4 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.navy }}>{r.title} ({r.date})</Text>
                          {r.summary ? <Text style={{ fontSize: 12, color: '#334155' }}>{r.summary}</Text> : null}
                          {r.photoUrl ? <Image source={{ uri: r.photoUrl }} style={{ width: '100%', height: 150, borderRadius: 8, marginTop: 4 }} resizeMode="contain" /> : null}
                        </View>
                      ))
                    )}
                  </>
                );
              })() : null}
              <TouchableOpacity
                style={{ backgroundColor: COLORS.navy, paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginTop: 8 }}
                onPress={() => setSelectedDept(null)}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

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
