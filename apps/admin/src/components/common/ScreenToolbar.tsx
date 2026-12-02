import type { ComponentChildren } from 'preact';

export type ScreenToolbarProps = {
   title: string;
   action?: ComponentChildren;
};

export const ScreenToolbar = ({ title, action }: ScreenToolbarProps) => (
   <div class="toolbar">
      <h1 class="toolbar__title">{title}</h1>
      {action && <div class="toolbar__action">{action}</div>}
   </div>
);
