/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-boot.js
- Hash: 0fe93ae27ac6e2f8098321ffd168f9f3
- Sign: 10696bf36d71afd554bf5cdd9d8a397663ddba4350e71a0b61d7e55b8de01e8b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-boot.js
 * - Classe Exportada: JusGovKernelBoot (self.JusGovKernelBoot)
 * - Responsabilidade: Único ponto de entrada prioritário (Prioridade 0 / Boot First) do Service Worker.
 *   Carrega e inicializa 100% do mod-kernel antes de qualquer módulo do addon, e fornece carregador
 *   tolerante a falhas para que o hospedeiro carregue e registre seus módulos no KernelRuntimeManager.
 * - Referências: ADR-265, ENG-00 (<= 500 L), ROOT-00, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelBoot = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const SCRIPTS_KERNEL_SW = Object.freeze([
        '../lib/lib-concorrencia-assincrona.js',
        '../lib/lib-base-modulo.js',
        '../lib/lib-comunicador.js',
        '../lib/lib-infra-nativa.js',
        '../mod-kernel/kernel-supervisor.js',
        '../mod-kernel/kernel-supervisor-fachadas.js',
        '../mod-kernel/kernel-memoria.js',
        '../mod-kernel/kernel-storage-sync.js',
        '../mod-kernel/kernel-contexto-abas.js',
        '../mod-kernel/kernel-scheduler.js',
        '../mod-kernel/kernel-permissoes.js',
        '../mod-kernel/kernel-diagnostico.js',
        '../mod-kernel/kernel-ui-bridge.js',
        '../mod-kernel/kernel-resiliencia-clone.js',
        '../mod-kernel/kernel-event-bus.js',
        '../mod-kernel/kernel-runtime-manager.js',
        '../mod-kernel/mod-kernel.js'
    ]);

    const NULL_BOOT = Object.freeze({
        iniciarKernelPrimeiro: () => ({ ok: false, kernel: null, erros: [] }),
        carregarModulosHospedeiro: () => ({ ok: false, carregados: 0, erros: [] }),
        obterStatusBoot: () => ({ ok: false, bootTs: 0, totalErrosImport: 0, erros: [] }),
        obterOrdemKernel: () => SCRIPTS_KERNEL_SW.slice()
    });

    class JusGovKernelBoot {
        static get NULL_OBJECT() { return NULL_BOOT; }
        static obterOrdemKernel() { return SCRIPTS_KERNEL_SW.slice(); }

        static _importarListaSegura(importFn, lista, destinoErros) {
            const fn = typeof importFn === 'function' ? importFn : (typeof importScripts === 'function' ? importScripts : null);
            let carregados = 0;
            const errosChamada = [];
            if (!fn || !Array.isArray(lista)) return { carregados: 0, errosChamada, erros: destinoErros };
            for (let i = 0; i < lista.length; i++) {
                const arq = lista[i];
                if (!arq) continue;
                try {
                    fn(arq);
                    carregados++;
                } catch (errImp) {
                    const regErr = { arquivo: arq, erro: String((errImp && errImp.message) || errImp), ts: Date.now() };
                    destinoErros.push(regErr);
                    while (destinoErros.length > 80) destinoErros.shift();
                    errosChamada.push(regErr);
                    try {
                        if (root && root.JusGovInstanciaHealthCentral && typeof root.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                            root.JusGovInstanciaHealthCentral.receberRelatoPassivo('kernel_boot', { codigo: 'SW_IMPORT_FALHA', mensagem: `${arq}: ${regErr.erro}`, ehBugProprio: true });
                        }
                    } catch (_) { }
                }
            }
            return { carregados, errosChamada, erros: destinoErros };
        }

        static obterStatusBoot() {
            const errs = (root && Array.isArray(root.__JUSGOV_SW_IMPORT_ERRORS__)) ? root.__JUSGOV_SW_IMPORT_ERRORS__.slice(-40) : [];
            const bootTs = Number((root && root.__JUSGOV_KERNEL_BOOT_TS__) || 0);
            return { ok: errs.length === 0, bootTs, totalErrosImport: errs.length, erros: errs };
        }

        static iniciarKernelPrimeiro(importFn = null, opcoes = {}) {
            const erros = (root && Array.isArray(root.__JUSGOV_SW_IMPORT_ERRORS__))
                ? root.__JUSGOV_SW_IMPORT_ERRORS__
                : (root ? (root.__JUSGOV_SW_IMPORT_ERRORS__ = []) : []);
            const resImp = JusGovKernelBoot._importarListaSegura(importFn, SCRIPTS_KERNEL_SW, erros);
            let kernel = (root && root.JusGovInstanciaKernel && root.JusGovInstanciaKernel._destruido !== true) ? root.JusGovInstanciaKernel : null;
            if (!kernel && root && typeof root.JusGovModuloKernel === 'function') {
                kernel = new root.JusGovModuloKernel(opcoes || {});
                if (!opcoes || opcoes.registrarSingleton !== false) root.JusGovInstanciaKernel = kernel;
            }
            if (root) root.__JUSGOV_KERNEL_BOOT_TS__ = Date.now();
            return { ok: Boolean(kernel), prioridade: 0, kernel, carregados: resImp.carregados, erros: resImp.errosChamada, errosAcumulados: resImp.erros };
        }

        static carregarModulosHospedeiro(importFn = null, caminhos = []) {
            const erros = (root && Array.isArray(root.__JUSGOV_SW_IMPORT_ERRORS__))
                ? root.__JUSGOV_SW_IMPORT_ERRORS__
                : (root ? (root.__JUSGOV_SW_IMPORT_ERRORS__ = []) : []);
            const res = JusGovKernelBoot._importarListaSegura(importFn, caminhos, erros);
            return { ok: res.errosChamada.length === 0, carregados: res.carregados, erros: res.errosChamada, errosAcumulados: res.erros };
        }
    }

    return JusGovKernelBoot;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_boot';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || codigo || (ehAbort ? 'boot_abort' : 'erro_boot')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `kb_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'BOOT_ABORT' : 'BUG_INTERNO_BOOT')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-boot.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_BOOT', (err && err.message) || err, ctx), reportarAbort: (mot, ctx) => _despacharSinal(true, 'BOOT_ABORT', mot, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
