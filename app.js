/* Kana na Mão · app de hiragana (protótipo 0.2).
   Telas: boas-vindas, hoje, sessão, fim, tabela e desafio do kit. O progresso fica no localStorage. */
(function () {
  'use strict';

  var D = window.KANA_DADOS, S = window.SRS;
  var CHAVE = 'kana-na-mao:v1';
  var ORDEM = D.ORDEM, TOTAL = ORDEM.length;
  var q = new URLSearchParams(location.search);
  var DEMO = q.has('demo');
  var raiz = document.documentElement;
  var $tela = document.getElementById('tela');
  var $tab = document.getElementById('tabbar');
  var $sheet = document.getElementById('sheet');
  var $sheetCorpo = document.getElementById('sheet-corpo');

  var estado, tela = 'hoje', sessao = null, resumo = null, desafio = null, sheetAberto = null, confirmandoZerar = false;
  var VERSAO = '0.2.0';

  /* Teste com alunos: o progresso vai para um Google Forms da conta da Code, com o código do kit (A01 a A10), sem nome. */
  var TESTE = {
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSc6YrEGccGMmCcNfO4dHpp1rLxyVxW1tl-Qb6iXaCJ8FBrhTA/formResponse',
    campos: { aluno: 'entry.265923727', evento: 'entry.1707495774', aprendidos: 'entry.790278549', sequencia: 'entry.1454494154',
      detalhes: 'entry.1576930730', dia: 'entry.1030667961', dias: 'entry.1319735802' }
  };
  var despachando = false;

  var ROTULO = { new: 'Novo', learning: 'Aprendendo', review: 'Aprendido', master: 'Dominado' };

  var IC = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    som: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    chama: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-5 0-9z" fill="currentColor"/></svg>',
    cadeado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    meio: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
    seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>'
  };
  IC.concluida = IC.check; IC.andamento = IC.meio; IC.liberada = IC.seta; IC.bloqueada = IC.cadeado;

  /* ---------- estado ---------- */
  function padrao() {
    var cards = {};
    ORDEM.forEach(function (k) { cards[k] = S.novo(); });
    return { v: 1, cards: cards, log: {}, ajustes: { novosPorDia: 5, meta: 20, tema: 'auto', kit: false, vozAuto: false }, inicio: 0 };
  }

  function carregar() {
    var base = padrao(), e = null;
    try { e = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (x) { e = null; }
    if (!e || e.v !== 1 || !e.cards) return base;
    ORDEM.forEach(function (k) { if (!e.cards[k]) e.cards[k] = S.novo(); });
    e.ajustes = Object.assign(base.ajustes, e.ajustes || {});
    e.log = e.log || {};
    e.filaEnvio = e.filaEnvio || [];
    return e;
  }

  function salvar() {
    if (DEMO) return;
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (x) { /* sem espaço ou modo privado */ }
  }

  /* Demonstração (?demo): 3 linhas aprendidas, 2 cartões em aprendizado e 4 dias de sequência. Não salva nada. */
  function semearDemo() {
    var e = padrao(), agora = Date.now(), dia = S.DIA;
    var ivls = { 'あ': 34, 'い': 21, 'う': 25, 'え': 12, 'お': 30, 'か': 9, 'き': 6, 'く': 8, 'け': 4, 'こ': 5, 'さ': 2, 'し': 3, 'す': 1, 'せ': 2, 'そ': 1 };
    Object.keys(ivls).forEach(function (k, i) {
      var c = e.cards[k];
      c.s = 'review'; c.ivl = ivls[k]; c.reps = 4 + (i % 3); c.visto = agora - 12 * dia;
      c.due = i % 3 === 0 ? agora - 3600000 : agora + Math.max(1, Math.round(ivls[k] * 0.6)) * dia;
    });
    ['た', 'ち'].forEach(function (k, i) {
      var c = e.cards[k];
      c.s = 'learning'; c.step = i; c.reps = 1; c.visto = agora - 3600000; c.due = agora + 2 * S.MIN;
    });
    for (var d = 1; d <= 4; d++) e.log[S.chaveDia(agora - d * dia)] = { rev: 14 + d, ok: 11, novos: 3, seg: 420 };
    e.inicio = agora - 12 * dia;
    e.ajustes.kit = q.get('kit') !== '0';
    return e;
  }

  /* ---------- utilidades ---------- */
  function estadoKana(k) {
    var c = estado.cards[k];
    if (c.s === 'review') return c.ivl >= 21 ? 'master' : 'review';
    return c.s;
  }

  function contagem() {
    var n = { aprendidos: 0, dominados: 0, aprendendo: 0 };
    ORDEM.forEach(function (k) {
      var c = estado.cards[k];
      if (c.s === 'review') { n.aprendidos++; if (c.ivl >= 21) n.dominados++; }
      if (c.s === 'learning') n.aprendendo++;
    });
    return n;
  }

  function rotuloTab(k) { return D.KANA[k].tab || D.KANA[k].r; }

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function marcar(palavra, k) {
    return Array.from(palavra).map(function (ch) { return ch === k ? '<mark>' + ch + '</mark>' : ch; }).join('');
  }

  function dataLonga(t) {
    var s = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(t));
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function embaralhar(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function logHoje(agora) {
    var k = S.chaveDia(agora);
    return estado.log[k] = estado.log[k] || { rev: 0, ok: 0, novos: 0, seg: 0 };
  }

  /* ---------- teste com alunos ---------- */
  function codigoAluno() {
    var c = (q.get('aluno') || '').trim().toUpperCase();
    return /^[A-Z0-9-]{2,12}$/.test(c) ? c : null;
  }

  function diaDoTeste(agora) {
    return Math.round((S.fimDoDia(agora) - S.fimDoDia(estado.teste.inicio || agora)) / S.DIA) + 1;
  }

  function diasComEstudo() {
    return Object.keys(estado.log).filter(function (k) { var l = estado.log[k]; return l && ((l.rev || 0) + (l.novos || 0)) > 0; }).length;
  }

  /* Guarda o envio numa fila no aparelho e despacha quando houver internet. */
  function enviarProgresso(evento, extra) {
    if (DEMO || !estado.teste || !estado.teste.envio) return;
    var agora = Date.now(), n = contagem();
    var det = { v: VERSAO, dominados: n.dominados, aprendendo: n.aprendendo, kit: estado.ajustes.kit, quando: new Date(agora).toISOString() };
    if (extra) Object.keys(extra).forEach(function (k) { det[k] = extra[k]; });
    estado.filaEnvio = (estado.filaEnvio || []).concat([{
      aluno: estado.teste.aluno, evento: evento, aprendidos: n.aprendidos, sequencia: S.sequencia(estado.log, agora),
      detalhes: JSON.stringify(det), dia: diaDoTeste(agora), dias: diasComEstudo()
    }]).slice(-60);
    salvar(); despachar();
  }

  function despachar() {
    if (despachando || !estado.filaEnvio || !estado.filaEnvio.length || navigator.onLine === false) return;
    despachando = true;
    var item = estado.filaEnvio[0], corpo = new URLSearchParams();
    Object.keys(TESTE.campos).forEach(function (c) { corpo.append(TESTE.campos[c], String(item[c])); });
    fetch(TESTE.url, { method: 'POST', mode: 'no-cors', body: corpo }).then(function () {
      estado.filaEnvio.shift(); salvar(); despachando = false; despachar();
    }).catch(function () { despachando = false; });
  }
  window.addEventListener('online', despachar);

  /* ---------- tema ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function aplicarTema() {
    var t = q.get('theme') || estado.ajustes.tema;
    var escuro = t === 'escuro' || t === 'dark' || (t === 'auto' && mq && mq.matches);
    raiz.setAttribute('data-theme', escuro ? 'dark' : 'light');
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', escuro ? '#15120f' : '#f5f0e7');
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', aplicarTema);

  /* ---------- voz ---------- */
  var temVoz = 'speechSynthesis' in window, vozJa = null;
  function carregarVozes() {
    var vs = window.speechSynthesis.getVoices() || [];
    vozJa = vs.filter(function (v) { return /^ja/i.test(v.lang); })[0] || null;
  }
  if (temVoz) { carregarVozes(); window.speechSynthesis.onvoiceschanged = carregarVozes; }
  function ouvir(txt) {
    if (!temVoz) return;
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = 'ja-JP'; u.rate = 0.8;
    if (vozJa) u.voice = vozJa;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
  function botaoOuvir(txt, rotulo) {
    if (!temVoz) return '';
    return '<button class="ouvir" data-acao="ouvir" data-txt="' + txt + '" aria-label="' + (rotulo || 'Ouvir') + '">' + IC.som + '</button>';
  }

  /* ---------- telas ---------- */
  function telaBoas() {
    var kit = q.get('kit');
    return '<section class="tela boas">' +
      '<div class="boas-kana jp" aria-hidden="true" lang="ja">あ</div>' +
      '<p class="eyebrow">' + (kit ? 'Kit ' + kit + ' · Hiragana' : 'Hiragana') + '</p>' +
      '<h1>10 minutos por dia, com revisão na hora certa</h1>' +
      '<p class="lead">São 46 caracteres. O app apresenta 5 por dia, ou quantos você escolher, e traz cada um de volta na hora de revisar.</p>' +
      '<ol class="passos">' +
        '<li><span>1</span>Veja o caractere e tente ler.</li>' +
        '<li><span>2</span>Diga se acertou. O app decide quando ele volta.</li>' +
        '<li><span>3</span>Monte palavras com as peças do kit.</li>' +
      '</ol>' +
      '<label class="chave"><input type="checkbox" id="temKit"' + (estado.ajustes.kit || kit ? ' checked' : '') + '><span class="chave-ui" aria-hidden="true"></span>Tenho o kit com as peças</label>' +
      (estado.teste ? '<div class="card aviso-teste"><p><b>Teste de 14 dias.</b> O app envia seu progresso com o código ' + estado.teste.aluno + ', sem nome nem contato.</p>' +
        '<label class="chave"><input type="checkbox" id="envioTeste"' + (estado.teste.envio ? ' checked' : '') + '><span class="chave-ui" aria-hidden="true"></span>Enviar meu progresso</label></div>' : '') +
      '<button class="btn primario largo" data-acao="comecar">Começar pelas vogais</button>' +
    '</section>';
  }

  function anel(n) {
    var r = 32, c = 2 * Math.PI * r, p = n / TOTAL;
    return '<div class="anel" role="img" aria-label="' + n + ' de ' + TOTAL + ' aprendidos">' +
      '<svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="' + r + '" class="anel-fundo"/>' +
      (n ? '<circle cx="43" cy="43" r="' + r + '" class="anel-cheio" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 43 43)"/>' : '') +
      '</svg><span class="anel-txt"><b>' + n + '</b>/' + TOTAL + '</span></div>';
  }

  function stat(n, rot) { return '<div class="stat"><b>' + n + '</b><span>' + rot + '</span></div>'; }

  function proximaRevisao(agora) {
    var prox = ORDEM.map(function (k) { return estado.cards[k]; })
      .filter(function (c) { return c.s === 'review'; })
      .reduce(function (m, c) { return Math.min(m, c.due); }, Infinity);
    if (prox === Infinity) return 'Os próximos caracteres chegam amanhã.';
    var dias = Math.round((S.fimDoDia(prox) - S.fimDoDia(agora)) / S.DIA);
    if (dias <= 1) return 'Próxima revisão amanhã.';
    return 'Próxima revisão em ' + dias + ' dias.';
  }

  function trilhaHTML() {
    var anteriorVisto = true;
    return D.LINHAS.map(function (l, i) {
      var cs = l.kana.map(function (k) { return estado.cards[k]; });
      var vistos = cs.filter(function (c) { return c.s !== 'new'; }).length;
      var feitos = cs.filter(function (c) { return c.s === 'review'; }).length;
      var st = feitos === cs.length ? 'concluida' : vistos > 0 ? 'andamento' : anteriorVisto ? 'liberada' : 'bloqueada';
      anteriorVisto = vistos === cs.length;
      var tag = { concluida: 'Concluída', andamento: feitos + ' de ' + cs.length, liberada: 'Próxima', bloqueada: 'Bloqueada' }[st];
      return '<li><button class="aula ' + st + '" data-acao="aula" data-i="' + i + '">' +
        '<span class="aula-ic">' + IC[st] + '</span>' +
        '<span class="aula-txt"><b>Aula ' + (i + 1) + ' · ' + l.nome + '</b><span class="jp kana-mini" lang="ja">' + l.kana.join(' ') + '</span></span>' +
        '<span class="aula-tag">' + tag + '</span></button></li>';
    }).join('');
  }

  function telaHoje() {
    var agora = Date.now(), fila = S.montarFila(estado, ORDEM, agora), n = contagem();
    var novos = fila.filter(function (k) { return estado.cards[k].s === 'new'; }).length, rev = fila.length - novos;
    var partes = [];
    if (rev) partes.push(plural(rev, 'revisão', 'revisões'));
    if (novos) partes.push(plural(novos, 'novo', 'novos'));
    var seqHoje = S.sequencia(estado.log, agora);
    var html = '<section class="tela hoje"><header class="tela-head"><p class="eyebrow">' + dataLonga(agora) + '</p><h1>Hoje</h1></header>';
    if (fila.length) {
      html += '<div class="card sessao-card">' + anel(n.aprendidos) +
        '<div class="sessao-info"><b class="num">' + fila.length + '</b><span>' + (fila.length === 1 ? 'cartão para hoje' : 'cartões para hoje') + '</span>' +
        '<small>' + partes.join(' · ') + ' · cerca de ' + Math.max(1, Math.round(fila.length * 20 / 60)) + ' min</small></div>' +
        '<button class="btn primario largo" data-acao="sessao">Começar</button></div>';
    } else {
      html += '<div class="card sessao-card">' + anel(n.aprendidos) +
        '<div class="sessao-info"><b class="num-txt">Tudo em dia</b><small>' + proximaRevisao(agora) + '</small></div></div>';
    }
    html += '<div class="stats">' + stat(n.aprendidos, 'aprendidos') + stat(n.dominados, 'dominados') + stat(seqHoje, seqHoje === 1 ? 'dia seguido' : 'dias seguidos') + '</div>';
    if (palavrasDisponiveis().length) {
      html += '<button class="card desafio-cta" data-acao="ir" data-tela="kit"><span class="mini-pecas" aria-hidden="true"><span class="jp">ね</span><span class="jp">こ</span></span>' +
        '<span><b>Desafio do kit</b><small>Monte palavras com o que você já leu.</small></span></button>';
    }
    html += '<h2 class="secao">Trilha</h2><ol class="trilha">' + trilhaHTML() + '</ol></section>';
    return html;
  }

  function respostaHTML(k) {
    var i = D.KANA[k];
    return '<div class="resposta">' +
      '<div class="romaji-linha"><b class="romaji">' + i.r + '</b>' + botaoOuvir(k, 'Ouvir ' + i.r) + '</div>' +
      '<div class="exemplo"><span class="ex-jp jp" lang="ja">' + marcar(i.ex[0], k) + '</span><span class="ex-r">' + i.ex[1] + '</span><span class="ex-pt">' + i.ex[2] + '</span></div>' +
      (i.nota ? '<p class="dica">' + i.nota + '</p>' : '') +
      (i.parecida ? '<p class="dica">Não confunda com <span class="jp" lang="ja">' + i.parecida + '</span> (' + D.KANA[i.parecida].r + ')</p>' : '') +
    '</div>';
  }

  function telaSessao() {
    var k = sessao.atual, c = estado.cards[k], novo = c.s === 'new';
    var total = sessao.feitos + sessao.fila.length + 1;
    var pct = Math.round(sessao.feitos / total * 100);
    var aberto = novo || sessao.revelado;
    var html = '<section class="tela sessao">' +
      '<div class="sessao-top"><button class="icon-btn" data-acao="sair" aria-label="Sair da sessão">' + IC.x + '</button>' +
      '<div class="barra" role="progressbar" aria-label="Progresso da sessão" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + sessao.feitos + '"><i style="width:' + pct + '%"></i></div>' +
      '<span class="contador">' + (sessao.feitos + 1) + '/' + total + '</span></div>' +
      '<div class="cartao' + (novo ? ' novo' : '') + (aberto ? ' revelado' : '') + '">' +
        (novo ? '<span class="selo">Novo</span>' : '') +
        '<div class="kana-grande jp" lang="ja">' + k + '</div>' +
        (aberto ? respostaHTML(k) : '<p class="pergunta">Como se lê?</p>') +
      '</div><div class="acoes">';
    if (novo) {
      html += '<button class="btn primario largo" data-acao="entendi">Entendi, próximo</button>';
    } else if (!sessao.revelado) {
      html += '<button class="btn primario largo" data-acao="revelar">Mostrar leitura</button>';
    } else {
      var pv = S.previa(c, Date.now());
      html += '<div class="notas">' + ['Errei', 'Quase', 'Fácil'].map(function (t, n) {
        return '<button class="nota n' + n + '" data-acao="nota" data-n="' + n + '"><b>' + t + '</b><small>' + pv[n] + '</small></button>';
      }).join('') + '</div>';
    }
    html += '</div><p class="atalhos">' +
      (novo ? 'Espaço avança' : sessao.revelado ? 'Teclas 1, 2 e 3 respondem · O para ouvir' : 'Espaço mostra a leitura') +
      '</p></section>';
    return html;
  }

  function telaFim() {
    var r = resumo || { respostas: 0, faceis: 0, novos: 0, pendentes: 0 };
    var seq = S.sequencia(estado.log, Date.now());
    return '<section class="tela fim"><div class="fim-selo">' + IC.check + '</div>' +
      '<h1>Sessão feita</h1>' +
      '<div class="stats">' + stat(r.respostas, 'respostas') + stat(r.faceis, 'fáceis') + stat(r.novos, r.novos === 1 ? 'novo' : 'novos') + '</div>' +
      '<div class="card seq-card"><span class="ic">' + IC.chama + '</span><div><b>' + plural(seq, 'dia seguido', 'dias seguidos') + '</b><small>Volte amanhã para manter a sequência.</small></div></div>' +
      (r.pendentes ? '<p class="nota-fim">' + (r.pendentes === 1 ? '1 cartão volta' : r.pendentes + ' cartões voltam') + ' em até 10 minutos.</p>' +
        '<button class="btn secundario largo" data-acao="adiantar">Revisar agora</button>' : '') +
      '<button class="btn primario largo" data-acao="ir" data-tela="hoje">Voltar para Hoje</button></section>';
  }

  function telaTabela() {
    var n = contagem();
    var cel = D.GRADE.map(function (linha) {
      return linha.map(function (k) {
        if (!k) return '<span class="celula vazia" aria-hidden="true"></span>';
        var e = estadoKana(k);
        return '<button class="celula ' + e + '" data-acao="detalhe" data-k="' + k + '" aria-label="' + k + ', ' + rotuloTab(k) + ', ' + ROTULO[e] + '">' +
          '<span class="jp" lang="ja">' + k + '</span><small>' + rotuloTab(k) + '</small></button>';
      }).join('');
    }).join('');
    return '<section class="tela tabela"><header class="tela-head"><p class="eyebrow">' + n.aprendidos + ' de ' + TOTAL + ' aprendidos</p><h1>Tabela</h1></header>' +
      '<div class="grade">' + cel + '</div>' +
      '<div class="legenda">' + ['new', 'learning', 'review', 'master'].map(function (e) { return '<span><i class="l-' + e + '"></i>' + ROTULO[e] + '</span>'; }).join('') + '</div></section>';
  }

  /* ---------- desafio do kit ---------- */
  function palavrasDisponiveis() {
    return D.PALAVRAS.filter(function (p) {
      return Array.from(p[0]).every(function (ch) { return estado.cards[ch] && estado.cards[ch].s !== 'new'; });
    });
  }

  function novoDesafio() {
    var lista = palavrasDisponiveis();
    if (!lista.length) { desafio = null; return; }
    var anterior = desafio && desafio.palavra[0];
    var opcoes = lista.filter(function (p) { return p[0] !== anterior; });
    if (!opcoes.length) opcoes = lista;
    var p = opcoes[Math.floor(Math.random() * opcoes.length)];
    var letras = Array.from(p[0]);
    var vistos = ORDEM.filter(function (k) { return estado.cards[k].s !== 'new' && letras.indexOf(k) < 0; });
    var extras = embaralhar(vistos).slice(0, Math.max(2, 6 - letras.length));
    desafio = {
      palavra: p, letras: letras, montado: [], resultado: null,
      banco: embaralhar(letras.concat(extras)).map(function (ch, i) { return { ch: ch, id: i, usada: false }; })
    };
  }

  function telaKit() {
    if (!desafio) novoDesafio();
    var html = '<section class="tela kit"><header class="tela-head"><p class="eyebrow">Desafio do kit</p><h1>Monte a palavra</h1></header>';
    if (!desafio) {
      return html + '<div class="card vazio-card"><p>As palavras usam só caracteres que você já viu. Comece pelas vogais para liberar o desafio.</p>' +
        '<button class="btn primario largo" data-acao="ir" data-tela="hoje">Ir para Hoje</button></div></section>';
    }
    var d = desafio, kit = estado.ajustes.kit, mostrar = d.resultado === 'kit' ? d.letras : null;
    html += '<div class="card desafio ' + (d.resultado || '') + '">' +
      '<p class="alvo-pt">' + d.palavra[2] + '</p><p class="alvo-r">' + d.palavra[1] + '</p>' +
      '<div class="slots">' + d.letras.map(function (_, i) {
        var ch = mostrar ? mostrar[i] : (d.montado[i] && d.montado[i].ch);
        var podeTirar = !d.resultado && d.montado[i];
        return '<button class="slot' + (ch ? '' : ' vazio') + '" data-acao="tirar" data-i="' + i + '"' + (podeTirar ? ' aria-label="Tirar ' + ch + '"' : ' disabled aria-label="Posição ' + (i + 1) + '"') + '>' +
          '<span class="jp" lang="ja">' + (ch || '') + '</span></button>';
      }).join('') + '</div>';
    if (!d.resultado && kit) {
      html += '<p class="kit-instrucao">Pegue as peças e monte a palavra na mesa. Depois confira.</p>' +
        '<button class="btn primario largo" data-acao="conferir-kit">Montei, conferir</button>';
    } else if (!d.resultado) {
      html += '<div class="banco">' + d.banco.map(function (pc) {
        return '<button class="peca' + (pc.usada ? ' usada' : '') + '" data-acao="peca" data-id="' + pc.id + '"' + (pc.usada ? ' disabled' : '') + ' aria-label="Peça ' + pc.ch + '"><span class="jp" lang="ja">' + pc.ch + '</span></button>';
      }).join('') + '</div>';
    } else {
      var palavra = '<span class="jp" lang="ja">' + d.palavra[0] + '</span>';
      if (d.resultado === 'ok') html += '<p class="res ok">Certo! ' + palavra + ' é ' + d.palavra[1] + '.</p>';
      else if (d.resultado === 'erro') html += '<p class="res erro">Quase. A palavra é ' + palavra + '.</p><button class="btn secundario largo" data-acao="de-novo">Tentar de novo</button>';
      else html += '<p class="res">Confira com as peças: ' + palavra + '</p>';
      html += '<button class="btn primario largo" data-acao="proxima">Próxima palavra</button>';
    }
    html += '</div><label class="chave"><input type="checkbox" data-acao="modo-kit"' + (kit ? ' checked' : '') + '><span class="chave-ui" aria-hidden="true"></span>Vou montar com as peças do kit</label></section>';
    return html;
  }

  /* ---------- folhas de baixo ---------- */
  function segmento(rot, chave, opcoes) {
    return '<div class="grupo"><p class="grupo-rot">' + rot + '</p><div class="segmento" role="group" aria-label="' + rot + '">' +
      opcoes.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : String(o);
        return '<button data-acao="ajuste" data-chave="' + chave + '" data-valor="' + v + '" aria-pressed="' + (String(estado.ajustes[chave]) === String(v)) + '">' + t + '</button>';
      }).join('') + '</div></div>';
  }

  function chaveHTML(rot, chave) {
    return '<label class="chave"><input type="checkbox" data-acao="ajuste-chave" data-chave="' + chave + '"' + (estado.ajustes[chave] ? ' checked' : '') + '><span class="chave-ui" aria-hidden="true"></span>' + rot + '</label>';
  }

  function sheetAjustes() {
    return '<h2 id="sheet-titulo">Ajustes</h2>' +
      segmento('Caracteres novos por dia', 'novosPorDia', [3, 5, 8]) +
      segmento('Máximo de revisões por dia', 'meta', [10, 20, 30]) +
      segmento('Tema', 'tema', [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']]) +
      chaveHTML('Tenho o kit com as peças', 'kit') +
      (temVoz ? chaveHTML('Falar a leitura ao mostrar', 'vozAuto') : '') +
      (estado.teste ? '<label class="chave"><input type="checkbox" data-acao="envio-teste"' + (estado.teste.envio ? ' checked' : '') + '><span class="chave-ui" aria-hidden="true"></span>Enviar meu progresso do teste (' + estado.teste.aluno + ')</label>' : '') +
      '<button class="btn perigo largo" data-acao="zerar">' + (confirmandoZerar ? 'Toque de novo para apagar tudo' : 'Zerar progresso') + '</button>' +
      '<p class="sobre">Kana na Mão · protótipo 0.2 · nome provisório<br>O progresso fica salvo neste aparelho.' +
      (estado.teste ? ' No teste, ele também vai para a planilha do teste com o código ' + estado.teste.aluno + ', sem nome.' : '') + '</p>';
  }

  function proximaTxt(c) {
    if (c.s === 'new') return 'Ainda não apareceu.';
    if (c.s === 'learning') return 'Em aprendizado: volta em poucos minutos.';
    var dias = Math.round((S.fimDoDia(c.due) - S.fimDoDia(Date.now())) / S.DIA);
    if (dias <= 0) return 'Revisão marcada para hoje.';
    var data = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(c.due));
    return 'Próxima revisão em ' + plural(dias, 'dia', 'dias') + ' (' + data + ').';
  }

  function sheetDetalhe(k) {
    var i = D.KANA[k], e = estadoKana(k);
    return '<h2 id="sheet-titulo" class="sr">' + k + ', ' + i.r + '</h2>' +
      '<div class="det-topo"><div class="det-kana jp" lang="ja">' + k + '</div><div class="det-info">' +
        '<div class="romaji-linha"><b class="romaji">' + i.r + '</b>' + botaoOuvir(k, 'Ouvir ' + i.r) + '</div>' +
        '<span class="estado-tag ' + e + '">' + ROTULO[e] + '</span></div></div>' +
      '<div class="exemplo"><span class="ex-jp jp" lang="ja">' + marcar(i.ex[0], k) + '</span><span class="ex-r">' + i.ex[1] + '</span><span class="ex-pt">' + i.ex[2] + '</span></div>' +
      '<div class="det-dicas">' + (i.nota ? '<p class="dica">' + i.nota + '</p>' : '') +
      (i.parecida ? '<p class="dica">Não confunda com <span class="jp" lang="ja">' + i.parecida + '</span> (' + D.KANA[i.parecida].r + ')</p>' : '') + '</div>' +
      '<p class="det-prox">' + proximaTxt(estado.cards[k]) + '</p>';
  }

  function sheetAula(idx) {
    var l = D.LINHAS[idx];
    return '<h2 id="sheet-titulo">Aula ' + (idx + 1) + ' · ' + l.nome + '</h2>' +
      '<div class="card aula-video"><span class="ic">' + IC.play + '</span><div><b>Vídeo da aula</b><small>Em produção.</small></div><span class="aula-tag">Em breve</span></div>' +
      '<div class="aula-kana grade">' + l.kana.map(function (k) {
        var e = estadoKana(k);
        return '<button class="celula ' + e + '" data-acao="detalhe" data-k="' + k + '" aria-label="' + k + ', ' + rotuloTab(k) + ', ' + ROTULO[e] + '"><span class="jp" lang="ja">' + k + '</span><small>' + rotuloTab(k) + '</small></button>';
      }).join('') + '</div>';
  }

  function abrirSheet(tipo, arg) {
    sheetAberto = { tipo: tipo, arg: arg };
    $sheetCorpo.innerHTML = tipo === 'ajustes' ? sheetAjustes() : tipo === 'aula' ? sheetAula(arg) : sheetDetalhe(arg);
    $sheet.hidden = false;
    $sheet.querySelector('.sheet-painel').focus({ preventScroll: true });
  }

  function fecharSheet() {
    $sheet.hidden = true; sheetAberto = null; confirmandoZerar = false;
    render();
  }

  /* ---------- sessão ---------- */
  /* adiantar: deixa entrar quem está em aprendizado mesmo antes da hora (botão Revisar agora). */
  function iniciarSessao(adiantar) {
    var fila = S.montarFila(estado, ORDEM, Date.now());
    if (!fila.length) { ir('hoje'); return; }
    sessao = { fila: fila, atual: null, revelado: false, feitos: 0, respostas: 0, faceis: 0, novos: 0, inicio: Date.now(), adiantar: !!adiantar };
    proximo();
  }

  function vencido(k, agora) { var c = estado.cards[k]; return c.s !== 'learning' || sessao.adiantar || c.due <= agora + 90000; }

  function proximo() {
    var agora = Date.now();
    var i = sessao.fila.findIndex(function (k) { return vencido(k, agora); });
    if (i < 0) { terminar(); return; }
    sessao.atual = sessao.fila.splice(i, 1)[0];
    sessao.revelado = false;
    tela = 'sessao';
    render();
    if (estado.cards[sessao.atual].s === 'new' && estado.ajustes.vozAuto) ouvir(sessao.atual);
  }

  function revelar() {
    if (!sessao || sessao.revelado || estado.cards[sessao.atual].s === 'new') return;
    sessao.revelado = true;
    render();
    if (estado.ajustes.vozAuto) ouvir(sessao.atual);
  }

  function entendi() {
    var k = sessao.atual, agora = Date.now();
    estado.cards[k] = S.apresentar(estado.cards[k], agora);
    logHoje(agora).novos++;
    sessao.novos++; sessao.feitos++;
    S.reinserir(sessao.fila, k, estado.cards[k], agora);
    salvar(); proximo();
  }

  function responder(n) {
    if (!sessao || !sessao.revelado) return;
    var k = sessao.atual, agora = Date.now(), c = S.agendar(estado.cards[k], n, agora);
    estado.cards[k] = c;
    var l = logHoje(agora); l.rev++; if (n === 2) l.ok++;
    sessao.feitos++; sessao.respostas++; if (n === 2) sessao.faceis++;
    if (c.s === 'learning') S.reinserir(sessao.fila, k, c, agora);
    salvar(); proximo();
  }

  function terminar() {
    var agora = Date.now();
    if (sessao) {
      var seg = Math.round((agora - sessao.inicio) / 1000);
      logHoje(agora).seg += seg;
      resumo = {
        respostas: sessao.respostas, faceis: sessao.faceis, novos: sessao.novos,
        pendentes: ORDEM.filter(function (k) { return estado.cards[k].s === 'learning'; }).length
      };
      enviarProgresso('sessao', { respostas: sessao.respostas, faceis: sessao.faceis, novos: sessao.novos, seg: seg });
    }
    sessao = null; salvar();
    ir('fim');
  }

  function sair() {
    if (!sessao) return;
    if (sessao.feitos > 0) terminar();
    else { sessao = null; ir('hoje'); }
  }

  /* ---------- navegação e render ---------- */
  function ir(t) {
    tela = t;
    if (t === 'kit' && desafio && desafio.resultado) novoDesafio();
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    var f = { boas: telaBoas, hoje: telaHoje, sessao: telaSessao, fim: telaFim, tabela: telaTabela, kit: telaKit }[tela] || telaHoje;
    $tela.innerHTML = f();
    var foco = tela === 'boas' || tela === 'sessao' || tela === 'fim';
    $tab.hidden = foco;
    raiz.classList.toggle('modo-foco', tela === 'sessao');
    Array.prototype.forEach.call($tab.querySelectorAll('[data-tela]'), function (b) {
      if (b.getAttribute('data-tela') === tela) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var seq = S.sequencia(estado.log, Date.now());
    document.getElementById('seq').textContent = seq;
    document.querySelector('.seq-chip .sr').textContent = seq === 1 ? 'dia seguido' : 'dias seguidos';
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-acao]');
    if (!b) { if (ev.target === $sheet) fecharSheet(); return; }
    if (b.tagName === 'INPUT') return;
    var a = b.getAttribute('data-acao');
    switch (a) {
      case 'ir': if (!$sheet.hidden) { $sheet.hidden = true; sheetAberto = null; } ir(b.getAttribute('data-tela')); break;
      case 'comecar':
        var cx = document.getElementById('temKit'), ce = document.getElementById('envioTeste');
        estado.ajustes.kit = !!(cx && cx.checked); estado.inicio = Date.now();
        if (estado.teste) estado.teste.envio = !!(ce && ce.checked);
        salvar(); enviarProgresso('inicio'); iniciarSessao(); break;
      case 'fechar-folha': fecharSheet(); break;
      case 'sessao': iniciarSessao(); break;
      case 'adiantar': iniciarSessao(true); break;
      case 'revelar': revelar(); break;
      case 'entendi': entendi(); break;
      case 'nota': responder(parseInt(b.getAttribute('data-n'), 10)); break;
      case 'sair': sair(); break;
      case 'ouvir': ouvir(b.getAttribute('data-txt')); break;
      case 'detalhe': abrirSheet('detalhe', b.getAttribute('data-k')); break;
      case 'aula': abrirSheet('aula', parseInt(b.getAttribute('data-i'), 10)); break;
      case 'ajustes': confirmandoZerar = false; abrirSheet('ajustes'); break;
      case 'ajuste':
        var ch = b.getAttribute('data-chave'), v = b.getAttribute('data-valor');
        estado.ajustes[ch] = /^\d+$/.test(v) ? parseInt(v, 10) : v;
        if (ch === 'tema') q.delete('theme'); // a escolha da pessoa vence o parâmetro de link
        salvar(); aplicarTema(); abrirSheet('ajustes'); break;
      case 'zerar':
        if (!confirmandoZerar) { confirmandoZerar = true; abrirSheet('ajustes'); break; }
        var aj = estado.ajustes; estado = padrao(); estado.ajustes = aj; estado.inicio = Date.now();
        desafio = null; resumo = null; confirmandoZerar = false; salvar();
        $sheet.hidden = true; sheetAberto = null; ir('hoje'); break;
      case 'peca':
        if (!desafio || desafio.resultado) break;
        var pc = desafio.banco.filter(function (x) { return x.id === parseInt(b.getAttribute('data-id'), 10); })[0];
        if (!pc || pc.usada || desafio.montado.length >= desafio.letras.length) break;
        pc.usada = true; desafio.montado.push(pc);
        if (desafio.montado.length === desafio.letras.length) {
          desafio.resultado = desafio.montado.map(function (x) { return x.ch; }).join('') === desafio.palavra[0] ? 'ok' : 'erro';
        }
        render(); break;
      case 'tirar':
        if (!desafio || desafio.resultado) break;
        var idx = parseInt(b.getAttribute('data-i'), 10), tirada = desafio.montado[idx];
        if (!tirada) break;
        tirada.usada = false; desafio.montado.splice(idx, 1); render(); break;
      case 'de-novo':
        desafio.montado.forEach(function (x) { x.usada = false; }); desafio.montado = []; desafio.resultado = null; render(); break;
      case 'conferir-kit': desafio.resultado = 'kit'; render(); break;
      case 'proxima': novoDesafio(); render(); break;
    }
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target, a = t.getAttribute('data-acao');
    if (a === 'modo-kit') {
      estado.ajustes.kit = t.checked; salvar();
      if (desafio) { desafio.montado.forEach(function (x) { x.usada = false; }); desafio.montado = []; desafio.resultado = null; }
      render();
    } else if (a === 'ajuste-chave') {
      estado.ajustes[t.getAttribute('data-chave')] = t.checked; salvar();
    } else if (a === 'envio-teste' && estado.teste) {
      estado.teste.envio = t.checked; salvar(); if (t.checked) despachar();
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (!$sheet.hidden) { if (ev.key === 'Escape') fecharSheet(); return; }
    if (tela !== 'sessao' || !sessao) return;
    var novo = estado.cards[sessao.atual].s === 'new';
    if (ev.key === ' ' || ev.key === 'Enter') {
      if (ev.target.closest && ev.target.closest('button') && ev.key === 'Enter') return;
      ev.preventDefault();
      if (novo) entendi(); else if (!sessao.revelado) revelar();
    } else if (sessao.revelado && !novo && /^[123]$/.test(ev.key)) {
      responder(parseInt(ev.key, 10) - 1);
    } else if (ev.key === 'o' || ev.key === 'O') {
      ouvir(sessao.atual);
    } else if (ev.key === 'Escape') {
      sair();
    }
  });

  /* ---------- início ---------- */
  estado = DEMO ? semearDemo() : carregar();
  var cod = codigoAluno();
  if (cod) {
    if (!estado.teste) estado.teste = { aluno: cod, envio: true, inicio: Date.now(), abriu: '' };
    else estado.teste.aluno = cod;
    salvar();
  }
  if (q.get('kit') && !estado.inicio) estado.ajustes.kit = true;
  aplicarTema();
  tela = estado.inicio ? 'hoje' : 'boas';

  // Atalhos de conferência para prints: ?tela=sessao|fim|tabela|kit|boas, ?novo=1, ?revelar=1, ?folha=ajustes|aula:N|detalhe:K
  var t = q.get('tela');
  if (t === 'boas') tela = 'boas';
  else if (t === 'sessao') {
    iniciarSessao();
    if (sessao) {
      if (q.has('novo')) {
        var j = sessao.fila.findIndex(function (k) { return estado.cards[k].s === 'new'; });
        if (j >= 0) { sessao.fila.unshift(sessao.atual); sessao.atual = sessao.fila.splice(j + 1, 1)[0]; }
      } else if (estado.cards[sessao.atual].s === 'new') {
        var r = sessao.fila.findIndex(function (k) { return estado.cards[k].s !== 'new'; });
        if (r >= 0) { sessao.fila.unshift(sessao.atual); sessao.atual = sessao.fila.splice(r + 1, 1)[0]; }
      }
      if (q.has('revelar') && estado.cards[sessao.atual].s !== 'new') sessao.revelado = true;
      if (q.has('feitos')) sessao.feitos = parseInt(q.get('feitos'), 10) || 0;
    }
  } else if (t === 'fim') { resumo = { respostas: 18, faceis: 14, novos: 5, pendentes: 2 }; tela = 'fim'; }
  else if (t === 'tabela' || t === 'kit' || t === 'hoje') tela = t;
  if (t === 'kit' && q.has('montar') && (novoDesafio(), desafio)) {
    desafio.montado = [desafio.banco.filter(function (x) { return x.ch === desafio.letras[0]; })[0]];
    desafio.montado[0].usada = true;
  }
  render();
  var folha = q.get('folha');
  if (folha) {
    var partes = folha.split(':');
    abrirSheet(partes[0], partes[0] === 'aula' ? parseInt(partes[1] || '0', 10) : partes[1]);
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !DEMO) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* segue sem modo offline */ });
  }
  // teste com alunos: um registro de abertura por dia e o que ficou na fila sem internet
  if (estado.teste && estado.teste.abriu !== S.chaveDia(Date.now())) {
    estado.teste.abriu = S.chaveDia(Date.now()); enviarProgresso('abriu');
  }
  despachar();
  raiz.setAttribute('data-ok', '1');
})();
