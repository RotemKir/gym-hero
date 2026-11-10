import type { ReactNode } from 'react';

type PanelProps = {
  as?: 'section' | 'header' | 'div';
  className?: string;
  // Names the panel as a group for assistive technology.
  label?: string;
  children: ReactNode;
};

// Three nested rings give the dark-light-dark pixel border (see docs/style-guide.html).
export function Panel({ as: Tag = 'section', className, label, children }: PanelProps) {
  return (
    <Tag
      className={className ? `panel ${className}` : 'panel'}
      {...(label ? { role: 'group', 'aria-label': label } : {})}
    >
      <div className="panel-ring-middle">
        <div className="panel-ring-inner">
          <div className="panel-body">{children}</div>
        </div>
      </div>
    </Tag>
  );
}
