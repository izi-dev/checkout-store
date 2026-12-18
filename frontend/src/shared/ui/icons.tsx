import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const make = (paths: string, displayName: string) => {
  const Icon = ({ size = 20, ...props }: IconProps) => (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d={paths} />
    </svg>
  );
  Icon.displayName = displayName;
  return Icon;
};

/** Line icons (24px grid, 1.75 stroke): one visual family across the store. */
export const BagIcon = make('M6 7h12l1 13H5L6 7zM9 7V6a3 3 0 0 1 6 0v1', 'BagIcon');
export const PlusIcon = make('M12 5v14M5 12h14', 'PlusIcon');
export const MinusIcon = make('M5 12h14', 'MinusIcon');
export const CloseIcon = make('M6 6l12 12M18 6 6 18', 'CloseIcon');
export const CheckIcon = make('m5 12.5 4.5 4.5L19 7.5', 'CheckIcon');
export const TrashIcon = make('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', 'TrashIcon');
export const SearchIcon = make('M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5', 'SearchIcon');
export const TruckIcon = make(
  'M3 6h11v10H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  'TruckIcon',
);
export const ShieldIcon = make(
  'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  'ShieldIcon',
);
export const ReturnIcon = make('M4 9h11a5 5 0 0 1 0 10H8M4 9l4-4M4 9l4 4', 'ReturnIcon');
export const ArrowRightIcon = make('M5 12h14M13 6l6 6-6 6', 'ArrowRightIcon');
export const LockIcon = make('M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', 'LockIcon');
