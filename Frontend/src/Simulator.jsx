import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const WEATHER = ["Clear", "Mist or cloudy", "Light rain or snow", "Heavy rain or snow"];
const START = { date: "2012-12-01", hour: 8, weather: 1, temp: 20, humidity: 60, windspeed: 10, holiday: 0 };
const NUMBERS = [["hour", "Hour (0–23)"], ["temp", "Temperature (°C)"], ["humidity", "Humidity (%)"], ["windspeed", "Wind speed"]];

// ask the backend for one estimate
async function estimate(inputs) {
  const res = await fetch(`${API}/api/predict?${new URLSearchParams(inputs)}`);
  if (!res.ok) throw new Error("Request failed");
  return (await res.json()).estimate;
}

function Scenario({ name, value, onChange }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div>
      <h3>Scenario {name}</h3>
      <div className="filters">
        <label>Date<input type="date" value={value.date} onChange={set("date")} /></label>
        {NUMBERS.map(([key, text]) => (
          <label key={key}>{text}<input type="number" value={value[key]} onChange={set(key)} /></label>
        ))}
        <label>Weather
          <select value={value.weather} onChange={set("weather")}>
            {WEATHER.map((text, i) => <option key={text} value={i + 1}>{text}</option>)}
          </select>
        </label>
        <label>Holiday
          <select value={value.holiday} onChange={set("holiday")}>
            <option value={0}>No</option>
            <option value={1}>Yes</option>
          </select>
        </label>
      </div>
    </div>
  );
}

export default function Simulator() {
  const [a, setA] = useState(START);
  const [b, setB] = useState({ ...START, weather: 3, temp: 15 });
  const [result, setResult] = useState("");

  const compare = () => {
    setResult("Calculating…");
    Promise.all([estimate(a), estimate(b)])
      .then(([x, y]) => setResult(`A: ${x} rentals. B: ${y} rentals. B minus A: ${y - x}.`))
      .catch(() => setResult("Check that every field has a valid value."));
  };
  // clear the old result when an input changes
  const change = (setter) => (v) => { setter(v); setResult(""); };

  return (
    <section>
      <h2>Scenario simulator</h2>
      <Scenario name="A" value={a} onChange={change(setA)} />
      <Scenario name="B" value={b} onChange={change(setB)} />
      <p><button onClick={compare}>Compare</button></p>
      <p><strong>{result}</strong></p>
      <p>These are model estimates from 2011–2012 data, not a live forecast.</p>
    </section>
  );
}
