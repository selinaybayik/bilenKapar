import React from "react";

export default function StudioBackdrop() {
  return (
    <div className="studio-backdrop" aria-hidden="true">
      {/* Tavan ışık barı */}
      <div className="studio-truss">
        <span className="spot-lamp l1" />
        <span className="spot-lamp l2" />
        <span className="spot-lamp l3" />
        <span className="spot-lamp l4" />
      </div>

      {/* Çapraz spot ışığı huzmeleri */}
      <div className="studio-beam beam-left" />
      <div className="studio-beam beam-right" />
      <div className="studio-beam beam-center" />

      {/* Arka plan flu dekorlar: TV & Mikrofon */}
      <svg className="studio-prop prop-tv" viewBox="0 0 120 90" fill="none">
        <rect x="8" y="14" width="104" height="62" rx="10" stroke="currentColor" strokeWidth="4" />
        <line x1="42" y1="84" x2="78" y2="84" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <line x1="60" y1="76" x2="60" y2="84" stroke="currentColor" strokeWidth="4" />
        <path d="M44 14L34 2M76 14L86 2" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>

      <svg className="studio-prop prop-mic" viewBox="0 0 80 120" fill="none">
        <rect x="26" y="10" width="28" height="48" rx="14" stroke="currentColor" strokeWidth="4" />
        <path d="M16 44C16 58 26.7 69 40 69C53.3 69 64 58 64 44" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <line x1="40" y1="69" x2="40" y2="104" stroke="currentColor" strokeWidth="4" />
        <line x1="22" y1="104" x2="58" y2="104" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>

      {/* Stüdyo sahne zemini */}
      <div className="studio-floor" />
    </div>
  );
}