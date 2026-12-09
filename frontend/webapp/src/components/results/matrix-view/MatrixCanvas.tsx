/**
 * MatrixCanvas.tsx
 *
 * A Recharts bubble (scatter) chart that plots the top-ranked measures on a
 * two-dimensional cost-vs-time matrix. Bubble size encodes the climate score,
 * giving a three-dimensional view of each measure's trade-offs at a glance.
 * Clicking a bubble selects the corresponding measure. While a measure is
 * selected, its bubble is drawn in the dark selection colour and all other
 * bubbles are dimmed, mirroring the highlighting of GraphViewCanvas.
 */

import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, ZAxis,
} from 'recharts';
import { useEffect, useState } from 'react';
import FullscreenPanel from '../../common/FullscreenPanel';

// --- Constants ---

/** Canvas size */
const CANVAS_HEIGHT = 600;

/** Bubble colours; identical to the node colours used by GraphViewCanvas. */
const BUBBLE_FILL      = '#67AE6E';
const BUBBLE_STROKE    = '#328E6E';
const SELECTED_FILL    = '#328E6E';
const SELECTED_STROKE  = '#1a5a4a';

/** Bubble opacity: default, while another measure is selected, and while selected. */
const OPACITY_DEFAULT  = 0.7;
const OPACITY_DIMMED   = 0.3;
const OPACITY_SELECTED = 1;

/**
 * Removes the browser focus outline from every element inside the chart.
 * Recharts renders focusable SVG elements, and a click on a bubble would
 * otherwise leave a black focus frame around the chart.
 */
const CHART_FOCUS_RESET = `
  .matrix-canvas,
  .matrix-canvas * {
    outline: none !important;
    -webkit-tap-highlight-color: transparent;
  }
`;

// --- Types ---

interface MatrixCanvasProps {
  /** Ranked measure result objects; each contains a nested measure and score fields. */
  measures: any[];
  /** ID of the currently highlighted measure; null when no selection is active. */
  selectedMeasureId: string | null;
  /** Callback fired when the user clicks a bubble (id) or the empty chart area (null). */
  onSelectMeasure: (id: string | null) => void;
  /** Canvas height in pixels. Defaults to 600. */
  height?: number;
}

interface MatrixDataPoint {
  id:           string;
  name:         string;
  /** X-axis value — implementation time in months. */
  x:            number;
  /** Y-axis value — investment cost in euros. */
  y:            number;
  /** Z-axis (bubble size) value — climate score. */
  z:            number;
  timeScore:    number;
  costScore:    number;
  climateScore: number;
}

// scale options for y-axis
type CostScale = 'linear' | 'log'

// --- Component ---

/**
 * MatrixCanvas
 *
 * Sections:
 *  - data derivation — measures mapped to MatrixDataPoint objects
 *  - CustomTooltip — formatted hover card showing cost, time, and climate score
 *  - formatCost / formatTime — axis tick formatters
 *  - handleClick — bridges Recharts click events to onSelectMeasure
 *  - Empty state — rendered when no data points are available
 *  - ScatterChart render with ZAxis bubble sizing and per-Cell selection styling
 */
