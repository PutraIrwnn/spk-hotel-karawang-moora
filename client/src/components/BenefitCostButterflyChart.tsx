import { formatDecimal4 } from '@shared/moora.ts';
import type { MooraHotelResult } from '@shared/types.ts';

interface BenefitCostButterflyChartProps {
  results: MooraHotelResult[];
  selectedCode?: string | null;
  onSelectHotel?: (code: string) => void;
  title?: string;
  compact?: boolean;
}

export function BenefitCostButterflyChart({
  results,
  selectedCode,
  onSelectHotel,
  title = 'Grafik Perbandingan Benefit (+) vs Cost (-) MOORA',
  compact = false,
}: BenefitCostButterflyChartProps) {
  if (results.length === 0) {
    return null;
  }

  const maxComponent = Math.max(
    0.1,
    ...results.map((r) => Math.max(r.benefitSum, r.costSum)),
  );
  const domainMax = maxComponent * 1.12;

  const svgWidth = compact ? 480 : 760;
  const plotLeft = compact ? 168 : 226;
  const plotWidth = compact ? 196 : 368;
  const centerX = plotLeft + plotWidth / 2;
  const halfWidth = plotWidth / 2;

  const rowHeight = compact ? 32 : 34;
  const topPad = 42;
  const bottomPad = 20;
  const svgHeight = topPad + results.length * rowHeight + bottomPad;

  const magToPx = (val: number) => Math.max(0, (val / domainMax) * halfWidth);

  return (
    <section className="ledger-section print-avoid-break overflow-hidden">
      <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-4 py-3">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 ${
            compact ? 'flex-col items-start' : ''
          }`}
        >
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              {title}
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Menunjukkan seberapa besar beban Cost (&minus;) mengurangi total Benefit (+) tiap hotel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-xs bg-[var(--cost-terracotta)]" />
              Cost (&minus;)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-xs bg-[var(--brand-pine)]" />
              Benefit (+)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#1F1A16] bg-[#E8B84B]" />
              Titik Bersih Y<sub>i</sub>
            </span>
          </div>
        </div>
      </div>

      <div className={compact ? 'p-3' : 'overflow-x-auto p-3 sm:p-4'}>
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className={compact ? 'block h-auto w-full' : 'block h-auto min-w-[640px] w-full'}
          role="img"
          aria-label="Grafik kupu-kupu perbandingan komponen Benefit dan Cost MOORA"
        >
          {/* Axis labels */}
          <text
            x={plotLeft + halfWidth * 0.5}
            y="18"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#8C2D14"
          >
            &larr; Cost (&minus;)
          </text>
          <text
            x={centerX}
            y="18"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#52473E"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            0
          </text>
          <text
            x={centerX + halfWidth * 0.5}
            y="18"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#184D39"
          >
            Benefit (+) &rarr;
          </text>
          <text
            x={svgWidth - 8}
            y="18"
            textAnchor="end"
            fontSize="9.5"
            fontWeight="700"
            fill="#52473E"
          >
            Cost / Benefit
          </text>

          <line
            x1={plotLeft}
            y1="26"
            x2={plotLeft + plotWidth}
            y2="26"
            stroke="#D5CBBA"
            strokeWidth="1"
          />
          <line
            x1={centerX}
            y1="24"
            x2={centerX}
            y2={svgHeight - bottomPad + 6}
            stroke="#52473E"
            strokeWidth="1.5"
          />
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
            const cy = y + rowHeight / 2;
            const isSelected = selectedCode === item.hotel.code;
            const costW = Math.max(2, magToPx(item.costSum));
            const benW = Math.max(2, magToPx(item.benefitSum));
            const yiOffset = (item.yi / domainMax) * halfWidth;
            const yiX = Math.min(plotLeft + plotWidth - 4, Math.max(plotLeft + 4, centerX + yiOffset));

            const maxChars = compact ? 15 : 22;
            const label =
              item.hotel.name.length > maxChars
                ? `${item.hotel.name.slice(0, maxChars - 2)}..`
                : item.hotel.name;

            const costStr = compact
              ? `-${item.costSum.toFixed(3).replace('.', ',')}`
              : `-${formatDecimal4(item.costSum)}`;
            const benStr = compact
              ? `+${item.benefitSum.toFixed(3).replace('.', ',')}`
              : `+${formatDecimal4(item.benefitSum)}`;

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
                <title>
                  {`${item.hotel.code} ${item.hotel.name}: Benefit +${formatDecimal4(item.benefitSum)}, Cost -${formatDecimal4(item.costSum)}, Yi ${item.yi > 0 ? '+' : ''}${formatDecimal4(item.yi)}`}
                </title>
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
                  y={cy + 4}
                  fontSize="11"
                  fontWeight="700"
                  fill={item.rank <= 3 ? '#184D39' : '#52473E'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  #{item.rank}
                </text>
                <text
                  x={compact ? '34' : '42'}
                  y={cy + 4}
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '500'}
                  fill="#1F1A16"
                >
                  {item.hotel.code} · {label}
                </text>

                {/* Cost bar extending left from 0 */}
                <rect
                  x={centerX - costW}
                  y={cy - 7}
                  width={costW}
                  height="14"
                  rx="2.5"
                  fill="#8C2D14"
                  opacity={isSelected ? 1 : 0.88}
                />

                {/* Benefit bar extending right from 0 */}
                <rect
                  x={centerX}
                  y={cy - 7}
                  width={benW}
                  height="14"
                  rx="2.5"
                  fill="#184D39"
                  opacity={isSelected ? 1 : 0.9}
                />

                {/* Net Yi marker diamond */}
                <polygon
                  points={`${yiX},${cy - 5.5} ${yiX + 5.5},${cy} ${yiX},${cy + 5.5} ${yiX - 5.5},${cy}`}
                  fill="#E8B84B"
                  stroke="#1F1A16"
                  strokeWidth="1.2"
                />

                {/* Numeric summary column */}
                <text
                  x={svgWidth - 8}
                  y={cy + 3.5}
                  textAnchor="end"
                  fontSize={compact ? '10' : '10.5'}
                  fontWeight="600"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  <tspan fill="#8C2D14">{costStr}</tspan>
                  <tspan fill="#786B5E"> / </tspan>
                  <tspan fill="#184D39">{benStr}</tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
