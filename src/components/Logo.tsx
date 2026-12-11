/** Tanda aplikasi: kartu miring dengan gelombang radar. Gambar asli proyek ini, bukan logo resmi gim. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#161412" />
      <rect x="15" y="12" width="26" height="38" rx="4" transform="rotate(-10 28 31)" fill="#FACC15" stroke="#FACC15" strokeWidth="2" />
      <rect x="19" y="17" width="9" height="6" rx="1.5" transform="rotate(-10 28 31)" fill="#161412" />
      <path d="M38 44a10 10 0 0 1 10-10" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M38 52a18 18 0 0 1 18-18" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
      <circle cx="40" cy="42" r="3.5" fill="#EF4444" />
    </svg>
  )
}
