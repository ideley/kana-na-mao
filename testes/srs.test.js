/* Testes do motor e dos dados. Rodar: node testes/srs.test.js */
'use strict';
var assert = require('assert');
var path = require('path');
var S = require(path.join(__dirname, '..', 'srs.js'));
var D = require(path.join(__dirname, '..', 'data.js'));

var ok = 0;
function t(nome, fn) { fn(); ok++; console.log('ok  ' + nome); }

var MIN = S.MIN, DIA = S.DIA;
var T0 = new Date(2026, 11, 11, 10, 0, 0).getTime(); // 11/12/2026 10:00, hora local

/* ---------- dados ---------- */
t('46 kana, sem repetir, na ordem de ensino', function () {
  assert.strictEqual(D.ORDEM.length, 46);
  assert.strictEqual(new Set(D.ORDEM).size, 46);
  D.ORDEM.forEach(function (k) { assert.ok(D.KANA[k], 'sem dados: ' + k); });
});
t('tabela tem os 46 uma vez cada', function () {
  var todos = [].concat.apply([], D.GRADE).filter(Boolean);
  assert.strictEqual(todos.length, 46);
  assert.strictEqual(new Set(todos).size, 46);
});
t('cada exemplo contém o próprio caractere e tem leitura e significado', function () {
  D.ORDEM.forEach(function (k) {
    var ex = D.KANA[k].ex;
    assert.ok(ex[0].indexOf(k) >= 0, k + ' não aparece em ' + ex[0]);
    assert.ok(ex[1] && ex[2], 'exemplo incompleto: ' + k);
  });
});
t('"parecida" aponta para kana que existe e é diferente', function () {
  D.ORDEM.forEach(function (k) {
    var p = D.KANA[k].parecida;
    if (p) { assert.ok(D.KANA[p], k + ' -> ' + p); assert.notStrictEqual(p, k); }
  });
});
t('palavras do desafio: só hiragana básico, sem repetir peça', function () {
  D.PALAVRAS.forEach(function (p) {
    var chars = Array.from(p[0]);
    chars.forEach(function (ch) { assert.ok(D.KANA[ch], p[0] + ' usa ' + ch); });
    assert.strictEqual(new Set(chars).size, chars.length, 'peça repetida em ' + p[0]);
    assert.ok(p[1] && p[2]);
  });
});
t('vogais e linha K já liberam pelo menos 5 palavras', function () {
  var vistos = new Set(D.LINHAS[0].kana.concat(D.LINHAS[1].kana));
  var n = D.PALAVRAS.filter(function (p) { return Array.from(p[0]).every(function (ch) { return vistos.has(ch); }); }).length;
  assert.ok(n >= 5, 'só ' + n);
});

/* ---------- motor ---------- */
t('novo: apresentar entra em aprendizado e volta em 1 min', function () {
  var c = S.apresentar(S.novo(), T0);
  assert.strictEqual(c.s, 'learning'); assert.strictEqual(c.step, 0); assert.strictEqual(c.due, T0 + MIN);
});
t('aprendizado: Fácil, Fácil forma o cartão com 1 dia', function () {
  var c = S.apresentar(S.novo(), T0);
  c = S.agendar(c, 2, T0); assert.strictEqual(c.step, 1); assert.strictEqual(c.due, T0 + 10 * MIN);
  c = S.agendar(c, 2, T0); assert.strictEqual(c.s, 'review'); assert.strictEqual(c.ivl, 1); assert.strictEqual(c.due, T0 + DIA);
});
t('aprendizado: Errei volta ao passo 0, Quase repete o passo', function () {
  var c = S.agendar(S.apresentar(S.novo(), T0), 2, T0);
  var e = S.agendar(c, 0, T0); assert.strictEqual(e.step, 0); assert.strictEqual(e.due, T0 + MIN);
  var q = S.agendar(c, 1, T0); assert.strictEqual(q.step, 1); assert.strictEqual(q.due, T0 + 10 * MIN);
  var q0 = S.agendar(S.apresentar(S.novo(), T0), 1, T0); assert.strictEqual(q0.due, T0 + 5 * MIN);
});
t('revisão: intervalos crescem e Fácil nunca empata com Quase', function () {
  var c = { s: 'review', step: 0, due: T0, ivl: 1, ease: 2.3, reps: 3, lapses: 0, visto: T0 - DIA };
  var p = S.previa(c, T0);
  assert.deepStrictEqual(p, ['1 min', '2 dias', '3 dias']);
  var ivls = [];
  for (var i = 0; i < 5; i++) { c = S.agendar(c, 2, T0); ivls.push(c.ivl); }
  assert.deepStrictEqual(ivls, [3, 7, 16, 37, 85]);
  [1, 2, 3, 5, 8, 13, 21].forEach(function (iv) {
    var base = { s: 'review', step: 0, due: T0, ivl: iv, ease: 2.3, reps: 3, lapses: 0, visto: 0 };
    assert.ok(S.agendar(base, 2, T0).ivl > S.agendar(base, 1, T0).ivl, 'empate em ' + iv);
  });
});
t('revisão: Errei reaprende e mantém metade do intervalo', function () {
  var c = { s: 'review', step: 0, due: T0, ivl: 10, ease: 2.3, reps: 5, lapses: 0, visto: 0 };
  c = S.agendar(c, 0, T0);
  assert.strictEqual(c.s, 'learning'); assert.strictEqual(c.lapses, 1); assert.strictEqual(c.ivl, 5);
  assert.ok(Math.abs(c.ease - 2.1) < 1e-9);
  c = S.agendar(S.agendar(c, 2, T0), 2, T0);
  assert.strictEqual(c.s, 'review'); assert.strictEqual(c.ivl, 5); assert.strictEqual(c.due, T0 + 5 * DIA);
});
t('facilidade nunca cai abaixo de 1,3', function () {
  var c = { s: 'review', step: 0, due: T0, ivl: 4, ease: 1.35, reps: 5, lapses: 0, visto: 0 };
  assert.strictEqual(S.agendar(c, 1, T0).ease, 1.3);
  assert.strictEqual(S.agendar(c, 0, T0).ease, 1.3);
});
t('rótulos de intervalo', function () {
  assert.strictEqual(S.intervalo(30 * 1000), '1 min');
  assert.strictEqual(S.intervalo(10 * MIN), '10 min');
  assert.strictEqual(S.intervalo(3 * 3600000), '3 h');
  assert.strictEqual(S.intervalo(DIA), '1 dia');
  assert.strictEqual(S.intervalo(16 * DIA), '16 dias');
  assert.strictEqual(S.intervalo(37 * DIA), '1 mês');
  assert.strictEqual(S.intervalo(85 * DIA), '3 meses');
  assert.strictEqual(S.intervalo(400 * DIA), '1 ano');
});

