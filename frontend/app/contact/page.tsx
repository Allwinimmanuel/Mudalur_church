import React from 'react';
import { MapPin, Mail, Phone } from 'lucide-react';

export default function ContactPage() {
  return (
    <div className="bg-white">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Get in Touch</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Contact Us</h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-14 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-6">
          <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 flex items-start gap-4">
            <MapPin className="w-6 h-6 text-[#B8860B] shrink-0" />
            <div>
              <h2 className="font-bold text-[#0B1F3A]">Church Address</h2>
              <p className="text-sm text-[#0B1F3A]/80 mt-1">
                C.S.I. St. Michael and All Angels Church, Mudalur, Sathankulam Taluk,
                Thoothukudi District, Tamil Nadu 628702, India.
              </p>
            </div>
          </div>

          <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 flex items-start gap-4">
            <Phone className="w-6 h-6 text-[#B8860B] shrink-0" />
            <div>
              <h2 className="font-bold text-[#0B1F3A]">Church Office</h2>
              <p className="text-sm text-[#0B1F3A]/80 mt-1">
                Contact number can be updated by the church administrator in App Settings.
              </p>
            </div>
          </div>

          <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 flex items-start gap-4">
            <Mail className="w-6 h-6 text-[#B8860B] shrink-0" />
            <div>
              <h2 className="font-bold text-[#0B1F3A]">Email</h2>
              <p className="text-sm text-[#0B1F3A]/80 mt-1">office@csimudalurchurch.org</p>
            </div>
          </div>
        </div>

        <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30">
          <h2 className="text-xl font-serif font-bold text-[#0B1F3A] mb-4">Send a Message</h2>
          <form className="space-y-4">
            <input
              type="text"
              placeholder="Your Name"
              className="w-full px-4 py-2.5 rounded-lg border border-[#D4AF37]/40 bg-white text-sm"
            />
            <input
              type="tel"
              placeholder="Phone Number"
              className="w-full px-4 py-2.5 rounded-lg border border-[#D4AF37]/40 bg-white text-sm"
            />
            <textarea
              rows={4}
              placeholder="Your message or inquiry..."
              className="w-full px-4 py-2.5 rounded-lg border border-[#D4AF37]/40 bg-white text-sm"
            />
            <button
              type="submit"
              className="w-full bg-[#0B1F3A] text-white py-3 rounded-lg font-semibold hover:bg-[#132f57] transition-colors"
            >
              Send Message
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
