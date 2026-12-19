import type { SVGAttributes } from 'react'
import { cn } from '../../utils/cn'

/*
 * Minimal stroke icons drawn on a 24×24 grid. Each entry is one or more SVG
 * path strings. Add icons here rather than importing an icon library.
 */
const paths = {
  dashboard: ['M4 4h6v7H4z', 'M14 4h6v4h-6z', 'M14 12h6v8h-6z', 'M4 15h6v5H4z'],
  jobs: ['M3 7h18v12H3z', 'M9 7V5h6v2', 'M3 12h18'],
  companies: ['M4 21V5l8-2v18', 'M12 9h8v12', 'M4 21h16', 'M8 8h1', 'M8 12h1', 'M8 16h1', 'M15 13h1', 'M15 17h1'],
  pipeline: ['M4 4h4v16H4z', 'M10 4h4v10h-4z', 'M16 4h4v13h-4z'],
  outreach: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
  resumes: ['M6 3h8l4 4v14H6z', 'M14 3v4h4', 'M9 13h6', 'M9 17h6'],
  profile: ['M12 12a4 4 0 100-8 4 4 0 000 8z', 'M4 21c0-4 4-6 8-6s8 2 8 6'],
  settings: ['M4 6h10', 'M18 6h2', 'M4 12h4', 'M12 12h8', 'M4 18h12', 'M20 18h0'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  chevronLeft: ['M15 6l-6 6 6 6'],
  chevronRight: ['M9 6l6 6-6 6'],
  sun: ['M12 8a4 4 0 100 8 4 4 0 000-8z', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
  moon: ['M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z'],
  search: ['M11 4a7 7 0 100 14 7 7 0 000-14z', 'M21 21l-4.3-4.3'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  bookmark: ['M6 3h12v18l-6-4-6 4z'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  plus: ['M12 5v14', 'M5 12h14'],
  mapPin: ['M12 21s-7-6.2-7-11a7 7 0 1114 0c0 4.8-7 11-7 11z', 'M12 12a2 2 0 100-4 2 2 0 000 4z'],
} as const

export type IconName = keyof typeof paths

export interface IconProps extends Omit<SVGAttributes<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 18, className, ...rest }: IconProps) {
  return (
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
      className={cn('shrink-0', className)}
      {...rest}
    >
      {paths[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
