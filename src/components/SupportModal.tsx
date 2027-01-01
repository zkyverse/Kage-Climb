import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, HelpCircle, MessageCircle, ShoppingBag, Swords, User, X } from 'lucide-react';

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
}

type CategoryId = 'root' | 'akun' | 'pembelian' | 'alur';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  showCopyIg?: boolean;
}

interface QuickOption {
  id: string;
  label: string;
  userText?: string;
  nextCategory?: CategoryId;
  answer?: string;
  showCopyIg?: boolean;
}

const ROOT_OPTIONS: QuickOption[] = [
  { id: 'cat_akun', label: 'Akun', nextCategory: 'akun', userText: 'Akun' },
  { id: 'cat_beli', label: 'Pembelian', nextCategory: 'pembelian', userText: 'Pembelian' },
  { id: 'cat_alur', label: 'Alur Permainan', nextCategory: 'alur', userText: 'Alur Permainan' },
];

const CATEGORY_OPTIONS: Record<Exclude<CategoryId, 'root'>, QuickOption[]> = {
  akun: [
    {
      id: 'akun_id',
      label: 'Ganti ID / Nickname',
      answer:
        'Untuk mengganti ID atau nickname, buka menu Akun Ninja (tombol profil → Kelola Akun / Ganti ID), isi nama baru lalu tekan SIMPAN ID. Pastikan ID belum dipakai pemain lain.',
    },
    {
      id: 'akun_pw',
      label: 'Lupa kata sandi',
      answer:
        'Jika kamu login memakai email & kata sandi, buka tab "Lupa PW" di menu Masuk/Daftar lalu masukkan email terdaftar. Tautan reset akan dikirim ke emailmu.',
    },
    {
      id: 'akun_online',
      label: 'Status online teman',
      answer:
        'Teman yang tidak aktif beberapa saat otomatis ditandai Offline lengkap dengan keterangan waktu terakhir online. Jika baru membuka game, tunggu beberapa detik agar statusnya terbarui.',
    },
    {
      id: 'akun_gm',
      label: 'Kontak Admin / GM',
      answer:
        'Untuk kendala akun khusus atau laporan pemain, silakan hubungi admin lewat DM Instagram @zkyverse_ dengan menyertakan ID Ninja kamu.',
      showCopyIg: true,
    },
  ],
  pembelian: [
    {
      id: 'beli_cara',
      label: '/cara',
      answer:
        'Cara pembelian item berbayar / QRIS:\n1. Pilih skin atau gaya nickname di Toko (SHOP).\n2. Tekan tombol beli dan lakukan pembayaran sesuai nominal pada QRIS.\n3. Simpan bukti transfer lalu konfirmasi pesanan.\n4. Tunggu GM memverifikasi agar item otomatis masuk ke akunmu.',
    },
    {
      id: 'beli_gagal',
      label: '/pembelian belum berhasil',
      answer:
        'Jika pembayaran sudah dilakukan tapi item belum masuk, kemungkinan pesananmu masih menunggu konfirmasi dari GM atau nominal/bukti perlu dicek ulang.\n\nSupaya lebih cepat diproses, silakan DM Instagram @zkyverse_ dengan menyertakan ID Ninja, nama item, dan jam transfer/bukti pembayaran.',
      showCopyIg: true,
    },
    {
      id: 'beli_event',
      label: 'Item event di Toko',
      answer:
        'Item musiman seperti kepingan es, ketupat, atau angpau hanya tampil di Toko saat event terkait aktif. Khusus item Soul tetap tersedia harian meskipun event musiman sedang dimatikan.',
    },
  ],
  alur: [
    {
      id: 'alur_reset',
      label: 'Reset musim & papan skor',
      answer:
        'Reset mingguan berlangsung setiap Jumat pukul 15:00 WIB. Papan skor menampilkan Top 20, dan hadiah musim diberikan khusus untuk peringkat Top 10 (berlaku untuk mode Bayangan & Kilat Puncak).\n\nHadiah Reset Top 10:\n• Juara #1: +45 Trofi · +80 Koin · +8 Crystal · +500 EXP\n• Juara #2: +32 Trofi · +55 Koin · +6 Crystal · +400 EXP\n• Juara #3: +24 Trofi · +40 Koin · +4 Crystal · +350 EXP\n• Rank #4–5: +16 Trofi · +25 Koin · +3 Crystal · +250 EXP\n• Rank #6–10: +10 Trofi · +15 Koin · +2 Crystal · +150 EXP\n\nPemain di rank Legenda Rembulan (600+ trofi) yang tidak bermain selama 24 jam penuh akan mengalami penurunan trofi bertahap hingga batas aman 590 (Shogun Puncak).',
    },
    {
      id: 'alur_koin',
      label: 'Event Koin 2x',
      answer:
        'Event Koin 2x aktif otomatis setiap Jumat pukul 15:00–16:00 WIB. Selain itu, GM juga dapat mengaktifkan Koin Raid sewaktu-waktu dengan pengali lebih besar. Koin mulai muncul di ketinggian 15m ke atas.',
    },
    {
      id: 'alur_soul',
      label: 'Event Soul',
      answer:
        'Bola Soul muncul saat memanjat mulai ketinggian 50m ke atas dan tetap aktif sebagai konten harian meskipun event musiman lain sedang nonaktif. Soul bisa ditukar dengan skin eksklusif di Toko.',
    },
    {
      id: 'alur_guild',
      label: 'Guild Battle & Misi Guild',
      answer:
        'Guild Battle menggunakan format 3 ronde (skor 3-0 atau 2-1). Guild yang menang memperoleh EXP Guild untuk menaikkan level serta tier nama/lencana guild (Lv.1–20+).\n\nSaat GM mengaktifkan Misi Guild bersama, seluruh anggota yang ikut berkontribusi berhak mendapat hadiah koin, crystal, dan EXP Guild.',
    },
    {
      id: 'alur_trophy',
      label: 'Trofi & Tingkatan Rank',
      answer:
        'Pada mode Rank Liga, menang menambah +21 trofi dan kalah mengurangi -11 trofi (minimal 0). Untuk Buat Room atau Tantang Teman (Duel Sahabat), tidak ada perubahan trofi — hanya mendapat EXP.\n\nUrutan gelar:\n• Pemula Bayangan (0+)\n• Pendaki Bambu (40+)\n• Ninja Kilat (100+)\n• Master Dahan (180+)\n• Shogun Puncak (320+)\n• Legenda Rembulan (600+)',
    },
  ],
};

