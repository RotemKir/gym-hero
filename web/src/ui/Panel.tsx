import type { ReactNode } from 'react';

type PanelProps = {
  as?: 'section' | 'header' | 'div';
  tone?: 'panel' | 'accent';
  children: ReactNode;
};

// Three nested rings give the dark-light-dark pixel border (see docs/style-guide.html).
export function Panel({ as: Tag = 'section', tone = 'panel', children }: PanelProps) {
  const bodyClass = tone === 'accent' ? 'panel-body panel-body-accent' : 'panel-body';
  return (
    <Tag className="panel">
      <div className="panel-mid">
        <div className="panel-inner">
          <div className={bodyClass}>{children}</div>
        </div>
      </div>
    </Tag>
  );
}
