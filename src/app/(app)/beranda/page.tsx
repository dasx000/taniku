import Link from "next/link";
import { Suspense } from "react";
import { Bell, Bug, FlaskConical, Leaf } from "lucide-react";
import { getCurrentProfile } from "@/lib/supabase/queries";
import { ROLE_LABEL, getGreeting, getInitials } from "@/lib/profile";
import { FeatureGrid } from "@/components/feature-grid";
import { WeatherCard, WeatherCardSkeleton } from "@/components/beranda/weather-card";

const TIPS = [
  {
    title: "Waspada Wereng Coklat",
    desc: "Musim ini rawan serangan wereng coklat pada tanaman padi.",
    icon: Bug,
    bg: "bg-danger/12",
    text: "text-danger",
  },
  {
    title: "Tips Pemupukan Musim Hujan",
    desc: "Atur dosis & waktu pupuk agar tidak larut terbawa air hujan.",
    icon: FlaskConical,
    bg: "bg-leaf/15",
    text: "text-leaf",
  },
  {
    title: "Info Harga Gabah",
    desc: "Cek pergerakan harga gabah terbaru di wilayahmu minggu ini.",
    icon: Leaf,
    bg: "bg-info/12",
    text: "text-info",
  },
];

export default async function BerandaPage() {
  const profile = await getCurrentProfile();
  const fullName = profile?.full_name ?? "Pengguna";

  return (
    <div className="flex flex-col gap-6 pt-6">
      {/* Header */}
      <header className="flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest/10 text-sm font-bold text-forest">
            {getInitials(fullName)}
          </div>
          <div>
            <p className="text-xs text-secondary">{getGreeting()}</p>
            <p className="font-heading text-[15px] font-bold leading-tight text-primary">
              {fullName}
            </p>
            <p className="text-[11px] font-semibold text-forest">
              {profile ? ROLE_LABEL[profile.role] : ""}
            </p>
          </div>
        </div>
        <Link
          href="/notifikasi"
          aria-label="Notifikasi"
          className="relative flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-primary"
        >
          <Bell className="h-5 w-5" strokeWidth={2} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />
        </Link>
      </header>

      {/* Weather card -- data dari API BMKG berdasarkan kode_wilayah di profil.
          Di-stream lewat Suspense supaya Beranda tidak menunggu BMKG. */}
      <Suspense fallback={<WeatherCardSkeleton />}>
        <WeatherCard kodeWilayah={profile?.kode_wilayah ?? null} />
      </Suspense>

      {/* Featured recommendation */}
      <section className="relative mx-6 overflow-hidden rounded-card bg-forest p-5">
        <div className="pointer-events-none absolute -right-6 -top-10 h-32 w-32 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-10 -right-4 h-28 w-28 rounded-full bg-leaf/25" />
        <div className="relative">
          <p className="font-heading text-lg font-bold text-white">Saatnya Tanam!</p>
          <p className="mt-1 max-w-[220px] text-sm leading-relaxed text-white/85">
            Ikuti jadwal tanam yang sesuai untuk kondisi lahan Anda.
          </p>
          <Link
            href="/jadwal-tanam"
            className="mt-4 inline-flex h-10 items-center rounded-button bg-white px-4 text-sm font-semibold text-forest"
          >
            Lihat Jadwal Tanam
          </Link>
        </div>
      </section>

      {/* Fitur Pertanian */}
      <section className="px-6">
        <h2 className="font-heading text-base font-bold text-primary">
          Fitur Pertanian
        </h2>
        <FeatureGrid />
      </section>

      {/* Untuk Anda */}
      <section className="pb-2">
        <h2 className="px-6 font-heading text-base font-bold text-primary">
          Untuk Anda
        </h2>
        <div className="mt-3 flex gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none] snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
          {TIPS.map(({ title, desc, icon: Icon, bg, text }) => (
            <article
              key={title}
              className="w-[240px] shrink-0 snap-start rounded-card border border-black/5 bg-card p-4 shadow-[0_2px_10px_-4px_rgba(23,35,28,0.08)]"
            >
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${bg}`}>
                <Icon className={`h-4 w-4 ${text}`} strokeWidth={2} />
              </span>
              <p className="mt-3 text-sm font-semibold text-primary">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-secondary">{desc}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
