/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Safe-Delete / Cascata Hierárquica)
- Origem: src/lib/lib-registro-modulos.js
- Hash: 3b8417140cca20b272ec1ebd98264e0c
- Sign: f8076089829c099363eeff51047ea95ac11c4b99853da017ee870d444f118725
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-registro-modulos.js
 * - Classe Exportada: JusGovRegistroModulos (self.JusGovRegistroModulos)
 * - Responsabilidade: Mapa declarativo e verificador em runtime da arquitetura
 *   Safe-Delete e Desabilitação em Cascata Hierárquica (ROOT-22 / ARQ-78 / ADR-054).
 *   Permite consultar quais módulos estão presentes, quais podem ser deletados sem
 *   impacto e propagar desabilitação limpa somente para dependentes estritos.
 * - Referências: ROOT-22, ARQ-78, ADR-049, ADR-054, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovRegistroModulos = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    /* Grafo oficial de camadas e dependências (ROOT-22) */
    const MAPA_MODULOS_OFICIAL = Object.freeze({
        // Camada 0: Base Estável
        'core.base': { camada: 0, global: 'JusGovBaseModulo', dependeDe: [], obrigatorio: true, degradacao: 'fallback_local' },
        // Camada 1: Bibliotecas Independentes
        'core.kernel': { camada: 1, global: 'JusGovModuloKernel', globaisAlternativos: ['JusGovKernelSupervisor', 'JusGovAutomateSupervisor'], dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_local' },
        'core.memoria': { camada: 1, global: 'JusGovKernelMemoria', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'noop_seguro' },
        'core.storage_sync': { camada: 1, global: 'JusGovKernelStorageSync', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_chrome_storage' },
        'core.contexto_abas': { camada: 1, global: 'JusGovKernelContextoAbas', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_chrome_tabs' },
        'core.scheduler': { camada: 1, global: 'JusGovKernelScheduler', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_chrome_alarms' },
        'core.permissoes': { camada: 1, global: 'JusGovKernelPermissoes', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_chrome_permissions' },
        'core.diagnostico': { camada: 1, global: 'JusGovKernelDiagnostico', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'noop_seguro' },
        'core.ui_bridge': { camada: 1, global: 'JusGovKernelUiBridgeHost', globaisAlternativos: ['JusGovKernelUiBridgeClient'], dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_pull' },
        'core.resiliencia_clone': { camada: 1, global: 'JusGovKernelResilienciaClone', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'execucao_direta' },
        'core.event_bus': { camada: 1, global: 'JusGovKernelEventBus', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'fallback_eventos_diretos' },
        'core.runtime_manager': { camada: 1, global: 'JusGovKernelRuntimeManager', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'instanciamento_direto' },
        'core.boot': { camada: 1, global: 'JusGovKernelBoot', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'import_scripts_direto' },
        'core.offscreen': { camada: 1, global: 'JusGovOffscreenManager', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_offscreen_sob_demanda' },
        /* AUD-22: Nomes globais reais exportados por cada modulo para o grafo Safe-Delete (ROOT-22) */
        'lib.seletor': { camada: 1, global: 'JusGovLibSeletor', globaisAlternativos: ['JusGovAutomateSeletores'], dependeDe: ['core.base'], obrigatorio: false, degradacao: 'null_object' },
        // Camada 2: Módulos de Produto Autônomos (deletáveis independentemente)
        'mod.copia': { camada: 2, global: 'JusGovModuloCopia', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.colar': { camada: 2, global: 'JusGovModuloColar', globaisAlternativos: ['JusGovModuloColagem'], dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.input': { camada: 2, global: 'JusGovModuloInput', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.navegador': { camada: 2, global: 'JusGovModuloNavegador', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.produt': { camada: 2, global: 'JusGovModuloProdutividade', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.xpath': { camada: 2, global: 'JusGovModuloXPath', dependeDe: ['core.base'], obrigatorio: false, degradacao: 'desabilitar_modulo' },
        'mod.automate': { camada: 2, global: 'JusGovModuloAutomate', dependeDe: ['core.base', 'lib.seletor'], obrigatorio: false, degradacao: 'cascata_subarvore' },
        // Camada 3: Submódulos Plugáveis do Automate (Safe-Delete individual)
        'automate.parser_md': { camada: 3, global: 'JusGovAutomateParserMd', dependeDe: ['mod.automate'], obrigatorio: false, degradacao: 'cascata_subarvore' },
        'automate.lexer_parser': { camada: 3, global: 'JusGovMarcaParser', dependeDe: ['automate.parser_md'], obrigatorio: false, degradacao: 'fallback_declarativo' },
        'automate.ir_nivel2': { camada: 3, global: 'JusGovMarcaIrAstNormalizada', dependeDe: ['automate.lexer_parser'], obrigatorio: false, degradacao: 'fallback_ast_bruta' },
        'automate.otimizador': { camada: 3, global: 'JusGovMarcaOtimizador', dependeDe: ['automate.ir_nivel2'], obrigatorio: false, degradacao: 'sem_otimizacao_aot' },
        'automate.cfg_ssa_opcional': { camada: 3, global: 'JusGovMarcaAnalisadorCfgSsa', dependeDe: ['automate.ir_nivel2'], obrigatorio: false, degradacao: 'ocultar_aba_cfg' },
        'automate.ponte_wit': { camada: 3, global: 'JusGovMarcaPonteWitWebIdl', dependeDe: ['mod.automate'], obrigatorio: false, degradacao: 'fallback_declarativo' },
        'automate.modo1_ast': { camada: 3, global: 'JusGovMarcaInterpretadorAst', dependeDe: ['automate.ir_nivel2', 'automate.ponte_wit'], obrigatorio: false, degradacao: 'fallback_declarativo' },
        'automate.signals_reativos': { camada: 3, global: 'JusGovMarcaSignalsReativos', dependeDe: ['mod.automate'], obrigatorio: false, degradacao: 'estado_simples_sem_fx' },
        'automate.obs_main_world': { camada: 3, global: '__JUSGOV_AUTOMATE_OBS_MAIN_V1__', dependeDe: ['mod.automate'], obrigatorio: false, degradacao: 'fallback_performance_observer' },
        'automate.intermediador': { camada: 3, global: 'JusGovMarcaIntermediadorLinguagem', dependeDe: ['automate.lexer_parser'], obrigatorio: false, degradacao: 'passthrough_marca' },
        'automate.studio_pipeline': { camada: 3, global: 'JusGovStudioPipeline', dependeDe: ['automate.ir_nivel2'], obrigatorio: false, degradacao: 'ocultar_aba_pipeline' }
    });

    /* Classe JusGovRegistroModulos: encapsula a logica e o estado de jus gov registro modulos */
    const NULL_REGISTRO = Object.freeze({
        obterMapaOficial: () => Object.freeze({}),
        diagnosticarEstado: () => ({}),
        estaAtivo: () => false
    });

    class JusGovRegistroModulos {
        static get NULL_OBJECT() { return NULL_REGISTRO; }
        /* Obter Mapa Oficial no escopo do modulo */
        static obterMapaOficial() {
            return MAPA_MODULOS_OFICIAL;
        }

        /**
         * Avalia todos os módulos carregados no escopo global e calcula a desabilitação
         * em cascata hierárquica restrita apenas aos dependentes diretos de módulos ausentes/desabilitados.
         */
        static diagnosticarEstado(desabilitadosManualmente = []) {
            const desabSet = new Set(Array.isArray(desabilitadosManualmente) ? desabilitadosManualmente : []);
            const estado = {};
            const ids = Object.keys(MAPA_MODULOS_OFICIAL);

            ids.forEach((id) => {
                const cfg = MAPA_MODULOS_OFICIAL[id];
                const listaGlb = [cfg.global].concat(Array.isArray(cfg.globaisAlternativos) ? cfg.globaisAlternativos : []).filter(Boolean);
                const presente = Boolean(root && listaGlb.some((gNm) => typeof root[gNm] === 'function' || typeof root[gNm] === 'object'));
                estado[id] = {
                    id,
                    camada: cfg.camada,
                    global: cfg.global,
                    presente,
                    ativo: presente && !desabSet.has(id),
                    motivoDesabilitacao: !presente ? 'arquivo_ausente_safe_delete' : (desabSet.has(id) ? 'desabilitado_manual' : ''),
                    degradacao: cfg.degradacao,
                    dependeDe: cfg.dependeDe.slice()
                };
            });

            /* Propagação em cascata hierárquica até ponto fixo (somente dependentes estritos) */
            let mudou = true;
            while (mudou) {
                mudou = false;
                ids.forEach((id) => {
                    const st = estado[id];
                    if (!st.ativo) return;
                    const paiAusente = st.dependeDe.find((depId) => estado[depId] && !estado[depId].ativo);
                    if (paiAusente) {
                        st.ativo = false;
                        st.motivoDesabilitacao = `cascata_dependencia:${paiAusente}`;
                        mudou = true;
                    }
                });
            }

            const ativos = ids.filter((k) => estado[k].ativo);
            const inativos = ids.filter((k) => !estado[k].ativo);
            return { ok: true, total: ids.length, ativos: ativos.length, inativos: inativos.length, modulos: estado };
        }

        /**
         * Simula a deleção física ou desabilitação de um módulo e retorna EXATAMENTE quais
         * dependentes entrariam em cascata e quais módulos irmãos permaneceriam 100% intactos.
         */
        static simularRemocao(moduloId) {
            const antes = this.diagnosticarEstado([]);
            const depois = this.diagnosticarEstado([moduloId]);
            const afetados = Object.keys(MAPA_MODULOS_OFICIAL).filter((id) => antes.modulos[id].ativo && !depois.modulos[id].ativo);
            const intactos = Object.keys(MAPA_MODULOS_OFICIAL).filter((id) => depois.modulos[id].ativo);
            return { moduloAlvo: moduloId, afetadosEmCascata: afetados, preservadosIntactos: intactos };
        }
    }

    return JusGovRegistroModulos;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_registro_modulos";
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
            origem: "src/lib/lib-registro-modulos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
