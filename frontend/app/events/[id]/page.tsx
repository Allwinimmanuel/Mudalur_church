'use client';

import React, { useEffect, useState } from 'react';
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
  status: string;
}

export default function EventDetailPage() {
  const params = useParams<{ id: string }>();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);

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
    <div className="bg-[#F8F5EE] min-h-[75vh] py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-lg border border-[#D4AF37]/30 overflow-hidden">
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt={event.name} className="w-full max-h-[420px] object-cover" />
        )}
        <div className="p-8 space-y-6 text-[#0B1F3A]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-full bg-[#D4AF37]/20 text-[#8B6508] text-xs font-bold uppercase tracking-wider">
              {event.categoryGroup || event.category}
            </span>
            <Link href="/events" className="inline-flex items-center gap-1 text-xs font-semibold hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Events
            </Link>
          </div>

          <h1 className="text-3xl font-serif font-bold">{event.name}</h1>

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
              className="inline-flex items-center gap-2 bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#132f57] transition-colors"
            >
              <MapPin className="w-4 h-4 text-[#D4AF37]" />
              Open in Google Maps &amp; Get Directions
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
