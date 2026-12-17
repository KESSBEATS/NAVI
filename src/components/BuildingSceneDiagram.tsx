import React from "react";

interface BuildingSceneDiagramProps {
  clinicName: string;
  addressLine: string;
  floor: string;
  parkingNote: string;
}

export function BuildingSceneDiagram({
  addressLine,
  floor,
}: BuildingSceneDiagramProps) {
  return (
    <section
      aria-label="הדמיה ויזואלית של בית הפעמון והעסקים מסביב"
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-3"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-sm font-extrabold text-[#0F172A]">
          המבנה והסביבה · בית הפעמון
        </h2>
        <span className="text-xs font-semibold text-slate-500">
          {addressLine}
        </span>
      </div>

      <svg
        viewBox="0 0 640 270"
        role="img"
        aria-label={`הדמיה של בניין בית הפעמון ב${addressLine}, ליד בנק הפועלים וחניון העצמאות`}
        className="block h-auto w-full rounded-xl bg-[#F8FAFC]"
      >
        {/* Sky & subtle horizon */}
        <rect x="0" y="0" width="640" height="205" fill="#EFF6FF" />
        <rect x="0" y="198" width="640" height="28" fill="#E2E8F0" />
        <rect x="0" y="226" width="640" height="44" fill="#334155" />

        {/* Crosswalk / dashed street line */}
        <line
          x1="24"
          y1="248"
          x2="616"
          y2="248"
          stroke="#CBD5E1"
          strokeWidth="3"
          strokeDasharray="20 14"
        />

        {/* LEFT BLOCK: Old City Shops + Bus Stop (Reger / Central Station side) */}
        <g>
          <rect
            x="22"
            y="108"
            width="164"
            height="90"
            rx="4"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
          <rect x="22" y="102" width="164" height="10" rx="2" fill="#CBD5E1" />
          {/* Shop windows */}
          <rect x="34" y="122" width="38" height="22" rx="2" fill="#F8FAFC" />
          <rect x="84" y="122" width="38" height="22" rx="2" fill="#F8FAFC" />
          <rect x="134" y="122" width="38" height="22" rx="2" fill="#F8FAFC" />
          {/* Storefronts */}
          <rect x="34" y="156" width="62" height="42" rx="2" fill="#CBD5E1" />
          <rect x="110" y="156" width="62" height="42" rx="2" fill="#CBD5E1" />
          <text
            x="104"
            y="181"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="12"
            fontWeight="700"
            fill="#334155"
          >
            חנויות רחוב העצמאות
          </text>

          {/* Sidewalk Bus Stop sign */}
          <rect x="148" y="180" width="4" height="32" fill="#1D4ED8" />
          <rect
            x="118"
            y="164"
            width="64"
            height="20"
            rx="4"
            fill="#1D4ED8"
          />
          <text
            x="150"
            y="178"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="11"
            fontWeight="800"
            fill="#FFFFFF"
          >
            תחנת אוטובוס
          </text>
        </g>

        {/* CENTER BLOCK: Beit HaPaamon (Haatzmaut 40) */}
        <g>
          {/* Main tower silhouette */}
          <rect
            x="204"
            y="34"
            width="232"
            height="164"
            rx="6"
            fill="#F5F0E6"
            stroke="#15803D"
            strokeWidth="3"
          />
          {/* Roof crown */}
          <rect x="204" y="26" width="232" height="16" rx="4" fill="#15803D" />
          <text
            x="320"
            y="38"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="11"
            fontWeight="800"
            fill="#FFFFFF"
          >
            בית הפעמון · העצמאות 40
          </text>

          {/* Upper clinic floors windows */}
          {[56, 86, 116].map((wy) => (
            <g key={wy}>
              <rect x="220" y={wy} width="40" height="18" rx="2" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1" />
              <rect x="272" y={wy} width="40" height="18" rx="2" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1" />
              <rect x="328" y={wy} width="40" height="18" rx="2" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1" />
              <rect x="380" y={wy} width="40" height="18" rx="2" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1" />
            </g>
          ))}

          {/* Floor callout strip */}
          <text
            x="320"
            y="108"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="12"
            fontWeight="800"
            fill="#15803D"
          >
            מרפאות ומשרדים · {floor}
          </text>

          {/* Ground floor left bay: Bank Hapoalim landmark */}
          <rect
            x="214"
            y="144"
            width="102"
            height="54"
            rx="3"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <rect x="214" y="144" width="102" height="16" rx="2" fill="#B91C1C" />
          <text
            x="265"
            y="156"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="11"
            fontWeight="800"
            fill="#FFFFFF"
          >
            בנק הפועלים
          </text>
          <rect x="234" y="167" width="62" height="31" rx="2" fill="#E2E8F0" />
          <text
            x="265"
            y="186"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="10"
            fontWeight="700"
            fill="#475569"
          >
            חזית הרחוב
          </text>

          {/* Ground floor right bay: Main Building Lobby Entrance 40 */}
          <rect
            x="326"
            y="144"
            width="100"
            height="54"
            rx="3"
            fill="#DCFCE7"
            stroke="#15803D"
            strokeWidth="2"
          />
          <rect x="348" y="158" width="56" height="40" rx="2" fill="#15803D" />
          <text
            x="376"
            y="175"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="11"
            fontWeight="800"
            fill="#FFFFFF"
          >
            כניסה 40
          </text>
          <text
            x="376"
            y="191"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="10"
            fontWeight="700"
            fill="#DCFCE7"
          >
            לובי ומעליות
          </text>

          {/* Pointer from sidewalk into entrance */}
          <path
            d="M376 220 L376 202"
            stroke="#15803D"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <polygon points="376,196 370,206 382,206" fill="#15803D" />
        </g>

        {/* RIGHT BLOCK: Haatzmaut Parking Lot (Market / Old City side) */}
        <g>
          <rect
            x="454"
            y="134"
            width="164"
            height="64"
            rx="6"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          {/* Parking badge */}
          <rect x="520" y="143" width="32" height="28" rx="6" fill="#1D4ED8" />
          <text
            x="536"
            y="163"
            textAnchor="middle"
            fontSize="17"
            fontWeight="900"
            fill="#FFFFFF"
          >
            P
          </text>
          <text
            x="536"
            y="188"
            textAnchor="middle"
            direction="rtl"
            unicodeBidi="plaintext"
            fontSize="12"
            fontWeight="800"
            fill="#1E3A8A"
          >
            חניון העצמאות הצמוד
          </text>
        </g>

        {/* Street direction labels on asphalt */}
        <text
          x="104"
          y="246"
          textAnchor="middle"
          direction="rtl"
          unicodeBidi="plaintext"
          fontSize="11"
          fontWeight="700"
          fill="#E2E8F0"
        >
          ← כיוון תחנה מרכזית / רגר
        </text>
        <text
          x="320"
          y="258"
          textAnchor="middle"
          direction="rtl"
          unicodeBidi="plaintext"
          fontSize="12"
          fontWeight="800"
          fill="#FFFFFF"
        >
          רחוב העצמאות
        </text>
        <text
          x="536"
          y="246"
          textAnchor="middle"
          direction="rtl"
          unicodeBidi="plaintext"
          fontSize="11"
          fontWeight="700"
          fill="#E2E8F0"
        >
          כיוון השוק / העיר העתיקה →
        </text>
      </svg>

      <p className="mt-2 px-1 text-center text-xs font-semibold text-slate-600">
        כניסה 40 נמצאת מיד מימין לסניף בנק הפועלים · בצמוד לחניון העצמאות ומול תחנת האוטובוס
      </p>
    </section>
  );
}
