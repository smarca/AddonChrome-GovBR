/* ==========================================================================
 * ARQUIVO: src/mod-produt/produt-estatisticas-inteligente.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Produtividade Inteligente - Banco Colunar Zero-CPU, Telemetria & Cloud Sync CRDT
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-estatisticas-inteligente.js
 * - Classe Exportada: JusGovEstatisticaInteligenteDB (self.JusGovEstatisticaInteligenteDB) extends BaseModulo
 * - Responsabilidade: Coleta Zero-CPU em Uint32Array(8), flush assíncrono temporizado (20s em idle com isInputPending),
 *   persistência compacta por tuplas (IndexedDB jusgov_telemetria_v3 + espelho storage.local + pacote CRDT < 3.5 KB
 *   em storage.sync jusgovProdInteligenteSync), mini-log (max 60) e reset simples vs. total oculto.
 * - Isolamento: 100% isolado (*-inteligente.js / PINT-01).
 * - Regras / Seções: FEAT-101 (Seção 6.257), PINT-01, PINT-02, PINT-07, PINT-08
 * ========================================================================== */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovEstatisticaInteligenteDB = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const CHAVE_LOCAL = 'jusgovProdInteligenteLocal';
    const CHAVE_SYNC = 'jusgovProdInteligenteSync';
    const DB_NOME = 'jusgov_telemetria_v3';
    const DB_STORE = 'tuplas_diarias';
    const MAX_MINI_LOG = 60;

    class JusGovEstatisticaInteligenteDB extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({
                inicializar: () => false,
                destruir: () => false,
                registrarDeltaBio: () => {},
                obterResumoDia: () => ({ cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, trocasGuia: 0, miniLog: [] }),
                resetarSimples: async () => true,
                resetarTotalOculto: async () => true
            });
        }

        constructor() {
            super('JusGovEstatisticaInteligenteDB');
            // Registradores tipados estaticos (Zero-CPU hot-path: 0 alocacao no heap)
            // [0]=cliques, [1]=distManhattanPx, [2]=jitter, [3]=rolagemPx, [4]=teclas, [5]=trocasGuia, [6]=longTasks, [7]=formSubmits
            this._regBio = new Uint32Array(8);
            this._ultimoInputTs = 0;
            this._estado = {
                dataIso: new Date().toISOString().slice(0, 10),
                contextoNuvem: 'trabalho',
                inicioSessaoRealTs: Date.now(),
                ultimoSwVivoTs: Date.now(),
                totaisDia: { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 },
                mediasHistoricas: { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 },
                badgesSessao: [],
                miniLog: []
            };
        }

        usuarioOcupadoAgora() {
            if (Date.now() - this._ultimoInputTs < 1800) return true;
            try {
                if (typeof navigator !== 'undefined' && navigator.scheduling && typeof navigator.scheduling.isInputPending === 'function') {
                    return Boolean(navigator.scheduling.isInputPending());
                }
            } catch (_) { }
            return false;
        }

        registrarDeltaBio(indice, delta = 1) {
            if (indice >= 0 && indice < 8) {
                this._regBio[indice] = (this._regBio[indice] + (delta >>> 0)) >>> 0;
                this._ultimoInputTs = Date.now();
            }
        }

        drenarRegistradoresAssincrono() {
            if (this.usuarioOcupadoAgora()) return false;
            const cliques = this._regBio[0];
            const distPx = this._regBio[1];
            const jitter = this._regBio[2];
            const rolPx = this._regBio[3];
            const teclas = this._regBio[4];
            const trocas = this._regBio[5];
            const longT = this._regBio[6];
            const forms = this._regBio[7];
            this._regBio.fill(0);

            if ((cliques | distPx | jitter | rolPx | teclas | trocas | longT | forms) === 0) return false;
            const t = this._estado.totaisDia;
            t.cliques += cliques;
            // Fator euclidiano 0.79 + 96dpi (~3780 px/m)
            t.mouseM = Math.round((t.mouseM + ((distPx * 0.79) / 3780)) * 100) / 100;
            t.rolagemM = Math.round((t.rolagemM + (rolPx / 3780)) * 100) / 100;
            t.jitter += jitter;
            t.teclas += teclas;
            t.trocasGuia += trocas;
            t.longTasks += longT;
            t.formSubmits += forms;
            this._estado.ultimoSwVivoTs = Date.now();
            return true;
        }

        registrarMiniLog(tipo, mensagem) {
            const d = new Date();
            const hh = String(d.getHours()).padStart(2, '0');
            const mm = String(d.getMinutes()).padStart(2, '0');
            this._estado.miniLog.unshift({ hora: `${hh}:${mm}`, tipo: String(tipo || 'INFO'), msg: String(mensagem || '') });
            if (this._estado.miniLog.length > MAX_MINI_LOG) this._estado.miniLog.length = MAX_MINI_LOG;
        }

        obterResumoDia() {
            return JSON.parse(JSON.stringify(this._estado));
        }

        async carregarEstado() {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const st = await new Promise((res) => chrome.storage.local.get([CHAVE_LOCAL], (r) => res(r || {})));
                if (st && st[CHAVE_LOCAL] && typeof st[CHAVE_LOCAL] === 'object') {
                    this._estado = Object.assign({}, this._estado, st[CHAVE_LOCAL]);
                }
            }
            return this._estado;
        }

        async persistirCoalescido() {
            const hoje = new Date().toISOString().slice(0, 10);
            if (this._estado.dataIso !== hoje) {
                const med = this._estado.mediasHistoricas || { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 };
                const n = Math.min(30, (med.diasAmostra || 1) + 1);
                med.ativoMinDia = Math.round(((med.ativoMinDia * (n - 1)) + (this._estado.totaisDia.ativoMin || 0)) / n);
                med.corridoMinDia = Math.round(((med.corridoMinDia * (n - 1)) + (this._estado.totaisDia.corridoMin || 0)) / n);
                med.diasAmostra = n;
                this._estado.mediasHistoricas = med;
                this._estado.dataIso = hoje;
                this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
                this._estado.badgesSessao = [];
            }

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await new Promise((res) => chrome.storage.local.set({ [CHAVE_LOCAL]: this._estado }, res));
            }
            // Pacote CRDT compacto (< 3.5 KB) em chrome.storage.sync
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                const pacoteCrdt = {
                    v: 3,
                    d: this._estado.dataIso,
                    ctx: this._estado.contextoNuvem,
                    ts: Date.now(),
                    t: [
                        this._estado.totaisDia.cliques,
                        Math.round(this._estado.totaisDia.mouseM * 10),
                        Math.round(this._estado.totaisDia.rolagemM * 10),
                        this._estado.totaisDia.teclas,
                        this._estado.totaisDia.trocasGuia,
                        this._estado.totaisDia.ativoMin
                    ],
                    m: [this._estado.mediasHistoricas.ativoMinDia, this._estado.mediasHistoricas.corridoMinDia, this._estado.mediasHistoricas.diasAmostra]
                };
                try {
                    if (JSON.stringify(pacoteCrdt).length < 3500) {
                        chrome.storage.sync.set({ [CHAVE_SYNC]: pacoteCrdt }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                } catch (_) { }
            }
            this._salvarTuplaIndexedDB().catch(() => { });
        }

        async _salvarTuplaIndexedDB() {
            if (typeof indexedDB === 'undefined') return;
            await new Promise((resolve) => {
                try {
                    const req = indexedDB.open(DB_NOME, 1);
                    req.onupgradeneeded = () => {
                        const db = req.result;
                        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'dataIso' });
                    };
                    req.onsuccess = () => {
                        try {
                            const db = req.result;
                            const tx = db.transaction(DB_STORE, 'readwrite');
                            tx.objectStore(DB_STORE).put({ dataIso: this._estado.dataIso, totais: this._estado.totaisDia, ts: Date.now() });
                            tx.oncomplete = () => { db.close(); resolve(); };
                            tx.onerror = () => { db.close(); resolve(); };
                        } catch (_) { resolve(); }
                    };
                    req.onerror = () => resolve();
                } catch (_) { resolve(); }
            });
        }

        async resetarSimples() {
            // Preserva medias historicas; zera apenas contadores do dia
            this._regBio.fill(0);
            this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
            this._estado.badgesSessao = [];
            this.registrarMiniLog('RESET', 'Reset simples de hoje executado (histórico preservado).');
            await this.persistirCoalescido();
            return true;
        }

        async resetarTotalOculto() {
            this._regBio.fill(0);
            this._estado.totaisDia = { cliques: 0, mouseM: 0, rolagemM: 0, teclas: 0, jitter: 0, trocasGuia: 0, longTasks: 0, formSubmits: 0, ativoMin: 0, corridoMin: 0 };
            this._estado.mediasHistoricas = { ativoMinDia: 360, corridoMinDia: 480, diasAmostra: 1 };
            this._estado.badgesSessao = [];
            this._estado.miniLog = [];
            if (typeof chrome !== 'undefined' && chrome.storage) {
                if (chrome.storage.local) chrome.storage.local.remove([CHAVE_LOCAL]);
                if (chrome.storage.sync) chrome.storage.sync.remove([CHAVE_SYNC]);
            }
            if (typeof indexedDB !== 'undefined') {
                try { indexedDB.deleteDatabase(DB_NOME); } catch (_) { }
            }
            return true;
        }
    }

    Object.freeze(JusGovEstatisticaInteligenteDB.prototype);
    return JusGovEstatisticaInteligenteDB;
}));