const CATEGORY_INTRO: Record<Exclude<CategoryId, 'root'>, string> = {
  akun: 'Silakan pilih pertanyaan seputar Akun di bawah ini:',
  pembelian: 'Silakan pilih topik Pembelian di bawah ini:',
  alur: 'Silakan pilih info Alur Permainan & Event di bawah ini:',
};

function getCategoryIcon(id: string) {
  if (id === 'cat_akun') return <User className="h-3.5 w-3.5 shrink-0 text-[#74c0fc]" />;
  if (id === 'cat_beli') return <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-[#ffd43b]" />;
  if (id === 'cat_alur') return <Swords className="h-3.5 w-3.5 shrink-0 text-[#63e6be]" />;
  return <MessageCircle className="h-3 w-3 shrink-0 text-[#d4a359]" />;
}

export const SupportModal: React.FC<SupportModalProps> = ({ open, onClose }) => {
  const [category, setCategory] = useState<CategoryId>('root');
  const [copiedIg, setCopiedIg] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Halo Shinobi! Ada yang bisa kami bantu hari ini? Pilih salah satu topik di bawah:',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, category, open]);

  useEffect(() => {
    if (!open) return;
    setCategory('root');
    setCopiedIg(false);
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        text: 'Halo Shinobi! Ada yang bisa kami bantu hari ini? Pilih salah satu topik di bawah:',
      },
    ]);
  }, [open]);

  if (!open) return null;

  const handleSelectOption = (opt: QuickOption) => {
    const userLabel = opt.userText || opt.label;
    const stamp = Date.now();
    if (opt.nextCategory && opt.nextCategory !== 'root') {
      const target = opt.nextCategory;
      setCategory(target);
      setMessages((prev) => [
        ...prev,
        { id: `u-${stamp}`, sender: 'user', text: userLabel },
        { id: `b-${stamp}`, sender: 'bot', text: CATEGORY_INTRO[target] },
      ]);
      return;
    }

    if (opt.answer) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${stamp}`, sender: 'user', text: userLabel },
        {
          id: `b-${stamp}`,
          sender: 'bot',
          text: opt.answer || '',
          showCopyIg: opt.showCopyIg,
        },
      ]);
    }
  };

  const handleBackToRoot = () => {
    setCategory('root');
    setMessages((prev) => [
      ...prev,
      {
        id: `root-${Date.now()}`,
        sender: 'bot',
        text: 'Pilih topik lain yang ingin kamu tanyakan:',
      },
    ]);
  };

  const handleCopyIg = async () => {
    try {
      await navigator.clipboard.writeText('@zkyverse_');
      setCopiedIg(true);
      setTimeout(() => setCopiedIg(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const activeOptions = category === 'root' ? ROOT_OPTIONS : CATEGORY_OPTIONS[category];

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      onClick={onClose}
    >
      <div
        className="pixel-panel flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#3b242e] bg-[#221536] px-4 py-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#ffd43b]" />
            <h3 id="support-modal-title" className="font-pixel text-[11px] text-[#ffd43b]">
              BANTUAN &amp; DUKUNGAN
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/15 bg-white/5 p-1 text-[#f8efd4] hover:bg-white/15 cursor-pointer"
            aria-label="Tutup bantuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Chat thread */}
        <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#120a1f] px-4 py-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] whitespace-pre-line rounded-lg px-3 py-2 text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'border border-[#ffd43b]/45 bg-[#3b1c2e] font-semibold text-[#fff3bf]'
                    : 'border border-white/12 bg-[#221636] text-[#f0e6f8]'
                }`}
              >
                <div>{m.text}</div>
                {m.showCopyIg && (
                  <button
                    type="button"
                    onClick={handleCopyIg}
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#ffd43b]/50 bg-[#181024] px-2.5 py-1 text-[10px] font-bold text-[#ffd43b] hover:bg-[#2a1d3d]"
                  >
                    {copiedIg ? (
                      <>
                        <Check className="h-3 w-3 text-[#63e6be]" />
                        <span className="text-[#63e6be]">@zkyverse_ tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Salin IG @zkyverse_</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Quick option buttons */}
        <div className="border-t-2 border-[#3b242e] bg-[#1a1129] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8a5cc]">
              {category === 'root'
                ? 'Pilih Topik'
                : category === 'akun'
                  ? 'Topik: Akun'
                  : category === 'pembelian'
                    ? 'Topik: Pembelian'
                    : 'Topik: Alur Permainan'}
            </span>
            {category !== 'root' && (
              <button
                type="button"
                onClick={handleBackToRoot}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#e5dbff] hover:bg-white/15"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Menu Utama</span>
              </button>
            )}
          </div>

          <div
            className={
              category === 'root' ? 'grid grid-cols-3 gap-1.5' : 'flex flex-wrap gap-1.5'
            }
          >
            {activeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectOption(opt)}
                className={`cursor-pointer border-2 border-[#d4a359]/65 bg-[#26193b] px-2.5 py-2 text-left text-[11px] font-bold text-[#fff3bf] transition-colors hover:border-[#ffd43b] hover:bg-[#33224e] ${
                  category === 'root'
                    ? 'flex flex-col items-center justify-center gap-1 text-center'
                    : 'inline-flex items-center gap-1.5'
                }`}
              >
                {category === 'root' && getCategoryIcon(opt.id)}
                <span className="leading-tight">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
