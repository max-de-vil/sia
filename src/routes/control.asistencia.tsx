import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ControlFilters } from "@/components/control/ControlFilters";
import { controlMetrics, type AttendanceFilters } from "@/services/controlService";

export default function ControlAsistencia() {
  const [filters, setFilters] = useState<AttendanceFilters>({});
  const [bucket, setBucket] = useState<"day" | "week" | "month">("day");
  const data = useMemo(() => controlMetrics.series(filters, bucket), [filters, bucket]);

  return (
    <div className="space-y-6">
      <ControlFilters value={filters} onChange={setFilters} />

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Asistencia institucional</h3>
          <Tabs value={bucket} onValueChange={(v) => setBucket(v as any)}>
            <TabsList>
              <TabsTrigger value="day">Diaria</TabsTrigger>
              <TabsTrigger value="week">Semanal</TabsTrigger>
              <TabsTrigger value="month">Mensual</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="h-[360px]">
          <ResponsiveContainer>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="percent" stroke="var(--gold)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Registros por periodo</h3>
        <div className="h-[300px]">
          <ResponsiveContainer>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="total" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
