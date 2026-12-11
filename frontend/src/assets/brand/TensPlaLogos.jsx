import { christmasSeasonAt } from '../../../../shared/seasons/christmasSeason.js';

const FONT_FAMILY = '"Montserrat Variable", Montserrat, sans-serif';

// Santa hat on the T of the horizontal logo, only during the Christmas season (1 Dec - 6 Jan).
function SantaHat() {
  return (
    <g data-testid="santa-hat" transform="rotate(-8 26 36)" aria-hidden="true">
      <path d="M7 34 C 9 17, 21 8, 37 9 C 36 17, 41 27, 46 34 Z" fill="#E63946" />
      <rect x="3" y="31" width="46" height="9" rx="4.5" fill="#FFFFFF" />
      <circle cx="37" cy="9" r="5.5" fill="#FFFFFF" />
    </g>
  );
}

export function TensPlaHorizontalLogo({ className = '', christmas = christmasSeasonAt().active }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 460 120"
      role="img"
      aria-label="Tens pla?"
    >
      <text x="0" y="90" fontFamily={FONT_FAMILY} fontWeight="900" fontSize="80" fill="#1A1A1A">Tens pla</text>
      <text x="380" y="100" fontFamily={FONT_FAMILY} fontWeight="900" fontSize="110" fill="#FF4D3D" transform="rotate(10 415 65)">?</text>
      {christmas && <SantaHat />}
    </svg>
  );
}

export function TensPlaStackedLogo({ className = '' }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 220"
      role="img"
      aria-label="Tens pla?"
    >
      <text x="0" y="80" fontFamily={FONT_FAMILY} fontWeight="900" fontSize="85" fill="#1A1A1A">Tens</text>
      <text x="0" y="175" fontFamily={FONT_FAMILY} fontWeight="900" fontSize="85" fill="#1A1A1A">pla</text>
      <text x="180" y="180" fontFamily={FONT_FAMILY} fontWeight="900" fontSize="140" fill="#FF4D3D" transform="rotate(5 230 130)">?</text>
    </svg>
  );
}
