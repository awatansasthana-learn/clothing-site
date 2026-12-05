import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { submitContactApi } from '../lib/api';
import { LuxuryImage } from '../components/LuxuryImage';

export function AboutPage() {
  return (
    <div className="bg-[#FAF7F2]">
      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#B69A68]">
          Our Heritage &amp; Craft
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl lg:text-6xl text-[#30251F] leading-[1.08]">
          Every Piece Thoughtfully Paired.
          <br />
          <span className="italic text-[#B77C83]">
            Every Look Effortlessly Complete.
          </span>
        </h1>
        <p className="mt-6 text-base sm:text-lg text-[#30251F]/80 leading-relaxed max-w-3xl">
          Zari &amp; Loom was founded around a simple conviction: dressing in
          Indian ethnic wear should feel serene, never like a last-minute hunt
          for matching jewelry or a dupatta that almost fits the tone.
        </p>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="aspect-[4/3] overflow-hidden border border-[#E8D9C5]">
            <LuxuryImage
              src="/src/assets/images/hero_artisan_stitching_1796393414027.jpg"
              alt="Artisan hands stitching gold zari embroidery"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[4/3] overflow-hidden border border-[#E8D9C5]">
            <LuxuryImage
              src="/src/assets/images/set_kurti_bangles_duo_1796393408561.jpg"
              alt="Paired silk kurti and kundan bangles"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-[#E8D9C5]">
          <div>
            <h2 className="font-serif text-2xl text-[#30251F]">
              01. Single-Table Design
            </h2>
            <p className="mt-2 text-sm text-[#30251F]/75 leading-relaxed">
              Our garment stylists and Jaipur jewelry artisans develop each
              kurti alongside its earrings or bangles so gold patina, pearl
              sheen, and threadwork align effortlessly.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl text-[#30251F]">
              02. Breathable Fabrics
            </h2>
            <p className="mt-2 text-sm text-[#30251F]/75 leading-relaxed">
              Every silk and tissue piece is lined with combed Indian mulmul
              cotton so celebratory ensembles remain weightless across long
              gatherings.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl text-[#30251F]">
              03. Keepsake Presentation
            </h2>
            <p className="mt-2 text-sm text-[#30251F]/75 leading-relaxed">
              Sets ship in moisture-sealed ivory keepsake boxes with separate
              velvet jewelry pouches so garments and ornaments travel intact.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap gap-4">
          <Link
            to="/collections"
            className="px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.16em] uppercase"
          >
            Explore Collections
          </Link>
          <Link
            to="/showroom"
            className="px-7 py-3.5 border border-[#30251F] text-xs tracking-[0.16em] uppercase text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
          >
            Enter Virtual Showroom
          </Link>
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Styling & Size Guidance');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitContactApi({ name, email, phone, subject, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Could not submit your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] py-14 lg:py-20 px-5 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
            Atelier Concierge
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#30251F]">
            Contact Us
          </h1>
          <p className="text-sm text-[#30251F]/75 leading-relaxed">
            Need help choosing a bangle size, coordinating a bridal family
            palette, or checking an order? Our boutique stylists reply within 4
            business hours.
          </p>

          <div className="pt-4 space-y-4 text-sm text-[#30251F]/85">
            <p className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#B69A68] mt-1 shrink-0" />
              <span>
                <strong>Concierge Desk:</strong> +91 80 4129 8840
                <br />
                <span className="text-xs text-[#30251F]/60">
                  Monday to Saturday, 10:00 AM – 7:00 PM IST
                </span>
              </span>
            </p>
            <p className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#B69A68] mt-1 shrink-0" />
              <span>care@zariandloom.in</span>
            </p>
            <p className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#B69A68] mt-1 shrink-0" />
              <span>
                100 Feet Road, Indiranagar, Bengaluru 560038
                <br />
                <span className="text-xs text-[#30251F]/60">
                  Embroidery &amp; Kundan Studio: Johari Bazaar, Jaipur
                </span>
              </span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#B69A68] mx-auto mb-3" />
              <h2 className="font-serif text-3xl text-[#30251F]">
                Message Received
              </h2>
              <p className="mt-2 text-sm text-[#30251F]/75 max-w-md mx-auto">
                Thank you for writing to Zari &amp; Loom. Our boutique concierge
                will reach out shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 px-5 py-2.5 border border-[#30251F] text-xs uppercase tracking-[0.14em]"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-serif text-2xl text-[#30251F] pb-2 border-b border-[#E8D9C5]">
                Write to Our Stylists
              </h2>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
                  >
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm focus:border-[#B69A68] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
                  >
                    Email *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm focus:border-[#B69A68] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-phone"
                    className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
                  >
                    Phone (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm focus:border-[#B69A68] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
                  >
                    Topic *
                  </label>
                  <select
                    id="contact-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm focus:border-[#B69A68] focus:outline-none"
                  >
                    <option>Styling &amp; Size Guidance</option>
                    <option>Order &amp; Delivery Assistance</option>
                    <option>Bridal &amp; Festive Bulk Sets</option>
                    <option>Exchange or Return Request</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
                >
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm focus:border-[#B69A68] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#49382F] disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'How are your kurtis and jewelry color-matched?',
    a: 'Every kurti fabric swatch is sent directly to our Jaipur jewelry bench before bangle silk wrapping and antique gold plating are finalized. Both pieces are approved side-by-side under natural north daylight.',
  },
  {
    q: 'How do I measure my Indian bangle size (2-2, 2-4, 2-6, 2-8)?',
    a: 'Measure the inner diameter of a well-fitting bangle you already wear: 2-2 is 5.4 cm, 2-4 is 5.7 cm, 2-6 is 6.0 cm (most common), and 2-8 is 6.4 cm. If you are between sizes, we recommend sizing up for silk-thread kadas.',
  },
  {
    q: 'Do I need to create an account to place an order?',
    a: 'Never. Guest browsing, persistent shopping bags, wishlists, and guest checkout are available from the moment you visit. Optional Google Sign-In is available if you wish to sync orders across devices.',
  },
  {
    q: 'What is the shipping charge and delivery timeline?',
    a: 'Shipping is complimentary on all orders above ₹2,999 across India (₹149 flat insured shipping below ₹2,999). Ready-to-ship sets dispatch within 48 hours and arrive in 3–6 business days.',
  },
  {
    q: 'Can I exchange just the kurti or bangle size if the fit isn’t right?',
    a: 'Yes! Within 7 days of delivery, we offer a complimentary one-time size exchange for either the garment or the bangle size inside your paired set.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="bg-[#FAF7F2] py-14 lg:py-20 px-5 sm:px-8">
      <div className="max-w-3xl mx-auto">
        <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68] text-center">
          Client Assistance
        </p>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl text-[#30251F] text-center">
          Frequently Asked Questions
        </h1>

        <div className="mt-10 divide-y divide-[#E8D9C5] border-y border-[#E8D9C5] bg-[#FFFCF8]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-serif text-xl text-[#30251F]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#B69A68] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-6 pb-5 text-sm text-[#30251F]/75 leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const POLICIES: Record<
  string,
  { title: string; updated: string; sections: { heading: string; body: string }[] }
> = {
  shipping: {
    title: 'Shipping Policy',
    updated: 'Updated December 2026',
    sections: [
      {
        heading: 'Complimentary & Insured Shipping',
        body: 'All orders above ₹2,999 qualify for complimentary insured shipping across India. Orders below ₹2,999 carry a standard flat shipping fee of ₹149.',
      },
      {
        heading: 'Atelier Dispatch Timelines',
        body: 'Every matching set undergoes a final zari, stitch, and accessory inspection before dispatch. Ready-to-ship sets leave our Bengaluru & Jaipur studios within 48 business hours and deliver within 3–6 business days.',
      },
      {
        heading: 'Keepsake Packaging',
        body: 'Garments are folded in acid-free tissue inside a signature rigid box while earrings and bangles rest in dedicated velvet pouches to prevent snagging during transit.',
      },
    ],
  },
  returns: {
    title: 'Return and Refund Policy',
    updated: 'Updated December 2026',
    sections: [
      {
        heading: '7-Day Effortless Returns & Size Exchanges',
        body: 'Unused sets with original tags and velvet jewelry pouches intact may be returned or exchanged within 7 days of delivery. You may exchange an individual garment or bangle size without returning the entire set.',
      },
      {
        heading: 'Refund Processing',
        body: 'Once received and inspected by our atelier team, prepaid refunds are credited back to your original UPI, card, or bank account within 5–7 business days. COD orders are refunded via instant UPI transfer or boutique credit.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Updated December 2026',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the contact and shipping details needed to fulfill your orders, provide order tracking, and answer styling inquiries. Guest shopping sessions use an anonymous session key so you can browse without registration.',
      },
      {
        heading: 'Data Protection',
        body: 'Order records and customer details are stored securely in encrypted databases. We never sell or rent customer contact data to third-party advertisers.',
      },
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    updated: 'Updated December 2026',
    sections: [
      {
        heading: 'Handcrafted Artisanal Variations',
        body: 'Because our Chanderi weaves, zari embroidery, and Jaipur kundan pieces are hand-finished, subtle variations in weave texture or stone placement are hallmarks of genuine craft rather than defects.',
      },
      {
        heading: 'Pricing & Taxes',
        body: 'All prices displayed on Zari & Loom are in Indian Rupees (INR) and inclusive of applicable GST. Bundle savings are automatically calculated when purchasing paired sets.',
      },
    ],
  },
};

export function PolicyPage() {
  const { slug } = useParams<{ slug: string }>();
  const policy = POLICIES[slug || 'shipping'] || POLICIES.shipping;

  return (
    <div className="bg-[#FAF7F2] py-14 lg:py-20 px-5 sm:px-8">
      <article className="max-w-3xl mx-auto bg-[#FFFCF8] border border-[#E8D9C5] p-8 sm:p-12">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68]">
          Boutique Policy · {policy.updated}
        </p>
        <h1 className="mt-2 font-serif text-4xl text-[#30251F]">
          {policy.title}
        </h1>

        <div className="mt-8 space-y-7 border-t border-[#E8D9C5] pt-8">
          {policy.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="font-serif text-2xl text-[#30251F]">
                {sec.heading}
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-[#30251F]/80 leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-[#E8D9C5] flex flex-wrap gap-4 text-xs text-[#30251F]/70">
          <Link to="/policies/shipping" className="hover:text-[#B69A68] underline">
            Shipping Policy
          </Link>
          <Link to="/policies/returns" className="hover:text-[#B69A68] underline">
            Return &amp; Refund
          </Link>
          <Link to="/policies/privacy" className="hover:text-[#B69A68] underline">
            Privacy Policy
          </Link>
          <Link to="/policies/terms" className="hover:text-[#B69A68] underline">
            Terms &amp; Conditions
          </Link>
        </div>
      </article>
    </div>
  );
}
