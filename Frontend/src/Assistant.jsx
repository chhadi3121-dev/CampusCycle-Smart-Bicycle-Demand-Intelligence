import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function Assistant() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("");

  const ask = () => {
    setStatus("Searching…");
    setResult(null);
    fetch(`${API}/api/ask?question=${encodeURIComponent(question)}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { setResult(d); setStatus(""); })
      .catch(() => setStatus("Could not get an answer. Type at least 3 characters and try again."));
  };

  return (
    <section>
      <h2>Ask the mobility assistant</h2>
      <input value={question} onChange={(e) => setQuestion(e.target.value)} />
      <button onClick={ask}>Ask</button>
      <p>{status}</p>
      {result && !result.enough && <p>Not enough evidence in the documents.</p>}
      {result?.passages.map((p, i) => (
        <blockquote key={i}>
          {p.text}
          <br />
          <small>Source: {p.source}{p.page ? `, page ${p.page}` : ""}</small>
        </blockquote>
      ))}
    </section>
  );
}