'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Clock, MapPin, User, ArrowLeft, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';

interface EventDetail {
  id: number;
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  time?: string;
  venue?: string;
  posterUrl?: string;
  imageUrl?: string;
  mapUrl?: string;
  latitude?: number;
  longitude?: number;
  category: string;
  categoryGroup?: string;
  responsiblePerson?: string;
  requiresReg?: boolean;
  status: string;
}

function EventDetailContent() {
  const params = useParams<{ id: string }>();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [regSaving, setRegSaving] = useState(false);
  const [regMsg, setRegMsg] = useState('');
  const [regErr, setRegErr] = useState('');

  useEffect(() => {
    if (!params?.id) return;
    api
      .get(`/events/${params.id}`)
      .then((r) => setEvent(r.data))
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [params?.id]);

  if (loading) {
    return <div className="min-h-[60vh] flex items-center justify-center text-[#0B1F3A]">Loading event details...</div>;
  }

  if (!event) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-2">Event Not Found</h1>
        <p className="text-sm text-[#0B1F3A]/70 mb-6">This event may be unpublished or removed.</p>
        <Link href="/events" className="text-sm font-semibold text-[#0B1F3A] underline">
          ← Back to Events
        </Link>
      </div>
    );
  }

  const mapsLink =
    event.mapUrl ||
    (event.latitude && event.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`
      : event.venue
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue + ', Mudalur, Tamil Nadu')}`
        : null);

  const poster = event.posterUrl || event.imageUrl;

  return (
    <div className="bg-[#F8F5EE] min-h-[75vh] py-6 sm:py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-lg border border-[#D4AF37]/30 overflow-hidden">
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt={event.name} className="w-full max-h-[420px] object-cover" />
        )}
        <div className="p-5 sm:p-8 space-y-5 sm:space-y-6 text-[#0B1F3A]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-full bg-[#D4AF37]/20 text-[#8B6508] text-xs font-bold uppercase tracking-wider">
              {event.categoryGroup || event.category}
            </span>
            <Link href="/events" className="inline-flex items-center gap-1 text-xs font-semibold hover:underline min-h-[36px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Events
            </Link>
          </div>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold break-words">{event.name}</h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F5EE] p-4 rounded-xl text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#B8860B]" />
              <span>{new Date(event.startDate).toLocaleDateString()}</span>
            </div>
            {event.time && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#B8860B]" />
                <span>{event.time}</span>
              </div>
            )}
            {event.venue && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#B8860B]" />
                <span>{event.venue}</span>
              </div>
            )}
            {event.responsiblePerson && (
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#B8860B]" />
                <span>Coordinator: {event.responsiblePerson}</span>
              </div>
            )}
          </div>

          {event.description && (
            <p className="text-sm leading-relaxed text-[#0B1F3A]/85 whitespace-pre-line">{event.description}</p>
          )}

          {mapsLink && (
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#132f57] transition-colors"
            >
              <MapPin className="w-4 h-4 text-[#D4AF37]" />
              Open in Google Maps &amp; Get Directions
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {event.requiresReg && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setRegMsg('');
                setRegErr('');
                if (!phone.trim()) {
                  setRegErr('Phone number is required.');
                  return;
                }
                setRegSaving(true);
                try {
                  await api.post(`/events/${event.id}/register`, {
                    guestName: guestName.trim() || undefined,
                    phone: phone.trim(),
                    notes: notes.trim() || undefined,
                  });
                  setRegMsg('Registration confirmed!');
                  setGuestName('');
                  setPhone('');
                  setNotes('');
                } catch (err: unknown) {
                  const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
                  setRegErr(msg || 'Failed to register for event.');
                } finally {
                  setRegSaving(false);
                }
              }}
              className="mt-4 p-4 sm:p-5 rounded-xl bg-[#F8F5EE] border border-[#D4AF37]/30 space-y-3"
            >
              <h2 className="font-serif font-bold text-base">Register for This Event</h2>
              {regMsg && <div className="p-2.5 rounded bg-green-50 text-green-800 text-xs">{regMsg}</div>}
              {regErr && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{regErr}</div>}
              <input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number *"
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
              <button
                type="submit"
                disabled={regSaving}
                className="min-h-[44px] w-full sm:w-auto bg-[#D4AF37] text-[#0B1F3A] px-6 py-2.5 rounded-lg text-sm font-bold disabled:opacity-50"
              >
                {regSaving ? 'Submitting...' : 'Submit Registration'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function EventDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-[#0B1F3A]">
          Loading event details...
        </div>
      }
    >
      <EventDetailContent />
    </Suspense>
  );
}
