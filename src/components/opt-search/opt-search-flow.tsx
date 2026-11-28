"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronRight, Search } from "lucide-react";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import {
  fetchBahanAktif,
  fetchBahanAktifByOptKey,
  fetchKomoditasByKategori,
  fetchOptByKomoditas,
  fetchProdukTop,
  fetchProdukTopByOptKey,
  searchOptByKategori,
  type BahanAktifResult,
  type KomoditasOption,
  type OptGroupOption,
  type OptKategori,
  type OptOption,
  type ProdukTopResult,
} from "@/lib/supabase/opt-search";

// Dua jalur menuju hasil:
//   via komoditas: komoditas -> opt -> hasil
//   via OPT:       komoditas (ketik nama hama) -> hasilOpt (gabungan semua
//                  komoditas, tanpa pilih komoditas)
type Step = "komoditas" | "opt" | "hasil" | "hasilOpt";

const GENERIC_LOAD_ERROR = "Gagal memuat data. Coba lagi.";

const KATEGORI_LABEL: Record<OptKategori, string> = {
  hama: "Hama",
  penyakit: "Penyakit",
  gulma: "Gulma",
};

// Sementara di-hardcode untuk tahap awal (komoditas utama saja).
// Saat search box diisi, pencarian tetap terbuka ke semua komoditas (lihat
// efek di bawah) -- ini cuma daftar default sebelum user mengetik apa pun.
//
// Per kategori karena data komoditas sumbernya masih banyak varian nama
// (mis. "Kakao" vs "Kakao (TBM)") dan tiap varian isinya beda: untuk tiap
// kategori dipilih ID varian yang datanya paling banyak, dan komoditas tanpa
// data di kategori itu tidak ditampilkan (mis. Terung cuma punya data hama).
// Sementara, sampai ada pengelompokan komoditas yang proper.
const DEFAULT_KOMODITAS: Record<OptKategori, KomoditasOption[]> = {
  hama: [
    { id: 2, nama: "Padi" },
    { id: 10, nama: "Jagung" },
    { id: 4, nama: "Cabai" },
    { id: 52, nama: "Kopi" },
    { id: 36, nama: "Kakao" },
    { id: 114, nama: "Terung" },
    { id: 55, nama: "Kelapa Sawit" },
    { id: 13, nama: "Karet" },
  ],
  penyakit: [
    { id: 2, nama: "Padi" },
    { id: 10, nama: "Jagung" },
    { id: 4, nama: "Cabai" },
    { id: 52, nama: "Kopi" },
    { id: 36, nama: "Kakao" },
    { id: 103, nama: "Kelapa Sawit" }, // "Pembibitan kelapa sawit"
    { id: 13, nama: "Karet" },
  ],
  gulma: [
    { id: 2, nama: "Padi" },
    { id: 10, nama: "Jagung" },
    { id: 4, nama: "Cabai" },
    { id: 39, nama: "Kopi" }, // "Budidaya kopi (TBM)"
    { id: 106, nama: "Kakao" }, // "Kakao (TBM)"
    { id: 6, nama: "Kelapa Sawit" }, // "Kelapa sawit (TBM)"
    { id: 42, nama: "Karet" }, // "Karet (TBM)"
  ],
};

