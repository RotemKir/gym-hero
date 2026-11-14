import type { ReactNode } from 'react';
import { Panel } from '../../ui/Panel.tsx';

// One panel holds a run of plain sets, one row per set.
export function SetGroupPanel({ children }: { children: ReactNode }) {
  return (
    <Panel as="div" className="set-group">
      <ul className="set-group-rows">{children}</ul>
    </Panel>
  );
}
