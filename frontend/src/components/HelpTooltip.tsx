import React, { useState } from "react";
import { HelpCircle, Info, X } from "lucide-react";

interface HelpTooltipProps {
  text: string;
  title?: string;
}

export function HelpTooltip({ text, title }: HelpTooltipProps) {
  const [show, setShow] = useState(false);

  return (
    <span className="tooltip-wrapper">
      <button
        type="button"
        className="tooltip-trigger"
        onClick={() => setShow(!show)}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        aria-label="Help information"
      >
        <HelpCircle size={15} />
      </button>
      {show && (
        <div className="tooltip-bubble">
          {title && <div className="tooltip-title">{title}</div>}
          <div className="tooltip-text">{text}</div>
        </div>
      )}
    </span>
  );
}

interface InfoBannerProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionText?: string;
  onAction?: () => void;
  badge?: string;
}

export function InfoBanner({ title, description, icon, actionText, onAction, badge }: InfoBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="info-banner">
      <div className="info-banner-icon">{icon || <Info size={20} />}</div>
      <div className="info-banner-content">
        <div className="info-banner-header">
          <h4 className="info-banner-title">{title}</h4>
          {badge && <span className="banner-badge">{badge}</span>}
        </div>
        <p className="info-banner-desc">{description}</p>
        {actionText && onAction && (
          <button type="button" className="banner-action-btn" onClick={onAction}>
            {actionText}
          </button>
        )}
      </div>
      <button type="button" className="info-banner-close" onClick={() => setDismissed(true)} title="Dismiss hint">
        <X size={16} />
      </button>
    </div>
  );
}
