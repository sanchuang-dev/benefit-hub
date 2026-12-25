import { Space, Typography } from 'antd';
import type { ReactNode } from 'react';
import { PageInfoControl } from './PageInfoHelp';

export interface PageHeaderProps {
  title: string;
  description: ReactNode;
  /** Meaningful business states only (for example 待验证 / 只读). */
  status?: ReactNode;
  /** Page-level primary actions, right aligned. */
  extra?: ReactNode;
  /** Optional page-level secondary navigation pinned to the header's bottom edge. */
  subnav?: ReactNode;
  /** Optional page-specific layout hook; the shared shell geometry stays here. */
  className?: string;
}

/**
 * One pinned header for every console page: title, explanation, optional state
 * and actions. Explanatory blue alerts are consolidated behind PageInfoControl;
 * warnings and errors stay visible in the page body.
 */
export function PageHeader({ title, description, status, extra, subnav, className }: PageHeaderProps) {
  const classes = ['page-header'];
  if (subnav) classes.push('page-header-with-subnav');
  if (className) classes.push(className);
  return (
    <header className={classes.join(' ')}>
      <div className="page-header-main">
        <div className="page-header-title">
          <Typography.Title level={2}>{title}</Typography.Title>
          {status}
          <PageInfoControl />
        </div>
        <Typography.Text type="secondary" className="page-header-description">
          {description}
        </Typography.Text>
      </div>
      {extra ? <Space className="page-header-extra">{extra}</Space> : null}
      {subnav ? <div className="page-header-subnav">{subnav}</div> : null}
    </header>
  );
}
