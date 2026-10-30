import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.ts';

export function HealthPage() {
  const { data, error, isPending } = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  return (
    <main>
      <h1>Gym Hero</h1>
      {isPending && <p>Loading...</p>}
      {error && <p role="alert">Error: {error.message}</p>}
      {data && <pre>{JSON.stringify(data)}</pre>}
    </main>
  );
}
