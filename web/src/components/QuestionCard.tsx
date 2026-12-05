import { useId, useState } from 'react';
import { DecisionBadge } from './DecisionBadge';
import './QuestionCard.css';

/** One question the agent chose to ask. The agent waits; nothing else moves until it is answered. */
export function QuestionCard({ question, step, maxSteps, onAnswer, busy = false }: { question: string; step?: number; maxSteps?: number; onAnswer: (answer: string) => void; busy?: boolean }) {
  const id = useId();
  const [answer, setAnswer] = useState('');
  const send = (a: string) => { if (!busy) onAnswer(a); };
  return (
    <form className="k-question k-card" aria-label="Question from the agent" onSubmit={e => { e.preventDefault(); if (answer.trim()) send(answer.trim()); }}>
      <header className="k-question__head">
        <DecisionBadge kind="ai" />
        {step != null && maxSteps != null && <span className="k-question__step">step {step} of at most {maxSteps}</span>}
      </header>
      <label className="k-question__text" htmlFor={id}>{question}</label>
      <input id={id} className="k-question__input" type="text" maxLength={1000} value={answer} disabled={busy} autoComplete="off" onChange={e => setAnswer(e.target.value)} />
      <footer className="k-question__foot">
        <button type="button" className="k-question__skip" disabled={busy} onClick={() => send('tak tahu')}>I do not know</button>
        <button type="submit" className="k-button" disabled={busy || !answer.trim()}>{busy ? 'Sending…' : 'Answer'}</button>
      </footer>
    </form>
  );
}
