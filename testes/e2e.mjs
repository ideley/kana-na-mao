/* Teste de ponta a ponta: abre o app num Chrome sem janela e usa como uma pessoa.
   Rodar: node testes/e2e.mjs [url]   (sem url, usa o index.html local; precisa do Google Chrome) */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARG = process.argv[2];
const URL_APP = ARG ? ARG + (ARG.includes('?') ? '&' : '?') + 'theme=claro' : pathToFileURL(path.join(RAIZ, 'index.html')).href + '?theme=claro';
const ORIGEM = URL_APP.startsWith('file:') ? 'file:' : new URL(URL_APP).origin;
const PORTA = 9300 + Math.floor(Math.random() * 400);
const perfil = mkdtempSync(path.join(tmpdir(), 'kana-e2e-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`,
  '--disable-gpu', '--no-first-run', '--window-size=390,844', URL_APP], { stdio: 'ignore' });

let ws, id = 0;
const pendentes = new Map(), erros = [];
function enviar(method, params = {}) {
  return new Promise((resolve, reject) => {
    const n = ++id;
    pendentes.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
}
async function js(expr) {
  const r = await enviar('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('erro ao avaliar: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
}
let ok = 0;
function confere(cond, nome) {
  if (!cond) throw new Error('FALHOU: ' + nome);
  ok++; console.log('ok  ' + nome);
}

try {
  let alvo = null;
  for (let i = 0; i < 60 && !alvo; i++) {
    await espera(250);
    try {
      const lista = await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json();
      alvo = lista.find((t) => t.type === 'page' && t.url.startsWith(ORIGEM));
    } catch { /* Chrome ainda subindo */ }
  }
  if (!alvo) throw new Error('Chrome não abriu a página');
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pendentes.has(d.id)) { pendentes.get(d.id).resolve(d.result || {}); pendentes.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') erros.push(d.params.args.map((a) => a.value).join(' '));
  };
  await enviar('Runtime.enable');
  await enviar('Page.enable');
  await enviar('Page.reload', { ignoreCache: true });
  for (let i = 0; i < 40; i++) { await espera(150); if (await js("document.documentElement.getAttribute('data-ok')") === '1') break; }

  confere(await js("!!document.querySelector('.tela.boas')"), 'primeira visita abre as boas-vindas');
  await js("document.querySelector('[data-acao=comecar]').click()");
  confere(await js("!!document.querySelector('.tela.sessao')"), 'Começar abre a sessão');
  confere(await js("document.querySelector('.kana-grande').textContent") === 'あ', 'o primeiro caractere é あ');

  // Sessão inteira respondendo Fácil
  const passos = [];
  for (let i = 0; i < 80; i++) {
    const r = await js(`(function(){
      var b=document.querySelector('[data-acao=entendi]'); if(b){b.click(); return 'entendi';}
      b=document.querySelector('[data-acao=revelar]'); if(b){b.click(); return 'revelar';}
      b=document.querySelector('[data-acao=nota][data-n="2"]'); if(b){b.click(); return 'facil';}
      if(document.querySelector('.tela.fim')) return 'fim';
      return 'outro';})()`);
    passos.push(r);
    if (r === 'fim' || r === 'outro') break;
  }
  confere(passos.filter((p) => p === 'entendi').length === 5, '5 caracteres novos apresentados');
  confere(passos[passos.length - 1] === 'fim', 'a sessão termina na tela de fim');
  const pend = await js("document.querySelector('.nota-fim') && document.querySelector('.nota-fim').textContent");
  confere(/5 cartões voltam/.test(pend || ''), 'fim avisa que 5 cartões voltam em até 10 minutos');

  // Revisar agora: adianta os cartões em aprendizado até formarem
  await js("document.querySelector('[data-acao=adiantar]').click()");
  for (let i = 0; i < 40; i++) {
    const r = await js(`(function(){
      var b=document.querySelector('[data-acao=revelar]'); if(b){b.click(); return 'revelar';}
      b=document.querySelector('[data-acao=nota][data-n="2"]'); if(b){b.click(); return 'facil';}
      if(document.querySelector('.tela.fim')) return 'fim'; return 'outro';})()`);
    if (r !== 'revelar' && r !== 'facil') break;
  }
  const est = await js("JSON.parse(localStorage.getItem('kana-na-mao:v1'))");
  const aprendidos = Object.values(est.cards).filter((c) => c.s === 'review').length;
  confere(aprendidos === 5, 'as 5 vogais viram aprendidas (' + aprendidos + ')');
  const hoje = Object.values(est.log)[0];
  confere(hoje.novos === 5 && hoje.rev === 10, 'registro do dia: 5 novos e 10 respostas');
  confere(Object.values(est.cards).filter((c) => c.s === 'review').every((c) => c.ivl === 1), 'intervalo de 1 dia ao formar');

  // Início mostra tudo em dia, a sequência e a trilha
  await js("document.querySelector('[data-acao=ir][data-tela=hoje]').click()");
  confere(await js("document.querySelector('.num-txt') && document.querySelector('.num-txt').textContent") === 'Tudo em dia', 'início: tudo em dia');
  confere(await js("document.getElementById('seq').textContent") === '1', 'sequência de 1 dia no topo');
  confere(await js("!!document.querySelector('.aula.concluida')"), 'aula 1 aparece concluída');
  confere(await js("!!document.querySelector('.aula.liberada')"), 'aula 2 liberada');

  // Tabela
  await js("document.querySelector('[data-acao=ir][data-tela=tabela]').click()");
  confere(await js("document.querySelectorAll('.celula.review').length") === 5, 'tabela: 5 caracteres aprendidos');
  await js("document.querySelector('.celula[data-k=\"い\"]').click()");
  confere(await js("!document.getElementById('sheet').hidden && document.querySelector('.det-kana').textContent") === 'い', 'detalhe abre com い');
  confere(/Próxima revisão em 1 dia/.test(await js("document.querySelector('.det-prox').textContent")), 'detalhe mostra a próxima revisão');
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  confere(await js("document.getElementById('sheet').hidden"), 'Esc fecha a folha');

  // Desafio do kit na tela: monta a palavra certa
  await js("document.querySelector('[data-acao=ir][data-tela=kit]').click()");
  const resp = await js(`(function(){
    var r=document.querySelector('.alvo-r').textContent;
    var p=window.KANA_DADOS.PALAVRAS.filter(function(x){return x[1]===r;})[0];
    Array.from(p[0]).forEach(function(ch){
      var b=Array.from(document.querySelectorAll('.peca:not(.usada)')).filter(function(x){return x.textContent===ch;})[0];
      b.click();
    });
    return p[0];})()`);
  confere(Array.from(resp).every((ch) => 'あいうえお'.includes(ch)), 'palavra do desafio usa só vogais (' + resp + ')');
  confere(await js("!!document.querySelector('.res.ok')"), 'desafio: palavra montada certa');
  await js("document.querySelector('[data-acao=proxima]').click()");
  // monta errado de propósito: duas peças trocadas
  const errou = await js(`(function(){
    var r=document.querySelector('.alvo-r').textContent;
    var p=window.KANA_DADOS.PALAVRAS.filter(function(x){return x[1]===r;})[0];
    var letras=Array.from(p[0]).reverse();
    letras.forEach(function(ch){ var b=Array.from(document.querySelectorAll('.peca:not(.usada)')).filter(function(x){return x.textContent===ch;})[0]; b.click(); });
    return !!document.querySelector('.res.erro');})()`);
  confere(errou, 'desafio: ordem trocada dá erro');
  await js("document.querySelector('[data-acao=de-novo]').click()");
  confere(await js("document.querySelectorAll('.slot.vazio').length") >= 2, 'Tentar de novo limpa as casas');

  // Ajustes: tema e novos por dia
  await js("document.querySelector('[data-acao=ajustes]').click()");
  await js("document.querySelector('[data-acao=ajuste][data-chave=tema][data-valor=escuro]').click()");
  confere(await js("document.documentElement.getAttribute('data-theme')") === 'dark', 'tema escuro aplica na hora');
  await js("document.querySelector('[data-acao=ajuste][data-chave=novosPorDia][data-valor=\"8\"]').click()");
  confere((await js("JSON.parse(localStorage.getItem('kana-na-mao:v1')).ajustes.novosPorDia")) === 8, 'novos por dia salvo');

  // Sessão pelo teclado: depois de mudar para 8 por dia, entram 3 novos
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  await js("document.querySelector('[data-acao=ir][data-tela=hoje]').click()");
  confere(await js("document.querySelector('.num') && document.querySelector('.num').textContent") === '3', 'com 8 por dia sobram 3 novos hoje');
  await js("document.querySelector('[data-acao=sessao]').click()");
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:' '}))");
  confere(await js("JSON.parse(localStorage.getItem('kana-na-mao:v1')).cards['か'].s") === 'learning', 'Espaço apresenta o novo か');
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  confere(await js("!!document.querySelector('.tela.fim')"), 'Esc encerra a sessão e mostra o fim');

  // Zerar exige dois toques
  await js("document.querySelector('[data-acao=ajustes]').click()");
  await js("document.querySelector('[data-acao=zerar]').click()");
  confere(/Toque de novo/.test(await js("document.querySelector('[data-acao=zerar]').textContent")), 'zerar pede confirmação');
  await js("document.querySelector('[data-acao=zerar]').click()");
  const zerado = await js("JSON.parse(localStorage.getItem('kana-na-mao:v1'))");
  confere(Object.values(zerado.cards).every((c) => c.s === 'new') && zerado.ajustes.tema === 'escuro', 'zerar apaga o progresso e mantém os ajustes');

  confere(erros.length === 0, 'nenhum erro no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
  console.log(`\n${ok} verificações passaram`);
} catch (e) {
  console.error(e.message);
  if (erros.length) console.error('erros no console:', erros);
  process.exitCode = 1;
} finally {
  try { ws && ws.close(); } catch {}
  chrome.kill();
  await espera(300);
  rmSync(perfil, { recursive: true, force: true });
}
