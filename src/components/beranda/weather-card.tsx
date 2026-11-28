import Link from "next/link";
import { CloudRain, CloudSun, Droplets, MapPin, Wind } from "lucide-react";
import { WeatherIcon } from "@/components/weather-icon";
import { WeatherStat } from "@/components/weather-stat";
import { getWeatherByKodeWilayah } from "@/lib/bmkg";

/**
 * Kartu cuaca Beranda. Dipisah jadi async component sendiri supaya bisa
 * dibungkus <Suspense>: fetch ke BMKG (bisa 1-2 detik kalau cache habis)
 * tidak menahan render bagian Beranda lainnya.
 */
export async function WeatherCard({ kodeWilayah }: { kodeWilayah: string | null }) {
  const weather = kodeWilayah ? await getWeatherByKodeWilayah(kodeWilayah) : null;

  if (!weather) {
    return (
      <div className="mx-6 flex items-center gap-3 rounded-card bg-weather/12 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-weather/20">
          <CloudSun className="h-5 w-5 text-weather" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">Cuaca belum tersedia</p>
          <p className="mt-0.5 text-xs text-secondary">
            Lengkapi domisili di profil untuk melihat prakiraan cuaca lokasi Anda.
          </p>
        </div>
        <Link
          href="/profil/edit"
          className="shrink-0 rounded-button bg-forest px-3 py-2 text-xs font-semibold text-white"
        >
          Atur
        </Link>
      </div>
    );
  }

  return (
    <Link href="/cuaca" className="mx-6 block rounded-card bg-weather/12 p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-secondary">Cuaca Hari Ini</p>
          <p className="mt-1 font-heading text-base font-bold text-primary">
            {weather.current.deskripsi}
          </p>
          <p className="mt-2 flex items-center gap-1 text-xs text-secondary">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
            {weather.lokasiText}
          </p>
        </div>
        <div className="flex flex-col items-end">
          <WeatherIcon deskripsi={weather.current.deskripsi} />
          <p className="mt-1 font-heading text-3xl font-bold text-primary">
            {weather.current.suhu}°C
          </p>
          <p className="text-xs text-secondary">
            {weather.current.suhuMin}° - {weather.current.suhuMax}°
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-black/10 pt-3">
        <WeatherStat icon={Droplets} label="Kelembapan" value={`${weather.current.kelembapan}%`} />
        <WeatherStat icon={Wind} label="Angin" value={`${weather.current.anginKmj} km/j`} />
        <WeatherStat icon={CloudRain} label="Curah Hujan" value={`${weather.current.curahHujanMm} mm`} />
      </div>
    </Link>
  );
}

/** Placeholder seukuran kartu cuaca selama data BMKG dimuat. */
export function WeatherCardSkeleton() {
  return <div className="mx-6 h-[170px] animate-pulse rounded-card bg-weather/12" />;
}
