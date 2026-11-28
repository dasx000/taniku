import { WeatherCardSkeleton } from "@/components/beranda/weather-card";

/**
 * Kerangka Beranda, tampil instan saat navigasi ke /beranda selagi server
 * masih menyiapkan halaman (cek login + ambil profil). Bentuknya meniru
 * layout asli supaya tidak "lompat" saat konten masuk.
 */
export default function BerandaLoading() {
  return (
    <div className="flex flex-col gap-6 pt-6" aria-busy="true" aria-label="Memuat Beranda">
      <header className="flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 animate-pulse rounded-full bg-black/5" />
          <div className="flex flex-col gap-1.5">
            <div className="h-3 w-20 animate-pulse rounded bg-black/5" />
            <div className="h-4 w-32 animate-pulse rounded bg-black/5" />
          </div>
        </div>
        <div className="h-10 w-10 animate-pulse rounded-full bg-black/5" />
      </header>

      <WeatherCardSkeleton />

      <div className="mx-6 h-[150px] animate-pulse rounded-card bg-forest/15" />

      <section className="px-6">
        <div className="h-5 w-32 animate-pulse rounded bg-black/5" />
        <div className="mt-3 grid grid-cols-3 gap-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-black/5" />
          ))}
        </div>
      </section>
    </div>
  );
}
