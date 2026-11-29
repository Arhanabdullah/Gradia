import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { chartAxis, chartTooltip } from "./ChartsConfig";
import { useChartMotion } from "./useChartMotion";
import ChartFrame from "./ChartFrame";

// Kept in its own module so the dashboard shell and Overview can paint before
// the charting library is downloaded.
const ResultPipelineChart = ({ data }) => {
  const chartMotion = useChartMotion();
  const rows = Array.isArray(data) ? data : [];

  return (
    <ChartFrame
      ariaLabel="Result pipeline by status"
      filename="result-pipeline"
      empty={rows.length === 0}
      emptyMessage="No result sheets match the current filters."
      heightClass="h-55"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" {...chartAxis} tick={{ ...chartAxis.tick, fontSize: 11 }} dy={8} />
          <YAxis {...chartAxis} tick={{ ...chartAxis.tick, fontSize: 11 }} allowDecimals={false} width={30} />
          <Tooltip cursor={{ fill: "var(--primary)", fillOpacity: 0.06 }} {...chartTooltip} />
          <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} barSize={26} {...chartMotion} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
};

export default ResultPipelineChart;
