import React, { useState } from 'react';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import { api } from '../service/api';

interface FooterNewsletterFormProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function FooterNewsletterForm({ onToast }: FooterNewsletterFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMessage, setSubscribedMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      onToast('error', 'Masukkan alamat email yang valid terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.subscribeNewsletter({
        email: trimmedEmail,
        name: name.trim(),
        source: 'footer',
      });
      setSubscribedMessage(res.message);
      setName('');
      setEmail('');
      onToast(res.alreadySubscribed ? 'info' : 'success', res.message);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mendaftarkan email ke newsletter.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Berlangganan Newsletter
        </p>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        Dapatkan pemberitahuan produk digital terbaru, rilis aplikasi pilihan, dan promo khusus
        langsung ke kotak masuk Anda.
      </p>

      {subscribedMessage ? (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{subscribedMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setSubscribedMessage(null)}
            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 underline underline-offset-2 cursor-pointer"
          >
            Daftarkan alamat email lain
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2" noValidate>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Nama Anda (opsional)"
            aria-label="Nama pelanggan newsletter"
            className="w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-[#111622] border border-slate-200/90 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <div className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={160}
              placeholder="nama@email.com"
              aria-label="Alamat email newsletter"
              className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#111622] border border-slate-200/90 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Mengirim...' : 'Daftar'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-500">
            Bebas spam. Email Anda disimpan aman dan hanya dikelola administrator toko.
          </p>
        </form>
      )}
    </div>
  );
}
