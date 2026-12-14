/**
 * Simulador de campo de AquaDam Control.
 *  1. Sensores: envía lecturas firmadas (HMAC) a la API cada INTERVAL_MS, con ruido y fallos inyectados.
 *  2. Actuador: servidor HTTP que recibe órdenes firmadas de la API y responde ACK (o no, según el escenario).
 *  3. Registro de confiabilidad: out/fallos.csv y out/actuador.csv → insumo de MTTF/MTTR/MTBF (Fase 2).
 *
 * Endpoints del actuador:
 *  POST /ordenes   (firmado)  → 202 y ACK asíncrono
 *  GET  /salud               → estado del actuador (lo consulta /health/ready de la API)
 *  POST /caos      {actuadorCaido:boolean, sinAck:boolean}  → prueba de recuperación (RNF-12). Solo en desarrollo.
 */
import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { escenario } from './escenario.mjs';
import { caudalCompuerta, pasoEmbalse, pasoFallos, rng } from './modelo.mjs';

// URL del servidor (RNF-10): se cambia SOLO con la variable API_URL, sin tocar código.
//   local:    http://localhost:3000   ·   túnel: https://xxxx.trycloudflare.com   ·   AWS: https://api.midominio.com
const API_URL = urlServidor(process.env.API_URL ?? 'http://localhost:3000');
const INGEST_SECRET = requerido('INGEST_HMAC_SECRET');
const ACTUATOR_SECRET = requerido('ACTUATOR_HMAC_SECRET');
const PORT = Number(process.env.ACTUATOR_PORT ?? 4100);
const INTERVAL_MS = Number(process.env.INTERVAL_MS ?? 5000);
const OUT = new URL('../out/', import.meta.url);

function urlServidor(valor) {
  try {
    const u = new URL(valor.trim());
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('protocolo o credenciales no permitidos');
    return u.origin;
  } catch (e) {
    console.error(`API_URL no es una URL http(s) válida (${e.message}). Ejemplo: https://api.ejemplo.com`);
    process.exit(1);
  }
}

function requerido(nombre) {
  const v = process.env[nombre];
  if (!v) {
    console.error(`Falta la variable ${nombre}. Use los mismos valores que la API (.env).`);
    process.exit(1);
  }
  return v;
}

// ── Registro CSV (evidencia de confiabilidad) ───────────────────────────────
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
const FALLOS = new URL('fallos.csv', OUT);
const ACTUADOR = new URL('actuador.csv', OUT);
if (!existsSync(FALLOS)) writeFileSync(FALLOS, 'componente,tipo_componente,evento,modo_falla,t_sim_s,ts_real,duracion_s\n');
if (!existsSync(ACTUADOR)) writeFileSync(ACTUADOR, 'maniobra_id,compuerta,apertura_pedida,resultado,retardo_s,ts_real\n');
const csv = (url, campos) => appendFileSync(url, campos.join(',') + '\n');

// ── Estado del mundo simulado ───────────────────────────────────────────────
const aleatorio = rng(escenario.semilla);
let tSimS = 0;
const caos = { actuadorCaido: false, sinAck: false };

const sensores = escenario.embalses.flatMap((e) =>
  e.sensores.map((s) => ({
    ...s,
    embalse: e,
    estado: 'OK',
    modoFalla: null,
    mttfS: s.mttfH * 3600,
    mttrS: s.mttrMin * 60,
    proximoCambioS: -Math.log(1 - aleatorio()) * s.mttfH * 3600,
    congelado: null,
  })),
);
const compuertas = new Map(escenario.embalses.flatMap((e) => e.compuertas.map((c) => [c.codigo, { c, embalse: e }])));

function valorFisico(s, flujos) {
  const e = s.embalse;
  const ruido = (aleatorio() - 0.5) * 2 * s.ruido;
  switch (s.tipo) {
    case 'NIVEL': return e.nivelM + ruido;
    case 'CAUDAL': return Math.max(0, flujos.qIn + ruido);
    case 'PRECIPITACION': return Math.max(0, flujos.lluviaMmH + ruido);
    case 'PIEZOMETRO': return 250 + (e.nivelM - e.nivelMinM) * 9.81 + ruido;
    default: return 0;
  }
}

function firmar(secreto, cuerpo) {
  const ts = Date.now();
  return { ts, firma: createHmac('sha256', secreto).update(`${ts}.${cuerpo}`).digest('hex') };
}