function estadoBase() {
  var cards = {};
  D.ORDEM.forEach(function (k) { cards[k] = S.novo(); });
  return { cards: cards, log: {}, ajustes: { novosPorDia: 5, meta: 20 } };
}
t('fila do primeiro dia: só os 5 primeiros novos, na ordem', function () {
  var e = estadoBase();
  assert.deepStrictEqual(S.montarFila(e, D.ORDEM, T0), ['あ', 'い', 'う', 'え', 'お']);
});
t('fila respeita novos já feitos hoje e a meta de revisões', function () {
  var e = estadoBase();
  e.log[S.chaveDia(T0)] = { rev: 4, ok: 3, novos: 3, seg: 120 };
  D.ORDEM.slice(0, 30).forEach(function (k, i) { e.cards[k] = { s: 'review', step: 0, due: T0 - i * MIN, ivl: 3, ease: 2.3, reps: 3, lapses: 0, visto: 0 }; });
  e.cards['な'] = { s: 'learning', step: 1, due: T0 + 8 * MIN, ivl: 0, ease: 2.3, reps: 2, lapses: 0, visto: T0 - 3 * MIN };
  var fila = S.montarFila(e, D.ORDEM, T0);
  assert.strictEqual(fila[0], 'な', 'aprendizado vem primeiro');
  var novos = fila.filter(function (k) { return e.cards[k].s === 'new'; });
  assert.deepStrictEqual(novos, ['ま', 'み'], 'só 2 vagas de novos, na ordem');
  var rev = fila.filter(function (k) { return e.cards[k].s === 'review'; });
  assert.strictEqual(rev.length, 20, 'meta corta as revisões');
  assert.strictEqual(new Set(fila).size, fila.length, 'sem repetidos');
});
t('revisão que vence amanhã fica fora da fila de hoje', function () {
  var e = estadoBase();
  e.ajustes.novosPorDia = 0;
  e.cards['あ'] = { s: 'review', step: 0, due: S.fimDoDia(T0) + 1, ivl: 2, ease: 2.3, reps: 2, lapses: 0, visto: 0 };
  e.cards['い'] = { s: 'review', step: 0, due: S.fimDoDia(T0) - 1, ivl: 2, ease: 2.3, reps: 2, lapses: 0, visto: 0 };
  assert.deepStrictEqual(S.montarFila(e, D.ORDEM, T0), ['い']);
});
t('reinserir: 1 min perto, 5 min mais longe, 10 min no fim', function () {
  var f = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  S.reinserir(f, 'X', { due: T0 + MIN }, T0); assert.strictEqual(f.indexOf('X'), 3);
  S.reinserir(f, 'Y', { due: T0 + 5 * MIN }, T0); assert.strictEqual(f.indexOf('Y'), 6);
  S.reinserir(f, 'Z', { due: T0 + 10 * MIN }, T0); assert.strictEqual(f[f.length - 1], 'Z');
  var curta = []; S.reinserir(curta, 'W', { due: T0 + MIN }, T0); assert.deepStrictEqual(curta, ['W']);
});
t('sequência de dias', function () {
  var log = {};
  for (var d = 0; d < 4; d++) log[S.chaveDia(T0 - d * DIA)] = { rev: 5, novos: 0 };
  assert.strictEqual(S.sequencia(log, T0), 4);
  delete log[S.chaveDia(T0)];
  assert.strictEqual(S.sequencia(log, T0), 3, 'hoje sem estudo ainda conta a partir de ontem');
  log[S.chaveDia(T0 - 2 * DIA)] = { rev: 0, novos: 0 };
  assert.strictEqual(S.sequencia(log, T0), 1, 'buraco quebra a sequência');
  assert.strictEqual(S.sequencia({}, T0), 0);
  var soNovos = {}; soNovos[S.chaveDia(T0)] = { rev: 0, novos: 2 };
  assert.strictEqual(S.sequencia(soNovos, T0), 1, 'apresentar novos conta como estudo');
});
t('chave do dia no formato AAAA-MM-DD', function () {
  assert.strictEqual(S.chaveDia(T0), '2026-12-11');
});

console.log('\n' + ok + ' testes passaram');
