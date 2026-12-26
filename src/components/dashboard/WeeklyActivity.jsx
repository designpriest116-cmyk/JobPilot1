import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { format, subDays } from "date-fns";

export default function WeeklyActivity({ applications }) {
  const days = Array.from({ length: 7 }, (_, index) => subDays(new Date(), 6 - index));

  const data = days.map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const count = applications.filter((application) => {
      const created = new Date(application.created_date);
      return format(created, "yyyy-MM-dd") === key;
    }).length;
    return { day: format(day, "EEE"), date: format(day, "d MMM"), count };
  });

  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Weekly career activity</h2>
        <span className="text-[11px] text-muted-foreground">{total} added this week</span>
      </div>
      <p className="mb-4 text-[11px] text-muted-foreground">Applications and saved roles you added, by day.</p>

      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
            <Tooltip
              cursor={{ fill: "hsl(var(--secondary))" }}
              contentStyle={{
                background: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 10,
                fontSize: 11,
                color: "hsl(var(--popover-foreground))",
              }}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.date || ""}
            />
            <Bar dataKey="count" fill="hsl(var(--brand-violet))" radius={[5, 5, 0, 0]} maxBarSize={34} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}