const MatrixCanvas = ({
  measures,
  selectedMeasureId,
  onSelectMeasure,
  height = CANVAS_HEIGHT,
}: MatrixCanvasProps) => {

  const [costScale, setCostScale] = useState<CostScale>('linear');

  // --- Data derivation ---

  /**
   * Transforms ranked measure results into the flat MatrixDataPoint shape
   * required by Recharts. Fields default to 0 / 1 on missing data to prevent
   * the chart from breaking when results are partially populated.
   */
  const data: MatrixDataPoint[] = measures.map((item) => ({
    id:           item?.measure.id    || '',
    name:         item?.measure.title || '',
    x:            item?.investmentCost || 0,
    y:            item?.time           || 0,
    z:            item?.climateScore   || 1,
    timeScore:    item?.timeScore      || 0,
    costScore:    item?.costScore      || 0,
    climateScore: item?.climateScore   || 0,
  }));

  // --- Cost axis scale ---

  /** A logarithmic axis cannot display values ≤ 0, so only positive costs count. */
  const positiveCosts = data.map((d) => d.x).filter((cost) => cost >= 1);
  const canUseLog  = positiveCosts.length > 0;
  const isLogScale = costScale === 'log' && canUseLog;

  /** In log mode, measures without positive cost are left out of the chart. */
  const chartData   = isLogScale ? data.filter((d) => d.x >= 1) : data;
  const hiddenCount = data.length - chartData.length;

  /** Powers of ten enclosing all positive costs; used as log domain and ticks. */
  const minExp = 0;
  const maxExp = canUseLog
    ? Math.max(Math.ceil(Math.log10(Math.max(...positiveCosts))), minExp + 1)
    : 1;
  const logTicks = Array.from(
    { length: maxExp - minExp + 1 },
    (_, i) => 10 ** (minExp + i),
  );

  // --- Axis ticks ---

  /** Step width of the time axis in months. */
  const TIME_STEP = 6;

  /** Highest tick: the largest time value, rounded up to the next full step. */
  const maxTime = Math.max(...data.map((d) => d.y), TIME_STEP);
  const maxTick = Math.ceil(maxTime / TIME_STEP) * TIME_STEP;

  /** Tick positions from 0 to maxTick in steps of TIME_STEP. */
  const timeTicks = Array.from(
    { length: maxTick / TIME_STEP + 1 },
    (_, i) => i * TIME_STEP,
  );

  // --- Custom tooltip ---

  /**
   * CustomTooltip
   *
   * Renders a small card on hover showing the measure's name alongside its
   * cost (formatted as a German locale currency string), implementation time
   * in months, and climate score to one decimal place.
   */
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;

    const point = payload[0].payload as MatrixDataPoint;

    return (
      <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-200">
        <p className="font-semibold text-gray-900 mb-2 text-sm">{point.name}</p>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between gap-4">
            <span className="text-gray-600">Kosten:</span>
            <span className="font-medium text-gray-900">
              {new Intl.NumberFormat('de-DE', {
                style: 'currency',
                currency: 'EUR',
                maximumFractionDigits: 0,
              }).format(point.x)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-600">Zeit:</span>
            <span className="font-medium text-gray-900">{point.y} Monate</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-600">Klima-Score:</span>
            <span className="font-medium text-gray-900">{point.climateScore.toFixed(1)}</span>
          </div>
        </div>
      </div>
    );
  };

  // --- Axis formatters ---

  /**
   * Formats Y-axis cost tick values into human-readable shorthand.
   * Values ≥ 1 000 000 → "1.0M", values ≥ 1 000 → "10k", otherwise plain number.
   */
  const formatCost = (value: number): string => {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000)     return `${(value / 1_000).toFixed(0)}k`;
    return `${value}`;
  };

  /**
   * Formats X-axis time tick values.
   * Currently returns the raw value as a string; extracted as a named formatter
   * for consistency with formatCost and to allow future unit decoration.
   */
  const formatTime = (value: number): string => `${value}`;

  // --- Handlers ---

  /** Propagates a bubble click to the parent via onSelectMeasure. */
  const handleClick = (data: MatrixDataPoint) => {
    onSelectMeasure(data.id);
  };

  /**
   * Clears the selection when the click did not land on a bubble. Bubble clicks
   * are recognised by their Recharts symbol wrapper and left to handleClick.
   */
  const handleCanvasClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    if (target.closest('.recharts-scatter-symbol')) return;
    onSelectMeasure(null);
  };

  /** Animation is only wanted on first render and when the cost scale changes. */
  const [animate, setAnimate] = useState(true);

  useEffect(() => {
    setAnimate(true);
    const timer = window.setTimeout(() => setAnimate(false), 1000);
    return () => window.clearTimeout(timer);
  }, [costScale]);

  // --- Empty state ---

  if (data.length === 0) {
    return (
      <div
        className="w-full bg-gray-50 border-2 border-gray-200 rounded-lg flex items-center justify-center"
        style={{ height: `${height}px` }}
      >
        <div className="text-center">
          <p className="text-gray-600 font-medium mb-2">Keine Daten verfügbar</p>
          <p className="text-sm text-gray-500">Bitte führen Sie zuerst eine Berechnung durch</p>
        </div>
      </div>
    );
  }

  const hasSelection = selectedMeasureId !== null;

  return (
    <FullscreenPanel>
      {(isFullscreen) => (
        <div
          className="matrix-canvas w-full bg-white rounded-lg p-6 flex flex-col"
          style={{ height: isFullscreen ? '100%' : `${height}px` }}
          onClick={handleCanvasClick}
        >
          <style>{CHART_FOCUS_RESET}</style>

          {/* Chart legend and cost axis scale selector */}
          <div className="mb-4 flex items-center justify-center gap-6 text-xs text-gray-600">
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-5 h-5 rounded-full border"
                style={{
                  backgroundColor: BUBBLE_FILL,
                  borderColor: BUBBLE_STROKE,
                  opacity: OPACITY_DEFAULT,
                }}
              />
              <span>Bubble-Größe = Klima-Score</span>
            </div>

            {/* Stops propagation so that using the dropdown does not clear the selection */}
            <label
              className="flex items-center gap-2"
              onClick={(event) => event.stopPropagation()}
            >
              <span>Kostenskala:</span>
              <select
                value={costScale}
                onChange={(event) => setCostScale(event.target.value as CostScale)}
                className="border border-gray-300 rounded px-2 py-1 bg-white text-gray-700"
              >
                <option value="linear">Linear</option>
                <option value="log" disabled={!canUseLog}>Logarithmisch</option>
              </select>
            </label>

            {isLogScale && hiddenCount > 0 && (
              <span className="text-gray-500">
                {hiddenCount} Maßnahme(n) ohne Kosten ausgeblendet
              </span>
            )}
          </div>

          {/* Chart area — takes the remaining height below the legend */}
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart
                margin={{ top: 20, right: 30, bottom: 60, left: 80 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                
                {/* X-axis — implementation time in months */}
                <XAxis
                  type="number"
                  dataKey="y"
                  name="Zeit"
                  domain={[0, maxTick]}
                  ticks={timeTicks}
                  tickFormatter={formatTime}
                  label={{
                    value: 'Umsetzungszeit (Monate)',
                    position: 'bottom',
                    offset: 40,
                    style: { fontSize: 14, fill: '#374151' },
                  }}
                  stroke="#6b7280"
                />

                {/* Y-axis — investment cost in euros */}
                <YAxis
                  type="number"
                  dataKey="x"
                  name="Kosten"
                  scale={isLogScale ? 'log' : 'auto'}
                  domain={isLogScale ? [10 ** minExp, 10 ** maxExp] : [0, 'auto']}
                  ticks={isLogScale ? logTicks : undefined}
                  tickFormatter={formatCost}
                  label={{
                    value: 'Investitionskosten (€)',
                    angle: -90,
                    position: 'left',
                    offset: 60,
                    style: { fontSize: 14, fill: '#374151' },
                  }}
                  stroke="#6b7280"
                />

                {/* Z-axis — bubble size range [100, 500] mapped to climate score */}
                <ZAxis
                  type="number"
                  dataKey="z"
                  name="Klima-Score"
                  range={[100, 500]}
                />

                <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />

                <Scatter
                  data={chartData}
                  fill={BUBBLE_FILL}
                  isAnimationActive={animate}
                  onClick={(data) => handleClick(data as MatrixDataPoint)}
                >
                  {/* Per-bubble Cell styling — selected bubble is dark and opaque, the rest is dimmed */}
                  {chartData.map((entry, index) => {
                    const isSelected = entry.id === selectedMeasureId;
                    const opacity = isSelected
                      ? OPACITY_SELECTED
                      : hasSelection ? OPACITY_DIMMED : OPACITY_DEFAULT;

                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={isSelected ? SELECTED_FILL : BUBBLE_FILL}
                        stroke={isSelected ? SELECTED_STROKE : BUBBLE_STROKE}
                        strokeWidth={isSelected ? 3 : 1}
                        opacity={opacity}
                        cursor="pointer"
                      />
                    );
                  })}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </FullscreenPanel>
  );
};

export default MatrixCanvas;