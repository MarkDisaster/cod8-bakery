import type { ComponentChildren } from 'preact';

export type NoticeVariant = 'ok' | 'warn' | 'error';

export type Message = {
   variant: NoticeVariant;
   text: string;
};

export type NoticeProps = {
   variant?: NoticeVariant;
   /** Off inside a StatusRegion, which is the live region itself. */
   isLive?: boolean;
   children?: ComponentChildren;
};

const liveRole = (variant: NoticeVariant) => (variant === 'error' ? 'alert' : 'status');

export const Notice = ({ variant = 'ok', isLive = true, children }: NoticeProps) => (
   <div class={`notice notice--${variant}`} role={isLive ? liveRole(variant) : undefined}>
      {children}
   </div>
);
