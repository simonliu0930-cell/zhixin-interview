import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  leading?: ReactNode;
  actions?: ReactNode;
}

/** 渲染统一的页面标题区，支持在主标题左侧放置独立返回按钮等前置控件。 */
export function PageHeader({ eyebrow, title, description, leading, actions }: PageHeaderProps) {
  return (
    <div className="page-heading">
      <div className="page-heading-main">
        {eyebrow && <div className="page-eyebrow">{eyebrow}</div>}
        {leading ? (
          <div className="page-title-row">
            {leading}
            <h1 className="page-title">{title}</h1>
          </div>
        ) : (
          <h1 className="page-title">{title}</h1>
        )}
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions ? <div className="heading-actions">{actions}</div> : null}
    </div>
  );
}
