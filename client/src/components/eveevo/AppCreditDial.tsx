/** The app's credit score dial (credit_score_find_car_screen.dart): 0–100, six bands, animated needle. */
import { motion } from "framer-motion";

const BANDS: [number, number, string][] = [
  [0, 16, "rgb(216,23,33)"], [16.8, 31.8, "rgb(242,113,15)"], [32.6, 48, "rgb(255,216,0)"],
  [49, 66, "rgb(211,224,0)"], [67, 82, "rgb(108,191,72)"], [83, 100, "rgb(0,142,52)"],
];
const CX = 150, CY = 150, R = 115;
const pt = (v: number, r = R) => {
  const a = Math.PI * (1 - v / 100);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const arc = (from: number, to: number) => {
  const [x1, y1] = pt(from), [x2, y2] = pt(to);
  return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`;
};

export function AppCreditDial({ value, band }: { value: number; band?: string }) {
  const angle = -90 + (value / 100) * 180;
  return (
    <div className="text-center">
      <svg viewBox="0 0 300 175" className="mx-auto w-full max-w-sm" role="img" aria-label={`Credit score: ${band ?? value}`}>
        {BANDS.map(([a, b, c]) => (
          <path key={a} d={arc(a, b)} stroke={c} strokeWidth={26} fill="none" />
        ))}
        <motion.g initial={{ rotate: -90 }} animate={{ rotate: angle }} transition={{ type: "spring", stiffness: 60, damping: 12, delay: 0.3 }} style={{ originX: `${CX}px`, originY: `${CY}px` }}>
          <path d={`M ${CX - 6} ${CY} L ${CX} ${CY - R + 18} L ${CX + 6} ${CY} Z`} fill="rgb(72,66,59)" />
        </motion.g>
        <circle cx={CX} cy={CY} r={11} fill="rgb(72,66,59)" />
      </svg>
      {band && <p className="-mt-2 text-2xl font-semibold text-[#12130e]">{band}</p>}
    </div>
  );
}
