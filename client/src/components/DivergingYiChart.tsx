import { formatDecimal4 } from '@shared/moora.ts';
import type { MooraHotelResult } from '@shared/types.ts';

interface DivergingYiChartProps {
  results: MooraHotelResult[];
  selectedCode?: string | null;
  onSelectHotel?: (code: string) => void;
  title?: string;
  compact?: boolean;
}

export function DivergingYiChart({
  results,
  selectedCode,
  onSelectHotel,
  title = 'Distribusi Nilai Optimasi MOORA (Yi = Benefit - Cost)',
  compact = false,
}: DivergingYiChartProps) {
  if (results.length === 0) {
    return null;
  }

  const minYi = Math.min(0, ...results.map((r) => r.yi));
  const maxYi = Math.max(0, ...results.map((r) => r.yi));
  const rawSpan = Math.max(0.05, maxYi - minYi);
  const domainMin = Math.min(-0.02, minYi - rawSpan * 0.08);
  const domainMax = Math.max(0.04, maxYi + rawSpan * 0.12);
  const domainSpan = domainMax - domainMin;

  const svgWidth = compact ? 460 : 760;
  const plotLeft = compact ? 186 : 268;
  const plotWidth = compact ? 196 : 382;
  const zeroX = plotLeft + ((0 - domainMin) / domainSpan) * plotWidth;

  const rowHeight = compact ? 32 : 34;
  const topPad = 40;
  const bottomPad = 20;
  const svgHeight = topPad + results.length * rowHeight + bottomPad;

  const valueToX = (val: number) => plotLeft + ((val - domainMin) / domainSpan) * plotWidth;

  return (
    <section className="ledger-section print-avoid-break overflow-hidden">
      <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-4 py-3">
        <div className={`flex flex-wrap items-center justify-between gap-2 ${compact ? 'flex-col items-start' : ''}`}>
          <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            {title}
          </h3>
          <div className="flex items-center gap-4 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-xs bg-[var(--brand-pine)]" />
              Positif (Y<sub>i</sub> &ge; 0)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-xs bg-[var(--cost-terracotta)]" />
              Negatif (Y<sub>i</sub> &lt; 0)
            </span>
          </div>
        </div>
      </div>

      <div className={compact ? 'p-3' : 'overflow-x-auto p-3 sm:p-4'}>
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className={compact ? 'block h-auto w-full' : 'block h-auto min-w-[640px] w-full'}
          role="img"
          aria-label="Grafik batang diverging nilai optimasi MOORA positif dan negatif"
        >
          <text
            x={zeroX}
            y="18"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#52473E"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            0,0000
          </text>
          <line x1={plotLeft} y1="26" x2={plotLeft + plotWidth} y2="26" stroke="#D5CBBA" strokeWidth="1" />
          <line x1={zeroX} y1="24" x2={zeroX} y2={svgHeight - bottomPad + 6} stroke="#52473E" strokeWidth="1.5" />

          <line
            x1={plotLeft}
            y1="26"
            x2={plotLeft}
            y2={svgHeight - bottomPad + 6}
            stroke="#E2D9C8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line
            x1={plotLeft + plotWidth}
            y1="26"
            x2={plotLeft + plotWidth}
            y2={svgHeight - bottomPad + 6}
            stroke="#E2D9C8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {results.map((item, idx) => {
            const y = topPad + idx * rowHeight;
            const barCenterY = y + rowHeight / 2;
            const isSelected = selectedCode === item.hotel.code;
            const isNegative = item.yi < 0;
            const valX = valueToX(item.yi);
            const barX = isNegative ? valX : zeroX;
            const barW = Math.max(2, Math.abs(valX - zeroX));
            const maxChars = compact ? 14 : 26;
            const label =
              item.hotel.name.length > maxChars
                ? `${item.hotel.name.slice(0, maxChars - 2)}..`
                : item.hotel.name;

            return (
              <g
                key={item.hotel.code}
                onClick={onSelectHotel ? () => onSelectHotel(item.hotel.code) : undefined}
                onKeyDown={
                  onSelectHotel
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectHotel(item.hotel.code);
                        }
                      }
                    : undefined
                }
                role={onSelectHotel ? 'button' : undefined}
                tabIndex={onSelectHotel ? 0 : undefined}
                aria-label={
                  onSelectHotel
                    ? `Pilih ${item.hotel.name} peringkat ${item.rank}`
                    : undefined
                }
                style={{ cursor: onSelectHotel ? 'pointer' : 'default' }}
              >
                <rect
                  x="4"
                  y={y + 2}
                  width={svgWidth - 8}
                  height={rowHeight - 4}
                  rx="6"
                  fill={isSelected ? '#E4F1EB' : idx % 2 === 1 ? '#F8F4EC' : 'transparent'}
                />
                <text
                  x="10"
                  y={barCenterY + 4}
                  fontSize="11"
                  fontWeight="700"
                  fill={item.rank <= 3 ? '#184D39' : '#52473E'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  #{item.rank}
                </text>
                <text
                  x={compact ? '36' : '46'}
                  y={barCenterY + 4}
                  fontSize="11"
                  fontWeight="700"
                  fill="#1F1A16"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {item.hotel.code}
                </text>
                <text
                  x={compact ? '66' : '84'}
                  y={barCenterY + 4}
                  fontSize={compact ? '11' : '11.5'}
                  fontWeight={isSelected ? '700' : '500'}
                  fill="#1F1A16"
                >
                  {label}
                </text>

                <rect
                  x={barX}
                  y={y + 8}
                  width={barW}
                  height={rowHeight - 16}
                  rx="3"
                  fill={isNegative ? '#8C2D14' : '#184D39'}
                  opacity={isSelected ? 1 : 0.9}
                />

                <text
                  x={svgWidth - 10}
                  y={barCenterY + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="700"
                  fill={isNegative ? '#8C2D14' : '#184D39'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {item.yi > 0 ? '+' : ''}
                  {formatDecimal4(item.yi)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
