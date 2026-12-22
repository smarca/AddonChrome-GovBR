/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-ui-bridge.js
- Hash: 3aa7c6f9e40fa509e936bc69c9c517ff
- Sign: 6c1181044b760463ba5b069be72bc877707f845940e20a8ca043a9fefcfb2254
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-ui-bridge.js
 * - Classes Exportadas:
 *   1. JusGovKernelUiBridgeHost (lado SW/Núcleo): gerencia associações dinâmicas "on-demand"
 *      de qualquer interface sem acoplamento fixo; empurra (push passivo) deltas somente para
 *      interfaces sinalizadas abertas via flags e testa liveness com a sonda declarada pela própria UI.
 *   2. JusGovKernelUiBridgeClient (lado UI): cliente genérico reutilizável por qualquer tela
 *      (Studio, Opções, Minipopup, Painel Lateral ou futuras UIs) via chrome.runtime.connect() nativo.
 * - Referências: ADR-253, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else {
        const exp = factory(root);
        root.JusGovKernelUiBridgeHost = exp.JusGovKernelUiBridgeHost;
        root.JusGovKernelUiBridgeClient = exp.JusGovKernelUiBridgeClient;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const PREFIXO_PORTA = 'JUSGOV_KERNEL_UI_BRIDGE::';
    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'KernelUiBridge'; } inicializar() { return true; } destruir() { return true; } };

    /* ROOT-34: Gerador de ID curto via Web Crypto nativo */
    const _gerarIdCurto = (pref) => {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${pref}_${crypto.randomUUID().slice(0, 12)}`;
        return `${pref}_${Date.now().toString(36)}`;
    };

    const NULL_HOST = Object.freeze({
        inicializar: async () => true, estaVivo: () => false, definirColetorSnapshot: () => false, conectarPorta: () => false,
        notificarEventoPassivo: () => 0, sondarInterfacesAtivas: async () => ({ ok: false, totalTestadas: 0, ativas: 0, resultados: [] }),
        obterResumo: () => ({ ok: false, totalUisAbertas: 0, uis: [] }), destruir: () => true
    });
    const NULL_CLIENT = Object.freeze({
        abrir: () => false, atualizarFlags: () => false, solicitarAtivo: async () => null, fechar: () => true
    });

    class JusGovKernelUiBridgeHost extends Base {
        static get PREFIXO_PORTA() { return PREFIXO_PORTA; }
        static get NULL_OBJECT() { return NULL_HOST; }

        constructor(opcoes = {}) {
            super('JusGovKernelUiBridgeHost');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._uis = new Map();
            this._coletorSnapshot = typeof this._opcoes.coletorSnapshot === 'function' ? this._opcoes.coletorSnapshot : null;
            this._timersPush = new Map();
            this._sondasPendentes = new Map();
            this._unsubTrafego = null;
            this._cacheSnapCurto = new Map();
            this._stats = { totalConexoes: 0, totalPushes: 0, totalPullsAtivos: 0, totalSondasOk: 0, totalSondasExpiradas: 0 };
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_ui_bridge', this);
            }
        }

        definirColetorSnapshot(fn) {
            if (this._destruido) return false;
            if (typeof fn === 'function') this._coletorSnapshot = fn;
            return true;
        }

        async inicializar() {
            this._destruido = false;
            const com = root && root.JusGovComunicador;
            if (!this._unsubTrafego && com && typeof com.assinarTrafego === 'function') {
                this._unsubTrafego = com.assinarTrafego((reg) => {
                    if (this._destruido || this._uis.size === 0 || !reg) return;
                    const topico = reg.monitorInterno ? 'trafego_painel' : 'trafego';
                    this.notificarEventoPassivo(topico, { evento: reg, tipo: reg.tipo });
                });
            }
            return true;
        }

        estaVivo() { return !this._destruido; }

        _removerRegSeguro(reg) {
            if (!reg) return;
            reg.aberta = false;
            const tP = this._timersPush.get(reg.uiId);
            if (tP) { clearTimeout(tP); this._timersPush.delete(reg.uiId); }
            Array.from(this._sondasPendentes.entries()).forEach(([sId, entry]) => {
                if (entry && entry.uiId === reg.uiId) {
                    this._sondasPendentes.delete(sId);
                    try { entry.resolver({ ok: false, uiId: reg.uiId, ativa: false, motivo: 'ui_desconectada' }); } catch (_) { }
                }
            });
            if (this._uis.get(reg.uiId) === reg) this._uis.delete(reg.uiId);
        }

        conectarPorta(port) {
            if (this._destruido || !port || !port.name || !port.name.startsWith(PREFIXO_PORTA)) return false;
            const uiIdBase = port.name.slice(PREFIXO_PORTA.length) || (`ui_${Date.now().toString(36)}`);
            this._stats.totalConexoes++;
            const uiId = this._uis.has(uiIdBase) ? `${uiIdBase}#${this._stats.totalConexoes}` : uiIdBase;
            const reg = {
                uiId,
                uiIdBase,
                port,
                aberta: false,
                visivel: true,
                nome: uiId,
                atributos: {},
                topicos: new Set(['*']),
                camposDesejados: [],
                sonda: { intervaloMs: 30000, timeoutMs: 4000, atributosEsperados: [] },
                intervaloMinPushMs: 250,
                ultimoPushTs: 0,
                ultimoPongTs: Date.now(),
                conectadaEmTs: Date.now()
            };
            this._uis.set(uiId, reg);

            const encerrarReg = () => this._removerRegSeguro(reg);

            if (port.onDisconnect && typeof port.onDisconnect.addListener === 'function') {
                port.onDisconnect.addListener(encerrarReg);
            }
            if (port.onMessage && typeof port.onMessage.addListener === 'function') {
                port.onMessage.addListener((pkt) => {
                    if (!pkt || typeof pkt !== 'object' || this._destruido) return;
                    const tipo = String(pkt.tipo || '');
                    if (tipo === 'UI_ANUNCIAR_ABERTA') {
                        reg.aberta = true;
                        reg.visivel = pkt.visivel !== false;
                        if (pkt.nome) reg.nome = String(pkt.nome);
                        if (pkt.atributos && typeof pkt.atributos === 'object') reg.atributos = Object.assign({}, pkt.atributos);
                        if (Array.isArray(pkt.topicos) && pkt.topicos.length > 0) reg.topicos = new Set(pkt.topicos.map((x) => String(x)));
                        if (Array.isArray(pkt.camposDesejados)) reg.camposDesejados = pkt.camposDesejados.map(String);
                        if (pkt.sonda && typeof pkt.sonda === 'object') reg.sonda = Object.assign({}, reg.sonda, pkt.sonda);
                        if (Number(pkt.intervaloMinPushMs) >= 80) reg.intervaloMinPushMs = Math.min(5000, Number(pkt.intervaloMinPushMs));
                        reg.ultimoPongTs = Date.now();
                        this._enviarSnapshotParaUi(reg, 'hidratacao_inicial', pkt.filtroPainel || (reg.atributos && reg.atributos.filtroPainel) || 'ocultar');
                    } else if (tipo === 'UI_ATUALIZAR_FLAGS') {
                        if (pkt.aberta !== undefined) reg.aberta = Boolean(pkt.aberta);
                        if (pkt.visivel !== undefined) reg.visivel = Boolean(pkt.visivel);
                        if (pkt.atributos && typeof pkt.atributos === 'object') Object.assign(reg.atributos, pkt.atributos);
                        if (Array.isArray(pkt.topicos)) reg.topicos = new Set(pkt.topicos.map(String));
                        if (pkt.forcarPush && reg.aberta && reg.visivel) this._enviarSnapshotParaUi(reg, 'atualizacao_flags', pkt.filtroPainel || reg.atributos.filtroPainel || 'ocultar');
                    } else if (tipo === 'UI_ANUNCIAR_FECHADA') {
                        encerrarReg();
                    } else if (tipo === 'PULL_ATIVO') {
                        this._stats.totalPullsAtivos++;
                        this._enviarSnapshotParaUi(reg, String(pkt.motivo || 'pull_ativo'), pkt.filtroPainel || reg.atributos.filtroPainel || 'ocultar', pkt.reqId || '');
                    } else if (tipo === 'PONG_SONDA_UI') {
                        reg.ultimoPongTs = Date.now();
                        if (pkt.visivel !== undefined) reg.visivel = Boolean(pkt.visivel);
                        if (pkt.atributos && typeof pkt.atributos === 'object') Object.assign(reg.atributos, pkt.atributos);
                        const esp = (reg.sonda && Array.isArray(reg.sonda.atributosEsperados)) ? reg.sonda.atributosEsperados : [];
                        const atribOk = esp.every((k) => Object.prototype.hasOwnProperty.call(reg.atributos, k) && reg.atributos[k] !== undefined && reg.atributos[k] !== null && reg.atributos[k] !== '');
                        const ativaReal = Boolean(pkt.ativa !== false && reg.aberta && atribOk);
                        if (!ativaReal) this._removerRegSeguro(reg);
                        else this._stats.totalSondasOk++;
                        const entS = pkt.sondaId ? this._sondasPendentes.get(pkt.sondaId) : null;
                        if (entS && typeof entS.resolver === 'function') { this._sondasPendentes.delete(pkt.sondaId); entS.resolver({ ok: ativaReal, uiId, ativa: ativaReal, visivel: reg.visivel, atribOk, atributos: reg.atributos }); }
                    }
                });
            }
            return true;
        }

        _filtrarCampos(dados, campos) {
            if (!dados || typeof dados !== 'object' || !Array.isArray(campos) || campos.length === 0) return dados;
            const out = { ok: dados.ok !== false, ts: dados.ts || Date.now() };
            campos.forEach((c) => { if (Object.prototype.hasOwnProperty.call(dados, c)) out[c] = dados[c]; });
            return out;
        }

        _enviarSnapshotParaUi(reg, origemPush, filtroPainel = 'ocultar', reqId = '') {
            if (this._destruido || !reg || !reg.port || (!reg.aberta && !reqId)) return false;
            let snapBruto = { ok: true, ts: Date.now() };
            if (this._coletorSnapshot) {
                const agoraC = Date.now();
                /* M5: Isola cache curto por uiId + filtroPainel para evitar vazamento entre UIs com coletores distintos */
                const filtNorm = String(filtroPainel || 'ocultar');
                const chaveC = `${reg.uiId}::${filtNorm}`;
                const hit = !reqId ? this._cacheSnapCurto.get(chaveC) : null;
                if (hit && (agoraC - hit.ts) < 120) {
                    snapBruto = hit.snap;
                } else {
                    try {
                        snapBruto = this._coletorSnapshot({ uiId: reg.uiId, filtroPainel: filtNorm, atributos: reg.atributos, camposDesejados: reg.camposDesejados }) || { ok: true, ts: agoraC };
                        this._cacheSnapCurto.set(chaveC, { ts: agoraC, snap: snapBruto });
                        while (this._cacheSnapCurto.size > 16) {
                            const kC0 = this._cacheSnapCurto.keys().next().value;
                            if (kC0 === undefined) break;
                            this._cacheSnapCurto.delete(kC0);
                        }
                    } catch (errCol) {
                        snapBruto = { ok: false, erroColetor: String((errCol && errCol.message) || errCol), ts: agoraC };
                    }
                }
            }
            const dados = this._filtrarCampos(snapBruto, reg.camposDesejados);
            try {
                reg.port.postMessage({
                    __jusgovKernelUiPush: true,
                    tipo: reqId ? 'RESP_PULL_ATIVO' : 'PUSH_PASSIVO',
                    origemPush,
                    reqId: reqId || '',
                    uiId: reg.uiId,
                    dados,
                    ts: Date.now()
                });
                reg.ultimoPushTs = Date.now();
                this._stats.totalPushes++;
                return true;
            } catch (_) {
                this._removerRegSeguro(reg);
                return false;
            }
        }

        notificarEventoPassivo(topico, delta = null) {
            if (this._destruido || this._uis.size === 0) return 0;
            const topStr = String(topico || '*');
            let agendados = 0;
            const agora = Date.now();
            this._uis.forEach((reg) => {
                if (!reg || !reg.aberta || !reg.visivel) return;
                if (!reg.topicos.has('*') && !reg.topicos.has(topStr)) return;
                agendados++;
                const faltaMs = Math.max(0, (reg.ultimoPushTs + reg.intervaloMinPushMs) - agora);
                if (this._timersPush.has(reg.uiId)) return;
                const tid = setTimeout(() => {
                    this._timersPush.delete(reg.uiId);
                    if (!this._destruido && reg.aberta && reg.visivel) {
                        this._enviarSnapshotParaUi(reg, `evento:${topStr}`, (reg.atributos && reg.atributos.filtroPainel) || 'ocultar');
                    }
                }, Math.max(40, faltaMs));
                this._timersPush.set(reg.uiId, tid);
            });
            return agendados;
        }

        async sondarInterfacesAtivas() {
            if (this._destruido) return { ok: false, totalTestadas: 0, ativas: 0, resultados: [] };
            const lista = Array.from(this._uis.values()).filter((reg) => reg && reg.port);
            const resultados = await Promise.all(lista.map((reg) => {
                const sondaId = _gerarIdCurto('snd');
                const timeoutMs = Math.max(500, Math.min(10000, Number((reg.sonda && reg.sonda.timeoutMs) || 3500)));
                return new Promise((resolve) => {
                    const tOut = setTimeout(() => {
                        this._sondasPendentes.delete(sondaId);
                        this._stats.totalSondasExpiradas++;
                        this._removerRegSeguro(reg);
                        resolve({ ok: false, uiId: reg.uiId, ativa: false, motivo: 'timeout_sonda_desassociada' });
                    }, timeoutMs);
                    this._sondasPendentes.set(sondaId, { uiId: reg.uiId, resolver: (r) => { clearTimeout(tOut); resolve(r); } });
                    try {
                        reg.port.postMessage({ __jusgovKernelUiPush: true, tipo: 'PING_SONDA_UI', sondaId, atributosEsperados: (reg.sonda && reg.sonda.atributosEsperados) || [], ts: Date.now() });
                    } catch (_) {
                        clearTimeout(tOut);
                        this._sondasPendentes.delete(sondaId);
                        this._removerRegSeguro(reg);
                        resolve({ ok: false, uiId: reg.uiId, ativa: false, motivo: 'porta_desconectada' });
                    }
                });
            }));
            return { ok: true, totalTestadas: resultados.length, ativas: resultados.filter((r) => r && r.ok && r.ativa).length, resultados };
        }

        obterResumo() {
            const lista = [];
            this._uis.forEach((r) => lista.push({ uiId: r.uiId, nome: r.nome, aberta: r.aberta, visivel: r.visivel, topicos: Array.from(r.topicos), atributos: r.atributos, ultimoPushTs: r.ultimoPushTs, ultimoPongTs: r.ultimoPongTs }));
            return Object.assign({ ok: !this._destruido, totalUisAbertas: lista.filter((x) => x.aberta).length, uis: lista }, this._stats);
        }

        destruir() {
            this._destruido = true;
            if (typeof this._unsubTrafego === 'function') { try { this._unsubTrafego(); } catch (_) { } this._unsubTrafego = null; }
            this._timersPush.forEach((t) => clearTimeout(t));
            this._timersPush.clear();
            this._sondasPendentes.forEach((ent) => { try { if (ent && typeof ent.resolver === 'function') ent.resolver({ ok: false, ativa: false, motivo: 'host_destruido' }); } catch (_) { } });
            this._sondasPendentes.clear();
            this._uis.forEach((r) => { try { if (r && r.port && typeof r.port.disconnect === 'function') r.port.disconnect(); } catch (_) { } });
            this._uis.clear();
            this._cacheSnapCurto.clear();
            if (root && root.JusGovInstanciaKernelUiBridgeHost === this) root.JusGovInstanciaKernelUiBridgeHost = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_ui_bridge', this);
            return true;
        }
    }

    class JusGovKernelUiBridgeClient {
        static get NULL_OBJECT() { return NULL_CLIENT; }
        constructor(config = {}) {
            const c = (config && typeof config === 'object') ? config : {};
            this.uiId = String(c.uiId || _gerarIdCurto('ui'));
            this.nome = String(c.nome || this.uiId);
            this.atributos = Object.assign({}, c.atributos || {});
            this.topicos = Array.isArray(c.topicos) && c.topicos.length > 0 ? c.topicos.slice() : ['*'];
            this.camposDesejados = Array.isArray(c.camposDesejados) ? c.camposDesejados.slice() : [];
            this.intervaloMinPushMs = Math.max(80, Number(c.intervaloMinPushMs || 300));
            this.sonda = Object.assign({ intervaloMs: 30000, timeoutMs: 4000, atributosEsperados: [] }, c.sonda || {});
            this._aoReceber = typeof c.aoReceberPush === 'function' ? c.aoReceberPush : () => {};
            this._aoSondar = typeof c.aoSondarAtivo === 'function' ? c.aoSondarAtivo : () => ({ ativa: true, visivel: !(typeof document !== 'undefined' && document.hidden) });
            this._port = null;
            this._aberta = false;
            this._desejaAberta = false;
            this._tentativasRecon = 0;
            this._timerRecon = 0;
            this._onVisChange = null;
            this._onPageHide = null;
            this._pullsPendentes = new Map();
            this._seqPull = 0;
        }

        abrir(ehReconexao = false) {
            this._desejaAberta = true;
            if (!ehReconexao) this._tentativasRecon = 0;
            if (this._timerRecon) { clearTimeout(this._timerRecon); this._timerRecon = 0; }
            if (this._aberta && this._port) return true;
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return false;
            try {
                const port = chrome.runtime.connect({ name: PREFIXO_PORTA + this.uiId });
                this._port = port;
                this._aberta = true;
                port.onMessage.addListener((msg) => {
                    if (!msg || !msg.__jusgovKernelUiPush) return;
                    this._tentativasRecon = 0;
                    if (msg.tipo === 'PING_SONDA_UI') {
                        const st = this._aoSondar(msg) || {};
                        try {
                            port.postMessage({
                                tipo: 'PONG_SONDA_UI',
                                sondaId: msg.sondaId,
                                ativa: Boolean(this._aberta && st.ativa !== false),
                                visivel: st.visivel !== undefined ? Boolean(st.visivel) : !(typeof document !== 'undefined' && document.hidden),
                                atributos: Object.assign({}, this.atributos, st.atributos || {})
                            });
                        } catch (_) { }
                        return;
                    }
                    if (msg.tipo === 'RESP_PULL_ATIVO' && msg.reqId && this._pullsPendentes.has(msg.reqId)) {
                        const resFn = this._pullsPendentes.get(msg.reqId);
                        this._pullsPendentes.delete(msg.reqId);
                        resFn(msg.dados);
                    }
                    try { this._aoReceber(msg.dados, msg); } catch (_) { }
                });
                port.onDisconnect.addListener(() => {
                    if (this._port !== port) return;
                    this._port = null; this._aberta = false;
                    this._pullsPendentes.forEach((fn) => { try { fn(null); } catch (_) { } });
                    this._pullsPendentes.clear();
                    if (this._desejaAberta && this._tentativasRecon < 3 && !(typeof document !== 'undefined' && document.hidden)) {
                        this._tentativasRecon++;
                        this._timerRecon = setTimeout(() => { this._timerRecon = 0; if (this._desejaAberta) this.abrir(true); }, 1000 * this._tentativasRecon);
                    }
                });
                port.postMessage({
                    tipo: 'UI_ANUNCIAR_ABERTA',
                    uiId: this.uiId,
                    nome: this.nome,
                    visivel: !(typeof document !== 'undefined' && document.hidden),
                    atributos: this.atributos,
                    topicos: this.topicos,
                    camposDesejados: this.camposDesejados,
                    intervaloMinPushMs: this.intervaloMinPushMs,
                    sonda: this.sonda
                });
                if (typeof document !== 'undefined' && !this._onVisChange) {
                    this._onVisChange = () => this.atualizarFlags({ visivel: !document.hidden, forcarPush: !document.hidden });
                    document.addEventListener('visibilitychange', this._onVisChange);
                }
                if (typeof window !== 'undefined' && !this._onPageHide) {
                    this._onPageHide = () => this.fechar();
                    window.addEventListener('pagehide', this._onPageHide, { once: true });
                }
                return true;
            } catch (_) {
                this._port = null; this._aberta = false;
                return false;
            }
        }

        atualizarFlags(novasFlags = {}) {
            if (novasFlags.atributos && typeof novasFlags.atributos === 'object') Object.assign(this.atributos, novasFlags.atributos);
            if (!this._port && this._desejaAberta && novasFlags.visivel !== false) this.abrir();
            if (!this._port) return false;
            try { this._port.postMessage(Object.assign({ tipo: 'UI_ATUALIZAR_FLAGS' }, novasFlags)); return true; } catch (_) { return false; }
        }

        solicitarAtivo(motivo = 'clique_usuario', extras = {}) {
            if (!this._port) this.abrir();
            if (!this._port) return Promise.resolve(null);
            const reqId = `pull_${++this._seqPull}_${Date.now().toString(36)}`;
            return new Promise((resolve) => {
                const tOut = setTimeout(() => { this._pullsPendentes.delete(reqId); resolve(null); }, 4000);
                this._pullsPendentes.set(reqId, (dados) => { clearTimeout(tOut); resolve(dados); });
                try { this._port.postMessage(Object.assign({ tipo: 'PULL_ATIVO', motivo, reqId }, extras || {})); }
                catch (_) { clearTimeout(tOut); this._pullsPendentes.delete(reqId); resolve(null); }
            });
        }

        fechar() {
            this._desejaAberta = false;
            this._aberta = false;
            this._tentativasRecon = 0;
            if (this._timerRecon) { clearTimeout(this._timerRecon); this._timerRecon = 0; }
            if (this._onVisChange && typeof document !== 'undefined') { try { document.removeEventListener('visibilitychange', this._onVisChange); } catch (_) { } this._onVisChange = null; }
            if (this._onPageHide && typeof window !== 'undefined') { try { window.removeEventListener('pagehide', this._onPageHide); } catch (_) { } this._onPageHide = null; }
            if (this._port) {
                try { this._port.postMessage({ tipo: 'UI_ANUNCIAR_FECHADA', uiId: this.uiId }); } catch (_) { }
                try { this._port.disconnect(); } catch (_) { }
                this._port = null;
            }
            this._pullsPendentes.forEach((fn) => { try { fn(null); } catch (_) { } });
            this._pullsPendentes.clear();
            return true;
        }
    }

    return { JusGovKernelUiBridgeHost, JusGovKernelUiBridgeClient };
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_ui_bridge';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-ui-bridge.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
