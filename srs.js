/* Kana na Mão · motor de revisão espaçada.
   Notas: 0 = Errei, 1 = Quase, 2 = Fácil.
   Estados do cartão: new (nunca visto), learning (aprendendo ou reaprendendo), review (aprendido). */
(function (root) {
  'use strict';

  var MIN = 60000, HORA = 3600000, DIA = 86400000;
  var PASSOS = [1, 10]; // passos de aprendizado, em minutos

  function novo() {
    return { s: 'new', step: 0, due: 0, ivl: 0, ease: 2.3, reps: 0, lapses: 0, visto: 0 };
  }

  function copia(c) {
    var o = {};
    for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) o[k] = c[k];
    return o;
  }

  /* Primeira vez que o cartão aparece: só apresenta e já entra em aprendizado. */
  function apresentar(c, agora) {
    c = copia(c);
    c.s = 'learning'; c.step = 0; c.visto = agora;
    c.due = agora + PASSOS[0] * MIN;
    return c;
  }

  function agendar(c, nota, agora) {
    c = copia(c);
    c.reps += 1;
    if (c.s === 'new') { c.s = 'learning'; c.step = 0; c.visto = agora; }

    if (c.s === 'learning') {
      if (nota === 0) {
        c.step = 0;
        c.due = agora + PASSOS[0] * MIN;
      } else if (nota === 1) {
        c.due = agora + (c.step === 0 ? 5 : PASSOS[c.step]) * MIN;
      } else {
        c.step += 1;
        if (c.step >= PASSOS.length) {
          c.s = 'review'; c.step = 0;
          c.ivl = c.ivl > 0 ? c.ivl : 1; // quem reaprende mantém o intervalo reduzido
          c.due = agora + c.ivl * DIA;
        } else {
          c.due = agora + PASSOS[c.step] * MIN;
        }
      }
      return c;
    }

    // revisão de cartão já aprendido
    if (nota === 0) {
      c.lapses += 1;
      c.ease = Math.max(1.3, c.ease - 0.2);
      c.ivl = Math.max(1, Math.round(c.ivl * 0.5));
      c.s = 'learning'; c.step = 0;
      c.due = agora + PASSOS[0] * MIN;
    } else if (nota === 1) {
      c.ease = Math.max(1.3, c.ease - 0.15);
      c.ivl = Math.max(c.ivl + 1, Math.round(c.ivl * 1.2));
      c.due = agora + c.ivl * DIA;
    } else {
      // +2 no mínimo para Fácil nunca empatar com Quase nos intervalos curtos
      c.ivl = Math.max(c.ivl + 2, Math.round(c.ivl * c.ease));
      c.due = agora + c.ivl * DIA;
    }
    return c;
  }

  function intervalo(ms) {
    if (ms < HORA) return Math.max(1, Math.round(ms / MIN)) + ' min';
    if (ms < DIA) return Math.round(ms / HORA) + ' h';
    var d = Math.round(ms / DIA);
    if (d < 30) return d + (d === 1 ? ' dia' : ' dias');
    var m = Math.round(d / 30);
    if (m < 12) return m + (m === 1 ? ' mês' : ' meses');
    var a = Math.round(d / 365);
    return a + (a === 1 ? ' ano' : ' anos');
  }

  function previa(c, agora) {
    return [0, 1, 2].map(function (n) { return intervalo(agendar(c, n, agora).due - agora); });
  }

  function chaveDia(t) {
    var d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fimDoDia(t) {
    var d = new Date(t);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }

  /* Fila do dia: tudo que está em aprendizado, revisões que vencem até o fim do dia (até a meta)
     e os novos que ainda cabem no limite diário. Intercala um novo a cada 3 revisões. */
  function montarFila(estado, ordem, agora) {
    var cards = estado.cards, fim = fimDoDia(agora), hoje = chaveDia(agora);
    var porDue = function (a, b) { return cards[a].due - cards[b].due; };
    var aprendendo = ordem.filter(function (k) { return cards[k].s === 'learning'; }).sort(porDue);
    var revisoes = ordem.filter(function (k) { return cards[k].s === 'review' && cards[k].due <= fim; })
      .sort(porDue).slice(0, estado.ajustes.meta);
    var jaHoje = (estado.log[hoje] && estado.log[hoje].novos) || 0;
    var vagas = Math.max(0, estado.ajustes.novosPorDia - jaHoje);
    var novos = ordem.filter(function (k) { return cards[k].s === 'new'; }).slice(0, vagas);
    var fila = aprendendo.slice(), r = revisoes.slice(), n = novos.slice();
    while (r.length || n.length) {
      for (var i = 0; i < 3 && r.length; i++) fila.push(r.shift());
      if (n.length) fila.push(n.shift());
    }
    return fila;
  }

  /* Devolve o cartão em aprendizado para a fila da sessão, mais perto ou mais longe conforme o passo. */
  function reinserir(fila, kana, c, agora) {
    var falta = c.due - agora, pos;
    if (falta <= 1.5 * MIN) pos = 3;
    else if (falta <= 6 * MIN) pos = 6;
    else pos = fila.length;
    fila.splice(Math.min(pos, fila.length), 0, kana);
    return fila;
  }

  function ativo(l) { return !!l && ((l.rev || 0) + (l.novos || 0)) > 0; }

  /* Dias seguidos com estudo. Se hoje ainda não teve estudo, conta a partir de ontem. */
  function sequencia(log, agora) {
    var d = new Date(agora);
    if (!ativo(log[chaveDia(d.getTime())])) d.setDate(d.getDate() - 1);
    var n = 0;
    while (ativo(log[chaveDia(d.getTime())])) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  var api = {
    MIN: MIN, HORA: HORA, DIA: DIA, PASSOS: PASSOS,
    novo: novo, apresentar: apresentar, agendar: agendar, intervalo: intervalo, previa: previa,
    chaveDia: chaveDia, fimDoDia: fimDoDia, montarFila: montarFila, reinserir: reinserir, sequencia: sequencia
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SRS = api;
})(typeof window !== 'undefined' ? window : globalThis);
