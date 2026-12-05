import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { subscribeNewsletterApi } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { cms, storeSettings } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleNewsletterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setStatusMsg({ type: 'error', text: 'Please enter your email address.' });
      return;
    }
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await subscribeNewsletterApi(email);
      setStatusMsg({
        type: 'success',
        text: res.alreadySubscribed
          ? 'You are already part of the Zari & Loom private edit.'
          : 'Welcome to Zari & Loom. Expect seasonal previews & private invitations.',
      });
      setEmail('');
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || 'Unable to subscribe right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#30251F] text-[#FAF7F2] border-t border-[#B69A68]/30">
      {/* Newsletter Strip */}
      <div className="border-b border-[#E8D9C5]/15">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
              The Atelier Journal
            </p>
            <h2 className="mt-1.5 font-serif text-2xl sm:text-3xl text-[#FFFCF8]">
              Receive Private Access to New Handcrafted Sets
            </h2>
            <p className="mt-1.5 text-sm text-[#E8D9C5]/80">
              Early invitations to festive edits, weaver stories, and curated
              styling notes.
            </p>
          </div>

          <div className="lg:col-span-6">
            <form
              onSubmit={handleNewsletterSubmit}
              className="flex flex-col sm:flex-row gap-3"
              noValidate
            >
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email address for newsletter
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 bg-[#FAF7F2]/8 border border-[#E8D9C5]/30 px-4 py-3 text-sm text-[#FFFCF8] placeholder:text-[#E8D9C5]/50 focus:border-[#B69A68] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#B69A68] text-[#30251F] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#C9AE7C] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <span>{submitting ? 'Joining...' : 'Subscribe'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
            {statusMsg && (
              <p
                className={`mt-2.5 text-xs ${
                  statusMsg.type === 'success'
                    ? 'text-[#E8D9C5]'
                    : 'text-[#F3B5BA]'
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
        {/* Brand Column */}
        <div className="lg:col-span-4 space-y-4">
          <Link
            to="/"
            className="font-serif text-3xl tracking-[0.06em] text-[#FFFCF8]"
          >
            {storeSettings.storeName || 'Zari & Loom'}
          </Link>
          <p className="text-sm text-[#E8D9C5]/80 leading-relaxed max-w-sm">
            {cms.footerDescription}
          </p>

          <div className="pt-2 space-y-2 text-xs text-[#E8D9C5]/80">
            <p className="flex items-center gap-2.5">
              <Phone className="w-3.5 h-3.5 text-[#B69A68] shrink-0" />
              <span>Concierge: {cms.footerPhone}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="w-3.5 h-3.5 text-[#B69A68] shrink-0" />
              <span>{cms.footerEmail}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="w-3.5 h-3.5 text-[#B69A68] shrink-0" />
              <span>{cms.footerLocations}</span>
            </p>
          </div>
        </div>

        {/* Shop Column */}
        <div className="lg:col-span-3">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-4">
            Shop by Set
          </p>
          <ul className="space-y-2.5 text-sm text-[#E8D9C5]/85">
            <li>
              <Link to="/collections/kurti-earrings" className="hover:text-white transition-colors">
                Kurti + Earrings
              </Link>
            </li>
            <li>
              <Link to="/collections/kurti-palazzo" className="hover:text-white transition-colors">
                Kurti + Palazzo
              </Link>
            </li>
            <li>
              <Link to="/collections/kurti-palazzo-dupatta" className="hover:text-white transition-colors">
                Kurti + Palazzo + Dupatta
              </Link>
            </li>
            <li>
              <Link to="/collections/top-official-earrings" className="hover:text-white transition-colors">
                Top + Official Earrings
              </Link>
            </li>
            <li>
              <Link to="/collections/earrings-bangles" className="hover:text-white transition-colors">
                Earrings + Bangles
              </Link>
            </li>
            <li>
              <Link to="/collections/kurti-bangles" className="hover:text-white transition-colors">
                Kurti + Bangles
              </Link>
            </li>
          </ul>
        </div>

        {/* Customer Care Column */}
        <div className="lg:col-span-2">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-4">
            Boutique Care
          </p>
          <ul className="space-y-2.5 text-sm text-[#E8D9C5]/85">
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Us
              </Link>
            </li>
            <li>
              <Link to="/track-order" className="hover:text-white transition-colors">
                Track Your Order
              </Link>
            </li>
            <li>
              <Link to="/faq" className="hover:text-white transition-colors">
                FAQ
              </Link>
            </li>
            <li>
              <Link to="/showroom" className="hover:text-white transition-colors">
                Virtual Showroom
              </Link>
            </li>
          </ul>
        </div>

        {/* Policies & Social Column */}
        <div className="lg:col-span-3">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] font-medium mb-4">
            Policies &amp; Community
          </p>
          <ul className="space-y-2.5 text-sm text-[#E8D9C5]/85">
            <li>
              <Link
                to="/policies/shipping"
                className="hover:text-white transition-colors"
              >
                Shipping Policy
              </Link>
            </li>
            <li>
              <Link
                to="/policies/returns"
                className="hover:text-white transition-colors"
              >
                Return and Refund Policy
              </Link>
            </li>
            <li>
              <Link
                to="/policies/privacy"
                className="hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link
                to="/policies/terms"
                className="hover:text-white transition-colors"
              >
                Terms and Conditions
              </Link>
            </li>
          </ul>

          <div className="mt-6 pt-5 border-t border-[#E8D9C5]/15">
            <p className="text-[11px] tracking-[0.16em] uppercase text-[#B69A68] mb-3">
              Follow the Atelier
            </p>
            <div className="flex items-center gap-3">
              <a
                href={cms.socialInstagramUrl || 'https://instagram.com'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Zari & Loom on Instagram"
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#E8D9C5]/30 text-xs text-[#E8D9C5] hover:border-[#B69A68] hover:text-white transition-colors"
              >
                <Instagram className="w-3.5 h-3.5 text-[#B69A68]" />
                <span>{cms.socialInstagramHandle || '@zariandloom'}</span>
              </a>
              <Link
                to={
                  cms.socialWhatsappUrl?.startsWith('/')
                    ? cms.socialWhatsappUrl
                    : '/contact'
                }
                className="px-3.5 py-2 border border-[#E8D9C5]/30 text-xs text-[#E8D9C5] hover:border-[#B69A68] hover:text-white transition-colors"
              >
                WhatsApp Styling
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Bottom Copyright */}
      <div className="border-t border-[#E8D9C5]/15">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#E8D9C5]/60">
          <p>
            © {new Date().getFullYear()} {storeSettings.storeName || 'Zari & Loom'} Couture Pvt. Ltd. All rights reserved.
          </p>
          <p>Handcrafted in India · Insured Domestic &amp; Worldwide Delivery</p>
        </div>
      </div>
    </footer>
  );
}
