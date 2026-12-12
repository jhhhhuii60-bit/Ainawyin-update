import React, { useState } from 'react';
import { CheckCircle2, Code2, Gauge, HelpCircle } from 'lucide-react';
import type { FreeTierStatus, TierBadge, ToolItem } from '../shared/types';
import { getToolFreeTierStatus } from '../shared/logic';

export function getFreeTierVisual(status: FreeTierStatus | null) {
  switch (status) {
    case 'Miễn phí hoàn toàn':
      return {
        label: 'Miễn phí hoàn toàn',
        icon: CheckCircle2,
        badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
        panelClass: 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-200',
        iconColor: 'text-emerald-400',
        explanation: 'Sử dụng miễn phí mà không có hạn mức sử dụng bắt buộc.',
      };
    case 'Mã nguồn mở':
      return {
        label: 'Mã nguồn mở',
        icon: Code2,
        badgeClass: 'border-sky-500/35 bg-sky-500/15 text-sky-300',
        panelClass: 'border-sky-500/30 bg-sky-500/[0.08] text-sky-200',
        iconColor: 'text-sky-400',
        explanation:
          'Mã nguồn công khai theo giấy phép dự án; dịch vụ lưu trữ hoặc sử dụng trực tuyến đi kèm có thể không miễn phí.',
      };
    case 'Miễn phí có giới hạn':
      return {
        label: 'Miễn phí có giới hạn',
        icon: Gauge,
        badgeClass: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
        panelClass: 'border-amber-500/30 bg-amber-500/[0.08] text-amber-200',
        iconColor: 'text-amber-400',
        explanation:
          'Có giới hạn lượt sử dụng, số lượng tạo ảnh/video, token hoặc hạn mức theo ngày/tháng.',
      };
    default:
      return {
        label: 'Chưa xác minh',
        icon: HelpCircle,
        badgeClass: 'border-white/15 bg-white/5 text-slate-300',
        panelClass: 'border-white/15 bg-white/[0.04] text-slate-300',
        iconColor: 'text-slate-400',
        explanation: 'Trạng thái gói miễn phí chưa được xác minh.',
      };
  }
}

export function getSecondaryBadgeStyle(badge: TierBadge): string {
  if (badge === 'Không cần đăng ký') {
    return 'border-teal-500/30 bg-teal-500/10 text-teal-300';
  }
  return getFreeTierVisual(badge as FreeTierStatus).badgeClass;
}

interface FreeTierBadgeProps {
  status: FreeTierStatus | null;
  size?: 'sm' | 'md';
}

export const FreeTierBadge: React.FC<FreeTierBadgeProps> = ({ status, size = 'sm' }) => {
  const visual = getFreeTierVisual(status);
  const Icon = visual.icon;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ${visual.badgeClass} ${
        size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
      <span>{visual.label}</span>
    </span>
  );
};

interface ToolLogoProps {
  tool: Pick<ToolItem, 'name' | 'domain' | 'logoUrl'>;
  sizeClass?: string;
  imgClass?: string;
}

export const ToolLogo: React.FC<ToolLogoProps> = ({
  tool,
  sizeClass = 'h-11 w-11 rounded-xl',
  imgClass = 'h-7 w-7 object-contain',
}) => {
  const [fallbackStep, setFallbackStep] = useState<0 | 1 | 2>(tool.logoUrl ? 0 : 1);
  const primarySrc = tool.logoUrl || `/api/favicon?domain=${encodeURIComponent(tool.domain)}`;
  const faviconSrc = `/api/favicon?domain=${encodeURIComponent(tool.domain)}`;
  const activeSrc = fallbackStep === 0 ? primarySrc : faviconSrc;
  const initial = (tool.name || 'A').trim().charAt(0).toUpperCase();

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-white/10 bg-white ${sizeClass}`}
    >
      {fallbackStep < 2 ? (
        <img
          src={activeSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (fallbackStep === 0 && tool.logoUrl) {
              setFallbackStep(1);
            } else {
              setFallbackStep(2);
            }
          }}
          className={tool.logoUrl && fallbackStep === 0 ? 'h-full w-full object-cover' : imgClass}
        />
      ) : (
        <span className="text-sm font-extrabold text-slate-900" aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  );
};

export function resolvePrimaryFreeTier(tool: ToolItem): FreeTierStatus | null {
  return getToolFreeTierStatus(tool);
}
