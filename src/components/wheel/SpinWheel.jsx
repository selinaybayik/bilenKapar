import { useState } from 'react';
import { RotateCw } from 'lucide-react';

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSlicePath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export default function SpinWheel({ items, selectedItem, onSpinStart, onSpinEnd }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const count = items.length;
  const sliceAngle = 360 / count;

  const handleSpin = () => {
    if (spinning || count === 0) return;
    setSpinning(true);
    if (onSpinStart) onSpinStart();

    const winnerIndex = Math.floor(Math.random() * count);
    const extraTurns = 5 * 360;
    const currentMod = rotation % 360;
    const targetCenter = winnerIndex * sliceAngle + sliceAngle / 2;
    const nextAngle = rotation + extraTurns + (360 - targetCenter - currentMod);

    setRotation(nextAngle);

    setTimeout(() => {
      setSpinning(false);
      if (onSpinEnd) onSpinEnd(items[winnerIndex]);
    }, 3600);
  };

  return (
    <div className="wheel-wrapper">
      <div className="wheel-stage">
        <div className="wheel-pointer" aria-hidden="true">▼</div>

        <svg
          viewBox="0 0 320 320"
          className="wheel-svg"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? 'transform 3.6s cubic-bezier(0.16, 0.88, 0.22, 1)'
              : 'none',
          }}
        >
          {items.map((item, i) => {
            const start = i * sliceAngle;
            const end = start + sliceAngle;
            const mid = start + sliceAngle / 2;
            const textPos = polarToCartesian(160, 160, 108, mid);
            const isSelected = selectedItem?.id === item.id;

            return (
              <g key={item.id}>
                <path
                  d={createSlicePath(160, 160, 152, start, end)}
                  fill={item.color}
                  stroke={isSelected ? '#fbbf24' : '#fffdf9'}
                  strokeWidth={isSelected ? '5' : '2.5'}
                />
                <text
                  x={textPos.x}
                  y={textPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#fffdf9"
                  fontWeight="900"
                  fontSize={item.label.length > 4 ? '14' : '17'}
                  transform={`rotate(${mid}, ${textPos.x}, ${textPos.y})`}
                >
                  {item.label}
                </text>
              </g>
            );
          })}

          <circle cx="160" cy="160" r="34" fill="#1e1038" stroke="#fbbf24" strokeWidth="5" />
        </svg>

        <button
          className="wheel-center-btn"
          onClick={handleSpin}
          disabled={spinning}
          title="Çarkı Çevir"
        >
          <RotateCw size={22} className={spinning ? 'spin-icon' : ''} />
        </button>
      </div>

      <button className="btn btn-gold wheel-action-btn" onClick={handleSpin} disabled={spinning}>
        {spinning ? 'Çark Dönüyor...' : 'Çarkı Çevir!'}
      </button>
    </div>
  );
}