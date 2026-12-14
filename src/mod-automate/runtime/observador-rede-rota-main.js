/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/observador-rede-rota-main.js
- Hash: be8b59ba1043d691959a69177fb09f15
- Sign: 6c06f07fb71934e80908ad8fd1760e29288ee3c3ce51c2ab71e6c0657f21c269
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/observador-rede-rota-main.js
 * - Contexto de Execução: world: 'MAIN' (injetado via chrome.scripting)
 * - Responsabilidade: Sensor leve, passivo e ESTRITAMENTE UNIDIRECIONAL (MAIN -> ISOLATED)
 *   no contexto da página:
 *   (1) Handshake efêmero de chave secreta de sessão (128-bit crypto) para autenticar eventos;
 *   (2) Captura de `window.fetch` e `XMLHttpRequest` reais com contagem exata de requisições
 *       em voo (Network Idle) e corte de corpo em 64 KB;
 *   (3) Observação de rotas SPA (`Navigation API`, `history.pushState`/`replaceState`, `popstate`, `hashchange`).
 *   Não expõe nenhuma chamada `callPageFunction` nem listener de comandos da página (superfície zero).
 * - Referências: ROOT-00 (Prioridade -99 CWS MV3), ROOT-22 (Safe-Delete), ADR-056, ADR-057, ARQ-88, TB-20.
 */

