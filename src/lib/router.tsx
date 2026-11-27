import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

interface RouterCtx {
  pathname: string;
  navigate: (to: string | number, opts?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterCtx | null>(null);
const ParamsContext = createContext<Record<string, string>>({});
const OutletContext = createContext<ReactNode>(null);

function normalizePath(raw: string): string {
  const clean = raw.replace(/^#/, '').split('?')[0].trim();
  if (!clean || clean === '/') return '/';
  const withSlash = clean.startsWith('/') ? clean : '/' + clean;
  return withSlash.replace(/\/+$/, '') || '/';
}

function readHashPath(): string {
  if (typeof window === 'undefined') return '/';
  return normalizePath(window.location.hash || '/');
}

export function HashRouter({ children, initialPath }: { children: ReactNode; initialPath?: string }) {
  const [pathname, setPathname] = useState<string>(() => (initialPath ? normalizePath(initialPath) : readHashPath()));

  useEffect(() => {
    if (initialPath) {
      window.location.hash = '#' + normalizePath(initialPath);
    }
    const onHash = () => setPathname(readHashPath());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, [initialPath]);

  const navigate = useCallback((to: string | number, opts?: { replace?: boolean }) => {
    if (typeof to === 'number') {
      window.history.go(to);
      return;
    }
    const next = normalizePath(to);
    setPathname(next);
    const hash = '#' + next;
    if (opts?.replace) {
      window.history.replaceState(null, '', hash);
    } else if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
  }, []);

  const value = useMemo(() => ({ pathname, navigate }), [pathname, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function MemoryRouter({
  children,
  initialEntries = ['/'],
}: {
  children: ReactNode;
  initialEntries?: string[];
}) {
  const [pathname, setPathname] = useState<string>(() => normalizePath(initialEntries[0] ?? '/'));
  const navigate = useCallback((to: string | number) => {
    if (typeof to === 'string') setPathname(normalizePath(to));
  }, []);
  const value = useMemo(() => ({ pathname, navigate }), [pathname, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useLocation(): { pathname: string } {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useLocation must be used within Router');
  return { pathname: ctx.pathname };
}

export function useNavigate() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useNavigate must be used within Router');
  return ctx.navigate;
}

export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  return useContext(ParamsContext) as T;
}

export function Outlet() {
  return <>{useContext(OutletContext)}</>;
}

export interface RouteProps {
  path?: string;
  index?: boolean;
  element?: ReactNode;
  children?: ReactNode;
}

export function Route(_props: RouteProps): ReactElement | null {
  return null;
}

function matchPattern(pattern: string, pathname: string): Record<string, string> | null {
  if (pattern === '*') return {};
  const pat = normalizePath(pattern);
  if (pat === '/' && pathname === '/') return {};
  const patParts = pat.split('/').filter(Boolean);
  const pathParts = pathname.split('/').filter(Boolean);
  if (patParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patParts.length; i++) {
    const p = patParts[i];
    const v = pathParts[i];
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(v);
    } else if (p !== v) {
      return null;
    }
  }
  return params;
}

interface FlatRoute {
  pattern: string;
  element: ReactNode;
  layout?: ReactNode;
}

function flattenRoutes(children: ReactNode, prefix = '', layout?: ReactNode): FlatRoute[] {
  const out: FlatRoute[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<RouteProps>(child)) return;
    const { path, index, element, children: nested } = child.props;
    if (nested && !path && !index) {
      out.push(...flattenRoutes(nested, prefix, element));
      return;
    }
    const fullPath = index
      ? prefix || '/'
      : path === '*'
        ? '*'
        : [prefix.replace(/\/$/, ''), (path ?? '').replace(/^\//, '')].filter(Boolean).join('/') || '/';
    if (nested) {
      out.push(...flattenRoutes(nested, fullPath, element ?? layout));
    } else {
      out.push({ pattern: fullPath, element, layout });
    }
  });
  return out;
}

export function Routes({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const routes = useMemo(() => flattenRoutes(children), [children]);

  let matched: { route: FlatRoute; params: Record<string, string> } | null = null;
  for (const r of routes) {
    if (r.pattern === '*') continue;
    const params = matchPattern(r.pattern, pathname);
    if (params) {
      matched = { route: r, params };
      break;
    }
  }
  if (!matched) {
    const fallback = routes.find((r) => r.pattern === '*');
    if (fallback) matched = { route: fallback, params: {} };
  }
  if (!matched) return null;

  const content = matched.route.layout ? (
    <OutletContext.Provider value={matched.route.element}>{matched.route.layout}</OutletContext.Provider>
  ) : (
    matched.route.element
  );

  return <ParamsContext.Provider value={matched.params}>{content}</ParamsContext.Provider>;
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
  replace?: boolean;
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, replace, onClick, children, ...rest }, ref) {
  const navigate = useNavigate();
  const target = normalizePath(to);
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(target, { replace });
  };
  return (
    <a ref={ref} href={`#${target}`} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
});

export interface NavLinkProps extends Omit<LinkProps, 'className' | 'children'> {
  end?: boolean;
  className?: string | ((state: { isActive: boolean }) => string);
  children?: ReactNode | ((state: { isActive: boolean }) => ReactNode);
}

export function NavLink({ to, end, className, children, ...rest }: NavLinkProps) {
  const { pathname } = useLocation();
  const target = normalizePath(to);
  const isActive = end || target === '/' ? pathname === target : pathname === target || pathname.startsWith(target + '/');
  const resolvedClass = typeof className === 'function' ? className({ isActive }) : className;
  const resolvedChildren = typeof children === 'function' ? children({ isActive }) : children;
  return (
    <Link to={to} aria-current={isActive ? 'page' : undefined} className={resolvedClass} {...rest}>
      {resolvedChildren}
    </Link>
  );
}
