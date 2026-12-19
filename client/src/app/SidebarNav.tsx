import { NavLink } from 'react-router'
import { Icon } from '../components/icons/Icon'
import { cn } from '../utils/cn'
import { NAV_ITEMS } from './navigation'

export interface SidebarNavProps {
  collapsed: boolean
  /** Called after a link is followed, so the mobile drawer can close. */
  onNavigate?: () => void
}

/** The list of links. Used by both the desktop sidebar and the mobile drawer. */
export function SidebarNav({ collapsed, onNavigate }: SidebarNavProps) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 px-2">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          onClick={onNavigate}
          aria-label={collapsed ? item.label : undefined}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cn(
              'flex h-9 items-center gap-3 rounded-control px-2.5 text-sm font-medium transition-colors',
              collapsed && 'justify-center px-0',
              isActive
                ? 'bg-surface-hover text-text'
                : 'text-text-muted hover:bg-surface-hover hover:text-text',
            )
          }
        >
          <Icon name={item.icon} />
          {collapsed ? null : <span className="truncate">{item.label}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
