import './ConnectorGuide.css';

// Hi3D's connector for a person's own account and points (see docs/connectors.md, checked 5 Dec 2026).
const HI3D_CONNECTOR = 'https://agent.hi3d.ai/mcp';

const STEPS: { title: string; body: string }[] = [
  { title: 'Add the connector', body: 'In an AI app that accepts custom connectors (MCP), add a new connector with the address below.' },
  { title: 'Sign in at Hi3D', body: 'The app sends you to the Hi3D sign-in page. Jobs are then paid from your own Hi3D points, not from Kitar3D.' },
  { title: 'Ask for the price first', body: 'A price check is free. Ask for it before every job and approve the exact number yourself.' },
  { title: 'Picture first, then 3D', body: 'Make the concept picture, look at it, and only then turn that picture into a 3D model. A 3D job with no picture is refused, and the picture is the cheap place to catch a bad idea.' },
  { title: 'Download straight away', body: 'The download links stop working after a while. Save the picture and the GLB file as soon as the job is done.' },
  { title: 'Make a smaller copy for the web', body: 'The model comes back very large. Kitar3D shows a reduced copy (fewer triangles, smaller textures) so the page stays fast.' },
  { title: 'Write down the job', body: 'Keep the job id and the points spent. That record is what the cost sheet adds up.' },
];

/** How to use Hi3D from an AI app with your own account. These are the steps the team itself followed; Kitar3D does not run them for you yet. */
export function ConnectorGuide({ recorded }: { /** The team's own recorded run, shown as the worked example. */ recorded?: { step: string; task_id: string; credits: number }[] }) {
  return (
    <section className="k-guide k-card" aria-label="Connector guide">
      <h2 className="k-title">Use Hi3D from your AI app</h2>
      <p>A guide, not a button. Kitar3D is not a connector itself yet, and it cannot sign in to Hi3D for you. These are the steps the team followed to make the model on the front page.</p>
      <p className="k-guide__address"><span>Connector address</span><code>{HI3D_CONNECTOR}</code></p>
      <ol className="k-guide__steps">
        {STEPS.map(s => <li key={s.title}><strong>{s.title}</strong><span>{s.body}</span></li>)}
      </ol>
      {recorded && recorded.length > 0 && (
        <div className="k-guide__run">
          <p className="k-guide__label">The team's recorded run</p>
          <ul>{recorded.map(j => <li key={j.task_id}>{j.step}: {j.credits} points · job <code>{j.task_id}</code></li>)}</ul>
        </div>
      )}
      <p className="k-muted">Your AI app may ask before each step. Say yes only to a price you have seen.</p>
    </section>
  );
}