(function () {
    'use strict';
    if (typeof window === 'undefined' || window.__JUSGOV_AUTOMATE_OBS_MAIN_V1__) return;
    try {
        Object.defineProperty(window, '__JUSGOV_AUTOMATE_OBS_MAIN_V1__', { value: true, configurable: false, enumerable: false, writable: false });
    } catch (_) {
        window.__JUSGOV_AUTOMATE_OBS_MAIN_V1__ = true;
    }

    const MARCA_CANAL = '__JUSGOV_OBS_MAIN_V1__';
    const ATTR_NONCE = 'data-jg-obs-nonce';
    const MAX_BODY_CHARS = 65536;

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
        return 'jg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
    }

    function estabelecerTokenSessao() {
        const raizDoc = (typeof document !== 'undefined') ? document.documentElement : null;
        if (raizDoc && typeof raizDoc.getAttribute === 'function') {
            try {
                const existente = raizDoc.getAttribute(ATTR_NONCE);
                if (existente && existente.length >= 16) {
                    raizDoc.removeAttribute(ATTR_NONCE);
                    return existente;
                }
                const novo = gerarTokenSessao128();
                raizDoc.setAttribute(ATTR_NONCE, novo);
                setTimeout(() => {
                    try { if (raizDoc.getAttribute(ATTR_NONCE) === novo) raizDoc.removeAttribute(ATTR_NONCE); } catch (_) { }
                }, 4000);
                return novo;
            } catch (_) { }
        }
        return gerarTokenSessao128();
    }

    const TOKEN_SESSAO = estabelecerTokenSessao();
    let pendentes = 0;
    let ultimaUrl = String((window.location && window.location.href) || '');

    function emitir(tipo, dados) {
        try {
            window.postMessage({
                canal: MARCA_CANAL,
                origem: 'MAIN_WORLD',
                token: TOKEN_SESSAO,
                tipo,
                ts: Date.now(),
                dados: dados || {}
            }, '*');
        } catch (_) { }
    }

    function ehTextoLegivel(contentType) {
        const ct = String(contentType || '').toLowerCase();
        if (!ct) return true;
        return /(?:json|text|xml|html|javascript|urlencoded)/i.test(ct);
    }

    /* 1) Hook passivo de window.fetch (clona resposta sem consumir stream do site) */
    try {
        const origFetch = typeof window.fetch === 'function' ? window.fetch : null;
        if (origFetch) {
            window.fetch = function (...args) {
                const req0 = args[0];
                const url = typeof req0 === 'string' ? req0 : ((req0 && req0.url) ? String(req0.url) : '');
                const metodo = (args[1] && args[1].method) || (req0 && req0.method) || 'GET';
                pendentes++;
                emitir('net:start', { kind: 'fetch', method: String(metodo).toUpperCase(), url, pending: pendentes });

                const prom = origFetch.apply(this, args);
                prom.then((resp) => {
                    const status = resp ? Number(resp.status || 0) : 0;
                    const ct = (resp && resp.headers && typeof resp.headers.get === 'function') ? (resp.headers.get('content-type') || '') : '';
                    if (resp && typeof resp.clone === 'function' && ehTextoLegivel(ct)) {
                        try {
                            resp.clone().text().then((txt) => {
                                const corpo = txt.length > MAX_BODY_CHARS ? txt.slice(0, MAX_BODY_CHARS) : txt;
                                emitir('net:response', { kind: 'fetch', method: String(metodo).toUpperCase(), url, status, body: corpo });
                            }).catch(() => {
                                emitir('net:response', { kind: 'fetch', method: String(metodo).toUpperCase(), url, status, body: '' });
                            });
                        } catch (_) {
                            emitir('net:response', { kind: 'fetch', method: String(metodo).toUpperCase(), url, status, body: '' });
                        }
                    } else {
                        emitir('net:response', { kind: 'fetch', method: String(metodo).toUpperCase(), url, status, body: '' });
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

    /* 2) Hook passivo de XMLHttpRequest */
    try {
        if (typeof XMLHttpRequest === 'function' && XMLHttpRequest.prototype) {
            const origOpen = XMLHttpRequest.prototype.open;
            const origSend = XMLHttpRequest.prototype.send;
            if (typeof origOpen === 'function' && typeof origSend === 'function') {
                XMLHttpRequest.prototype.open = function (method, url, ...rest) {
                    try {
                        this.__jgObsMethod = String(method || 'GET').toUpperCase();
                        this.__jgObsUrl = String(url || '');
                    } catch (_) { }
                    return origOpen.apply(this, [method, url, ...rest]);
                };
                XMLHttpRequest.prototype.send = function (...args) {
                    const xhr = this;
                    const url = String(xhr.__jgObsUrl || '');
                    const metodo = String(xhr.__jgObsMethod || 'GET');
                    pendentes++;
                    emitir('net:start', { kind: 'xhr', method: metodo, url, pending: pendentes });

                    let finalizado = false;
                    const concluir = () => {
                        if (finalizado) return;
                        finalizado = true;
                        let body = '';
                        try {
                            if (!xhr.responseType || xhr.responseType === 'text' || xhr.responseType === 'json') {
                                const raw = xhr.responseType === 'json' ? JSON.stringify(xhr.response) : String(xhr.responseText || '');
                                body = raw.length > MAX_BODY_CHARS ? raw.slice(0, MAX_BODY_CHARS) : raw;
                            }
                        } catch (_) { }
                        emitir('net:response', { kind: 'xhr', method: metodo, url, status: Number(xhr.status || 0), body });
                        pendentes = Math.max(0, pendentes - 1);
                        emitir('net:end', { kind: 'xhr', url, pending: pendentes });
                        if (pendentes === 0) emitir('net:idle', { pending: 0 });
                    };
                    try { xhr.addEventListener('loadend', concluir, { once: true }); } catch (_) { }
                    return origSend.apply(this, args);
                };
            }
        }
    } catch (_) { }

    /* 3) Observador moderno de rotas SPA (Navigation API + pushState/replaceState + popstate/hashchange) */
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
        }
    } catch (_) { }

    try {
        if (window.history) {
            const origPush = window.history.pushState;
            const origReplace = window.history.replaceState;
            if (typeof origPush === 'function') {
                window.history.pushState = function (...args) { const r = origPush.apply(this, args); notificarRota('pushState'); return r; };
            }
            if (typeof origReplace === 'function') {
                window.history.replaceState = function (...args) { const r = origReplace.apply(this, args); notificarRota('replaceState'); return r; };
            }
        }
        window.addEventListener('popstate', () => notificarRota('popstate'), { passive: true });
        window.addEventListener('hashchange', () => notificarRota('hashchange'), { passive: true });
    } catch (_) { }

    emitir('obs:ready', { url: ultimaUrl });
    /* ADR-091 / ROOT-21: Sensor passivo agnóstico para filas AJAX de frameworks JSF/A4J, sinalizando dataset.jgAjaxBusy */
    const instalarHookA4J = () => {
        try {
            if (window.A4J && window.A4J.AJAX && typeof window.A4J.AJAX.Submit === 'function' && !window.A4J.AJAX.__jusgovHooked) {
                window.A4J.AJAX.__jusgovHooked = true;
                const origSubmit = window.A4J.AJAX.Submit;
                window.A4J.AJAX.Submit = function (...args) {
                    try { if (document.documentElement) document.documentElement.dataset.jgAjaxBusy = '1'; } catch (_) { }
                    emitir('net:a4j_submit', { ts: Date.now() });
                    try {
                        return origSubmit.apply(this, args);
                    } finally {
                        setTimeout(() => {
                            try { if (document.documentElement && pendentes <= 0) document.documentElement.dataset.jgAjaxBusy = '0'; } catch (_) { }
                        }, 300);
                    }
                };
            }
        } catch (_) { }
    };
    instalarHookA4J();
    let tentativasA4J = 0;
    const timerA4J = setInterval(() => {
        instalarHookA4J();
        if ((window.A4J && window.A4J.AJAX && window.A4J.AJAX.__jusgovHooked) || ++tentativasA4J >= 12) {
            clearInterval(timerA4J);
        }
    }, 1000);
})();

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "observador_rede_rota_main";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharViaLocal = (ehAbort, msg, payload) => {
            try {
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComunicacao === 'function') {
                    const ackL = monObs.enviarComunicacao({
                        origem: MOD_ID,
                        destino: ehAbort ? 'watchdog_paralelo' : 'health_central',
                        acao: ehAbort ? 'registrar_fechamento_indevido' : 'relato_passivo',
                        payload,
                        eventoUid: payload.eventoUid,
                        eventHash: payload.eventHash
                    });
                    if (ackL && ackL.ok) return true;
                }
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    if (ehAbort && rootRes.JusGovInstanciaWatchdogParalelo && typeof rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido === 'function') {
                        rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido(MOD_ID, msg, payload);
                    }
                    return true;
                }
                return false;
            } catch (_) { return false; }
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID,
                    origem: MOD_ID,
                    codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg,
                    motivo: msg,
                    eventHash,
                    eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                /* ADR-126: Direto-First no Comunicador Local (zero latência no mesmo processo) + IPC como Failback/Cross-Contexto */
                if (_despacharViaLocal(ehAbort, msg, payload)) {
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        chrome.runtime.sendMessage(Object.assign({
                            acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO'
                        }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) {
                return null;
            } finally {
                _profSinal = Math.max(0, _profSinal - 1);
            }
        };
        const _enviarComunicacaoModulo = (destino, acao, dados, opcoes) => {
            try {
                const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
                const destNorm = String(destino || '*').trim().toLowerCase();
                const acaoNorm = String(acao || 'evento').trim();
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComPrioridade === 'function') {
                    return monObs.enviarComPrioridade(Object.assign({ origem: MOD_ID, destino: destNorm, acao: acaoNorm, payload: dados || {} }, opts));
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    return new Promise((resolve) => {
                        try {
                            chrome.runtime.sendMessage({
                                acao: 'AUTOMATE_COMUNICACAO_ENVIAR',
                                origem: MOD_ID,
                                destino: destNorm,
                                subacao: acaoNorm,
                                payload: dados || {},
                                modoAvisoEntrega: opts.modoAvisoEntrega,
                                ttlAvisoMs: opts.ttlAvisoMs,
                                timeoutRepasseMs: opts.timeoutRepasseMs,
                                solicitarConfirmacaoRepasse: Boolean(opts.solicitarConfirmacaoRepasse)
                            }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                                resolve(resp || { ok: false });
                            });
                        } catch (_) { resolve({ ok: false }); }
                    });
                }
                return Promise.resolve({ ok: false });
            } catch (_) {
                return Promise.resolve({ ok: false });
            }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/mod-automate/runtime/observador-rede-rota-main.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
