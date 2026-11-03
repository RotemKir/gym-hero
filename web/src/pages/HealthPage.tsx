import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.ts';
import { formatBuildInfo } from '../ui/build-info.ts';
import { Panel } from '../ui/Panel.tsx';
import { Wordmark } from '../ui/Wordmark.tsx';

export function HealthPage() {
  const { data, error, isPending } = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  return (
    <main className="page">
      <Panel as="header" tone="accent">
        <h1>
          <Wordmark />
        </h1>
      </Panel>
      <Panel>
        <h2>Server status</h2>
        {isPending && <p>Loading...</p>}
        {error && <p role="alert">Error: {error.message}</p>}
        {data && <pre>{JSON.stringify(data)}</pre>}
      </Panel>
      {data && <footer className="build-info">{formatBuildInfo(data.version, data.commit)}</footer>}
    </main>
  );
}
