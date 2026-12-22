/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-diagnostico.js
- Hash: 9d7291ceca1b10c6822d3353939f61ed
- Sign: f8d47d0ce8b71cc07eb9d11b500cbe11bdedf132e737e63cf531de3a8e9eb045
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-diagnostico.js
 * - Classe Exportada: JusGovKernelDiagnostico (self.JusGovKernelDiagnostico) extends BaseModulo
 * - Responsabilidade: Agregador sob demanda (0 bytes de buffer duplicado e 0% CPU em repouso)
 *   que coleta telemetria dos módulos já existentes do Kernel, anonimiza dados sensíveis
 *   (CPF, CNPJ, números de processo CNJ e query strings) e exporta pacote diagnóstico .json
 *   usando Blob/URL.createObjectURL nativos do Chrome.
 * - Referências: ADR-252, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelDiagnostico = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'JusGovKernelDiagnostico'; } inicializar() { return true; } destruir() { return true; } };

    const NULL_DIAG = Object.freeze({
        inicializar: async () => true,
        estaVivo: () => false,
        registrarColetorDiagnostico: () => false,
        removerColetorDiagnostico: () => false,
        anonimizarTexto: (s) => String(s || ''),
        gerarPacoteDiagnostico: () => ({ ok: false }),
        baixarJsonNoNavegador: () => false,
        destruir: () => true
    });

    class JusGovKernelDiagnostico extends Base {
        static get NULL_OBJECT() { return NULL_DIAG; }

        constructor(opcoes = {}) {
            super('JusGovKernelDiagnostico');
            this._opcoes = opcoes || {};
            this._destruido = false;
            this._registrarSingleton = this._opcoes.registrarSingleton !== false;
            this._coletoresExtras = new Map();
            this._timersRevoke = new Map();
            this._prefixoArquivo = String(this._opcoes.prefixoArquivo || 'kernel-diagnostico').replace(/[^a-z0-9_-]+/gi, '-');
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.registrarInstancia === 'function') {
                coord.registrarInstancia('kernel_diagnostico', this);
            }
        }

        async inicializar() { this._destruido = false; return true; }
        estaVivo() { return !this._destruido; }

        registrarColetorDiagnostico(idRaw, fn) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim();
            if (!k || typeof fn !== 'function') return false;
            this._coletoresExtras.set(k, fn);
            return true;
        }

        removerColetorDiagnostico(idRaw) {
            if (this._destruido) return false;
            const k = String(idRaw || '').trim();
            return k ? this._coletoresExtras.delete(k) : false;
        }

        anonimizarTexto(txt) {
            return String(txt || '')
                .replace(/\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/g, '[PROCESSO_CNJ]')
                .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF]')
                .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[CNPJ]')
                .replace(/\bBearer\s+[A-Za-z0-9._-]{12,}\b/gi, 'Bearer [TOKEN]')
                .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL]')
                .replace(/(https?:\/\/[^/?#\s]+)[/?#][^\s"'<>)]*/gi, '$1/[oculto]');
        }

        _sanitizarObj(val, prof = 0, pilha = null) {
            if (val === null || val === undefined) return val;
            if (typeof val === 'bigint') return val.toString();
            if (typeof val === 'string') return this.anonimizarTexto(val);
            if (typeof val !== 'object') return val;
            if (prof > 5) return '[profundidade_limite]';
            const setP = pilha || new Set();
            if (setP.has(val)) return '[ciclo]';
            setP.add(val);
            try {
                if (Array.isArray(val)) return val.slice(0, 80).map((x) => this._sanitizarObj(x, prof + 1, setP));
                const out = {};
                Object.keys(val).forEach((k) => {
                    if (/^(?:secSig|chaveHash|token|senha|password|cookie|authorization|secret|apikey|cpf|cnpj)$/i.test(k)) { out[k] = '[oculto]'; return; }
                    out[k] = this._sanitizarObj(val[k], prof + 1, setP);
                });
                return out;
            } finally {
                setP.delete(val);
            }
        }

        gerarPacoteDiagnostico(opcoes = {}) {
            if (this._destruido) return { ok: false, motivo: 'diagnostico_destruido' };
            const anon = !(opcoes && opcoes.anonimizar === false);
            const com = root && root.JusGovComunicador;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            const mem = root && root.JusGovInstanciaKernelMemoria;
            const stg = root && root.JusGovInstanciaKernelStorageSync;
            const abs = root && root.JusGovInstanciaKernelContextoAbas;
            const sch = root && root.JusGovInstanciaKernelScheduler;
            const prm = root && root.JusGovInstanciaKernelPermissoes;
            const uib = root && root.JusGovInstanciaKernelUiBridgeHost;
            const cln = root && root.JusGovInstanciaKernelResilienciaClone;
            const ebs = root && root.JusGovInstanciaKernelEventBus;
            const rtm = root && root.JusGovInstanciaKernelRuntimeManager;
            const sup = root && root.JusGovInstanciaAutomateSupervisor;
            let versao = '0.0.0';
            try { if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') versao = chrome.runtime.getManifest().version || versao; } catch (_) { }

            const pacote = {
                ok: true,
                geradoEmIso: new Date().toISOString(),
                versaoAddon: versao,
                anonimizado: anon,
                memoria: (mem && typeof mem.coletarDiagnostico === 'function') ? mem.coletarDiagnostico() : null,
                comunicador: (com && typeof com.obterMetricas === 'function') ? com.obterMetricas() : null,
                trafegoRecente: (com && typeof com.obterTrafegoRecente === 'function') ? com.obterTrafegoRecente({ limite: 50 }) : [],
                resiliencia: (coord && typeof coord.obterResumoResiliencia === 'function') ? coord.obterResumoResiliencia() : null,
                storageSync: (stg && typeof stg.obterMetricas === 'function') ? stg.obterMetricas() : null,
                contextoAbas: (abs && typeof abs.obterMetricas === 'function') ? abs.obterMetricas() : null,
                scheduler: (sch && typeof sch.obterMetricas === 'function') ? sch.obterMetricas() : null,
                permissoes: (prm && typeof prm.obterMetricas === 'function') ? prm.obterMetricas() : null,
                uiBridge: (uib && typeof uib.obterResumo === 'function') ? uib.obterResumo() : null,
                resilienciaClone: (cln && typeof cln.obterMetricas === 'function') ? cln.obterMetricas() : null,
                eventBus: (ebs && typeof ebs.obterMetricas === 'function') ? ebs.obterMetricas() : null,
                runtimeManager: (rtm && typeof rtm.obterMetricas === 'function') ? Object.assign({}, rtm.obterMetricas(), { modulos: rtm.listarModulos() }) : null,
                supervisor: (sup && typeof sup.obterResumo === 'function') ? sup.obterResumo() : null,
                historicoBase: (root && root.JusGovBaseModulo && typeof root.JusGovBaseModulo.obterHistoricoGlobal === 'function') ? root.JusGovBaseModulo.obterHistoricoGlobal(40) : [],
                coletoresExtras: (() => {
                    const ex = {};
                    this._coletoresExtras.forEach((fn, k) => { try { ex[k] = fn(); } catch (_) { ex[k] = null; } });
                    return ex;
                })()
            };
            return anon ? this._sanitizarObj(pacote, 0) : pacote;
        }

        baixarJsonNoNavegador(pacote, nomeArquivo = '') {
            if (this._destruido || typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
            const dados = pacote || this.gerarPacoteDiagnostico();
            const nome = nomeArquivo || `${this._prefixoArquivo}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`;
            let jsonTxt = '{}';
            try { jsonTxt = JSON.stringify(dados, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2); } catch (_) { jsonTxt = JSON.stringify(this._sanitizarObj(dados, 0), null, 2); }
            const blob = new Blob([jsonTxt], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            try {
                const a = document.createElement('a');
                a.href = url; a.download = nome; a.style.display = 'none';
                (document.documentElement || document.body).appendChild(a);
                a.click();
                a.remove();
                return true;
            } finally {
                const tid = setTimeout(() => { this._timersRevoke.delete(tid); try { URL.revokeObjectURL(url); } catch (_) { } }, 1500);
                this._timersRevoke.set(tid, url);
            }
        }

        destruir() {
            this._destruido = true;
            this._timersRevoke.forEach((url, tid) => { clearTimeout(tid); try { if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); } catch (_) { } });
            this._timersRevoke.clear();
            this._coletoresExtras.clear();
            if (root && root.JusGovInstanciaKernelDiagnostico === this) root.JusGovInstanciaKernelDiagnostico = null;
            const coord = root && root.__JUSGOV_TRIADE_COORD__;
            if (this._registrarSingleton && coord && typeof coord.desregistrarInstancia === 'function') coord.desregistrarInstancia('kernel_diagnostico', this);
            return true;
        }
    }

    return JusGovKernelDiagnostico;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_diagnostico';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-diagnostico.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