async function post(ruta, cuerpoObj, secreto, dispositivo) {
  const cuerpo = JSON.stringify(cuerpoObj);
  const { ts, firma } = firmar(secreto, cuerpo);
  const r = await fetch(`${API_URL}${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-device-id': dispositivo, 'x-timestamp': String(ts), 'x-signature': firma },
    body: cuerpo,
    signal: AbortSignal.timeout(4000),
  });
  return r.status;
}

// ── Ciclo de sensores ───────────────────────────────────────────────────────
async function ciclo() {
  const dtS = (INTERVAL_MS / 1000) * escenario.aceleracion;
  tSimS += dtS;
  const flujos = new Map(escenario.embalses.map((e) => [e.codigo, pasoEmbalse(e, dtS, tSimS)]));
  const lecturas = [];
  const ahora = new Date().toISOString();

  for (const s of sensores) {
    for (const ev of pasoFallos(s, tSimS, aleatorio)) {
      csv(FALLOS, [s.codigo, s.tipo, ev.tipo, ev.modo, Math.round(tSimS), ahora, ev.duracionS ? Math.round(ev.duracionS) : '']);
      if (ev.tipo === 'INICIO') s.congelado = valorFisico(s, flujos.get(s.embalse.codigo));
    }
    if (s.estado === 'FALLA' && s.modoFalla === 'SIN_SENAL') continue;
    let valor = valorFisico(s, flujos.get(s.embalse.codigo));
    if (s.estado === 'FALLA' && s.modoFalla === 'VALOR_CONGELADO') valor = s.congelado;
    if (s.estado === 'FALLA' && s.modoFalla === 'FUERA_DE_RANGO') valor = -9999;
    lecturas.push({ sensorCodigo: s.codigo, valor: Math.round(valor * 1000) / 1000, ts: ahora });
  }

  try {
    const status = await post('/api/v1/dispositivos/lecturas', { lecturas }, INGEST_SECRET, 'simulador-campo');
    const resumen = escenario.embalses.map((e) => `${e.codigo}=${e.nivelM.toFixed(2)}m`).join(' ');
    console.log(`[t=${(tSimS / 3600).toFixed(1)}h] ${lecturas.length} lecturas → HTTP ${status} · ${resumen}`);
  } catch (err) {
    console.warn(`API no disponible (${err.message}). Se reintenta en el próximo ciclo.`);
  }
}

// ── Actuador de compuertas ──────────────────────────────────────────────────
function verificarFirma(req, cuerpo) {
  const ts = Number(req.headers['x-timestamp']);
  const firma = String(req.headers['x-signature'] ?? '');
  if (!/^[0-9a-f]{64}$/.test(firma) || !Number.isFinite(ts) || Math.abs(Date.now() - ts) > 60_000) return false;
  const esperada = createHmac('sha256', ACTUATOR_SECRET).update(`${ts}.${cuerpo}`).digest();
  return timingSafeEqual(esperada, Buffer.from(firma, 'hex'));
}

async function ejecutarOrden(orden) {
  const { retardoMinS, retardoMaxS, probSinAck, probDesvio } = escenario.actuador;
  const retardo = retardoMinS + aleatorio() * (retardoMaxS - retardoMinS);
  await new Promise((r) => setTimeout(r, retardo * 1000));
  const reg = compuertas.get(orden.compuertaCodigo);
  if (!reg) return;

  if (caos.sinAck || aleatorio() < probSinAck) {
    // La compuerta se mueve pero el ACK se pierde: el watchdog de la API debe pasar a apertura manual.
    reg.c.aperturaPct = orden.aperturaPct;
    csv(ACTUADOR, [orden.maniobraId, orden.compuertaCodigo, orden.aperturaPct, 'SIN_ACK', retardo.toFixed(1), new Date().toISOString()]);
    return;
  }
  const desvio = aleatorio() < probDesvio;
  const final = desvio ? Math.max(0, Math.min(100, orden.aperturaPct - 3)) : orden.aperturaPct;
  reg.c.aperturaPct = final;
  const resultado = desvio ? 'DESVIO' : 'OK';
  csv(ACTUADOR, [orden.maniobraId, orden.compuertaCodigo, orden.aperturaPct, resultado, retardo.toFixed(1), new Date().toISOString()]);
  try {
    await post('/api/v1/dispositivos/actuador/ack', { maniobraId: orden.maniobraId, exito: true, aperturaReportadaPct: final }, ACTUATOR_SECRET, 'actuador-01');
  } catch (err) {
    console.warn(`ACK no entregado: ${err.message}`);
  }
}

const servidor = createServer((req, res) => {
  let cuerpo = '';
  req.on('data', (c) => (cuerpo += c));
  req.on('end', () => {
    const json = (status, obj) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (req.method === 'GET' && req.url === '/salud') {
      return caos.actuadorCaido ? json(503, { estado: 'CAIDO' }) : json(200, { estado: 'OK', compuertas: [...compuertas.values()].map(({ c, embalse }) => ({ codigo: c.codigo, aperturaPct: c.aperturaPct, caudalM3s: Math.round(caudalCompuerta(c, c.aperturaPct, embalse.nivelM)) })) });
    }
    if (req.method === 'POST' && req.url === '/caos') {
      if (process.env.NODE_ENV === 'evaluation') return json(404, {});
      Object.assign(caos, JSON.parse(cuerpo || '{}'));
      console.warn('Modo caos:', caos);
      return json(200, caos);
    }
    if (req.method === 'POST' && req.url === '/ordenes') {
      if (caos.actuadorCaido) return json(503, { error: 'actuador caído (caos)' });
      if (!verificarFirma(req, cuerpo)) return json(401, { error: 'firma inválida' });
      let orden;
      try { orden = JSON.parse(cuerpo); } catch { return json(400, { error: 'json inválido' }); }
      if (!Number.isInteger(orden.aperturaPct) || orden.aperturaPct < 0 || orden.aperturaPct > 100) return json(422, { error: 'apertura inválida' });
      json(202, { aceptada: true });
      void ejecutarOrden(orden);
      return;
    }
    json(404, {});
  });
});

servidor.listen(PORT, () => console.log(`Actuador simulado escuchando en :${PORT} · aceleración x${escenario.aceleracion} · servidor ${API_URL}`));
setInterval(ciclo, INTERVAL_MS);
void ciclo();
