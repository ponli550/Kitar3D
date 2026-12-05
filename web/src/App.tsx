import { FlowDiagram } from './components/FlowDiagram';
import { diagnosisFlow } from './components/flows';

// The page is not built yet. Components are developed in Storybook: pnpm storybook.
export default function App() {
  return <main className="k-stack"><FlowDiagram title="Diagnosis" rows={diagnosisFlow} /></main>;
}
