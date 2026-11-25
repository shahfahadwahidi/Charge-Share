import { NavLink, Outlet, Link } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, UserRound } from 'lucide-react';
import { useAppView } from '@/hooks/use-app-view';
import { useSidebarCollapsed } from '@/hooks/use-sidebar-collapsed';
import { NAV } from '@/lib/navigation';
import { Wordmark } from '@/components/brand';
import { ViewSwitch } from '@/components/view-switch';
import { AboutPreview } from '@/components/about-preview';
import { DemoModeIndicator } from '@/components/demo-mode-indicator';
import { cn } from '@/lib/utils';
import type { NavItem } from '@/types';

const PROFILE: NavItem = { label: 'Profile', to: '/profile', icon: UserRound };

function SideLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      title={collapsed ? item.label : undefined}
      data-testid={`link-nav-${item.label.toLowerCase()}`}
      className={({ isActive }) =>
        cn(
          'relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed && 'md:justify-center md:px-0 lg:justify-start lg:px-3',
          isActive ? 'bg-foreground/[0.05] text-foreground' : 'text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span aria-hidden className={cn('absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full cs-gradient transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
          <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive && 'text-primary')} strokeWidth={1.75} />
          <span className={cn(collapsed && 'md:sr-only lg:not-sr-only')}>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ collapsed, toggle }: { collapsed: boolean; toggle: () => void }) {
  const { view } = useAppView();
  return (
    <aside
      className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar md:flex lg:w-64', collapsed ? 'md:w-[72px]' : 'md:w-64')}
      aria-label="Sidebar"
    >
      <div className={cn('flex h-16 shrink-0 items-center px-5', collapsed && 'md:justify-center md:px-0 lg:justify-start lg:px-5')}>
        <Link to="/explore" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="ChargeShare home" data-testid="link-home">
          <span className={cn(collapsed && 'md:hidden lg:inline')}><Wordmark /></span>
          <span className={cn('hidden', collapsed && 'md:inline lg:hidden')}><Wordmark collapsed /></span>
        </Link>
      </div>

      <div className={cn('px-4 pb-5', collapsed && 'md:px-3 lg:px-4')}>
        <div className={cn(collapsed && 'md:hidden lg:block')}><ViewSwitch /></div>
        {collapsed && <div className="hidden md:block lg:hidden"><ViewSwitch compact /></div>}
      </div>

      <nav className={cn('flex-1 overflow-y-auto px-4', collapsed && 'md:px-3 lg:px-4')} aria-label={view === 'driver' ? 'Driver navigation' : 'Owner navigation'}>
        <p className={cn('mb-2 px-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground/80', collapsed && 'md:sr-only lg:not-sr-only')}>
          {view === 'driver' ? 'Driving' : 'Sharing'}
        </p>
        <ul className="grid gap-0.5">
          {NAV[view].map((i) => (
            <li key={i.to}><SideLink item={i} collapsed={collapsed} /></li>
          ))}
        </ul>
      </nav>

      <div className={cn('grid gap-0.5 border-t border-sidebar-border p-4', collapsed && 'md:p-3 lg:p-4')}>
        <div className={cn(collapsed && 'md:hidden lg:block')}><AboutPreview variant="row" /></div>
        {collapsed && <div className="hidden justify-center md:flex lg:hidden"><AboutPreview variant="icon" /></div>}
        <SideLink item={PROFILE} collapsed={collapsed} />
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          data-testid="button-toggle-sidebar"
          className={cn('mt-1 hidden h-9 items-center gap-3 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex lg:hidden', collapsed && 'justify-center px-0')}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /><span>Collapse</span></>}
        </button>
      </div>
    </aside>
  );
}

function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur md:hidden">
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <Link to="/explore" aria-label="ChargeShare home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="link-home-mobile">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1">
          <DemoModeIndicator className="mr-1" />
          <AboutPreview variant="icon" />
          <NavLink
            to="/profile"
            aria-label="Profile"
            data-testid="link-profile-mobile"
            className={({ isActive }) => cn('flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', isActive ? 'border-primary/50 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}
          >
            <UserRound className="h-4 w-4" />
          </NavLink>
        </div>
      </div>
      <div className="px-4 pb-2.5"><ViewSwitch /></div>
    </header>
  );
}

function BottomNav() {
  const { view } = useAppView();
  const items = NAV[view];
  return (
    <nav
      aria-label={view === 'driver' ? 'Driver tabs' : 'Owner tabs'}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className={cn('grid', items.length === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                data-testid={`link-tab-${item.label.toLowerCase()}`}
                className={({ isActive }) =>
                  cn('relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', isActive ? 'text-foreground' : 'text-muted-foreground')
                }
              >
                {({ isActive }) => (
                  <>
                    <span aria-hidden className={cn('absolute top-0 h-[2px] w-8 rounded-full cs-gradient transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
                    <Icon className={cn('h-5 w-5', isActive && 'text-primary')} strokeWidth={1.75} />
                    <span>{item.shortLabel ?? item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AppShell() {
  const { collapsed, toggle } = useSidebarCollapsed();
  return (
    <div className="min-h-[100dvh] bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground">Skip to content</a>
      <Sidebar collapsed={collapsed} toggle={toggle} />
      <MobileHeader />
      <main id="main" className={cn('relative pb-28 transition-[padding] duration-200 md:pb-0 lg:pl-64', collapsed ? 'md:pl-[72px]' : 'md:pl-64')}>
        <DemoModeIndicator className="absolute right-8 top-2 hidden md:inline-flex lg:right-12" />
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:px-8 md:py-10 lg:px-12">
          <Outlet />
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
