import { useId, useState } from 'react';
import { DecisionBadge } from './DecisionBadge';
import './PreferenceForm.css';

/** The questions the upcycle agent asks before it designs. All are answered in one go. */
export function PreferenceForm({ questions, onAnswer, busy = false }: { questions: string[]; onAnswer: (answers: string[]) => void; busy?: boolean }) {
  const id = useId();
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ''));
  const ready = answers.every(a => a.trim());
  return (
    <form className="k-prefs k-card" aria-label="Questions from the upcycle agent" onSubmit={e => { e.preventDefault(); if (ready && !busy) onAnswer(answers.map(a => a.trim())); }}>
      <header className="k-prefs__head">
        <h2 className="k-title">What do you want to make?</h2>
        <DecisionBadge kind="ai" />
      </header>
      {questions.map((q, i) => (
        <div key={q} className="k-prefs__q">
          <label htmlFor={`${id}-${i}`}>{q}</label>
          <input id={`${id}-${i}`} type="text" maxLength={300} value={answers[i]} disabled={busy} autoComplete="off" onChange={e => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
        </div>
      ))}
      <footer className="k-prefs__foot"><button type="submit" className="k-button" disabled={!ready || busy}>{busy ? 'Designing…' : 'Design it'}</button></footer>
    </form>
  );
}
