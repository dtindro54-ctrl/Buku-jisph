import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Mail,
  Send,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { api } from '../service/api';
import {
  formatDateID,
  type NewsletterCampaign,
  type NewsletterSubscriber,
} from '../types/marketplace';

interface AdminNewsletterTabProps {
  subscribers: NewsletterSubscriber[];
  campaigns: NewsletterCampaign[];
  emailProviderConfigured: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const CAMPAIGN_TEMPLATES = [
  {
    label: 'Rilis Produk Baru',
    subject: 'Rilis Terbaru: Berkas & Templat Digital Baru di Pusat Unduhan Digital',
    body:
      'Halo Sobat Digital,\n\nKami baru saja menambahkan produk digital terbaru di katalog Pusat Unduhan Digital yang siap mendukung produktivitas kerja dan bisnis Anda.\n\nKunjungi katalog kami sekarang untuk melihat pratinjau lengkap, ulasan pelanggan, dan spesifikasi berkas.\n\nSalam hangat,\nTim Pusat Unduhan Digital',
  },
  {
    label: 'Promo Diskon Khusus',
    subject: 'Promo Spesial Pelanggan Newsletter — Penawaran Terbatas Minggu Ini',
    body:
      'Halo Pelanggan Setia,\n\nSebagai apresiasi karena telah berlangganan newsletter kami, nikmati penawaran harga khusus untuk koleksi dokumen, arsip templat, dan aset kreatif pilihan selama minggu ini.\n\nSegera cek halaman katalog sebelum periode promo berakhir.\n\nTerima kasih,\nTim Pusat Unduhan Digital',
  },
  {
    label: 'Info Aplikasi & PWA',
    subject: 'Kini Tersedia: Instal Aplikasi Web & Koleksi Perangkat Lunak Pilihan',
    body:
      'Halo,\n\nKini Anda dapat memasang Pusat Unduhan Digital langsung ke layar utama ponsel atau desktop Anda, serta mengunduh berbagai aplikasi pendamping resmi (pembaca PDF, ekstraktor arsip, editor media) melalui halaman Aplikasi Siap Instal.\n\nSelamat mencoba!\nTim Pusat Unduhan Digital',
  },
];

export function AdminNewsletterTab({
  subscribers,
  campaigns,
  emailProviderConfigured,
  onRefresh,
  onToast,
}: AdminNewsletterTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'unsubscribed'>('all');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [lastManualDraft, setLastManualDraft] = useState<{
    subject: string;
    body: string;
    emails: string[];
  } | null>(null);

  const activeSubscribers = useMemo(
    () => subscribers.filter((s) => s.status === 'active'),
    [subscribers]
  );

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((sub) => {
      const matchStatus = statusFilter === 'all' || sub.status === statusFilter;
      const matchSearch =
        !q ||
        sub.email.toLowerCase().includes(q) ||
        sub.name.toLowerCase().includes(q) ||
        sub.source.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [subscribers, search, statusFilter]);

  const handleCopyActiveEmails = async () => {
    if (activeSubscribers.length === 0) {
      onToast('info', 'Belum ada email pelanggan aktif untuk disalin.');
      return;
    }
    try {
      await navigator.clipboard.writeText(activeSubscribers.map((s) => s.email).join(', '));
      onToast('success', `${activeSubscribers.length} alamat email aktif berhasil disalin.`);
    } catch {
      onToast('error', 'Browser menolak akses clipboard. Silakan gunakan tombol Ekspor CSV.');
    }
  };

  const handleExportCsv = () => {
    if (subscribers.length === 0) {
      onToast('info', 'Belum ada data pelanggan newsletter untuk diekspor.');
      return;
    }
    const escapeCell = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = [
      ['Email', 'Nama', 'Status', 'Sumber', 'Tanggal Daftar'].join(','),
      ...subscribers.map((s) =>
        [
          escapeCell(s.email),
          escapeCell(s.name),
          escapeCell(s.status),
          escapeCell(s.source),
          escapeCell(s.createdAt),
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pelanggan-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast('success', 'Daftar pelanggan newsletter berhasil diunduh dalam format CSV.');
  };

  const handleToggleStatus = async (sub: NewsletterSubscriber) => {
    const nextStatus = sub.status === 'active' ? 'unsubscribed' : 'active';
    setMutatingId(sub.id);
    try {
      await api.updateAdminNewsletterSubscriber(sub.id, nextStatus);
      onToast(
        'success',
        `Status ${sub.email} diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Berhenti'}.`
      );
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status pelanggan.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDeleteSubscriber = async (sub: NewsletterSubscriber) => {
    setMutatingId(sub.id);
    try {
      await api.deleteAdminNewsletterSubscriber(sub.id);
      onToast('success', `${sub.email} telah dihapus dari daftar newsletter.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus pelanggan.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || body.trim().length < 10) {
      onToast('error', 'Isi subjek (min. 3 karakter) dan isi pesan (min. 10 karakter) terlebih dahulu.');
      return;
    }

    setSending(true);
    try {
      const res = await api.sendAdminNewsletterCampaign({
        subject: subject.trim(),
        body: body.trim(),
      });
      onToast('success', res.message);
      if (!res.emailProviderConfigured && res.activeRecipientEmails.length > 0) {
        setLastManualDraft({
          subject: subject.trim(),
          body: body.trim(),
          emails: res.activeRecipientEmails,
        });
      } else {
        setLastManualDraft(null);
      }
      setSubject('');
      setBody('');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memproses kampanye newsletter.');
    } finally {
      setSending(false);
    }
  };

  const buildMailtoHref = (draft: { subject: string; body: string; emails: string[] }) => {
    const params = new URLSearchParams({
      bcc: draft.emails.join(','),
      subject: draft.subject,
      body: draft.body,
    });
    return `mailto:?${params.toString().replace(/\+/g, '%20')}`;
  };

  return (
    <div className="space-y-6">
      {/* KPI Ringkas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Pelanggan</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {subscribers.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pelanggan Aktif</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {activeSubscribers.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Berhenti Langganan</p>
          <p className="font-mono text-2xl font-bold text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
            {subscribers.length - activeSubscribers.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Riwayat Kampanye</p>
          <p className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {campaigns.length}
          </p>
        </div>
      </div>

      {/* Form Kirim Update Produk / Promo + Riwayat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSendCampaign(e)}
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kirim Update Produk &amp; Promo Newsletter
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Target otomatis: <strong>{activeSubscribers.length}</strong> pelanggan berstatus aktif.
              </p>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border self-start ${
                emailProviderConfigured
                  ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300'
                  : 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300'
              }`}
            >
              {emailProviderConfigured ? 'Pengiriman Otomatis Aktif (Resend)' : 'Mode Draf Email (BCC)'}
            </span>
          </div>

          {!emailProviderConfigured && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Server belum dikonfigurasi dengan <code className="font-mono">RESEND_API_KEY</code> &amp;{' '}
              <code className="font-mono">NEWSLETTER_FROM_EMAIL</code>. Anda tetap dapat mencatat
              kampanye di sini lalu mengirimnya sekali klik melalui aplikasi email Anda (BCC), atau
              mengatur kredensial Resend di environment server untuk pengiriman otomatis.
            </div>
          )}

          {/* Preset Templat Cepat */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Templat cepat:
            </span>
            {CAMPAIGN_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setSubject(tpl.subject);
                  setBody(tpl.body);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Subjek Email
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Rilis Produk Baru & Promo Spesial Bulan Ini"
              className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Isi Pengumuman / Promo
            </label>
            <textarea
              required
              minLength={10}
              maxLength={5000}
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis informasi produk terbaru, kode penawaran, atau pembaruan penting untuk pelanggan..."
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={sending || activeSubscribers.length === 0}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sending
                ? 'Memproses...'
                : emailProviderConfigured
                ? `Kirim Sekarang (${activeSubscribers.length})`
                : `Catat & Siapkan Draf (${activeSubscribers.length})`}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyActiveEmails()}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Salin Email Aktif
            </button>
          </div>

          {lastManualDraft && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Draf kampanye siap dikirim via aplikasi email Anda</p>
                  <p className="mt-0.5 text-emerald-800/90 dark:text-emerald-300/90">
                    Seluruh {lastManualDraft.emails.length} penerima dimasukkan pada kolom BCC agar
                    privasi email antar pelanggan tetap terjaga.
                  </p>
                </div>
              </div>
              <a
                href={buildMailtoHref(lastManualDraft)}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                Buka Draf Email (BCC)
              </a>
            </div>
          )}
        </form>

        {/* Riwayat Kampanye */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Riwayat Kampanye Newsletter
          </h2>
          {campaigns.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Belum ada kampanye yang dikirim atau dicatat. Buat pengumuman pertama Anda melalui
              formulir di samping.
            </p>
          ) : (
            <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">
              {campaigns.map((camp) => (
                <div
                  key={camp.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {camp.subject}
                    </p>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                      {camp.recipientCount} penerima
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 whitespace-pre-line">
                    {camp.body}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    <span>
                      {camp.deliveryMode === 'resend_api' ? 'Terkirim via Resend API' : 'Draf BCC Manual'}
                    </span>
                    <span className="font-mono">{formatDateID(camp.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabel Daftar Pelanggan */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Pelanggan Newsletter
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kelola pelanggan yang mendaftar melalui formulir footer situs.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari email atau nama pelanggan..."
            className="flex-1 h-9 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'unsubscribed')
            }
            className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="unsubscribed">Berhenti</option>
          </select>
        </div>

        {filteredSubscribers.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
            Belum ada pelanggan newsletter yang sesuai dengan filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Nama</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 pr-4 font-semibold">Tanggal Daftar</th>
                  <th className="py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredSubscribers.map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-3 pr-4 font-mono text-slate-900 dark:text-slate-100">
                      {sub.email}
                    </td>
                    <td className="py-3 pr-4">{sub.name || '—'}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block font-semibold ${
                          sub.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {sub.status === 'active' ? 'Aktif' : 'Berhenti'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono whitespace-nowrap">
                      {formatDateID(sub.createdAt)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={mutatingId === sub.id}
                          onClick={() => void handleToggleStatus(sub)}
                          title={sub.status === 'active' ? 'Nonaktifkan langganan' : 'Aktifkan kembali'}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                        >
                          {sub.status === 'active' ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              Nonaktifkan
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Aktifkan
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={mutatingId === sub.id}
                          onClick={() => void handleDeleteSubscriber(sub)}
                          title="Hapus pelanggan"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
