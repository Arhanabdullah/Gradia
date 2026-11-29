import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from "recharts";
import { chartAxis, chartTooltip } from "./ChartsConfig";
import { useChartMotion } from "./useChartMotion";
import ChartFrame from "./ChartFrame";

const previewSubjects = [
    { subject: "DSA", score: 86 },
    { subject: "DBMS", score: 78 },
    { subject: "OS", score: 82 },
    { subject: "CN", score: 74 },
    { subject: "Maths", score: 69 },
];

const SubjectPerformanceChart = ({ data }) => {
    const chartMotion = useChartMotion();
    const rows = Array.isArray(data) ? data : previewSubjects;

    return (
        <ChartFrame
            ariaLabel="Subject performance"
            filename="subject-performance"
            empty={rows.length === 0}
            emptyMessage="No subject performance data yet."
            heightClass="h-55"
        >
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={rows}
                    margin={{
                        top: 8,
                        right: 4,
                        left: 0,
                        bottom: 0,
                    }}
                >
                    <CartesianGrid
                        stroke="var(--border-subtle)"
                        strokeDasharray="2 4"
                        vertical={false}
                    />
                    <XAxis
                        dataKey="subject"
                        {...chartAxis}
                        dy={8}
                    />
                    <YAxis
                        {...chartAxis}
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        width={35}
                    />
                    <Tooltip
                        cursor={{
                            fill: "var(--primary)",
                            opacity: 0.04,
                        }}
                        {...chartTooltip}
                    />
                    <Bar
                        dataKey="score"
                        name="Score"
                        fill="var(--primary)"
                        radius={[4, 4, 0, 0]}
                        barSize={16}
                        {...chartMotion}
                    />
                </BarChart>
            </ResponsiveContainer>
        </ChartFrame>
    );
};

export default SubjectPerformanceChart;
