/** Rutas del sidebar sin query/hash (usePathname no incluye query). */
export function stripRouteQuery(href: string): string {
  return href.split('?')[0].split('#')[0]
}

/** Indica si la ruta actual corresponde a un enlace del menú (incl. subrutas). */
export function routeMatchesPathname(pathname: string, href: string): boolean {
  const base = stripRouteQuery(href)
  if (pathname === base) return true
  if (base === '/dashboard') return false
  if (base === '/dashboard/inventario') {
    if (pathname.startsWith('/dashboard/inventario/bodega')) return false
    return pathname.startsWith(`${base}/`)
  }
  return pathname.startsWith(`${base}/`)
}

export function isSidebarItemActive(
  pathname: string,
  item: { href: string; label: string; submenu?: { href: string }[] }
): boolean {
  if (item.submenu?.some((sub) => routeMatchesPathname(pathname, sub.href))) {
    return true
  }
  if (item.label === 'Bodega') {
    return pathname.startsWith('/dashboard/inventario/bodega')
  }
  if (item.label === 'Inventario') {
    if (pathname.startsWith('/dashboard/inventario/bodega')) return false
    return (
      pathname === '/dashboard/inventario' ||
      pathname.startsWith('/dashboard/inventario/')
    )
  }
  return routeMatchesPathname(pathname, item.href)
}

export function submenuHrefKey(href: string): string {
  return stripRouteQuery(href)
}