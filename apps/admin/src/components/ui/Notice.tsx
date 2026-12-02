import type { ComponentChildren } from 'preact';

export type NoticeKind = 'ok' | 'warn' | 'error';

export type Message = {
   kind: NoticeKind;
   text: string;
};

export type NoticeProps = {
   kind?: NoticeKind;
   /** Off inside a StatusRegion, which is the live region itself. */
   isLive?: boolean;
   children?: ComponentChildren;
};

const liveRole = (kind: NoticeKind) => (kind === 'error' ? 'alert' : 'status');

export const Notice = ({ kind = 'ok', isLive = true, children }: NoticeProps) => (
   <div class={`notice notice--${kind}`} role={isLive ? liveRole(kind) : undefined}>
      {children}
   </div>
);
