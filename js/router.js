/**
 * Roteamento pelo hash da URL (#/bingos/abc). Recarregar a página mantém a tela atual
 * e os botões voltar/avançar do navegador funcionam sem servidor.
 */

/**
 * @typedef {{ path: string }} Route caminho com parâmetros, por exemplo "/bingos/:id"
 * @typedef {{ route: Route, params: Record<string, string> }} RouteMatch
 */

let routes = [];
let handleRoute = () => {};
let currentMatch = null;

/**
 * @param {Route[]} routeTable
 * @param {(match: RouteMatch | null) => void} onRoute chamado a cada mudança de rota
 */
export function startRouter(routeTable, onRoute) {
  routes = routeTable;
  handleRoute = onRoute;
  window.addEventListener('hashchange', refreshRoute);
  refreshRoute();
}

/**
 * @param {string} path
 * @param {{ replace?: boolean }} [options] replace não cria entrada no histórico (redirecionamentos)
 */
export function navigate(path, { replace = false } = {}) {
  if (path === currentPath()) {
    refreshRoute();
  } else if (replace) {
    location.replace(`#${path}`);
  } else {
    location.hash = path;
  }
}

/** Renderiza de novo a rota atual, por exemplo quando o estado do bingo mudou. */
export function refreshRoute() {
  currentMatch = matchRoute(routes, currentPath());
  handleRoute(currentMatch);
}

/** @returns {RouteMatch | null} */
export function getCurrentMatch() {
  return currentMatch;
}

/**
 * @param {Route[]} routeTable
 * @param {string} path
 * @returns {RouteMatch | null} null quando nenhuma rota corresponde
 */
export function matchRoute(routeTable, path) {
  const pathParts = splitPath(path);
  for (const route of routeTable) {
    const params = matchParts(splitPath(route.path), pathParts);
    if (params !== null) return { route, params };
  }
  return null;
}

function currentPath() {
  const path = location.hash.replace(/^#/, '');
  return path === '' ? '/' : path;
}

function splitPath(path) {
  return path.split('/').filter((part) => part !== '');
}

function matchParts(patternParts, pathParts) {
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (const [index, patternPart] of patternParts.entries()) {
    if (patternPart.startsWith(':')) {
      params[patternPart.slice(1)] = decodeURIComponent(pathParts[index]);
    } else if (patternPart !== pathParts[index]) {
      return null;
    }
  }
  return params;
}