// Daftar default ditampilkan urut A-Z, jadi urutan di atas bebas.
function sortByNama(list: KomoditasOption[]): KomoditasOption[] {
  return [...list].sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

type OptSearchFlowProps = {
  kategori: OptKategori;
  title: string;
  searchLabel: string;
  icon: ReactNode;
  accentBg: string;
};

export function OptSearchFlow({
  kategori,
  title,
  searchLabel,
  icon,
  accentBg,
}: OptSearchFlowProps) {
  const kategoriLabel = KATEGORI_LABEL[kategori];

  const [step, setStep] = useState<Step>("komoditas");

  // Step 1: satu kotak pencarian untuk komoditas DAN nama OPT.
  const [komoditasQuery, setKomoditasQuery] = useState("");
  const [komoditasResults, setKomoditasResults] = useState<KomoditasOption[]>([]);
  const [optGroupResults, setOptGroupResults] = useState<OptGroupOption[]>([]);
  const [komoditasLoading, setKomoditasLoading] = useState(false);
  const [komoditasError, setKomoditasError] = useState<string | null>(null);
  const [selectedKomoditas, setSelectedKomoditas] = useState<KomoditasOption | null>(null);

  // Jalur via komoditas: pilih OPT untuk komoditas terpilih.
  const [optQuery, setOptQuery] = useState("");
  const [optResults, setOptResults] = useState<OptOption[]>([]);
  const [optLoading, setOptLoading] = useState(false);
  const [optError, setOptError] = useState<string | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<OptOption | null>(null);

  // Jalur via OPT: grup OPT terpilih dari pencarian di step 1.
  const [selectedGroup, setSelectedGroup] = useState<OptGroupOption | null>(null);

  const [bahanAktif, setBahanAktif] = useState<BahanAktifResult[]>([]);
  const [bahanAktifLoading, setBahanAktifLoading] = useState(false);
  const [bahanAktifError, setBahanAktifError] = useState<string | null>(null);

  const [produkExpanded, setProdukExpanded] = useState(false);
  const [produkList, setProdukList] = useState<ProdukTopResult[] | null>(null);
  const [produkLoading, setProdukLoading] = useState(false);
  const [produkError, setProdukError] = useState<string | null>(null);

  const debouncedKomoditasQuery = useDebouncedValue(komoditasQuery, 300);
  const debouncedOptQuery = useDebouncedValue(optQuery, 300);

  useEffect(() => {
    if (step !== "komoditas") return;
    let active = true;

    async function run() {
      if (debouncedKomoditasQuery.trim() === "") {
        setKomoditasResults(sortByNama(DEFAULT_KOMODITAS[kategori]));
        setOptGroupResults([]);
        setKomoditasError(null);
        setKomoditasLoading(false);
        return;
      }

      setKomoditasLoading(true);
      setKomoditasError(null);
      // Komoditas & OPT dicari paralel. Kalau salah satu gagal, yang lain
      // tetap ditampilkan; error baru muncul kalau dua-duanya gagal.
      const [kom, opt] = await Promise.allSettled([
        // Hasil komoditas dibatasi 1 (paling cocok) karena data komoditas
        // sumbernya masih banyak varian duplikat/kotor.
        fetchKomoditasByKategori(kategori, debouncedKomoditasQuery, 1),
        searchOptByKategori(kategori, debouncedKomoditasQuery, 10),
      ]);
      if (!active) return;
      setKomoditasResults(kom.status === "fulfilled" ? kom.value : []);
      setOptGroupResults(opt.status === "fulfilled" ? opt.value : []);
      if (kom.status === "rejected" && opt.status === "rejected") {
        setKomoditasError(GENERIC_LOAD_ERROR);
      }
      setKomoditasLoading(false);
    }

    run();
    return () => {
      active = false;
    };
  }, [step, kategori, debouncedKomoditasQuery]);

  useEffect(() => {
    if (step !== "opt" || !selectedKomoditas) return;
    let active = true;

    async function run() {
      setOptLoading(true);
      setOptError(null);
      try {
        const data = await fetchOptByKomoditas(
          selectedKomoditas!.id,
          kategori,
          debouncedOptQuery,
        );
        if (active) setOptResults(data);
      } catch {
        if (active) {
          setOptResults([]);
          setOptError(GENERIC_LOAD_ERROR);
        }
      } finally {
        if (active) setOptLoading(false);
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [step, kategori, selectedKomoditas, debouncedOptQuery]);

  useEffect(() => {
    if (step !== "hasilOpt" || !selectedGroup) return;
    let active = true;
    const namaKey = selectedGroup.nama_key;

    async function run() {
      setBahanAktifLoading(true);
      setBahanAktifError(null);
      try {
        const data = await fetchBahanAktifByOptKey(kategori, namaKey, 10);
        if (active) setBahanAktif(data);
      } catch {
        if (active) {
          setBahanAktif([]);
          setBahanAktifError(GENERIC_LOAD_ERROR);
        }
      } finally {
        if (active) setBahanAktifLoading(false);
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [step, kategori, selectedGroup]);

  useEffect(() => {
    if (step !== "hasil" || !selectedKomoditas || !selectedOpt) return;
    let active = true;

    async function run() {
      setBahanAktifLoading(true);
      setBahanAktifError(null);
      try {
        const data = await fetchBahanAktif(selectedKomoditas!.id, selectedOpt!.id, kategori);
        if (active) setBahanAktif(data);
      } catch {
        if (active) {
          setBahanAktif([]);
          setBahanAktifError(GENERIC_LOAD_ERROR);
        }
      } finally {
        if (active) setBahanAktifLoading(false);
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [step, kategori, selectedKomoditas, selectedOpt]);

  function resetHasil() {
    setProdukExpanded(false);
    setProdukList(null);
  }

  function handleSelectKomoditas(k: KomoditasOption) {
    setSelectedKomoditas(k);
    setOptQuery("");
    setSelectedOpt(null);
    setStep("opt");
  }

  function handleSelectOpt(o: OptOption) {
    setSelectedOpt(o);
    resetHasil();
    setStep("hasil");
  }

  function handleSelectGroup(g: OptGroupOption) {
    setSelectedGroup(g);
    setSelectedKomoditas(null);
    setSelectedOpt(null);
    resetHasil();
    setStep("hasilOpt");
  }

  function backToStart() {
    setStep("komoditas");
    setSelectedKomoditas(null);
    setSelectedOpt(null);
    setSelectedGroup(null);
  }

  function handleBack() {
    if (step === "hasil") {
      setStep("opt");
      setSelectedOpt(null);
    } else {
      // dari "opt" atau "hasilOpt": balik ke pencarian (query tetap).
      backToStart();
    }
  }

  async function handleToggleProduk() {
    const next = !produkExpanded;
    setProdukExpanded(next);
    if (!next || produkList !== null) return;

    let load: (() => Promise<ProdukTopResult[]>) | null = null;
    if (step === "hasilOpt" && selectedGroup) {
      const namaKey = selectedGroup.nama_key;
      load = () => fetchProdukTopByOptKey(kategori, namaKey);
    } else if (step === "hasil" && selectedKomoditas && selectedOpt) {
      const komoditasId = selectedKomoditas.id;
      const optId = selectedOpt.id;
      load = () => fetchProdukTop(komoditasId, optId, kategori);
    }

    if (load) {
      setProdukLoading(true);
      setProdukError(null);
      try {
        setProdukList(await load());
      } catch {
        setProdukError(GENERIC_LOAD_ERROR);
      } finally {
        setProdukLoading(false);
      }
    }
  }

  const komoditasQueryActive = debouncedKomoditasQuery.trim() !== "";

  return (
    <div className="flex flex-col gap-4 pb-8 pt-6">
      {/* Header */}
      <header className="flex items-center gap-3 px-6">
        {step === "komoditas" ? (
          <Link
            href="/beranda"
            aria-label="Kembali ke Beranda"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-primary"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Kembali"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-primary"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2} />
          </button>
        )}
        <div className="flex items-center gap-2">
          <span className={`flex h-9 w-9 items-center justify-center rounded-full ${accentBg}`}>
            {icon}
          </span>
          <h1 className="font-heading text-lg font-bold text-primary">{title}</h1>
        </div>
      </header>

      {/* Breadcrumb */}
      {step === "hasilOpt" && selectedGroup ? (
        <div className="mx-6 rounded-2xl bg-leaf/15 px-4 py-3">
          <p className="text-sm font-semibold text-forest">{selectedGroup.nama_umum}</p>
          {selectedGroup.nama_latin ? (
            <p className="text-xs italic text-forest/70">{selectedGroup.nama_latin}</p>
          ) : null}
        </div>
      ) : selectedKomoditas ? (
        <div className="mx-6 flex items-center gap-2 rounded-2xl bg-leaf/15 px-4 py-3">
          <span className="text-sm font-semibold text-forest">{selectedKomoditas.nama}</span>
          {selectedOpt ? (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-forest/50" strokeWidth={2} />
              <span className="text-sm font-semibold text-forest">{selectedOpt.nama_umum}</span>
            </>
          ) : null}
        </div>
      ) : null}

      {step === "komoditas" ? (
        <div className="flex flex-col gap-3 px-6">
          <SearchInput
            placeholder={`Cari komoditas atau ${kategoriLabel.toLowerCase()}...`}
            value={komoditasQuery}
            onChange={setKomoditasQuery}
          />

          {komoditasLoading ? (
            <SkeletonRows count={5} />
          ) : komoditasError ? (
            <p className="py-6 text-center text-sm text-danger">{komoditasError}</p>
          ) : !komoditasQueryActive ? (
            <div className="flex flex-col gap-2">
              {komoditasResults.map((k) => (
                <SearchRow key={k.id} onClick={() => handleSelectKomoditas(k)} primary={k.nama} />
              ))}
            </div>
          ) : komoditasResults.length === 0 && optGroupResults.length === 0 ? (
            <p className="py-6 text-center text-sm text-secondary">
              Komoditas atau {kategoriLabel.toLowerCase()} tidak ditemukan.
            </p>
          ) : (
            <>
              {komoditasResults.length > 0 ? (
                <ResultSection label="Komoditas">
                  {komoditasResults.map((k) => (
                    <SearchRow
                      key={k.id}
                      onClick={() => handleSelectKomoditas(k)}
                      primary={k.nama}
                    />
                  ))}
                </ResultSection>
              ) : null}
              {optGroupResults.length > 0 ? (
                <ResultSection label={kategoriLabel}>
                  {optGroupResults.map((g) => (
                    <SearchRow
                      key={g.nama_key}
                      onClick={() => handleSelectGroup(g)}
                      primary={g.nama_umum ?? g.nama_key}
                      secondary={g.nama_latin ?? undefined}
                      meta={`${g.jumlah_komoditas} komoditas`}
                    />
                  ))}
                </ResultSection>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {step === "opt" ? (
        <StepList
          placeholder={searchLabel}
          query={optQuery}
          onQueryChange={setOptQuery}
          loading={optLoading}
          error={optError}
          emptyText="Tidak ada data terdaftar untuk komoditas ini."
          items={optResults}
          renderItem={(o) => (
            <SearchRow
              key={o.id}
              onClick={() => handleSelectOpt(o)}
              primary={o.nama_umum ?? "-"}
              secondary={o.nama_latin ?? undefined}
            />
          )}
        />
      ) : null}

      {step === "hasilOpt" && selectedGroup ? (
        <div className="flex flex-col gap-4 px-6">
          <BahanAktifCard
            title="Top 10 Bahan Aktif"
            subtitle="Dari semua komoditas, diurutkan dari jumlah produk terbanyak"
            loading={bahanAktifLoading}
            error={bahanAktifError}
            items={bahanAktif}
            emptyText={`Belum ada bahan aktif terdaftar untuk ${kategoriLabel.toLowerCase()} ini.`}
          />

          <ProdukCard
            expanded={produkExpanded}
            onToggle={handleToggleProduk}
            loading={produkLoading}
            error={produkError}
            items={produkList}
          />

          <button
            type="button"
            onClick={backToStart}
            className="self-center text-sm font-semibold text-forest"
          >
            Cari {kategoriLabel.toLowerCase()} lain
          </button>
        </div>
      ) : null}

      {step === "hasil" && selectedKomoditas && selectedOpt ? (
        <div className="flex flex-col gap-4 px-6">
          <BahanAktifCard
            title="Bahan Aktif Terdaftar"
            subtitle="Diurutkan dari yang paling banyak dipakai"
            loading={bahanAktifLoading}
            error={bahanAktifError}
            items={bahanAktif}
            emptyText="Belum ada bahan aktif terdaftar untuk kombinasi ini."
          />

          <ProdukCard
            expanded={produkExpanded}
            onToggle={handleToggleProduk}
            loading={produkLoading}
            error={produkError}
            items={produkList}
          />

          <button
            type="button"
            onClick={() => {
              backToStart();
              setKomoditasQuery("");
            }}
            className="self-center text-sm font-semibold text-forest"
          >
            Ganti komoditas
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ProdukCard({
  expanded,
  onToggle,
  loading,
  error,
  items,
}: {
  expanded: boolean;
  onToggle: () => void;
  loading: boolean;
  error: string | null;
  items: ProdukTopResult[] | null;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-black/5 bg-card">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between px-5 py-4"
      >
        <span className="text-sm font-semibold text-primary">
          Lihat rekomendasi produk
        </span>
        <ChevronDown
          className={`h-5 w-5 text-secondary transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          strokeWidth={2}
        />
      </button>

      {expanded ? (
        <div className="flex flex-col gap-3 border-t border-black/5 px-5 pb-5 pt-4">
          <p className="text-xs italic text-secondary">
            *Urutan berdasarkan status registrasi terbaru, bukan data penjualan
            atau efektivitas asli.
          </p>

          {loading ? (
            <SkeletonRows count={3} />
          ) : error ? (
            <p className="text-sm text-danger">{error}</p>
          ) : items && items.length === 0 ? (
            <p className="text-sm text-secondary">Belum ada produk terdaftar.</p>
          ) : (
            items?.map((p) => (
              <article key={p.produk_id} className="rounded-2xl bg-background p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-primary">{p.nama}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      p.berlaku ? "bg-leaf/15 text-leaf" : "bg-danger/12 text-danger"
                    }`}
                  >
                    {p.berlaku ? "Berlaku" : "Kedaluwarsa"}
                  </span>
                </div>
                {p.perusahaan ? (
                  <p className="mt-0.5 text-xs text-secondary">{p.perusahaan}</p>
                ) : null}
                {p.bahan_aktif ? (
                  <p className="mt-1.5 text-xs text-secondary">
                    Bahan aktif: {p.bahan_aktif}
                  </p>
                ) : null}
                {p.dosis ? (
                  <p className="text-xs text-secondary">Dosis: {p.dosis}</p>
                ) : null}
              </article>
            ))
          )}
        </div>
      ) : null}
    </section>
  );
}

function BahanAktifCard({
  title,
  subtitle,
  loading,
  error,
  items,
  emptyText,
}: {
  title: string;
  subtitle: string;
  loading: boolean;
  error: string | null;
  items: BahanAktifResult[];
  emptyText: string;
}) {
  return (
    <section className="rounded-card border border-black/5 bg-card p-5">
      <h2 className="font-heading text-sm font-bold text-primary">{title}</h2>
      <p className="mt-0.5 text-xs text-secondary">{subtitle}</p>

      {loading ? (
        <SkeletonRows count={3} />
      ) : error ? (
        <p className="mt-3 text-sm text-danger">{error}</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-secondary">{emptyText}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {items.map((b) => (
            <li
              key={b.nama}
              className="flex items-center justify-between rounded-xl bg-background px-3 py-2.5"
            >
              <span className="text-sm text-primary">{b.nama}</span>
              <span className="text-xs text-secondary">{b.jumlah_produk} produk</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SearchInput({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-secondary" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-12 w-full rounded-input border border-black/10 bg-card pl-11 pr-4 text-[15px] text-primary placeholder:text-secondary/70 outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/20"
      />
    </div>
  );
}

function ResultSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-secondary">
        {label}
      </h2>
      {children}
    </section>
  );
}

function StepList<T>({
  placeholder,
  query,
  onQueryChange,
  loading,
  error,
  emptyText,
  items,
  renderItem,
}: {
  placeholder: string;
  query: string;
  onQueryChange: (value: string) => void;
  loading: boolean;
  error?: string | null;
  emptyText: string;
  items: T[];
  renderItem: (item: T) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-6">
      <SearchInput placeholder={placeholder} value={query} onChange={onQueryChange} />

      <div className="flex flex-col gap-2">
        {loading ? (
          <SkeletonRows count={5} />
        ) : error ? (
          <p className="py-6 text-center text-sm text-danger">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-secondary">{emptyText}</p>
        ) : (
          items.map(renderItem)
        )}
      </div>
    </div>
  );
}

function SearchRow({
  onClick,
  primary,
  secondary,
  meta,
}: {
  onClick: () => void;
  primary: string;
  secondary?: string;
  meta?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-between gap-3 rounded-2xl border border-black/5 bg-card px-4 py-3 text-left"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-primary">{primary}</span>
        {secondary ? (
          <span className="block truncate text-xs italic text-secondary">{secondary}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {meta ? <span className="text-xs text-secondary">{meta}</span> : null}
        <ChevronRight className="h-4 w-4 text-secondary" strokeWidth={2} />
      </span>
    </button>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-2xl bg-black/5" />
      ))}
    </div>
  );
}
