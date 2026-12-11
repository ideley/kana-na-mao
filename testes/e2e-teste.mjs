/* Teste do fluxo do aluno do teste (link do QR com ?aluno=A07).
   Intercepta os envios para o Google Forms (nada chega na planilha real) e confere o conteúdo,
   o aviso ao aluno e a fila quando o aparelho está sem internet.
   Rodar: node testes/e2e-teste.mjs [url]   (sem url, usa o index.html local) */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARG = process.argv[2];
const BASE = ARG || pathToFileURL(path.join(RAIZ, 'index.html')).href;
const URL_APP = BASE + (BASE.includes('?') ? '&' : '?') + 'aluno=a07&theme=claro';
const ORIGEM = URL_APP.startsWith('file:') ? 'file:' : new URL(URL_APP).origin;
const PORTA = 9500 + Math.floor(Math.random() * 300);
const perfil = mkdtempSync(path.join(tmpdir(), 'kana-aluno-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const CAMPOS = { 'entry.265923727': 'aluno', 'entry.1707495774': 'evento', 'entry.790278549': 'aprendidos', 'entry.1454494154': 'sequencia',
  'entry.1576930730': 'detalhes', 'entry.1030667961': 'dia', 'entry.1319735802': 'dias' };

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, '--disable-gpu', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0, ok = 0;
const pend = new Map(), envios = [], erros = [];
const enviar = (method, params = {}) => new Promise((resolve) => { const n = ++id; pend.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
async function js(expr) {
  const r = await enviar('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
function confere(c, nome) { if (!c) throw new Error('FALHOU: ' + nome); ok++; console.log('ok  ' + nome); }
const ler = (corpo) => { const o = {}; new URLSearchParams(corpo).forEach((v, k) => { o[CAMPOS[k] || k] = v; }); return o; };
async function esperaEnvios(n, ms = 6000) { for (let t = 0; t < ms && envios.length < n; t += 100) await espera(100); return envios.length >= n; }
const clicar = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`);
async function sessaoInteira() {
  for (let i = 0; i < 80; i++) {
    const r = await js(`(function(){var b=document.querySelector('[data-acao=entendi]');if(b){b.click();return 'e';}
      b=document.querySelector('[data-acao=revelar]');if(b){b.click();return 'r';}
      b=document.querySelector('[data-acao=nota][data-n="2"]');if(b){b.click();return 'f';}
      return document.querySelector('.tela.fim')?'fim':'outro';})()`);
    if (r === 'fim' || r === 'outro') return r;
  }
  return 'limite';
}

try {
  let alvo = null;
  for (let i = 0; i < 60 && !alvo; i++) {
    await espera(250);
    try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
  }
  if (!alvo) throw new Error('Chrome não abriu');
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = async (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || {}); pend.delete(d.id); return; }
    if (d.method === 'Fetch.requestPaused') {
      envios.push(ler(d.params.request.postData || ''));
      ws.send(JSON.stringify({ id: ++id, method: 'Fetch.fulfillRequest', params: { requestId: d.params.requestId, responseCode: 200, body: '' } }));
    }
    if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  await enviar('Runtime.enable');
  await enviar('Page.enable');
  await enviar('Network.enable');
  await enviar('Fetch.enable', { patterns: [{ urlPattern: '*docs.google.com/forms*' }] });
  await enviar('Page.navigate', { url: URL_APP });
  for (let i = 0; i < 50; i++) { await espera(150); try { if (await js("document.documentElement.getAttribute('data-ok')") === '1' && location) break; } catch {} }
  void ORIGEM;

  confere(/código A07, sem nome/.test(await js("document.querySelector('.aviso-teste').textContent")), 'boas-vindas avisa o envio com o código A07');
  confere(await js("document.getElementById('envioTeste').checked") === true, 'envio vem ligado e pode ser desligado');
  confere(await esperaEnvios(1), 'abertura do dia é enviada');
  confere(envios[0].evento === 'abriu' && envios[0].aluno === 'A07' && envios[0].dia === '1', 'abertura: aluno A07, dia 1');

  // sem internet: o envio do início fica na fila
  await enviar('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await espera(300);
  confere(await js('navigator.onLine') === false, 'aparelho offline');
  await clicar('[data-acao=comecar]');
  await espera(500);
  confere(envios.length === 1, 'sem internet nada sai');
  confere(await js("JSON.parse(localStorage.getItem('kana-na-mao:v1')).filaEnvio.length") === 1, 'o início fica guardado na fila');

  // volta a internet: a fila é despachada
  await enviar('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  confere(await esperaEnvios(2), 'com internet de volta, a fila sai');
  confere(envios[1].evento === 'inicio', 'segundo envio é o início');
  confere(await js("JSON.parse(localStorage.getItem('kana-na-mao:v1')).filaEnvio.length") === 0, 'fila vazia depois do envio');

  // sessão inteira e revisão adiantada
  confere(await sessaoInteira() === 'fim', 'primeira sessão termina');
  confere(await esperaEnvios(3), 'fim da sessão é enviado');
  const s1 = envios[2], d1 = JSON.parse(s1.detalhes);
  confere(s1.evento === 'sessao' && s1.aprendidos === '0' && d1.novos === 5 && d1.respostas === 5, 'sessão 1: 5 novos, 5 respostas, 0 aprendidos ainda');
  confere(s1.dias === '1' && s1.sequencia === '1' && d1.v === '0.2.0', 'sessão 1: 1 dia de estudo, sequência 1, versão 0.2.0');
  await clicar('[data-acao=adiantar]');
  confere(await sessaoInteira() === 'fim', 'revisão adiantada termina');
  confere(await esperaEnvios(4), 'segunda sessão é enviada');
  confere(envios[3].aprendidos === '5', 'sessão 2: 5 aprendidos');

  // desligar o envio nos ajustes
  await clicar('[data-acao=ir][data-tela=hoje]');
  await clicar('[data-acao=ajustes]');
  confere(/Enviar meu progresso do teste \(A07\)/.test(await js("document.getElementById('sheet').textContent")), 'ajustes mostram o envio do teste');
  await js("var c=document.querySelector('[data-acao=envio-teste]'); c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true}))");
  confere(await js("JSON.parse(localStorage.getItem('kana-na-mao:v1')).teste.envio") === false, 'desligar o envio fica salvo');
  confere(erros.length === 0, 'nenhum erro no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
  console.log(`\n${ok} verificações passaram · ${envios.length} envios interceptados, nenhum chegou ao Google`);
} catch (e) {
  console.error(e.message); if (erros.length) console.error(erros); process.exitCode = 1;
} finally {
  try { ws && ws.close(); } catch {}
  chrome.kill(); await espera(300);
  rmSync(perfil, { recursive: true, force: true });
}
