'use client';

import { API_BASE_URL } from '@/lib/apiConfig';
import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users,
  Music,
  Calendar,
  Bell,
  HeartHandshake,
  Download,
  LogOut,
} from 'lucide-react';
import { api } from '@/lib/api';
import { MembersFamiliesPanel } from '@/components/MembersFamiliesPanel';

interface Stats {
  totalMembers: number;
  activeMembers: number;
  totalFamilies: number;
  maleMembers: number;
  femaleMembers: number;
  todayBirthdays: number;
  upcomingFestivals: number;
  totalSongs: number;
  totalAnnouncements: number;
  pendingPrayers: number;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { error?: string } } })?.response?.data?.error || fallback;
}

interface LiveStreamItem { id: string; title: string; date: string; time: string; description: string; youtubeUrl: string; isPublished: boolean; category: string; }
interface LiveConfig { channelName: string; channelUrl: string; channelId: string; videoId: string; isLive: boolean; scheduledText: string; upcomingStreams: LiveStreamItem[]; recordings: LiveStreamItem[]; }
interface AdminEvent { id: number; name?: string; title?: string; description?: string; eventDate?: string; startDate?: string; endDate?: string; time?: string; venue?: string; startTime?: string; endTime?: string; location?: string; category?: string; categoryGroup?: string; responsiblePerson?: string; requiresReg?: boolean; mapUrl?: string; latitude?: number | string; longitude?: number | string; posterUrl?: string; imageUrl?: string; bannerUrl?: string; registrationEnabled?: boolean; capacity?: number | string; isPublished?: boolean; requiresApproval?: boolean; customFieldsSchema?: string; }
interface EventRegistration { id: number; member?: { fullName?: string; memberCode?: string }; guestName?: string; phone?: string; status?: string; attendanceStatus?: string; createdAt?: string; }
interface PrayerPointItem { id: string; title: string; description: string; category: string; startDate: string; expiryDate: string; priority: number; status: string; isPublished: boolean; isArchived?: boolean; }
interface PrayerInboxItem { id: number; requester?: string; requesterName?: string; contactInfo?: string; requestText?: string; status?: string; isPrivate?: boolean; createdAt?: string; }
interface SongCategoryItem { id: number; name: string; }
interface AdminSongItem { id: number; songNumber: string; title: string; language: string; categoryId: string; category?: { name?: string }; lyrics: string; audioUrl: string; pdfUrl: string; copyrightNotice: string; isPublished: boolean; }

