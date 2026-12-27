import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
export default function Trend({
  series,
}: {
  series: { date: string; revenue: number }[];
}) {
  return (
    <div className="plot" aria-label="Monthly revenue in USD">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={series}
          margin={{ left: 0, right: 16, top: 16, bottom: 3 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#eceae7"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="date"
            tickFormatter={(s) =>
              new Date(s + "-01T00:00Z").toLocaleDateString("en", {
                month: "short",
                timeZone: "UTC",
              })
            }
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            minTickGap={12}
          />
          <YAxis
            tickFormatter={(v) => "$" + (v >= 1000 ? v / 1000 + "k" : v)}
            width={53}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(v) =>
              Number(v).toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
              })
            }
          />
          <Area
            isAnimationActive={false}
            dataKey="revenue"
            name="Sales"
            strokeWidth={2.6}
            stroke="#d95d24"
            fill="#fce4d5"
            type="monotone"
            dot={{ r: 3, strokeWidth: 2, fill: "white" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
