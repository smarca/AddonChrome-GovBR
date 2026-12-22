/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observador-rede-rota-main.js
- Hash: eed81579f54f3d2dde3819005bc32308
- Sign: 47e87d5379367f1e10d953b402744992f3b1ef9459c007f42db878fda2c19625
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observador-rede-rota-main.js
 * - Contexto de Execução: world: 'MAIN' (injetado via chrome.scripting)
 * - Responsabilidade: Sensor leve, passivo e ESTRITAMENTE UNIDIRECIONAL (MAIN -> ISOLATED):
 *   (1) Handshake efêmero de chave secreta 128-bit + targetOrigin estrito em postMessage;
 *   (2) Captura passiva de fetch e XMLHttpRequest com proteção anti-leak do contador de pendentes;
 *   (3) Observação nativa de rotas SPA (Navigation API primária + popstate/hashchange) e
 *       hook A4J sem setInterval polling (DOMContentLoaded/load).
 * - Referências: ROOT-00, ROOT-22, ROOT-34, ADR-056, ADR-057, ADR-091, ADR-206.
 */

(function () {
    'use strict';
    if (typeof window === 'undefined' || window.__JUSGOV_AUTOMATE_OBS_MAIN_V1__) return;
    try { Object.defineProperty(window, '__JUSGOV_AUTOMATE_OBS_MAIN_V1__', { value: true, configurable: false, enumerable: false, writable: false }); }
    catch (_) { window.__JUSGOV_AUTOMATE_OBS_MAIN_V1__ = true; }

    const MARCA_CANAL = '__JUSGOV_OBS_MAIN_V1__';
    const ATTR_NONCE = 'data-jg-obs-nonce';
    const MAX_BODY_CHARS = 65536;

    function obterTargetOriginSeguro() {
        try {
            const orig = window.location && window.location.origin;
            if (orig && orig !== 'null' && /^https?:\/\//i.test(orig)) return orig;
        } catch (_) { }
        return '*';
    }

    function gerarTokenSessao128() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
                const bytes = new Uint8Array(16);
                crypto.getRandomValues(bytes);
                let out = '';
                for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
                return out;
            }
        } catch (_) { }
        return 'jg_' + Date.now().toString(36) + '_' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36));
    }

    function estabelecerTokenSessao() {
        const raizDoc = (typeof document !== 'undefined') ? document.documentElement : null;
        if (raizDoc && typeof raizDoc.getAttribute === 'function') {
            try {
                const existente = raizDoc.getAttribute(ATTR_NONCE);
                if (existente && existente.length >= 16) { raizDoc.removeAttribute(ATTR_NONCE); return existente; }
                const novo = gerarTokenSessao128();
                raizDoc.setAttribute(ATTR_NONCE, novo);
                setTimeout(() => { try { if (raizDoc.getAttribute(ATTR_NONCE) === novo) raizDoc.removeAttribute(ATTR_NONCE); } catch (_) { } }, 4000);
                return novo;
            } catch (_) { }
        }
        return gerarTokenSessao128();
    }

    const TOKEN_SESSAO = estabelecerTokenSessao();
    try {
        const raizEvtTok = (typeof document !== 'undefined') ? document.documentElement : null;
        if (raizEvtTok && typeof raizEvtTok.addEventListener === 'function') {
            raizEvtTok.addEventListener('__jg_obs_sync_req__', () => {
                try {
                    raizEvtTok.setAttribute(ATTR_NONCE, TOKEN_SESSAO);
                    setTimeout(() => { try { if (raizEvtTok.getAttribute(ATTR_NONCE) === TOKEN_SESSAO) raizEvtTok.removeAttribute(ATTR_NONCE); } catch (_) { } }, 150);
                } catch (_) { }
            });
        }
    } catch (_) { }

    let pendentes = 0;
    let ultimaUrl = String((window.location && window.location.href) || '');

    function emitir(tipo, dados) {
        try {
            window.postMessage({ canal: MARCA_CANAL, origem: 'MAIN_WORLD', token: TOKEN_SESSAO, tipo, ts: Date.now(), dados: dados || {} }, obterTargetOriginSeguro());
        } catch (_) { }
    }

    function ehTextoLegivel(contentType) {
        const ct = String(contentType || '').toLowerCase();
        return !ct || /(?:json|text|xml|html|javascript|urlencoded)/i.test(ct);
    }

    /* 1) Hook passivo de window.fetch (clona resposta sem consumir stream do site) */
    try {
        const origFetch = typeof window.fetch === 'function' ? window.fetch : null;
        if (origFetch) {
            window.fetch = function (...args) {
                const req0 = args[0];
                const url = typeof req0 === 'string' ? req0 : ((req0 && (req0.url || req0.href)) ? String(req0.url || req0.href) : (req0 ? String(req0) : ''));
                const metodo = String((args[1] && args[1].method) || (req0 && req0.method) || 'GET').toUpperCase();
                pendentes++;
                emitir('net:start', { kind: 'fetch', method: metodo, url, pending: pendentes });
                let prom;
                try {
                    prom = origFetch.apply(this, args);
                } catch (errSync) {
                    pendentes = Math.max(0, pendentes - 1);
                    emitir('net:error', { kind: 'fetch', url, erro: String((errSync && errSync.message) || errSync) });
                    emitir('net:end', { kind: 'fetch', url, pending: pendentes });
                    if (pendentes === 0) emitir('net:idle', { pending: 0 });
                    throw errSync;
                }
                prom.then((resp) => {
                    const status = resp ? Number(resp.status || 0) : 0;
                    const ct = (resp && resp.headers && typeof resp.headers.get === 'function') ? (resp.headers.get('content-type') || '') : '';
                    if (resp && typeof resp.clone === 'function' && ehTextoLegivel(ct)) {
                        try {
                            resp.clone().text().then((txt) => {
                                emitir('net:response', { kind: 'fetch', method: metodo, url, status, body: txt.length > MAX_BODY_CHARS ? txt.slice(0, MAX_BODY_CHARS) : txt });
                            }).catch(() => emitir('net:response', { kind: 'fetch', method: metodo, url, status, body: '' }));
                        } catch (_) { emitir('net:response', { kind: 'fetch', method: metodo, url, status, body: '' }); }
                    } else {
                        emitir('net:response', { kind: 'fetch', method: metodo, url, status, body: '' });
                    }
                }, (err) => {
                    emitir('net:error', { kind: 'fetch', url, erro: String((err && err.message) || err) });
                }).finally(() => {
                    pendentes = Math.max(0, pendentes - 1);
                    emitir('net:end', { kind: 'fetch', url, pending: pendentes });
                    if (pendentes === 0) emitir('net:idle', { pending: 0 });
                });
                return prom;
            };
        }
    } catch (_) { }

    /* 2) Hook passivo de XMLHttpRequest com proteção contra exceção síncrona em send() */
    try {
        if (typeof XMLHttpRequest === 'function' && XMLHttpRequest.prototype) {
            const origOpen = XMLHttpRequest.prototype.open, origSend = XMLHttpRequest.prototype.send;
            if (typeof origOpen === 'function' && typeof origSend === 'function') {
                XMLHttpRequest.prototype.open = function (method, url, ...rest) {
                    try { this.__jgObsMethod = String(method || 'GET').toUpperCase(); this.__jgObsUrl = (url && url.href) ? String(url.href) : String(url || ''); } catch (_) { }
                    return origOpen.apply(this, [method, url, ...rest]);
                };
                XMLHttpRequest.prototype.send = function (...args) {
                    const xhr = this, url = String(xhr.__jgObsUrl || ''), metodo = String(xhr.__jgObsMethod || 'GET');
                    pendentes++;
                    emitir('net:start', { kind: 'xhr', method: metodo, url, pending: pendentes });
                    let finalizado = false;
                    const concluir = (erroSync) => {
                        if (finalizado) return;
                        finalizado = true;
                        let body = '';
                        if (!erroSync) {
                            try {
                                if (!xhr.responseType || xhr.responseType === 'text' || xhr.responseType === 'json') {
                                    const raw = xhr.responseType === 'json' ? JSON.stringify(xhr.response) : String(xhr.responseText || '');
                                    body = raw.length > MAX_BODY_CHARS ? raw.slice(0, MAX_BODY_CHARS) : raw;
                                }
                            } catch (_) { }
                            emitir('net:response', { kind: 'xhr', method: metodo, url, status: Number(xhr.status || 0), body });
                        } else {
                            emitir('net:error', { kind: 'xhr', url, erro: String((erroSync && erroSync.message) || erroSync) });
                        }
                        pendentes = Math.max(0, pendentes - 1);
                        emitir('net:end', { kind: 'xhr', url, pending: pendentes });
                        if (pendentes === 0) emitir('net:idle', { pending: 0 });
                    };
                    try { xhr.addEventListener('loadend', () => concluir(null), { once: true }); } catch (_) { }
                    try {
                        return origSend.apply(this, args);
                    } catch (errSend) {
                        concluir(errSend);
                        throw errSend;
                    }
                };
            }
        }
    } catch (_) { }

    /* 3) Observador moderno de rotas SPA (Navigation API nativa Chromium 159+ + popstate/hashchange) */
    function notificarRota(origem) {
        const atual = String((window.location && window.location.href) || '');
        if (!atual || atual === ultimaUrl) return;
        const anterior = ultimaUrl;
        ultimaUrl = atual;
        emitir('route:change', { url: atual, previousUrl: anterior, origem });
    }
    try {
        if (window.navigation && typeof window.navigation.addEventListener === 'function') {
            window.navigation.addEventListener('navigatesuccess', () => notificarRota('navigation_api'));
            window.navigation.addEventListener('currententrychange', () => notificarRota('navigation_api_entry'));
        }
        window.addEventListener('popstate', () => notificarRota('popstate'), { passive: true });
        window.addEventListener('hashchange', () => notificarRota('hashchange'), { passive: true });
    } catch (_) { }

    emitir('obs:ready', { url: ultimaUrl });

    /* 4) Hook passivo para filas AJAX JSF/A4J (zero setInterval polling: boot + DOMContentLoaded + load) */
    const instalarHookA4J = () => {
        try {
            if (window.A4J && window.A4J.AJAX && typeof window.A4J.AJAX.Submit === 'function' && !window.A4J.AJAX.__jusgovHooked) {
                window.A4J.AJAX.__jusgovHooked = true;
                const origSubmit = window.A4J.AJAX.Submit;
                window.A4J.AJAX.Submit = function (...args) {
                    try { if (document.documentElement) document.documentElement.dataset.jgAjaxBusy = '1'; } catch (_) { }
                    emitir('net:a4j_submit', { ts: Date.now() });
                    try { return origSubmit.apply(this, args); }
                    finally { setTimeout(() => { try { if (document.documentElement && pendentes <= 0) document.documentElement.dataset.jgAjaxBusy = '0'; } catch (_) { } }, 300); }
                };
            }
        } catch (_) { }
    };
    instalarHookA4J();
    try {
        if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', instalarHookA4J, { once: true });
        window.addEventListener('load', instalarHookA4J, { once: true });
    } catch (_) { }
})();
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'observador_rede_rota_main';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/observador-rede-rota-main.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