export default function AdminDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [stats, setStats] = useState<Stats | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'MEMBERS' | 'BULK IMPORT' | 'PASTORAL VISITS' | 'CELEBRATIONS' | 'EVENTS' | 'SONGS' | 'FESTIVALS' | 'YOUTUBE LIVE' | 'PRAYER POINTS' | 'ANNOUNCEMENTS' | 'GALLERY' | 'ATTENDANCE' | 'DONATIONS' | 'DAILY VERSE'>('OVERVIEW');

  useEffect(() => {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    const tabMap: Record<string, typeof activeTab> = {
      overview: 'OVERVIEW',
      families: 'OVERVIEW',
      members: 'MEMBERS',
      'bulk-import': 'BULK IMPORT',
      visits: 'PASTORAL VISITS',
      pastoral: 'PASTORAL VISITS',
      'pastoral-visits': 'PASTORAL VISITS',
      celebrations: 'CELEBRATIONS',
      events: 'EVENTS',
      songs: 'SONGS',
      festivals: 'FESTIVALS',
      youtube: 'YOUTUBE LIVE',
      prayer: 'PRAYER POINTS',
      announcements: 'ANNOUNCEMENTS',
      gallery: 'GALLERY',
      attendance: 'ATTENDANCE',
      donations: 'DONATIONS',
      'daily-verse': 'DAILY VERSE',
    };
    if (tabParam && tabMap[tabParam]) {
      setActiveTab(tabMap[tabParam]);
    }
  }, [searchParams]);
  const [liveConfig, setLiveConfig] = useState<LiveConfig>({
    channelName: '',
    channelUrl: '',
    channelId: '',
    videoId: '',
    isLive: false,
    scheduledText: '',
    upcomingStreams: [],
    recordings: [],
  });
  const [liveMsg, setLiveMsg] = useState('');
  const [liveErr, setLiveErr] = useState('');
  const [liveLoading, setLiveLoading] = useState(false);

  useEffect(() => {
    if (!liveMsg && !liveErr) return;
    const t = setTimeout(() => {
      setLiveMsg('');
      setLiveErr('');
    }, 4000);
    return () => clearTimeout(t);
  }, [liveMsg, liveErr]);
  const [streamForm, setStreamForm] = useState({ id: '', title: '', date: '', time: '', description: '', youtubeUrl: '', isPublished: true });
  const [recForm, setRecForm] = useState({ id: '', title: '', date: '', description: '', youtubeUrl: '', category: 'WORSHIP_SERVICE', isPublished: true });
  const [bulkOccasion, setBulkOccasion] = useState('Christmas Day');
  const [customOccasion, setCustomOccasion] = useState('');
  const [bulkPosterUrl, setBulkPosterUrl] = useState('');
  const [bulkLang, setBulkLang] = useState<'EN' | 'TA'>('EN');
  const [bulkMessage, setBulkMessage] = useState('');
  const [bulkResult, setBulkResult] = useState('');
  const [previewRecipients, setPreviewRecipients] = useState<Array<{ id: number; memberCode: string; fullName: string; maskedEmail: string }>>([]);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<number[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AdminEvent | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');
  const [regEventId, setRegEventId] = useState<string>('');
  const [regList, setRegList] = useState<EventRegistration[]>([]);
  const [regSearch, setRegSearch] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regMsg, setRegMsg] = useState('');
  const [prayerPoints, setPrayerPoints] = useState<PrayerPointItem[]>([]);
  const [ppForm, setPpForm] = useState({ id: '', title: '', description: '', category: 'Church', startDate: '', expiryDate: '', priority: 1, status: 'ACTIVE', isPublished: true });
  const [ppMsg, setPpMsg] = useState('');
  const [prayerInbox, setPrayerInbox] = useState<PrayerInboxItem[]>([]);
  const [inboxSearch, setInboxSearch] = useState('');
  const [inboxFilter, setInboxFilter] = useState('ALL');
  const [inboxMsg, setInboxMsg] = useState('');
  const [adminSongs, setAdminSongs] = useState<AdminSongItem[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<Array<{ id: number; title: string; content: string; category?: string }>>([]);
  const [songCategories, setSongCategories] = useState<SongCategoryItem[]>([]);
  const [songForm, setSongForm] = useState({ id: 0, songNumber: '', title: '', language: 'Tamil', categoryId: '', lyrics: '', audioUrl: '', pdfUrl: '', copyrightNotice: '', isPublished: true });
  const [newSongCat, setNewSongCat] = useState('');
  const [songMsg, setSongMsg] = useState('');
  const [celebrations, setCelebrations] = useState<{
    todaysBirthdays: { id: number; fullName: string; age?: number; locality?: string }[];
    upcoming30Birthdays: { id: number; fullName: string; age?: number; daysUntil: number }[];
    upcoming30Anniversaries: { id: number; fullName: string; spouseName?: string; daysUntil: number }[];
  } | null>(null);
  const [pendingUpdates, setPendingUpdates] = useState<{ id: number; memberCode: string; fullName: string; pendingDob?: string; birthdayApprovalStatus: string; pendingAnniversary?: string; anniversaryApprovalStatus: string }[]>([]);
  const [greetingLogs, setGreetingLogs] = useState<{ id: number; occasionType: string; occasionYear: number; status: string; channel: string; member: { fullName: string } }[]>([]);
  const [adminEvents, setAdminEvents] = useState<{ id: number; name: string; categoryGroup?: string; category: string; startDate: string; venue?: string; isPublished: boolean; status: string; requiresReg?: boolean }[]>([]);
  const [newEvent, setNewEvent] = useState({ name: '', categoryGroup: 'Worship Services', startDate: '', time: '', venue: 'Main Sanctuary', mapUrl: '', responsiblePerson: '', description: '', isPublished: true });
  const [adminFestivals, setAdminFestivals] = useState<{ id: number; name: string; startDate: string; categoryGroup?: string; isPublished: boolean; isCalculated?: boolean }[]>([]);
  const [festYear, setFestYear] = useState<number>(2026);
  const [festCatFilter, setFestCatFilter] = useState('All');
  const [festStatusFilter, setFestStatusFilter] = useState('All');
  const [festMsg, setFestMsg] = useState('');

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (liveMsg) timers.push(setTimeout(() => setLiveMsg(''), 10000));
    if (bulkMessage) timers.push(setTimeout(() => setBulkMessage(''), 10000));
    if (editSuccess) timers.push(setTimeout(() => setEditSuccess(''), 10000));
    if (regMsg) timers.push(setTimeout(() => setRegMsg(''), 10000));
    if (ppMsg) timers.push(setTimeout(() => setPpMsg(''), 10000));
    if (inboxMsg) timers.push(setTimeout(() => setInboxMsg(''), 10000));
    if (songMsg) timers.push(setTimeout(() => setSongMsg(''), 10000));
    if (festMsg) timers.push(setTimeout(() => setFestMsg(''), 10000));
    return () => timers.forEach(clearTimeout);
  }, [liveMsg, bulkMessage, editSuccess, regMsg, ppMsg, inboxMsg, songMsg, festMsg]);
  const [festLoading, setFestLoading] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    totalRows: number;
    validRows: Record<string, unknown>[];
    duplicateRows: { rowNumber: number; identifier: string; message: string }[];
    invalidRows: { rowNumber: number; identifier: string; message: string }[];
  } | null>(null);
  const [importResult, setImportResult] = useState<string>('');
  const [importHistory, setImportHistory] = useState<{ id: number; fileName: string; uploadedBy: string; totalRows: number; importedCount: number; duplicateCount: number; invalidCount: number; failedCount: number; createdAt: string }[]>([]);

  useEffect(() => {
    if (!importResult) return;
    const t = setTimeout(() => setImportResult(''), 4000);
    return () => clearTimeout(t);
  }, [importResult]);

  useEffect(() => {
    if (activeTab !== 'SONGS') return;
    Promise.all([api.get('/songs/admin/all'), api.get('/songs/categories')])
      .then(([sRes, cRes]) => {
        setAdminSongs(sRes.data);
        setSongCategories(cRes.data);
      })
      .catch(() => { });
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'PRAYER POINTS') return;
    api.get('/prayer-points/admin').then((r) => setPrayerPoints(r.data)).catch(() => { });
    api.get('/prayer-requests').then((r) => setPrayerInbox(r.data)).catch(() => { });
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'EVENTS') return;
    api.get('/events/admin/all').then((r) => setAdminEvents(r.data)).catch(() => {
      setRegMsg('Failed to load events.');
    });
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'CELEBRATIONS') return;
    Promise.all([
      api.get('/pastoral/celebrations'),
      api.get('/pastoral/pending-updates'),
      api.get('/pastoral/greetings/history'),
    ])
      .then(([cRes, pRes, gRes]) => {
        setCelebrations(cRes.data);
        setPendingUpdates(pRes.data);
        setGreetingLogs(gRes.data);
      })
      .catch(() => { });
  }, [activeTab]);
  const [visits, setVisits] = useState<{ id: number; assignedTo: string; visitDate: string; purpose: string; status: string }[]>([]);
  const [visitTargetType, setVisitTargetType] = useState<'member' | 'family'>('member');
  const [newVisit, setNewVisit] = useState({ memberId: '', familyId: '', assignedTo: 'Parish Pastor', visitDate: '', purpose: '', notes: '' });
  const [visitMembers, setVisitMembers] = useState<Array<{ id: number; fullName: string }>>([]);
  const [visitFamilies, setVisitFamilies] = useState<Array<{ id: number; familyName: string }>>([]);
  const [visitMemberSearch, setVisitMemberSearch] = useState('');

  const [galleryItems, setGalleryItems] = useState<Array<{ id: number; title: string; category: string; imageUrl: string; description?: string; albumYear?: number }>>([]);
  const [newGallery, setNewGallery] = useState({ title: '', category: 'Worship', imageUrl: '', description: '' });
  const [attendanceRecords, setAttendanceRecords] = useState<Array<{ id: number; serviceDate: string; serviceType: string; present: boolean; member?: { fullName?: string } }>>([]);
  const [newAttendance, setNewAttendance] = useState({ memberId: '', serviceDate: '', serviceType: 'Sunday Service', present: true });
  const [donationsList, setDonationsList] = useState<Array<{ id: number; receiptNumber: string; donorName: string; amount: number; purpose: string; paymentMethod: string; donationDate: string }>>([]);
  const [newDonation, setNewDonation] = useState({ donorName: '', amount: '', purpose: 'Tithe / Offering', paymentMethod: 'UPI', donationDate: '' });

  const [dailyVerseData, setDailyVerseData] = useState<{
    today?: { verseDate: string; reference: string; verseText: string };
    scheduledTime?: string;
    notificationPreview?: { title: string; body: string };
    stats?: { total: number; delivered: number; failed: number; pending: number };
    history?: Array<{ id: number; verseDate: string; reference: string; verseText: string }>;
  } | null>(null);

  useEffect(() => {
    if (activeTab === 'DAILY VERSE') {
      api.get('/daily-verse/admin').then((res) => setDailyVerseData(res.data)).catch(() => {});
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'GALLERY') {
      api.get('/gallery').then((res) => {
        setGalleryItems(Array.isArray(res.data) ? res.data : res.data?.items || []);
      }).catch(() => { });
    } else if (activeTab === 'ATTENDANCE') {
      api.get('/attendance').then((res) => {
        setAttendanceRecords(Array.isArray(res.data) ? res.data : res.data?.records || []);
      }).catch(() => { });
      if (visitMembers.length === 0) {
        api.get('/members?limit=200').then((res) => {
          setVisitMembers(Array.isArray(res.data) ? res.data : res.data?.members || []);
        }).catch(() => { });
      }
    } else if (activeTab === 'DONATIONS') {
      api.get('/donations').then((res) => {
        setDonationsList(Array.isArray(res.data) ? res.data : res.data?.donations || []);
      }).catch(() => { });
    }
  }, [activeTab, visitMembers.length]);

  useEffect(() => {
    if (activeTab === 'ANNOUNCEMENTS') {
      api.get('/announcements', { params: { churchCode: JSON.parse(localStorage.getItem('csim_user') || '{}')?.churchCode } }).then((res) => {
        setAdminAnnouncements(Array.isArray(res.data) ? res.data : res.data?.announcements || []);
      }).catch(() => { });
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'PASTORAL VISITS') {
      if (visitMembers.length === 0) {
        api.get('/members?limit=200').then((res) => {
          const list = Array.isArray(res.data) ? res.data : res.data?.members || [];
          setVisitMembers(list);
        }).catch(() => { });
      }
      if (visitFamilies.length === 0) {
        api.get('/members/families/all').then((res) => {
          const list = Array.isArray(res.data) ? res.data : res.data?.families || [];
          setVisitFamilies(list);
        }).catch(() => { });
      }
    }
  }, [activeTab, visitMembers.length, visitFamilies.length]);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', category: 'General' });
  const [newFestival, setNewFestival] = useState({ name: '', startDate: '', venue: 'Main Sanctuary' });

  useEffect(() => {
    const token = localStorage.getItem('csim_token');
    if (!token) {
      router.push('/login');
      return;
    }
    let cancelled = false;
    const loadStats = (attempt = 0) => {
      api.get('/dashboard/stats')
        .then((r) => {
          if (!cancelled) setStats(r.data);
        })
        .catch((err) => {
          const status = err?.response?.status;
          if (status === 401 || status === 403) {
            router.push('/login');
          } else if (!cancelled && attempt < 2) {
            setTimeout(() => loadStats(attempt + 1), 2000);
          }
        });
    };
    loadStats();
    api.get('/announcements', { params: { churchCode: JSON.parse(localStorage.getItem('csim_user') || '{}')?.churchCode } }).then((r) => setAdminAnnouncements(Array.isArray(r.data) ? r.data : r.data?.announcements || [])).catch(() => { });
    return () => { cancelled = true; };
  }, [router, activeTab]);

  useEffect(() => {
    if (activeTab === 'EVENTS') {
      api.get('/events/admin/all').then((res) => setAdminEvents(Array.isArray(res.data) ? res.data : [])).catch(() => { });
    } else if (activeTab === 'FESTIVALS') {
      api.get('/festivals/admin/all').then((res) => setAdminFestivals(Array.isArray(res.data) ? res.data : [])).catch(() => { });
    }
  }, [activeTab]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/announcements', newAnnouncement);
    setNewAnnouncement({ title: '', content: '', category: 'General' });
    alert('Announcement published!');
  };

  const handleCreateFestival = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/festivals', newFestival);
    setNewFestival({ name: '', startDate: '', venue: 'Main Sanctuary' });
    api.get('/festivals/admin/all').then((res) => setAdminFestivals(Array.isArray(res.data) ? res.data : [])).catch(() => { });
    api.get('/dashboard/stats').then((r) => setStats(r.data)).catch(() => { });
    alert('Festival saved!');
  };

  const handleLogout = () => {
    localStorage.removeItem('csim_token');
    localStorage.removeItem('csim_user');
    router.push('/login');
  };

  return (
    <div className="bg-[#F8F5EE] min-h-[85vh] py-8 px-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#0B1F3A] text-white p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">
              Church Connect — Common Admin Portal
            </p>
            <h1 className="text-2xl font-serif font-bold">Church Administration Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.get('/members/export/excel', { responseType: 'blob' });
                  const url = window.URL.createObjectURL(new Blob([res.data]));
                  const link = document.createElement('a');
                  link.href = url;
                  link.setAttribute('download', 'mudalur-church-members.xlsx');
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  window.URL.revokeObjectURL(url);
                } catch {
                  alert('Failed to export members. Please try again.');
                }
              }}
              className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#e5c252] transition-colors"
            >
              <Download className="w-4 h-4" /> Export Members Excel
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg text-sm"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['OVERVIEW', 'MEMBERS', 'BULK IMPORT', 'PASTORAL VISITS', 'CELEBRATIONS', 'EVENTS', 'SONGS', 'FESTIVALS', 'YOUTUBE LIVE', 'PRAYER POINTS', 'ANNOUNCEMENTS', 'GALLERY', 'ATTENDANCE', 'DONATIONS', 'DAILY VERSE'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                const routeMap: Record<string, string> = {
                  ANNOUNCEMENTS: '/admin/announcements',
                  DONATIONS: '/admin/finance',
                  'YOUTUBE LIVE': '/admin/youtube',
                  MEMBERS: '/admin/members',
                  EVENTS: '/admin/events',
                };
                if (routeMap[tab]) router.push(routeMap[tab]);
                else setActiveTab(tab);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold tracking-wider uppercase ${activeTab === tab
                ? 'bg-[#0B1F3A] text-[#D4AF37]'
                : 'bg-white text-[#0B1F3A] border border-[#D4AF37]/30'
                }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'OVERVIEW' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Members', value: stats?.totalMembers ?? 0, icon: Users, tab: 'MEMBERS' as const },
              { label: 'Active Members', value: stats?.activeMembers ?? 0, icon: Users, tab: 'MEMBERS' as const },
              { label: 'Total Songs', value: stats?.totalSongs ?? 0, icon: Music, tab: 'SONGS' as const },
              { label: 'Upcoming Festivals', value: stats?.upcomingFestivals ?? 0, icon: Calendar, tab: 'FESTIVALS' as const },
              { label: 'Pending Prayers', value: stats?.pendingPrayers ?? 0, icon: HeartHandshake, tab: 'PRAYER POINTS' as const },
              { label: 'Announcements', value: stats?.totalAnnouncements ?? 0, icon: Bell, tab: 'ANNOUNCEMENTS' as const },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => setActiveTab(card.tab)}
                className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 text-left hover:border-[#B8860B] hover:shadow-sm transition cursor-pointer"
              >
                <card.icon className="w-5 h-5 text-[#B8860B] mb-2" />
                <div className="text-2xl font-bold text-[#0B1F3A]">{card.value}</div>
                <div className="text-xs text-[#0B1F3A]/70">{card.label}</div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'MEMBERS' && (
          <MembersFamiliesPanel onSwitchAdminTab={(t) => setActiveTab(t)} />
        )}

        {activeTab === 'BULK IMPORT' && (
          <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-5 text-[#0B1F3A]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg">Bulk Member Import (Excel / CSV)</h2>
                <p className="text-xs text-[#0B1F3A]/70">Download the official template, upload your file to preview valid/duplicate/invalid rows, then confirm.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/members/import/template', { responseType: 'blob' });
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'mudalur-members-import-template.xlsx');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                  }}
                  className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> Excel Template
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/members/import/template-csv', { responseType: 'blob' });
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'mudalur-members-import-template.csv');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                  }}
                  className="inline-flex items-center gap-2 bg-white border border-[#D4AF37]/50 text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> CSV Template
                </button>
              </div>
            </div>

            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setImportResult('');
                const form = new FormData();
                form.append('file', file);
                const res = await api.post('/members/import/preview', form, {
                  headers: { 'Content-Type': 'multipart/form-data' },
                });
                setImportPreview(res.data);
              }}
              className="block w-full text-sm text-[#0B1F3A] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white file:font-semibold"
            />

            {importPreview && (
              <div className="space-y-3 border-t pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-[#F8F5EE]"><div className="font-bold text-lg">{importPreview.totalRows}</div><div className="text-xs">Total Rows</div></div>
                  <div className="p-3 rounded-lg bg-green-50 text-green-800"><div className="font-bold text-lg">{importPreview.validRows.length}</div><div className="text-xs">Valid</div></div>
                  <div className="p-3 rounded-lg bg-amber-50 text-amber-800"><div className="font-bold text-lg">{importPreview.duplicateRows.length}</div><div className="text-xs">Duplicates</div></div>
                  <div className="p-3 rounded-lg bg-red-50 text-red-800"><div className="font-bold text-lg">{importPreview.invalidRows.length}</div><div className="text-xs">Invalid</div></div>
                </div>
                {importPreview.validRows.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/members/import/confirm', importPreview);
                      setImportResult(`Imported ${res.data.importedCount} members successfully.`);
                      setImportPreview(null);
                    }}
                    className="bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold"
                  >
                    Confirm &amp; Import {importPreview.validRows.length} Valid Members
                  </button>
                )}
              </div>
            )}
            {importResult && (
              <div className="p-3 rounded-lg bg-green-50 text-green-800 text-sm font-medium flex items-center justify-between">
                <span>{importResult}</span>
                <button type="button" onClick={() => setImportResult('')} className="text-xs font-bold px-2 hover:underline">×</button>
              </div>
            )}

            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-base">Import History</h3>
                <button type="button" onClick={async () => { const r = await api.get('/members/import/history'); setImportHistory(r.data); }} className="text-xs font-semibold underline">
                  Load Import History
                </button>
              </div>
              {importHistory.length > 0 && (
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">File</th><th className="py-2">Admin</th><th className="py-2">Total</th><th className="py-2">Imported</th><th className="py-2">Duplicates</th><th className="py-2">Invalid</th></tr></thead>
                  <tbody>
                    {importHistory.map((h) => (
                      <tr key={h.id} className="border-b last:border-0">
                        <td className="py-2 font-medium">{h.fileName}</td>
                        <td className="py-2">{h.uploadedBy}</td>
                        <td className="py-2">{h.totalRows}</td>
                        <td className="py-2 text-green-700 font-semibold">{h.importedCount}</td>
                        <td className="py-2 text-amber-700">{h.duplicateCount}</td>
                        <td className="py-2 text-red-700">{h.invalidCount + h.failedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'PASTORAL VISITS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/pastoral/visits', {
                  ...newVisit,
                  memberId: visitTargetType === 'member' && newVisit.memberId ? Number(newVisit.memberId) : undefined,
                  familyId: visitTargetType === 'family' && newVisit.familyId ? Number(newVisit.familyId) : undefined,
                });
                setNewVisit({ memberId: '', familyId: '', assignedTo: 'Parish Pastor', visitDate: '', purpose: '', notes: '' });
                const res = await api.get('/pastoral/visits');
                setVisits(res.data);
              }}
              className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg">Plan Pastoral Visit</h2>
                <button
                  type="button"
                  onClick={() =>
                    setNewVisit((prev) => ({
                      ...prev,
                      assignedTo: 'Parish Pastor',
                      visitDate: new Date().toISOString().slice(0, 10),
                      purpose: 'Birthday & Family Prayer Visit',
                      notes: 'Pastoral home visit scheduled by our church.',
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-semibold border border-[#D4AF37] rounded text-[#0B1F3A] bg-[#F8F5EE]"
                >
                  Load Template
                </button>
              </div>
              <div className="inline-flex w-full rounded-lg border border-slate-200 p-0.5 bg-[#F8F5EE] text-xs">
                <button
                  type="button"
                  onClick={() => setVisitTargetType('member')}
                  className={`flex-1 py-1.5 rounded-md font-semibold ${visitTargetType === 'member' ? 'bg-[#0B1F3A] text-white' : 'text-[#0B1F3A]'}`}
                >
                  Individual Member
                </button>
                <button
                  type="button"
                  onClick={() => setVisitTargetType('family')}
                  className={`flex-1 py-1.5 rounded-md font-semibold ${visitTargetType === 'family' ? 'bg-[#0B1F3A] text-white' : 'text-[#0B1F3A]'}`}
                >
                  Family
                </button>
              </div>
              <input
                placeholder={visitTargetType === 'family' ? 'Search family by name...' : 'Search member by name...'}
                value={visitMemberSearch}
                onChange={(e) => setVisitMemberSearch(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
              {visitTargetType === 'family' ? (
                <select
                  value={newVisit.familyId}
                  onChange={(e) => setNewVisit({ ...newVisit, familyId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
                >
                  <option value="">Select Family (notifies family members)</option>
                  {visitFamilies
                    .filter((f) => !visitMemberSearch.trim() || f.familyName.toLowerCase().includes(visitMemberSearch.trim().toLowerCase()))
                    .map((f) => (
                      <option key={f.id} value={f.id}>{f.familyName}</option>
                    ))}
                </select>
              ) : (
                <select
                  value={newVisit.memberId}
                  onChange={(e) => setNewVisit({ ...newVisit, memberId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
                >
                  <option value="">Select Member (notifies mobile app)</option>
                  {visitMembers
                    .filter((m) => !visitMemberSearch.trim() || m.fullName.toLowerCase().includes(visitMemberSearch.trim().toLowerCase()))
                    .map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                </select>
              )}
              <input required placeholder="Assigned Pastor / Elder" value={newVisit.assignedTo} onChange={(e) => setNewVisit({ ...newVisit, assignedTo: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input required type="date" value={newVisit.visitDate} onChange={(e) => setNewVisit({ ...newVisit, visitDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input required placeholder="Visit Purpose (e.g., Birthday Prayer)" value={newVisit.purpose} onChange={(e) => setNewVisit({ ...newVisit, purpose: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <textarea rows={2} placeholder="Notes" value={newVisit.notes} onChange={(e) => setNewVisit({ ...newVisit, notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Schedule Visit</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif font-bold text-lg">Pastoral Home Visits</h2>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/pastoral/visits');
                    setVisits(res.data);
                  }}
                  className="text-xs font-semibold text-[#0B1F3A] underline"
                >
                  Refresh Visits
                </button>
              </div>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                    <th className="py-2">Date</th>
                    <th className="py-2">Assigned To</th>
                    <th className="py-2">Purpose</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id} className="border-b last:border-0">
                      <td className="py-2.5 text-xs">{String(v.visitDate).split('T')[0]}</td>
                      <td className="py-2.5 font-medium">{v.assignedTo}</td>
                      <td className="py-2.5">{v.purpose}</td>
                      <td className="py-2.5 text-xs font-semibold">{v.status}</td>
                      <td className="py-2.5">
                        {v.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/pastoral/visits/${v.id}`, { status: 'COMPLETED' });
                              const res = await api.get('/pastoral/visits');
                              setVisits(res.data);
                            }}
                            className="text-xs bg-green-700 text-white px-2.5 py-1 rounded"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'CELEBRATIONS' && (
          <div className="space-y-6 text-[#0B1F3A]">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-[#D4AF37]/30">
              <div>
                <h2 className="font-serif font-bold text-lg">Birthdays, Anniversaries &amp; Greetings</h2>
                <p className="text-xs text-[#0B1F3A]/70">Manage upcoming celebrations, pending member date approvals, and Brevo/in-app greetings.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const [cRes, pRes, gRes] = await Promise.all([
                    api.get('/pastoral/celebrations'),
                    api.get('/pastoral/pending-updates'),
                    api.get('/pastoral/greetings/history'),
                  ]);
                  setCelebrations(cRes.data);
                  setPendingUpdates(pRes.data);
                  setGreetingLogs(gRes.data);
                }}
                className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-xs font-semibold"
              >
                Load / Refresh Celebrations
              </button>
            </div>

            {celebrations && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
                  <h3 className="font-serif font-bold text-base">Upcoming Birthdays (30 Days)</h3>
                  {celebrations.upcoming30Birthdays.length === 0 ? (
                    <p className="text-xs text-[#0B1F3A]/60">No birthdays in the next 30 days.</p>
                  ) : (
                    celebrations.upcoming30Birthdays.map((b) => (
                      <div key={b.id} className="flex items-center justify-between border-b pb-2 text-sm">
                        <div>
                          <div className="font-medium">{b.fullName}</div>
                          <div className="text-xs text-[#0B1F3A]/60">{b.daysUntil === 0 ? 'Today!' : `In ${b.daysUntil} days`}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post('/pastoral/greetings/send', {
                              memberId: b.id,
                              occasionType: 'BIRTHDAY',
                              language: 'EN',
                              message: `Happy Birthday ${b.fullName}! May God bless you abundantly.`,
                            });
                            const gRes = await api.get('/pastoral/greetings/history');
                            setGreetingLogs(gRes.data);
                          }}
                          className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-2.5 py-1 rounded font-semibold"
                        >
                          Send Wish
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
                  <h3 className="font-serif font-bold text-base">Upcoming Anniversaries (30 Days)</h3>
                  {celebrations.upcoming30Anniversaries.length === 0 ? (
                    <p className="text-xs text-[#0B1F3A]/60">No anniversaries in the next 30 days.</p>
                  ) : (
                    celebrations.upcoming30Anniversaries.map((a) => (
                      <div key={a.id} className="flex items-center justify-between border-b pb-2 text-sm">
                        <div>
                          <div className="font-medium">{a.fullName}{a.spouseName ? ` & ${a.spouseName}` : ''}</div>
                          <div className="text-xs text-[#0B1F3A]/60">{a.daysUntil === 0 ? 'Today!' : `In ${a.daysUntil} days`}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post('/pastoral/greetings/send', {
                              memberId: a.id,
                              occasionType: 'ANNIVERSARY',
                              language: 'EN',
                              message: `Happy Wedding Anniversary ${a.fullName}! Wishing you God's continued blessings.`,
                            });
                            const gRes = await api.get('/pastoral/greetings/history');
                            setGreetingLogs(gRes.data);
                          }}
                          className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-2.5 py-1 rounded font-semibold"
                        >
                          Send Wish
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h3 className="font-serif font-bold text-base">Pending Member Date Approvals</h3>
              {pendingUpdates.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No pending birthday or anniversary updates.</p>
              ) : (
                pendingUpdates.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 text-xs">
                    <div>
                      <span className="font-mono text-[#B8860B] font-bold mr-2">{p.memberCode}</span>
                      <span className="font-semibold">{p.fullName}</span>
                    </div>
                    {p.birthdayApprovalStatus === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <span>DOB: {String(p.pendingDob).split('T')[0]}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'BIRTHDAY', action: 'APPROVE' });
                            const [r, c] = await Promise.all([api.get('/pastoral/pending-updates'), api.get('/pastoral/celebrations')]);
                            setPendingUpdates(r.data);
                            setCelebrations(c.data);
                          }}
                          className="bg-green-700 text-white px-2 py-0.5 rounded"
                        >
                          Approve DOB
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'BIRTHDAY', action: 'REJECT' });
                            const r = await api.get('/pastoral/pending-updates');
                            setPendingUpdates(r.data);
                          }}
                          className="bg-red-600 text-white px-2 py-0.5 rounded"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {p.anniversaryApprovalStatus === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <span>Anniv: {String(p.pendingAnniversary).split('T')[0]}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'ANNIVERSARY', action: 'APPROVE' });
                            const [r, c] = await Promise.all([api.get('/pastoral/pending-updates'), api.get('/pastoral/celebrations')]);
                            setPendingUpdates(r.data);
                            setCelebrations(c.data);
                          }}
                          className="bg-green-700 text-white px-2 py-0.5 rounded"
                        >
                          Approve Anniv
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'ANNIVERSARY', action: 'REJECT' });
                            const r = await api.get('/pastoral/pending-updates');
                            setPendingUpdates(r.data);
                          }}
                          className="bg-red-600 text-white px-2 py-0.5 rounded"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {greetingLogs.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
                <h3 className="font-serif font-bold text-base mb-3">Notification History</h3>
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">Member</th><th className="py-2">Occasion</th><th className="py-2">Year</th><th className="py-2">Channel</th><th className="py-2">Status</th></tr></thead>
                  <tbody>
                    {greetingLogs.map((g) => (
                      <tr key={g.id} className="border-b last:border-0">
                        <td className="py-2 font-medium">{g.member.fullName}</td>
                        <td className="py-2">{g.occasionType}</td>
                        <td className="py-2">{g.occasionYear}</td>
                        <td className="py-2">{g.channel}</td>
                        <td className="py-2 font-semibold">{g.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h3 className="font-serif font-bold text-base">Church Greetings &amp; Special Occasions</h3>
              {bulkResult && <div className="p-2.5 rounded bg-green-50 text-green-800 text-xs">{bulkResult}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={bulkOccasion} onChange={(e) => setBulkOccasion(e.target.value)} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
                  <option value="Christmas Eve">Christmas Eve</option>
                  <option value="Christmas Day">Christmas Day</option>
                  <option value="New Year">New Year</option>
                  <option value="Palm Sunday">Palm Sunday</option>
                  <option value="Maundy Thursday">Maundy Thursday</option>
                  <option value="Good Friday">Good Friday</option>
                  <option value="Easter">Easter</option>
                  <option value="Pentecost">Pentecost</option>
                  <option value="Harvest Thanksgiving">Harvest Thanksgiving</option>
                  <option value="Church Anniversary">Church Anniversary</option>
                  <option value="Custom">Custom Occasion</option>
                </select>
                <select value={bulkLang} onChange={(e) => setBulkLang(e.target.value as 'EN' | 'TA')} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
                  <option value="EN">English</option>
                  <option value="TA">Tamil</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const occ = bulkOccasion === 'Custom' ? (customOccasion.trim() || 'Special Occasion') : bulkOccasion;
                    setBulkMessage(
                      bulkLang === 'TA'
                        ? `இனிய ${occ} நல்வாழ்த்துக்கள்! கர்த்தருடைய கிருபையும் சமாதானமும் உங்களோடும் உங்கள் குடும்பத்தாரோடும் இருப்பதாக.`
                        : `Warm ${occ} greetings from ${(() => { try { return JSON.parse(localStorage.getItem('csim_user') || '{}')?.churchName || 'our church'; } catch { return 'our church'; } })()}! May God's grace and peace be with you and your family.`
                    );
                  }}
                  className="border border-[#D4AF37] text-[#0B1F3A] px-3 py-2 rounded-lg text-xs font-semibold bg-[#F8F5EE]"
                >
                  Load Template
                </button>
              </div>
              {bulkOccasion === 'Custom' && (
                <input
                  value={customOccasion}
                  onChange={(e) => setCustomOccasion(e.target.value)}
                  placeholder="Enter custom church occasion..."
                  className="w-full px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                />
              )}
              <input
                value={bulkPosterUrl}
                onChange={(e) => setBulkPosterUrl(e.target.value)}
                placeholder="Optional Greeting Poster Image URL (https://...)"
                className="w-full px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
              />
              <textarea rows={3} placeholder="Enter church greeting message..." value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} className="w-full p-3 border rounded-lg text-xs bg-white text-[#0B1F3A]" />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setPreviewLoading(true);
                    try {
                      const res = await api.get('/pastoral/greetings/bulk/preview', { params: { occasion: bulkOccasion } });
                      const list = res.data.recipients || [];
                      setPreviewRecipients(list);
                      setSelectedRecipientIds(list.map((r: { id: number }) => r.id));
                      setPreviewLoaded(true);
                    } finally {
                      setPreviewLoading(false);
                    }
                  }}
                  className="border border-[#0B1F3A] text-[#0B1F3A] px-3 py-2 rounded-lg text-xs font-semibold"
                >
                  {previewLoading ? 'Loading Preview...' : 'Preview Eligible Recipients'}
                </button>
                {previewLoaded && (
                  <span className="text-xs font-medium text-[#0B1F3A]/80">
                    {selectedRecipientIds.length === 0
                      ? 'No recipients selected'
                      : selectedRecipientIds.length === previewRecipients.length
                        ? `All eligible recipients selected (${previewRecipients.length})`
                        : `Selected recipients: ${selectedRecipientIds.length} of ${previewRecipients.length}`}
                  </span>
                )}
              </div>
              {previewLoaded && (
                <div className="border rounded-lg p-3 bg-[#F8F5EE]/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1F3A]">
                      Eligible Recipients ({previewRecipients.length})
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedRecipientIds(previewRecipients.map((r) => r.id))}
                        className="underline text-[#0B1F3A]"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRecipientIds([])}
                        className="underline text-[#0B1F3A]"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>
                  {previewRecipients.length === 0 ? (
                    <p className="text-xs text-[#0B1F3A]/70">No eligible recipients for this occasion.</p>
                  ) : (
                    <div className="max-h-44 overflow-y-auto divide-y bg-white rounded border">
                      {previewRecipients.map((r) => (
                        <label key={r.id} className="flex items-center gap-2 px-3 py-1.5 text-xs text-[#0B1F3A] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedRecipientIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedRecipientIds((prev) =>
                                e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)
                              )
                            }
                          />
                          <span className="font-mono text-[11px] text-[#0B1F3A]/70">{r.memberCode}</span>
                          <span className="font-medium">{r.fullName}</span>
                          <span className="ml-auto text-[#0B1F3A]/60">{r.maskedEmail}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                disabled={!bulkMessage.trim() || !previewLoaded || selectedRecipientIds.length === 0}
                onClick={async () => {
                  if (!bulkMessage.trim() || selectedRecipientIds.length === 0) return;
                  if (!confirm(`Send ${bulkOccasion} greeting to ${selectedRecipientIds.length} selected recipient(s)?`)) return;
                  const res = await api.post('/pastoral/greetings/bulk', {
                    occasion: bulkOccasion === 'Custom' ? customOccasion.trim() : bulkOccasion,
                    language: bulkLang,
                    message: bulkMessage,
                    posterUrl: bulkPosterUrl.trim() || undefined,
                    confirm: true,
                    recipientMemberIds: selectedRecipientIds,
                  });
                  setBulkResult(`Sent: ${res.data.sentCount}, Failed: ${res.data.failedCount}, Skipped: ${res.data.skippedCount ?? 0}`);
                  setBulkMessage('');
                }}
                className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
              >
                Send Bulk Greeting
              </button>
            </div>
          </div>
        )}

        {activeTab === 'YOUTUBE LIVE' && (
          <div className="space-y-6 text-[#0B1F3A]">
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif font-bold text-lg">YouTube Live &amp; Channel Settings</h2>
              </div>
              {liveMsg && <div className="p-2.5 rounded bg-green-50 text-green-800 text-xs">{liveMsg}</div>}
              {liveErr && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{liveErr}</div>}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <input placeholder="Channel Name" value={liveConfig.channelName || ''} onChange={(e) => setLiveConfig({ ...liveConfig, channelName: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
                <input placeholder="Official Channel URL" value={liveConfig.channelUrl || ''} onChange={(e) => setLiveConfig({ ...liveConfig, channelUrl: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
                <input placeholder="Channel ID" value={liveConfig.channelId || ''} onChange={(e) => setLiveConfig({ ...liveConfig, channelId: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <input placeholder="Current Live Video URL or 11-char ID" value={liveConfig.videoId || ''} onChange={(e) => setLiveConfig({ ...liveConfig, videoId: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
                <input placeholder="Scheduled Service Info" value={liveConfig.scheduledText || ''} onChange={(e) => setLiveConfig({ ...liveConfig, scheduledText: e.target.value })} className="px-3 py-2 border rounded-lg bg-white" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={Boolean(liveConfig.isLive)} onChange={(e) => setLiveConfig({ ...liveConfig, isLive: e.target.checked })} />
                  Mark Stream as LIVE NOW
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    setLiveErr('');
                    setLiveMsg('');
                    try {
                      const r = await api.put('/live-config', liveConfig);
                      setLiveConfig(r.data);
                      setLiveMsg('YouTube Live settings saved.');
                    } catch (err: unknown) {
                      setLiveErr(getApiErrorMessage(err, 'Failed to save YouTube Live settings.'));
                    }
                  }}
                  className="bg-[#0B1F3A] text-white px-5 py-2 rounded-lg text-xs font-semibold"
                >
                  Save Live Settings
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 text-xs">
                <h3 className="font-serif font-bold text-base">Upcoming Livestreams</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLiveErr('');
                    setLiveMsg('');
                    try {
                      if (streamForm.id) {
                        await api.put(`/live-config/streams/${streamForm.id}`, streamForm);
                        setLiveMsg('Upcoming stream updated.');
                      } else {
                        await api.post('/live-config/streams', streamForm);
                        setLiveMsg('Upcoming stream added.');
                      }
                      setStreamForm({ id: '', title: '', date: '', time: '', description: '', youtubeUrl: '', isPublished: true });
                      const r = await api.get('/live-config/admin');
                      setLiveConfig(r.data);
                    } catch (err: unknown) {
                      setLiveErr(getApiErrorMessage(err, 'Failed to save stream.'));
                    }
                  }}
                  className="space-y-2"
                >
                  <input required placeholder="Stream Title *" value={streamForm.title} onChange={(e) => setStreamForm({ ...streamForm, title: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="date" value={streamForm.date} onChange={(e) => setStreamForm({ ...streamForm, date: e.target.value })} className="px-3 py-2 border rounded bg-white" />
                    <input placeholder="Time (e.g., 10:30 AM)" value={streamForm.time} onChange={(e) => setStreamForm({ ...streamForm, time: e.target.value })} className="px-3 py-2 border rounded bg-white" />
                  </div>
                  <input required placeholder="YouTube URL *" value={streamForm.youtubeUrl} onChange={(e) => setStreamForm({ ...streamForm, youtubeUrl: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <input placeholder="Description" value={streamForm.description} onChange={(e) => setStreamForm({ ...streamForm, description: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={streamForm.isPublished} onChange={(e) => setStreamForm({ ...streamForm, isPublished: e.target.checked })} />
                      Published
                    </label>
                    <div className="flex gap-2">
                      {streamForm.id && (
                        <button type="button" onClick={() => setStreamForm({ id: '', title: '', date: '', time: '', description: '', youtubeUrl: '', isPublished: true })} className="px-3 py-1.5 border rounded">Cancel</button>
                      )}
                      <button type="submit" className="bg-[#0B1F3A] text-white px-4 py-1.5 rounded font-semibold">
                        {streamForm.id ? 'Update Stream' : 'Add Stream'}
                      </button>
                    </div>
                  </div>
                </form>
                <div className="divide-y pt-2">
                  {(liveConfig.upcomingStreams || []).map((s: LiveStreamItem) => (
                    <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{s.title}</div>
                        <div className="text-[#0B1F3A]/60">{s.date} {s.time} • {s.isPublished ? 'Published' : 'Draft'}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setStreamForm({ ...s })} className="px-2 py-1 border rounded">Edit</button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.put(`/live-config/streams/${s.id}`, { isPublished: !s.isPublished });
                            const r = await api.get('/live-config/admin');
                            setLiveConfig(r.data);
                            setLiveMsg(s.isPublished ? 'Upcoming stream unpublished.' : 'Upcoming stream published.');
                          }}
                          className="px-2 py-1 bg-[#0B1F3A] text-white rounded"
                        >
                          {s.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete stream "${s.title}"?`)) return;
                            await api.delete(`/live-config/streams/${s.id}`);
                            const r = await api.get('/live-config/admin');
                            setLiveConfig(r.data);
                            setLiveMsg('Upcoming stream deleted.');
                          }}
                          className="px-2 py-1 bg-red-600 text-white rounded"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 text-xs">
                <h3 className="font-serif font-bold text-base">Previous Recordings</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLiveErr('');
                    setLiveMsg('');
                    try {
                      if (recForm.id) {
                        await api.put(`/live-config/recordings/${recForm.id}`, recForm);
                        setLiveMsg('Recording updated.');
                      } else {
                        await api.post('/live-config/recordings', recForm);
                        setLiveMsg('Recording added.');
                      }
                      setRecForm({ id: '', title: '', date: '', description: '', youtubeUrl: '', category: 'WORSHIP_SERVICE', isPublished: true });
                      const r = await api.get('/live-config/admin');
                      setLiveConfig(r.data);
                    } catch (err: unknown) {
                      setLiveErr(getApiErrorMessage(err, 'Failed to save recording.'));
                    }
                  }}
                  className="space-y-2"
                >
                  <input required placeholder="Recording Title *" value={recForm.title} onChange={(e) => setRecForm({ ...recForm, title: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="date" value={recForm.date} onChange={(e) => setRecForm({ ...recForm, date: e.target.value })} className="px-3 py-2 border rounded bg-white" />
                    <select value={recForm.category} onChange={(e) => setRecForm({ ...recForm, category: e.target.value })} className="px-3 py-2 border rounded bg-white">
                      <option value="WORSHIP_SERVICE">Worship Services</option>
                      <option value="YOUTH_MEETING">Youth Meetings</option>
                      <option value="SPECIAL_PROGRAMME">Special Programmes</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <input required placeholder="YouTube URL *" value={recForm.youtubeUrl} onChange={(e) => setRecForm({ ...recForm, youtubeUrl: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <input placeholder="Description" value={recForm.description} onChange={(e) => setRecForm({ ...recForm, description: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={recForm.isPublished} onChange={(e) => setRecForm({ ...recForm, isPublished: e.target.checked })} />
                      Published
                    </label>
                    <div className="flex gap-2">
                      {recForm.id && (
                        <button type="button" onClick={() => setRecForm({ id: '', title: '', date: '', description: '', youtubeUrl: '', category: 'WORSHIP_SERVICE', isPublished: true })} className="px-3 py-1.5 border rounded">Cancel</button>
                      )}
                      <button type="submit" className="bg-[#0B1F3A] text-white px-4 py-1.5 rounded font-semibold">
                        {recForm.id ? 'Update Recording' : 'Add Recording'}
                      </button>
                    </div>
                  </div>
                </form>
                <div className="divide-y pt-2">
                  {(liveConfig.recordings || []).map((rec: LiveStreamItem) => (
                    <div key={rec.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{rec.title}</div>
                        <div className="text-[#0B1F3A]/60">{rec.date} • {rec.category} • {rec.isPublished ? 'Published' : 'Draft'}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setRecForm({ ...rec })} className="px-2 py-1 border rounded">Edit</button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.put(`/live-config/recordings/${rec.id}`, { isPublished: !rec.isPublished });
                            const r = await api.get('/live-config/admin');
                            setLiveConfig(r.data);
                            setLiveMsg(rec.isPublished ? 'Recording unpublished.' : 'Recording published.');
                          }}
                          className="px-2 py-1 bg-[#0B1F3A] text-white rounded"
                        >
                          {rec.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete recording "${rec.title}"?`)) return;
                            await api.delete(`/live-config/recordings/${rec.id}`);
                            const r = await api.get('/live-config/admin');
                            setLiveConfig(r.data);
                            setLiveMsg('Recording deleted.');
                          }}
                          className="px-2 py-1 bg-red-600 text-white rounded"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'EVENTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/events', newEvent);
                setNewEvent({ name: '', categoryGroup: 'Worship Services', startDate: '', time: '', venue: 'Main Sanctuary', mapUrl: '', responsiblePerson: '', description: '', isPublished: true });
                const res = await api.get('/events/admin/all');
                setAdminEvents(res.data);
              }}
              className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3"
            >
              <h2 className="font-serif font-bold text-lg">Create Church Event</h2>
              <input required placeholder="Event Title" value={newEvent.name} onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <select value={newEvent.categoryGroup} onChange={(e) => setNewEvent({ ...newEvent, categoryGroup: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]">
                <option value="Worship Services">Worship Services</option>
                <option value="Prayer Meetings">Prayer Meetings</option>
                <option value="Youth Ministry">Youth Ministry</option>
                <option value="Women's Ministry">Women&apos;s Ministry</option>
                <option value="Men's Ministry">Men&apos;s Ministry</option>
                <option value="Children's Ministry">Children&apos;s Ministry</option>
                <option value="Choir and Music">Choir and Music</option>
                <option value="Mission and Outreach">Mission and Outreach</option>
                <option value="Special Church Events">Special Church Events</option>
              </select>
              <input required type="date" value={newEvent.startDate} onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Time (e.g., 10:30 AM)" value={newEvent.time} onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Venue" value={newEvent.venue} onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Google Maps Link (optional)" value={newEvent.mapUrl} onChange={(e) => setNewEvent({ ...newEvent, mapUrl: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Coordinator Name" value={newEvent.responsiblePerson} onChange={(e) => setNewEvent({ ...newEvent, responsiblePerson: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <textarea rows={2} placeholder="Description" value={newEvent.description} onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={newEvent.isPublished} onChange={(e) => setNewEvent({ ...newEvent, isPublished: e.target.checked })} />
                Publish immediately to public website
              </label>
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Save Event</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-serif font-bold text-lg">Church Events</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/events/generate-annual-programme', { year: festYear });
                      alert(`Annual 10-Day Programme (${res.data.year}): ${res.data.createdCount} drafts created, ${res.data.skippedCount} skipped.`);
                      const evRes = await api.get('/events/admin/all');
                      setAdminEvents(evRes.data);
                    }}
                    className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded font-semibold"
                  >
                    Generate 23 Sep–2 Oct ({festYear})
                  </button>
                  <button type="button" onClick={async () => { const res = await api.get('/events/admin/all'); setAdminEvents(res.data); }} className="text-xs font-semibold underline">
                    Load / Refresh Events
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#D4AF37]/30 text-xs uppercase text-[#0B1F3A]/60">
                      <th className="py-2.5 pr-4 min-w-[220px]">Title</th>
                      <th className="py-2.5 px-3 min-w-[150px]">Category</th>
                      <th className="py-2.5 px-3 min-w-[110px]">Date</th>
                      <th className="py-2.5 px-3 min-w-[95px]">Visibility</th>
                      <th className="py-2.5 pl-3 min-w-[155px]">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4AF37]/20">
                    {adminEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#F8F5EE]/50">
                        <td className="py-3 pr-4 font-medium break-words align-top">{ev.name}</td>
                        <td className="py-3 px-3 text-xs align-top">{ev.categoryGroup || ev.category}</td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap align-top">{String(ev.startDate).split('T')[0]}</td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap align-top">{ev.isPublished ? 'Published' : 'Draft'}</td>
                        <td className="py-3 pl-3 whitespace-nowrap align-top">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const raw = ev as AdminEvent;
                                setEditError('');
                                setEditSuccess('');
                                setEditingEvent({
                                  ...raw,
                                  startDate: raw.startDate ? String(raw.startDate).split('T')[0] : '',
                                  endDate: raw.endDate ? String(raw.endDate).split('T')[0] : '',
                                  description: raw.description || '',
                                  time: raw.time || '',
                                  venue: raw.venue || '',
                                  category: raw.category || raw.categoryGroup || 'Special Church Events',
                                  categoryGroup: raw.categoryGroup || raw.category || 'Special Church Events',
                                  responsiblePerson: raw.responsiblePerson || '',
                                  requiresReg: Boolean(raw.requiresReg),
                                  mapUrl: raw.mapUrl || '',
                                  latitude: raw.latitude ?? '',
                                  longitude: raw.longitude ?? '',
                                  posterUrl: raw.posterUrl || '',
                                  imageUrl: raw.imageUrl || '',
                                });
                              }}
                              className="text-xs border border-[#0B1F3A] text-[#0B1F3A] px-2.5 py-1 rounded"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/events/${ev.id}/publish`, { isPublished: !ev.isPublished });
                                const res = await api.get('/events/admin/all');
                                setAdminEvents(res.data);
                              }}
                              className="text-xs bg-[#0B1F3A] text-white px-2.5 py-1 rounded"
                            >
                              {ev.isPublished ? 'Unpublish' : 'Publish'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="lg:col-span-3 bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif font-bold text-lg">Event Registrations &amp; Attendance</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={regEventId}
                    onChange={async (e) => {
                      const val = e.target.value;
                      setRegEventId(val);
                      setRegMsg('');
                      if (!val) { setRegList([]); return; }
                      setRegLoading(true);
                      try {
                        const res = await api.get(`/events/${val}/registrations`);
                        setRegList(res.data.registrations || []);
                      } catch {
                        setRegMsg('Failed to load registrations.');
                      } finally {
                        setRegLoading(false);
                      }
                    }}
                    className="px-3 py-1.5 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                  >
                    <option value="">Select registration-enabled event...</option>
                    {adminEvents.filter((ev) => ev.requiresReg).map((ev) => (
                      <option key={ev.id} value={ev.id}>{ev.name}</option>
                    ))}
                  </select>
                  <input
                    value={regSearch}
                    onChange={(e) => setRegSearch(e.target.value)}
                    placeholder="Search name or phone..."
                    className="px-3 py-1.5 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                  />
                  {regEventId && (
                    <button
                      type="button"
                      onClick={async () => {
                        const token = localStorage.getItem('csim_token');
                        const base = API_BASE_URL;
                        const resp = await fetch(`${base}/events/${regEventId}/registrations/export`, {
                          headers: token ? { Authorization: `Bearer ${token}` } : {},
                        });
                        if (!resp.ok) { setRegMsg('Export failed.'); return; }
                        const blob = await resp.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `event-${regEventId}-registrations.xlsx`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded-lg text-xs font-semibold"
                    >
                      Export Excel
                    </button>
                  )}
                </div>
              </div>
              {regMsg && <div className="p-2 rounded bg-blue-50 text-blue-800 text-xs">{regMsg}</div>}
              {regEventId && !regLoading && (
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="px-2.5 py-1 rounded bg-[#F8F5EE] font-semibold">Total: {regList.length}</span>
                  <span className="px-2.5 py-1 rounded bg-green-50 text-green-800 font-semibold">
                    Present: {regList.filter((r) => r.attendanceStatus === 'PRESENT').length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-red-50 text-red-700 font-semibold">
                    Absent: {regList.filter((r) => r.attendanceStatus === 'ABSENT').length}
                  </span>
                </div>
              )}
              {regLoading ? (
                <p className="text-xs text-[#0B1F3A]/60">Loading registrations...</p>
              ) : !regEventId ? (
                <p className="text-xs text-[#0B1F3A]/60">Select an event with registration enabled to view registrants and mark attendance.</p>
              ) : regList.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No registrations found for this event.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b text-[#0B1F3A]/60 uppercase">
                        <th className="py-2 pr-3">Registrant</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3">Registered</th>
                        <th className="py-2 px-3">Attendance</th>
                        <th className="py-2 pl-3">Mark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {regList
                        .filter((r) => {
                          const q = regSearch.trim().toLowerCase();
                          if (!q) return true;
                          const name = (r.member?.fullName || r.guestName || '').toLowerCase();
                          return name.includes(q) || String(r.phone || '').includes(q);
                        })
                        .map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 pr-3 font-medium">{r.member?.fullName || r.guestName || 'Guest'}</td>
                            <td className="py-2 px-3">{r.member ? `Member (${r.member.memberCode})` : 'Guest'}</td>
                            <td className="py-2 px-3">{r.phone}</td>
                            <td className="py-2 px-3">{String(r.createdAt).split('T')[0]}</td>
                            <td className="py-2 px-3 font-semibold">{r.attendanceStatus}</td>
                            <td className="py-2 pl-3 flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await api.patch(`/events/${regEventId}/registrations/${r.id}/attendance`, { attendanceStatus: 'PRESENT' });
                                  setRegList((prev) => prev.map((x) => (x.id === r.id ? { ...x, attendanceStatus: res.data.attendanceStatus } : x)));
                                  setRegMsg('Attendance updated to PRESENT.');
                                }}
                                className="px-2 py-1 rounded bg-green-600 text-white"
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await api.patch(`/events/${regEventId}/registrations/${r.id}/attendance`, { attendanceStatus: 'ABSENT' });
                                  setRegList((prev) => prev.map((x) => (x.id === r.id ? { ...x, attendanceStatus: res.data.attendanceStatus } : x)));
                                  setRegMsg('Attendance updated to ABSENT.');
                                }}
                                className="px-2 py-1 rounded bg-red-600 text-white"
                              >
                                Absent
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {editingEvent && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setEditError('');
                    setEditSuccess('');
                    if (!String(editingEvent.name || '').trim() || !editingEvent.startDate) {
                      setEditError('Event name and start date are required.');
                      return;
                    }
                    if (editingEvent.endDate && editingEvent.endDate < editingEvent.startDate) {
                      setEditError('End date cannot be earlier than start date.');
                      return;
                    }
                    setEditSaving(true);
                    try {
                      await api.put(`/events/${editingEvent.id}`, {
                        name: String(editingEvent.name).trim(),
                        description: editingEvent.description || undefined,
                        startDate: editingEvent.startDate,
                        endDate: editingEvent.endDate || null,
                        time: editingEvent.time || undefined,
                        venue: editingEvent.venue || undefined,
                        category: editingEvent.category || undefined,
                        categoryGroup: editingEvent.categoryGroup || undefined,
                        responsiblePerson: editingEvent.responsiblePerson || undefined,
                        requiresReg: Boolean(editingEvent.requiresReg),
                        mapUrl: editingEvent.mapUrl || undefined,
                        latitude: editingEvent.latitude !== '' ? Number(editingEvent.latitude) : undefined,
                        longitude: editingEvent.longitude !== '' ? Number(editingEvent.longitude) : undefined,
                        posterUrl: editingEvent.posterUrl || undefined,
                        imageUrl: editingEvent.imageUrl || undefined,
                      });
                      const res = await api.get('/events/admin/all');
                      setAdminEvents(res.data);
                      setEditSuccess('Event updated.');
                      setEditingEvent(null);
                    } catch (err: unknown) {
                      setEditError(getApiErrorMessage(err, 'Failed to update event.'));
                    } finally {
                      setEditSaving(false);
                    }
                  }}
                  className="bg-white rounded-xl border border-[#D4AF37]/40 p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-3 text-xs text-[#0B1F3A]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-bold text-base">Edit Event</h3>
                    <button type="button" onClick={() => setEditingEvent(null)} className="text-xs underline">Close</button>
                  </div>
                  {editError && <div className="p-2 rounded bg-red-50 text-red-700">{editError}</div>}
                  {editSuccess && <div className="p-2 rounded bg-green-50 text-green-700">{editSuccess}</div>}
                  <input value={editingEvent.name} onChange={(e) => setEditingEvent({ ...editingEvent, name: e.target.value })} placeholder="Event Name *" className="w-full px-3 py-2 border rounded bg-white" required />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="date" value={editingEvent.startDate} onChange={(e) => setEditingEvent({ ...editingEvent, startDate: e.target.value })} className="px-3 py-2 border rounded bg-white" required />
                    <input type="date" value={editingEvent.endDate} onChange={(e) => setEditingEvent({ ...editingEvent, endDate: e.target.value })} className="px-3 py-2 border rounded bg-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={editingEvent.time} onChange={(e) => setEditingEvent({ ...editingEvent, time: e.target.value })} placeholder="Time" className="px-3 py-2 border rounded bg-white" />
                    <input value={editingEvent.venue} onChange={(e) => setEditingEvent({ ...editingEvent, venue: e.target.value })} placeholder="Venue" className="px-3 py-2 border rounded bg-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={editingEvent.category} onChange={(e) => setEditingEvent({ ...editingEvent, category: e.target.value })} placeholder="Category" className="px-3 py-2 border rounded bg-white" />
                    <input value={editingEvent.categoryGroup} onChange={(e) => setEditingEvent({ ...editingEvent, categoryGroup: e.target.value })} placeholder="Category Group" className="px-3 py-2 border rounded bg-white" />
                  </div>
                  <input value={editingEvent.responsiblePerson} onChange={(e) => setEditingEvent({ ...editingEvent, responsiblePerson: e.target.value })} placeholder="Responsible Person" className="w-full px-3 py-2 border rounded bg-white" />
                  <input value={editingEvent.mapUrl} onChange={(e) => setEditingEvent({ ...editingEvent, mapUrl: e.target.value })} placeholder="Google Maps URL" className="w-full px-3 py-2 border rounded bg-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={editingEvent.latitude} onChange={(e) => setEditingEvent({ ...editingEvent, latitude: e.target.value })} placeholder="Latitude" className="px-3 py-2 border rounded bg-white" />
                    <input value={editingEvent.longitude} onChange={(e) => setEditingEvent({ ...editingEvent, longitude: e.target.value })} placeholder="Longitude" className="px-3 py-2 border rounded bg-white" />
                  </div>
                  <input value={editingEvent.posterUrl} onChange={(e) => setEditingEvent({ ...editingEvent, posterUrl: e.target.value })} placeholder="Poster URL" className="w-full px-3 py-2 border rounded bg-white" />
                  <input value={editingEvent.imageUrl} onChange={(e) => setEditingEvent({ ...editingEvent, imageUrl: e.target.value })} placeholder="Image URL" className="w-full px-3 py-2 border rounded bg-white" />
                  <textarea rows={3} value={editingEvent.description} onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })} placeholder="Description" className="w-full px-3 py-2 border rounded bg-white" />
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={Boolean(editingEvent.requiresReg)} onChange={(e) => setEditingEvent({ ...editingEvent, requiresReg: e.target.checked })} />
                    Requires Registration
                  </label>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={() => setEditingEvent(null)} className="px-3 py-2 border rounded">Cancel</button>
                    <button type="submit" disabled={editSaving} className="bg-[#0B1F3A] text-white px-4 py-2 rounded font-semibold disabled:opacity-50">
                      {editSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {activeTab === 'FESTIVALS' && (
          <div className="space-y-6 text-[#0B1F3A]">
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg">Yearly Liturgical Festival Drafts</h2>
                <p className="text-xs text-[#0B1F3A]/70">Generated drafts remain unpublished until you review and publish them.</p>
              </div>
              <div className="flex items-center gap-3">
                <select value={festYear} onChange={(e) => setFestYear(Number(e.target.value))} className="px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]">
                  {[2025, 2026, 2027, 2028, 2029].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={festLoading}
                  onClick={async () => {
                    setFestLoading(true);
                    setFestMsg('');
                    try {
                      const res = await api.post('/festivals/generate-drafts', { year: festYear });
                      setFestMsg(`Year ${res.data.year}: ${res.data.createdCount} drafts created, ${res.data.skippedCount} existing skipped.`);
                      const list = await api.get('/festivals/admin/all');
                      setAdminFestivals(list.data);
                    } catch {
                      setFestMsg('Failed to generate drafts.');
                    } finally {
                      setFestLoading(false);
                    }
                  }}
                  className="bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {festLoading ? 'Generating...' : 'Generate Yearly Liturgical Drafts'}
                </button>
              </div>
            </div>

            {festMsg && <div className="p-3 rounded-lg bg-[#F8F5EE] border border-[#D4AF37]/40 text-sm font-medium">{festMsg}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleCreateFestival} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif font-bold text-lg">Add Festival / Community Event</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setNewFestival({
                        name: 'Church Thanksgiving & Harvest Festival',
                        startDate: new Date().toISOString().slice(0, 10),
                        venue: 'Main Church Sanctuary',
                      })
                    }
                    className="px-2.5 py-1 text-xs font-semibold border border-[#D4AF37] rounded text-[#0B1F3A] bg-[#F8F5EE]"
                  >
                    Load Template
                  </button>
                </div>
                <input required placeholder="Festival Name" value={newFestival.name} onChange={(e) => setNewFestival({ ...newFestival, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
                <input required type="date" value={newFestival.startDate} onChange={(e) => setNewFestival({ ...newFestival, startDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
                <button type="submit" className="w-full bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold">Save Festival</button>
              </form>

              <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif font-bold text-lg">Festival Calendar Records</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={festCatFilter} onChange={(e) => setFestCatFilter(e.target.value)} className="px-2.5 py-1.5 border rounded text-xs bg-white text-[#0B1F3A]">
                      <option value="All">All Categories</option>
                      <option value="Liturgical">Liturgical</option>
                      <option value="Annual Church">Annual Church</option>
                      <option value="Community">Community</option>
                    </select>
                    <select value={festStatusFilter} onChange={(e) => setFestStatusFilter(e.target.value)} className="px-2.5 py-1.5 border rounded text-xs bg-white text-[#0B1F3A]">
                      <option value="All">All Status</option>
                      <option value="Published">Published</option>
                      <option value="Draft">Draft</option>
                    </select>
                    <button type="button" onClick={async () => { const res = await api.get('/festivals/admin/all'); setAdminFestivals(res.data); }} className="text-xs font-semibold underline">
                      Load / Refresh
                    </button>
                  </div>
                </div>
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                      <th className="py-2">Date</th>
                      <th className="py-2">Name</th>
                      <th className="py-2">Category</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminFestivals
                      .filter((f) => festCatFilter === 'All' || (f.categoryGroup || 'Annual Church') === festCatFilter)
                      .filter((f) => festStatusFilter === 'All' || (festStatusFilter === 'Published' ? f.isPublished : !f.isPublished))
                      .map((f) => (
                        <tr key={f.id} className="border-b last:border-0">
                          <td className="py-2.5 text-xs">{String(f.startDate).split('T')[0]}</td>
                          <td className="py-2.5 font-medium">{f.name}</td>
                          <td className="py-2.5 text-xs">{f.categoryGroup || 'Annual Church'}</td>
                          <td className="py-2.5 text-xs font-semibold">{f.isPublished ? 'Published' : 'Draft'}</td>
                          <td className="py-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.patch(`/festivals/${f.id}/publish`, { isPublished: !f.isPublished });
                                  const res = await api.get('/festivals/admin/all');
                                  setAdminFestivals(Array.isArray(res.data) ? res.data : []);
                                  api.get('/dashboard/stats').then((r) => setStats(r.data)).catch(() => { });
                                } catch (err: unknown) {
                                  const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to update festival status.';
                                  alert(msg);
                                }
                              }}
                              className="text-xs bg-[#0B1F3A] text-white px-2 py-1 rounded"
                            >
                              {f.isPublished ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Delete "${f.name}"?`)) return;
                                try {
                                  await api.delete(`/festivals/${f.id}`);
                                  const res = await api.get('/festivals/admin/all');
                                  setAdminFestivals(Array.isArray(res.data) ? res.data : []);
                                  api.get('/dashboard/stats').then((r) => setStats(r.data)).catch(() => { });
                                } catch (err: unknown) {
                                  const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to delete festival.';
                                  alert(msg);
                                }
                              }}
                              className="text-xs bg-red-600 text-white px-2 py-1 rounded"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="lg:col-span-3 bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif font-bold text-lg">Event Registrations &amp; Attendance</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={regEventId}
                    onChange={async (e) => {
                      const val = e.target.value;
                      setRegEventId(val);
                      setRegMsg('');
                      if (!val) { setRegList([]); return; }
                      setRegLoading(true);
                      try {
                        const res = await api.get(`/events/${val}/registrations`);
                        setRegList(res.data.registrations || []);
                      } catch {
                        setRegMsg('Failed to load registrations.');
                      } finally {
                        setRegLoading(false);
                      }
                    }}
                    className="px-3 py-1.5 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                  >
                    <option value="">Select registration-enabled event...</option>
                    {adminEvents.filter((ev) => ev.requiresReg).map((ev) => (
                      <option key={ev.id} value={ev.id}>{ev.name}</option>
                    ))}
                  </select>
                  <input
                    value={regSearch}
                    onChange={(e) => setRegSearch(e.target.value)}
                    placeholder="Search name or phone..."
                    className="px-3 py-1.5 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                  />
                  {regEventId && (
                    <button
                      type="button"
                      onClick={async () => {
                        const token = localStorage.getItem('csim_token');
                        const base = API_BASE_URL;
                        const resp = await fetch(`${base}/events/${regEventId}/registrations/export`, {
                          headers: token ? { Authorization: `Bearer ${token}` } : {},
                        });
                        if (!resp.ok) { setRegMsg('Export failed.'); return; }
                        const blob = await resp.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `event-${regEventId}-registrations.xlsx`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded-lg text-xs font-semibold"
                    >
                      Export Excel
                    </button>
                  )}
                </div>
              </div>
              {regMsg && <div className="p-2 rounded bg-blue-50 text-blue-800 text-xs">{regMsg}</div>}
              {regEventId && !regLoading && (
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="px-2.5 py-1 rounded bg-[#F8F5EE] font-semibold">Total: {regList.length}</span>
                  <span className="px-2.5 py-1 rounded bg-green-50 text-green-800 font-semibold">
                    Present: {regList.filter((r) => r.attendanceStatus === 'PRESENT').length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-red-50 text-red-700 font-semibold">
                    Absent: {regList.filter((r) => r.attendanceStatus === 'ABSENT').length}
                  </span>
                </div>
              )}
              {regLoading ? (
                <p className="text-xs text-[#0B1F3A]/60">Loading registrations...</p>
              ) : !regEventId ? (
                <p className="text-xs text-[#0B1F3A]/60">Select an event with registration enabled to view registrants and mark attendance.</p>
              ) : regList.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No registrations found for this event.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b text-[#0B1F3A]/60 uppercase">
                        <th className="py-2 pr-3">Registrant</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3">Registered</th>
                        <th className="py-2 px-3">Attendance</th>
                        <th className="py-2 pl-3">Mark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {regList
                        .filter((r) => {
                          const q = regSearch.trim().toLowerCase();
                          if (!q) return true;
                          const name = (r.member?.fullName || r.guestName || '').toLowerCase();
                          return name.includes(q) || String(r.phone || '').includes(q);
                        })
                        .map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 pr-3 font-medium">{r.member?.fullName || r.guestName || 'Guest'}</td>
                            <td className="py-2 px-3">{r.member ? `Member (${r.member.memberCode})` : 'Guest'}</td>
                            <td className="py-2 px-3">{r.phone}</td>
                            <td className="py-2 px-3">{String(r.createdAt).split('T')[0]}</td>
                            <td className="py-2 px-3 font-semibold">{r.attendanceStatus}</td>
                            <td className="py-2 pl-3 flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await api.patch(`/events/${regEventId}/registrations/${r.id}/attendance`, { attendanceStatus: 'PRESENT' });
                                  setRegList((prev) => prev.map((x) => (x.id === r.id ? { ...x, attendanceStatus: res.data.attendanceStatus } : x)));
                                  setRegMsg('Attendance updated to PRESENT.');
                                }}
                                className="px-2 py-1 rounded bg-green-600 text-white"
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await api.patch(`/events/${regEventId}/registrations/${r.id}/attendance`, { attendanceStatus: 'ABSENT' });
                                  setRegList((prev) => prev.map((x) => (x.id === r.id ? { ...x, attendanceStatus: res.data.attendanceStatus } : x)));
                                  setRegMsg('Attendance updated to ABSENT.');
                                }}
                                className="px-2 py-1 rounded bg-red-600 text-white"
                              >
                                Absent
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'PRAYER POINTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPpMsg('');
                if (ppForm.id) {
                  await api.put(`/prayer-points/${ppForm.id}`, ppForm);
                  setPpMsg('Prayer point updated.');
                } else {
                  await api.post('/prayer-points', ppForm);
                  setPpMsg('Prayer point created.');
                }
                setPpForm({ id: '', title: '', description: '', category: 'Church', startDate: '', expiryDate: '', priority: 1, status: 'ACTIVE', isPublished: true });
                const r = await api.get('/prayer-points/admin');
                setPrayerPoints(r.data);
              }}
              className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif font-bold text-lg text-slate-900">{ppForm.id ? 'Edit Prayer Point' : 'Create Prayer Point'}</h2>
                <button
                  type="button"
                  onClick={() => {
                    const activeChurchName = JSON.parse(localStorage.getItem('csim_user') || '{}')?.churchName || 'our church';
                    const today = new Date().toISOString().slice(0, 10);
                    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
                    setPpForm({
                      ...ppForm,
                      title: `Prayer for ${activeChurchName} Revival`,
                      category: 'Church',
                      startDate: today,
                      expiryDate: nextWeek,
                      priority: 1,
                      status: 'ACTIVE',
                      isPublished: true,
                      description: `Let us unite in prayer for the spiritual growth, unity, and blessings of ${activeChurchName} and all its families.`,
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#FAF7F2] text-[#0B1F3A] font-semibold text-xs hover:bg-[#D4AF37]/20"
                >
                  Load Template
                </button>
              </div>
              {ppMsg && <div className="p-2 rounded bg-green-50 text-green-800">{ppMsg}</div>}
              <input required placeholder="Prayer Title *" value={ppForm.title} onChange={(e) => setPpForm({ ...ppForm, title: e.target.value })} className="w-full px-3 py-2 border rounded bg-white text-slate-900 placeholder:text-slate-400" />
              <select value={ppForm.category} onChange={(e) => setPpForm({ ...ppForm, category: e.target.value })} className="w-full px-3 py-2 border rounded bg-white text-slate-900">
                {['Church', 'Pastor', 'Families', 'Youth', 'Children', 'Health', 'Mission', 'Community', 'Thanksgiving', 'Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={ppForm.startDate} onChange={(e) => setPpForm({ ...ppForm, startDate: e.target.value })} className="px-3 py-2 border rounded bg-white text-slate-900" />
                <input type="date" value={ppForm.expiryDate} onChange={(e) => setPpForm({ ...ppForm, expiryDate: e.target.value })} className="px-3 py-2 border rounded bg-white text-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} max={10} value={ppForm.priority} onChange={(e) => setPpForm({ ...ppForm, priority: Number(e.target.value) })} placeholder="Priority" className="px-3 py-2 border rounded bg-white text-slate-900" />
                <select value={ppForm.status} onChange={(e) => setPpForm({ ...ppForm, status: e.target.value })} className="px-3 py-2 border rounded bg-white text-slate-900">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ANSWERED">ANSWERED</option>
                </select>
              </div>
              <textarea required rows={3} placeholder="Description *" value={ppForm.description} onChange={(e) => setPpForm({ ...ppForm, description: e.target.value })} className="w-full p-3 border rounded bg-white text-slate-900 placeholder:text-slate-400" />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={ppForm.isPublished} onChange={(e) => setPpForm({ ...ppForm, isPublished: e.target.checked })} />
                Published
              </label>
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg font-semibold">
                {ppForm.id ? 'Update Prayer Point' : 'Save Prayer Point'}
              </button>
            </form>
            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h2 className="font-serif font-bold text-lg">All Prayer Points ({prayerPoints.length})</h2>
              <div className="divide-y text-xs">
                {prayerPoints.map((p) => (
                  <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">{p.title}</div>
                      <div className="text-[#0B1F3A]/60">{p.category} • {p.status} • {p.isPublished ? 'Published' : 'Draft'} {p.isArchived ? '• Archived' : ''}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setPpForm({ ...p, expiryDate: p.expiryDate || '' })} className="px-2 py-1 border rounded">Edit</button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.put(`/prayer-points/${p.id}`, { isPublished: !p.isPublished });
                          const r = await api.get('/prayer-points/admin');
                          setPrayerPoints(r.data);
                        }}
                        className="px-2 py-1 bg-[#0B1F3A] text-white rounded"
                      >
                        {p.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Delete prayer point "${p.title}"?`)) return;
                          await api.delete(`/prayer-points/${p.id}`);
                          const r = await api.get('/prayer-points/admin');
                          setPrayerPoints(r.data);
                        }}
                        className="px-2 py-1 bg-red-600 text-white rounded"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif font-bold text-lg">Prayer Requests Inbox</h2>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded bg-[#F8F5EE] font-semibold">Total: {prayerInbox.length}</span>
                  <span className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 font-semibold">
                    Pending: {prayerInbox.filter((r) => r.status === 'PENDING').length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-purple-50 text-purple-800 font-semibold">
                    Private: {prayerInbox.filter((r) => r.isPrivate).length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-green-50 text-green-800 font-semibold">
                    Answered: {prayerInbox.filter((r) => r.status === 'ANSWERED').length}
                  </span>
                </div>
              </div>
              {inboxMsg && <div className="p-2 rounded bg-blue-50 text-blue-800 text-xs">{inboxMsg}</div>}
              <div className="flex flex-col sm:flex-row gap-2 text-xs">
                <input
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Search requester or message..."
                  className="flex-1 px-3 py-2 border rounded bg-white"
                />
                <select value={inboxFilter} onChange={(e) => setInboxFilter(e.target.value)} className="px-3 py-2 border rounded bg-white">
                  <option value="ALL">All Requests</option>
                  <option value="PENDING">Pending</option>
                  <option value="PRAYING">Praying / Approved</option>
                  <option value="ANSWERED">Answered</option>
                  <option value="ARCHIVED">Archived</option>
                  <option value="PRIVATE">Private Only</option>
                </select>
              </div>
              {prayerInbox.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No prayer requests in inbox.</p>
              ) : (
                <div className="divide-y text-xs">
                  {prayerInbox
                    .filter((r) => {
                      if (inboxFilter === 'PRIVATE') return r.isPrivate;
                      if (inboxFilter !== 'ALL' && r.status !== inboxFilter) return false;
                      const q = inboxSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (r.requester || '').toLowerCase().includes(q) || (r.requestText || '').toLowerCase().includes(q);
                    })
                    .map((r) => (
                      <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm">{r.requester || 'Anonymous'}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.isPrivate ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                              {r.isPrivate ? 'Private' : 'Public'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#F8F5EE] text-[#0B1F3A] text-[10px] font-semibold">
                              {r.status}
                            </span>
                            <span className="text-[#0B1F3A]/50">{String(r.createdAt).split('T')[0]}</span>
                          </div>
                          <p className="text-[#0B1F3A]/85">{r.requestText}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 shrink-0">
                          {!r.isPrivate && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.put(`/prayer-requests/${r.id}`, { status: 'PRAYING' });
                                const res = await api.get('/prayer-requests');
                                setPrayerInbox(res.data);
                                setInboxMsg('Request approved (Praying).');
                              }}
                              className="px-2.5 py-1 bg-green-700 text-white rounded"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/prayer-requests/${r.id}`, { status: 'ANSWERED' });
                              const res = await api.get('/prayer-requests');
                              setPrayerInbox(res.data);
                              setInboxMsg('Marked as Answered.');
                            }}
                            className="px-2.5 py-1 bg-[#0B1F3A] text-white rounded"
                          >
                            Answered
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/prayer-requests/${r.id}`, { status: 'ARCHIVED' });
                              const res = await api.get('/prayer-requests');
                              setPrayerInbox(res.data);
                              setInboxMsg('Request archived.');
                            }}
                            className="px-2.5 py-1 border rounded"
                          >
                            Archive
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('Delete this prayer request?')) return;
                              await api.delete(`/prayer-requests/${r.id}`);
                              const res = await api.get('/prayer-requests');
                              setPrayerInbox(res.data);
                              setInboxMsg('Request deleted.');
                            }}
                            className="px-2.5 py-1 bg-red-600 text-white rounded"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'SONGS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg">{songForm.id ? 'Edit Song' : 'Add Song'}</h2>
                <button
                  type="button"
                  onClick={() =>
                    setSongForm((prev) => ({
                      ...prev,
                      title: 'Praise to the Lord, the Almighty',
                      lyrics: 'Praise to the Lord, the Almighty, the King of creation!\nO my soul, praise Him, for He is thy health and salvation!',
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-semibold border border-[#D4AF37] rounded text-[#0B1F3A] bg-[#F8F5EE]"
                >
                  Load Template
                </button>
              </div>
              {songMsg && <div className="p-2 rounded bg-green-50 text-green-800">{songMsg}</div>}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSongMsg('');
                  if (songForm.id) {
                    await api.put(`/songs/${songForm.id}`, songForm);
                    setSongMsg('Song updated.');
                  } else {
                    await api.post('/songs', songForm);
                    setSongMsg('Song created.');
                  }
                  setSongForm({ id: 0, songNumber: '', title: '', language: 'Tamil', categoryId: '', lyrics: '', audioUrl: '', pdfUrl: '', copyrightNotice: '', isPublished: true });
                  const r = await api.get('/songs/admin/all');
                  setAdminSongs(r.data);
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Song # (e.g. 101)" value={songForm.songNumber} onChange={(e) => setSongForm({ ...songForm, songNumber: e.target.value })} className="px-3 py-2 border rounded bg-white" />
                  <select value={songForm.language} onChange={(e) => setSongForm({ ...songForm, language: e.target.value })} className="px-3 py-2 border rounded bg-white">
                    <option value="Tamil">Tamil</option>
                    <option value="English">English</option>
                  </select>
                </div>
                <input required placeholder="Song Title *" value={songForm.title} onChange={(e) => setSongForm({ ...songForm, title: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                <select required value={songForm.categoryId} onChange={(e) => setSongForm({ ...songForm, categoryId: e.target.value })} className="w-full px-3 py-2 border rounded bg-white">
                  <option value="">Select Category *</option>
                  {songCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <textarea required rows={4} placeholder="Lyrics *" value={songForm.lyrics} onChange={(e) => setSongForm({ ...songForm, lyrics: e.target.value })} className="w-full p-3 border rounded bg-white" />
                <input placeholder="Authorized Audio URL (https://...)" value={songForm.audioUrl} onChange={(e) => setSongForm({ ...songForm, audioUrl: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                <input placeholder="Authorized PDF URL (https://...)" value={songForm.pdfUrl} onChange={(e) => setSongForm({ ...songForm, pdfUrl: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                <input placeholder="Copyright Notice (optional)" value={songForm.copyrightNotice} onChange={(e) => setSongForm({ ...songForm, copyrightNotice: e.target.value })} className="w-full px-3 py-2 border rounded bg-white" />
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={songForm.isPublished} onChange={(e) => setSongForm({ ...songForm, isPublished: e.target.checked })} />
                  Published
                </label>
                <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg font-semibold">
                  {songForm.id ? 'Update Song' : 'Save Song'}
                </button>
              </form>
              <div className="pt-3 border-t space-y-2">
                <div className="font-semibold">Add Song Category</div>
                <div className="flex gap-2">
                  <input value={newSongCat} onChange={(e) => setNewSongCat(e.target.value)} placeholder="Category name..." className="flex-1 px-3 py-1.5 border rounded bg-white" />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newSongCat.trim()) return;
                      await api.post('/songs/categories', { name: newSongCat.trim() });
                      setNewSongCat('');
                      const cRes = await api.get('/songs/categories');
                      setSongCategories(cRes.data);
                      setSongMsg('Category added.');
                    }}
                    className="px-3 py-1.5 bg-[#D4AF37] text-[#0B1F3A] rounded font-semibold"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h2 className="font-serif font-bold text-lg">All Songs ({adminSongs.length})</h2>
              <div className="divide-y text-xs">
                {adminSongs.map((s) => (
                  <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">{s.songNumber ? `#${s.songNumber} ` : ''}{s.title}</div>
                      <div className="text-[#0B1F3A]/60">{s.language} • {s.category?.name} • {s.isPublished ? 'Published' : 'Draft'}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setSongForm({ ...s, songNumber: s.songNumber || '', categoryId: String(s.categoryId), audioUrl: s.audioUrl || '', pdfUrl: s.pdfUrl || '', copyrightNotice: s.copyrightNotice || '' })} className="px-2 py-1 border rounded">Edit</button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.put(`/songs/${s.id}`, { isPublished: !s.isPublished });
                          const r = await api.get('/songs/admin/all');
                          setAdminSongs(r.data);
                        }}
                        className="px-2 py-1 bg-[#0B1F3A] text-white rounded"
                      >
                        {s.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Delete "${s.title}"?`)) return;
                          await api.delete(`/songs/${s.id}`);
                          const r = await api.get('/songs/admin/all');
                          setAdminSongs(r.data);
                        }}
                        className="px-2 py-1 bg-red-600 text-white rounded"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ANNOUNCEMENTS' && (
          <div className="grid md:grid-cols-2 gap-6">
            <form onSubmit={handlePublishAnnouncement} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 h-fit">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-[#0B1F3A]">Publish Announcement</h2>
                <button
                  type="button"
                  onClick={() =>
                    setNewAnnouncement({
                      title: 'Sunday Worship & Fellowship',
                      content: 'Warm greetings from our church! All members are invited to join this Sunday worship service and fellowship.',
                      category: 'GENERAL',
                    })
                  }
                  className="px-2.5 py-1 text-xs font-semibold border border-[#D4AF37] rounded text-[#0B1F3A] bg-[#F8F5EE]"
                >
                  Load Template
                </button>
              </div>
              <input
                required
                placeholder="Announcement Title"
                value={newAnnouncement.title}
                onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400"
              />
              <textarea
                required
                rows={4}
                placeholder="Announcement details..."
                value={newAnnouncement.content}
                onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400"
              />
              <button type="submit" className="bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold">
                Publish Notice
              </button>
            </form>

            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-[#0B1F3A]">All Announcements ({adminAnnouncements.length})</h2>
                <button
                  type="button"
                  onClick={() => api.get('/announcements', { params: { churchCode: JSON.parse(localStorage.getItem('csim_user') || '{}')?.churchCode } }).then((r) => setAdminAnnouncements(Array.isArray(r.data) ? r.data : r.data?.announcements || [])).catch(() => { })}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Refresh
                </button>
              </div>
              {adminAnnouncements.length === 0 ? (
                <p className="text-sm text-slate-500">No announcements found.</p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {adminAnnouncements.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg border border-slate-200 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-[#0B1F3A]">{a.title}</div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextTitle = window.prompt('Edit Announcement Title:', a.title);
                              if (nextTitle === null || !nextTitle.trim()) return;
                              const nextContent = window.prompt('Edit Announcement Content:', a.content);
                              if (nextContent === null || !nextContent.trim()) return;
                              await api.put(`/announcements/${a.id}`, { title: nextTitle.trim(), content: nextContent.trim() });
                              setAdminAnnouncements((prev) => prev.map((x) => (x.id === a.id ? { ...x, title: nextTitle.trim(), content: nextContent.trim() } : x)));
                            }}
                            className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Delete announcement "${a.title}"?`)) return;
                              await api.delete(`/announcements/${a.id}`);
                              setAdminAnnouncements((prev) => prev.filter((x) => x.id !== a.id));
                            }}
                            className="text-xs px-2 py-1 rounded bg-red-50 text-red-700 hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 whitespace-pre-wrap">{a.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'GALLERY' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/gallery', newGallery);
                setNewGallery({ title: '', category: 'Worship', imageUrl: '', description: '' });
                const res = await api.get('/gallery');
                setGalleryItems(Array.isArray(res.data) ? res.data : res.data?.items || []);
              }}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
            >
              <div>
                <h2 className="font-serif font-bold text-lg text-slate-900">Add Gallery Photo</h2>
                <p className="text-xs text-slate-500 mt-0.5">Upload a new photo link to your church gallery.</p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Photo Title</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" placeholder="e.g. Sunday Choir" value={newGallery.title} onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Category</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" value={newGallery.category} onChange={(e) => setNewGallery({ ...newGallery, category: e.target.value })}>
                  <option value="Worship">Worship</option>
                  <option value="Festivals">Festivals</option>
                  <option value="Youth">Youth</option>
                  <option value="Community">Community</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Upload Photo from Device</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setNewGallery((prev) => ({ ...prev, imageUrl: reader.result as string }));
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-900 hover:file:bg-slate-200"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Or Image URL</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" placeholder="https://..." value={newGallery.imageUrl} onChange={(e) => setNewGallery({ ...newGallery, imageUrl: e.target.value })} required />
              </div>
              {newGallery.imageUrl && (
                <img src={newGallery.imageUrl} alt="Preview" className="w-full h-32 object-cover rounded-lg border border-slate-200" />
              )}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Description (optional)</label>
                <textarea className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" rows={2} placeholder="Short caption..." value={newGallery.description} onChange={(e) => setNewGallery({ ...newGallery, description: e.target.value })} />
              </div>
              <button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition">Add Photo</button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-slate-900">Church Gallery ({galleryItems.length})</h2>
                <button type="button" onClick={async () => { const res = await api.get('/gallery'); setGalleryItems(Array.isArray(res.data) ? res.data : res.data?.items || []); }} className="text-xs font-semibold text-slate-700 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 transition">Refresh</button>
              </div>
              {galleryItems.length === 0 ? (
                <p className="text-sm text-slate-600 py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">No gallery photos found.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
                  {galleryItems.map((g) => (
                    <div key={g.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                      <img src={g.imageUrl} alt={g.title} className="w-full h-32 object-cover rounded-lg bg-slate-200" />
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900 truncate">{g.title}</div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/gallery/${g.id}`);
                            setGalleryItems((prev) => prev.filter((item) => item.id !== g.id));
                          }}
                          className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline shrink-0"
                        >
                          Delete
                        </button>
                      </div>
                      <div className="text-xs font-medium text-slate-600">{g.category}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'ATTENDANCE' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/attendance', newAttendance);
                setNewAttendance({ memberId: '', serviceDate: '', serviceType: 'Sunday Service', present: true });
                const res = await api.get('/attendance');
                setAttendanceRecords(Array.isArray(res.data) ? res.data : res.data?.records || []);
              }}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
            >
              <div>
                <h2 className="font-serif font-bold text-lg text-slate-900">Record Attendance</h2>
                <p className="text-xs text-slate-500 mt-0.5">Mark member attendance for church services.</p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Member</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" value={newAttendance.memberId} onChange={(e) => setNewAttendance({ ...newAttendance, memberId: e.target.value })} required>
                  <option value="">Select Member</option>
                  {visitMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.fullName}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Service Date</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" type="date" value={newAttendance.serviceDate} onChange={(e) => setNewAttendance({ ...newAttendance, serviceDate: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Service Type</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" value={newAttendance.serviceType} onChange={(e) => setNewAttendance({ ...newAttendance, serviceType: e.target.value })}>
                  <option value="Sunday Service">Sunday Service</option>
                  <option value="Prayer Meeting">Prayer Meeting</option>
                  <option value="Youth Fellowship">Youth Fellowship</option>
                  <option value="Special Service">Special Service</option>
                </select>
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 pt-1">
                <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-slate-900" checked={newAttendance.present} onChange={(e) => setNewAttendance({ ...newAttendance, present: e.target.checked })} />
                Present
              </label>
              <button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition">Save Attendance</button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-slate-900">Attendance Records ({attendanceRecords.length})</h2>
                <button type="button" onClick={async () => { const res = await api.get('/attendance'); setAttendanceRecords(Array.isArray(res.data) ? res.data : res.data?.records || []); }} className="text-xs font-semibold text-slate-700 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 transition">Refresh</button>
              </div>
              {attendanceRecords.length === 0 ? (
                <p className="text-sm text-slate-600 py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">No attendance records found.</p>
              ) : (
                <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                  {attendanceRecords.map((r) => (
                    <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{r.member?.fullName || 'Member'}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{r.serviceType} · {new Date(r.serviceDate).toLocaleDateString()}</div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${r.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                        {r.present ? 'Present' : 'Absent'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'DONATIONS' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/donations', {
                  ...newDonation,
                  amount: Number(newDonation.amount),
                  donationDate: newDonation.donationDate || new Date().toISOString().slice(0, 10),
                });
                setNewDonation({ donorName: '', amount: '', purpose: 'Tithe / Offering', paymentMethod: 'UPI', donationDate: '' });
                const res = await api.get('/donations');
                setDonationsList(Array.isArray(res.data) ? res.data : res.data?.donations || []);
              }}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
            >
              <div>
                <h2 className="font-serif font-bold text-lg text-slate-900">Record Donation</h2>
                <p className="text-xs text-slate-500 mt-0.5">Log tithes, offerings, and special church donations.</p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Donor Name</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" placeholder="e.g. John Samuel" value={newDonation.donorName} onChange={(e) => setNewDonation({ ...newDonation, donorName: e.target.value })} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Amount (₹)</label>
                  <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" type="number" min="1" placeholder="1000" value={newDonation.amount} onChange={(e) => setNewDonation({ ...newDonation, amount: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Payment Method</label>
                  <select className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" value={newDonation.paymentMethod} onChange={(e) => setNewDonation({ ...newDonation, paymentMethod: e.target.value })}>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Purpose</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none" placeholder="e.g. Tithe / Building Fund" value={newDonation.purpose} onChange={(e) => setNewDonation({ ...newDonation, purpose: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Donation Date</label>
                <input className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none" type="date" value={newDonation.donationDate} onChange={(e) => setNewDonation({ ...newDonation, donationDate: e.target.value })} />
              </div>
              <button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition">Save Donation</button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-slate-900">Donations ({donationsList.length})</h2>
                <button type="button" onClick={async () => { const res = await api.get('/donations'); setDonationsList(Array.isArray(res.data) ? res.data : res.data?.donations || []); }} className="text-xs font-semibold text-slate-700 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 transition">Refresh</button>
              </div>
              {donationsList.length === 0 ? (
                <p className="text-sm text-slate-600 py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">No donations recorded.</p>
              ) : (
                <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                  {donationsList.map((d) => (
                    <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{d.donorName} · ₹{d.amount}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{d.purpose} ({d.paymentMethod}) · {d.receiptNumber}</div>
                      </div>
                      <span className="text-xs font-medium text-slate-600">{new Date(d.donationDate).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'DAILY VERSE' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif font-bold text-lg text-slate-900">Today&apos;s Tamil Bible Verse</h2>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                    {dailyVerseData?.scheduledTime || '05:00 AM IST'}
                  </span>
                </div>
                {dailyVerseData?.today ? (
                  <>
                    <div className="text-xs font-semibold text-slate-500">{dailyVerseData.today.verseDate}</div>
                    <p className="text-sm text-slate-900 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
                      &ldquo;{dailyVerseData.today.verseText}&rdquo;
                    </p>
                    <div className="text-sm font-bold text-[#0B1F3A]">— {dailyVerseData.today.reference}</div>
                    {dailyVerseData.notificationPreview && (
                      <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-1">
                        <div className="font-bold text-blue-900">Notification Preview: {dailyVerseData.notificationPreview.title}</div>
                        <div className="text-blue-800">{dailyVerseData.notificationPreview.body}</div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Loading today&apos;s verse...</p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                <h2 className="font-serif font-bold text-lg text-slate-900">Church Delivery Statistics</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xl font-bold text-slate-900">{dailyVerseData?.stats?.total ?? 0}</div>
                    <div className="text-xs text-slate-500">Total</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-xl font-bold text-emerald-700">{dailyVerseData?.stats?.delivered ?? 0}</div>
                    <div className="text-xs text-emerald-700">Delivered</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                    <div className="text-xl font-bold text-rose-700">{dailyVerseData?.stats?.failed ?? 0}</div>
                    <div className="text-xs text-rose-700">Failed</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-xl font-bold text-amber-700">{dailyVerseData?.stats?.pending ?? 0}</div>
                    <div className="text-xs text-amber-700">Pending</div>
                  </div>
                </div>
                <div className="space-y-2 max-h-[240px] overflow-y-auto pt-2">
                  <div className="text-xs font-bold text-slate-700">Recent Daily Verse History</div>
                  {(dailyVerseData?.history || []).map((h) => (
                    <div key={h.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{h.reference}</span>
                        <span className="text-slate-500">{h.verseDate}</span>
                      </div>
                      <p className="text-slate-600 mt-1 line-clamp-2">{h.verseText}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
