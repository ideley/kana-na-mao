/* Testa o modo offline e a instalação. Sem argumento, serve a pasta por http e depois derruba o servidor;
   com url, usa o endereço publicado e simula o aparelho sem rede. Rodar: node testes/offline.mjs [url] */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA_HTTP = 7800 + Math.floor(Math.random() * 150);
const PORTA_CDP = 9750 + Math.floor(Math.random() * 150);
const perfil = mkdtempSync(path.join(tmpdir(), 'kana-off-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const ARG = process.argv[2];
const servidor = ARG ? null : spawn('python3', ['-m', 'http.server', String(PORTA_HTTP), '--bind', '127.0.0.1', '--directory', RAIZ], { stdio: 'ignore' });
if (servidor) await espera(800);
const URL_APP = ARG ? ARG + (ARG.includes('?') ? '&' : '?') + 'theme=claro' : `http://127.0.0.1:${PORTA_HTTP}/index.html?theme=claro`;
const ORIGEM = new URL(URL_APP).origin;
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORTA_CDP}`, `--user-data-dir=${perfil}`, '--disable-gpu', '--no-first-run', URL_APP], { stdio: 'ignore' });

let ws, id = 0, ok = 0;
const pend = new Map();
const enviar = (method, params = {}) => new Promise((resolve) => { const n = ++id; pend.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
async function js(expr) {
  const r = await enviar('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
function confere(c, nome) { if (!c) throw new Error('FALHOU: ' + nome); ok++; console.log('ok  ' + nome); }

try {
  let alvo = null;
  for (let i = 0; i < 60 && !alvo; i++) {
    await espera(250);
    try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA_CDP}/json/list`)).json()).find((t) => t.type === 'page' && t.url.startsWith(ORIGEM)); } catch {}
  }
  if (!alvo) throw new Error('Chrome não abriu a página');
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || {}); pend.delete(d.id); } };
  await enviar('Runtime.enable');
  await enviar('Page.enable');
  // navega de novo: na primeira carga o servidor podia ainda não estar de pé
  for (let i = 0; i < 20; i++) { try { const r = await fetch(URL_APP); if (r.ok) break; } catch {} await espera(250); }
  await enviar('Page.navigate', { url: URL_APP });
  for (let i = 0; i < 40; i++) { await espera(200); let v = null; try { v = await js("document.documentElement.getAttribute('data-ok')"); } catch {} if (v === '1') break; }

  const ativo = await js("navigator.serviceWorker.ready.then(function(r){return r.active ? r.active.state : 'sem'})");
  confere(ativo === 'activated' || ativo === 'activating', 'service worker registrado (' + ativo + ')');
  await espera(1200);
  const guardados = await js("caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.open(k).then(function(c){return c.keys()}).then(function(r){return k+':'+r.length})}))})");
  confere(guardados.some((g) => /^kana-na-mao-\d+\.\d+\.\d+:1[01]$/.test(g)), 'arquivos do app guardados (' + guardados.join(', ') + ')');
  const nome = await js("fetch('manifest.webmanifest').then(function(r){return r.json()}).then(function(m){return m.name+' | '+m.display+' | '+m.icons.length})");
  confere(nome === 'Kana na Mão | standalone | 3', 'manifesto lido: ' + nome);

  const inst = await enviar('Page.getInstallabilityErrors');
  const errosInst = (inst.installabilityErrors || []).map((e) => e.errorId);
  confere(errosInst.length === 0, 'instalável no celular' + (errosInst.length ? ' (erros: ' + errosInst.join(', ') + ')' : ''));

  // derruba a rede: sem argumento, desliga o servidor local; com url, simula o aparelho offline
  if (servidor) { servidor.kill(); await espera(700); }
  else { await enviar('Network.enable'); await enviar('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }
  await enviar('Page.enable');
  await enviar('Page.reload', { ignoreCache: false });
  let pronto = null;
  for (let i = 0; i < 40; i++) { await espera(200); try { pronto = await js("document.documentElement.getAttribute('data-ok')"); } catch {} if (pronto === '1') break; }
  confere(pronto === '1', 'sem servidor, o app recarrega do cache');
  confere(await js("!!document.querySelector('.tela.boas') || !!document.querySelector('.tela.hoje')"), 'tela inicial aparece offline');
  if (!servidor) confere(await js('navigator.onLine') === false, 'o aparelho estava mesmo offline');
  console.log(`\n${ok} verificações passaram`);
} catch (e) {
  console.error(e.message); process.exitCode = 1;
} finally {
  try { ws && ws.close(); } catch {}
  chrome.kill(); if (servidor) servidor.kill();
  await espera(300);
  rmSync(perfil, { recursive: true, force: true });
}
