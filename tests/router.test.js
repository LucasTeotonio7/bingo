import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchRoute } from '../js/router.js';

const routes = [
  { path: '/' },
  { path: '/bingos' },
  { path: '/bingos/:id' },
  { path: '/bingos/:id/editar' },
];

test('encontra a rota exata e extrai parâmetros', () => {
  assert.equal(matchRoute(routes, '/').route, routes[0]);
  assert.equal(matchRoute(routes, '/bingos').route, routes[1]);
  assert.deepEqual(matchRoute(routes, '/bingos/abc-123'), { route: routes[2], params: { id: 'abc-123' } });
  assert.deepEqual(matchRoute(routes, '/bingos/abc/editar').params, { id: 'abc' });
});

test('ignora barras repetidas ou no final e decodifica parâmetros', () => {
  assert.equal(matchRoute(routes, '/bingos/').route, routes[1]);
  assert.deepEqual(matchRoute(routes, '//bingos//a%20b').params, { id: 'a b' });
});

test('devolve null para caminhos desconhecidos', () => {
  assert.equal(matchRoute(routes, '/desconhecido'), null);
  assert.equal(matchRoute(routes, '/bingos/abc/apagar'), null);
});
