export type CloseButtonProps = {
   onClick: () => void;
};

export const CloseButton = ({ onClick }: CloseButtonProps) => (
   <button type="button" class="po-close" aria-label="Zavřít" onClick={onClick}>
      ×
   </button>
);
