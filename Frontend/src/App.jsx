import { useEffect, useState } from "react";
import Assistant from "./Assistant.jsx";
import Simulator from "./Simulator.jsx";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
// season codes in train.csv follow calendar quarters
const SEASONS = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];
const WEATHER = ["Clear", "Mist or cloudy", "Light rain or snow", "Heavy rain or snow"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

async function getJSON(path, params) {
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`);
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

function Field({ label, value, onChange, options, ...input }) {
  return (
    <label>{label}
      {options ? (
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      ) : <input value={value} onChange={(e) => onChange(e.target.value)} {...input} />}
    </label>
  );
}

function Chart({ title, data, type = "bar", names, lines = ["avg"] }) {
  const C = type === "line" ? LineChart : BarChart;
  return (
    <section>
      <h2>{title}</h2>
      <ResponsiveContainer width="100%" height={260}>
        <C data={data.map((d) => ({ ...d, name: names ? names(d.name) : d.name }))}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip />
          {lines.length > 1 && <Legend />}
          {lines.map((k, i) => type === "line"
            ? <Line key={k} dataKey={k} stroke={["#0f766e", "#c2410c"][i]} dot={false} />
            : <Bar key={k} dataKey={k} fill="#0f766e" />)}
        </C>
      </ResponsiveContainer>
    </section>
  );
}

function Predict() {
  const [f, setF] = useState({ date: "2012-12-01", hour: 8, weather: 1, temp: 20, humidity: 60, windspeed: 10, holiday: 0 });
  const [result, setResult] = useState("");
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setResult(""); };
  const run = () => getJSON("/api/predict", f)
    .then((r) => setResult(`Model estimate: ${r.estimate} rentals in that hour`))
    .catch(() => setResult("Check that every field has a valid value."));

  return (
    <section>
      <h2>Estimate demand</h2>
      <div className="filters">
        <Field label="Date" type="date" value={f.date} onChange={set("date")} />
        <Field label="Hour (0–23)" type="number" min="0" max="23" value={f.hour} onChange={set("hour")} />
        <Field label="Weather" value={f.weather} onChange={set("weather")} options={WEATHER.map((t, i) => [i + 1, t])} />
        <Field label="Temperature (°C)" type="number" value={f.temp} onChange={set("temp")} />
        <Field label="Humidity (%)" type="number" value={f.humidity} onChange={set("humidity")} />
        <Field label="Wind speed" type="number" value={f.windspeed} onChange={set("windspeed")} />
        <Field label="Holiday" value={f.holiday} onChange={set("holiday")} options={[[0, "No"], [1, "Yes"]]} />
        <button onClick={run}>Estimate</button>
      </div>
      <p><strong>{result}</strong></p>
      <p>This is a model estimate from 2011–2012 data, not a live forecast.</p>
    </section>
  );
}

export default function App() {
  const [filters, setFilters] = useState({ start: "", end: "", season: 0, weather: 0, workingday: -1, page: 1 });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const set = (k) => (v) => setFilters({ ...filters, page: 1, [k]: v });

  useEffect(() => {
    let current = true; // ignore replies to older filter choices
    getJSON("/api/dashboard", filters)
      .then((d) => { if (current) { setData(d); setError(""); } })
      .catch(() => current && setError("Cannot load data. Check that the backend is running."));
    return () => { current = false; };
  }, [filters]);

  if (!data) return <main><p>{error || "Loading rental data…"}</p></main>;
  const [min, max] = data.range;
  const k = data.kpis;
  const max_heat = data.empty ? 1 : Math.max(...data.heatmap.map((c) => c.avg));

  return (
    <main>
      <h1>CampusCycle demand</h1>
      {error && <p>{error}</p>}
      <div className="filters">
        <Field label="From" type="date" min={min} max={max} value={filters.start} onChange={set("start")} />
        <Field label="To" type="date" min={min} max={max} value={filters.end} onChange={set("end")} />
        <Field label="Season" value={filters.season} onChange={set("season")} options={[[0, "All"], ...SEASONS.map((t, i) => [i + 1, t])]} />
        <Field label="Weather" value={filters.weather} onChange={set("weather")} options={[[0, "All"], ...WEATHER.map((t, i) => [i + 1, t])]} />
        <Field label="Day type" value={filters.workingday} onChange={set("workingday")} options={[[-1, "All"], [1, "Working day"], [0, "Weekend or holiday"]]} />
      </div>

      {data.empty ? <p>No records match. Widen the dates or choose “All”.</p> : (
        <>
          <dl>
            {[["Total rentals", k.total.toLocaleString()], ["Average per hour", k.perHour],
              ["Average per recorded day", k.perDay.toLocaleString()], ["Peak hour", `${k.peakHour}:00`],
              ["Date coverage", `${k.from} to ${k.to}`]].map(([t, v]) => (
              <div key={t}><dt>{t}</dt><dd>{v}</dd></div>
            ))}
          </dl>

          <Chart title="Average rentals by hour: working vs weekend or holiday" type="line" data={data.hourly} lines={["working", "nonWorking"]} />
          <Chart title="Average hourly rentals by month" type="line" data={data.monthly} />
          <Chart title="Average hourly rentals by weather" data={data.weather} names={(n) => WEATHER[n - 1]} />

          <section>
            <h2>Demand by day and hour</h2>
            <div className="scroll">
              <div className="heat">
                {DAYS.map((day, d) => [
                  <b key={day}>{day}</b>,
                  ...Array.from({ length: 24 }, (_, h) => {
                    const c = data.heatmap.find((x) => x.day === d && x.hour === h);
                    return <i key={day + h} title={`${day} ${h}:00, ${c ? c.avg : "no data"}`}
                      style={{ background: c ? `rgba(15,118,110,${0.08 + 0.92 * c.avg / max_heat})` : "transparent" }} />;
                  }),
                ])}
                <b />{Array.from({ length: 24 }, (_, h) => <small key={h}>{h}</small>)}
              </div>
            </div>
          </section>

          <section>
            <h2>Records</h2>
            <div className="scroll">
              <table>
                <thead><tr>{Object.keys(data.rows[0] || {}).map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{data.rows.map((r) => <tr key={r.datetime}>{Object.entries(r).map(([c, v]) => <td key={c}>{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <button disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button>
            <span> Page {filters.page} of {data.pages} </span>
            <button disabled={filters.page >= data.pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
          </section>
        </>
      )}

      <Predict />
      <Simulator />
      <Assistant />
      <p>Linear Regression on the latest 20% of records: MAE {data.metrics.mae}, RMSE {data.metrics.rmse}, R² {data.metrics.r2}.</p>
    </main>
  );
}
