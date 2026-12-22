/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Produtividade e Pomodoro
- Origem: src/mod-produt/produt-ipc.js
- Hash: 19114280340f7a5224220a4d9c54a0ee
- Sign: 849492b14a784c7f65d663aa2c450bcef9531809f1b62993f759bee8cb2aca73
- ============================================================================ */

/*
 * MÓDULO: Produtividade - Roteador IPC do Service Worker e Áudio Offscreen
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-produt/produt-ipc.js
 * - Classe Exportada: ProdutIpcRouter (self.JusGovProdutIpcRouter) extends BaseModulo
 * - Métodos Públicos: tratarMensagem(msg, sender, sendResponse), tocarBeepOffscreen(intensidade, padraoAlarme),
 *   montarPayloadStatusTrabalho(senderMsg, executarReconciliacao)
 * - Regras / Seções: ENG-00 (background.js limpo; lógica do Pomodoro dentro de src/mod-produt/),
 *   Seção 6.285 (Beeps PC Speaker via chrome.offscreen), Seção 6.288
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO:
 * 1) FINALIDADE:
 *    Encapsula 100% do tratamento de mensagens IPC (`chrome.runtime.onMessage`)
 *    pertencentes ao módulo de Produtividade & Pomodoro (incluindo TOCAR_BEEP_POMODORO
 *    via chrome.offscreen, snapshots, pausa/adiantamento, barra global e painel IA F1),
 *    mantendo `src/cfg/background.js` restrito à associação de eventos.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovProdutIpcRouter = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'ProdutIpcRouter'; }
        };

    const ACOES_PRODUTIVIDADE = new Set([
        'TOCAR_BEEP_POMODORO',
        'PING_ATIVIDADE_TRABALHO',
        'OBTER_STATUS_TRABALHO',
        'RESETAR_CONTADORES_TRABALHO',
        'FECHAR_BARRA_POMODORO_GLOBAL',
        'DISPENSAR_POMODORO_DESCANSO_CICLO',
        'SALVAR_POSICAO_BARRA_POMODORO',
        'ATUALIZAR_ESTADO_BARRA_POMODORO',
        'FECHAR_MODAL_PRODUTIVIDADE_GLOBAL',
        'ALTERNAR_EXIBICAO_BARRA_ATIVO_POMODORO',
        'CONFIRMAR_DESCANSO_INICIADO_POMODORO',
        'SINCRONIZAR_DESCANSO_CONCLUIDO_POMODORO',
        'SINCRONIZAR_GUIA_ATIVA_POMODORO',
        'PULAR_DESCANSO_INICIAR_FOCO_POMODORO',
        'RETOMAR_DESCANSO_PULADO_POMODORO',
        'PAUSAR_OU_ADIANTAR_POMODORO'
    ]);

    const ACOES_IA_F1 = new Set([
        'abrirGeminiLateral',
        'abrirAssistenteIaLateral',
        'ABRIR_PAINEL_F1_GEMINI'
    ]);

    class ProdutIpcRouter extends Base {
        #produt = null;
        #obterConfig = null;
        #configMgr = null;
        #navegador = null;
        #ultimoBeepOffscreenTs = 0;

        /**
         * @param {{ produtividade: Object, obterConfiguracoesGerais: Function, configMgr?: Object, navegador?: Object }} deps
         */
        constructor(deps = {}) {
            super('ProdutIpcRouter');
            this.#produt = deps.produtividade || null;
            this.#obterConfig = (typeof deps.obterConfiguracoesGerais === 'function') ? deps.obterConfiguracoesGerais : (async () => ({}));
            this.#configMgr = deps.configMgr || null;
            this.#navegador = deps.navegador || null;
        }

        definirProdutividade(inst) { if (inst) this.#produt = inst; return Boolean(this.#produt); }
        definirNavegador(inst) { if (inst) this.#navegador = inst; return Boolean(this.#navegador); }

        /**
         * Reproduz beep estilo PC Speaker via Offscreen Document (AUDIO_PLAYBACK), imune a Autoplay.
         * @param {string} [intensidade='suave']
         * @param {string} [padraoAlarme='BEEP_CURTO']
         * @param {Object} [chromeApi]
         */
        async tocarBeepOffscreen(intensidade = 'suave', padraoAlarme = 'BEEP_CURTO', chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const agoraBeep = Date.now();
            if ((agoraBeep - this.#ultimoBeepOffscreenTs) < 400) {
                return { ok: true, deduplicado: true };
            }
            this.#ultimoBeepOffscreenTs = agoraBeep;
            /* ADR-059: Delega ao Host Offscreen Unificado Modular (src/lib/lib-offscreen.js), ativado sob demanda sem conflito */
            const mgrOff = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
            if (mgrOff && typeof mgrOff.enviarParaModulo === 'function') {
                const respOff = await mgrOff.enviarParaModulo('pomodoro', 'OFFSCREEN_TOCAR_BEEP_POMODORO', {
                    intensidade: intensidade || 'suave',
                    padraoAlarme: padraoAlarme || 'BEEP_CURTO'
                }, chromeApi);
                return { ok: Boolean(respOff && respOff.ok) };
            }
            return { ok: false, motivo: 'offscreen_manager_indisponivel' };
        }

        async montarPayloadStatusTrabalho(senderMsg, executarReconciliacao = true, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const prod = this.#produt;
            const [estado, cfg, metaLoc, estadoBarraGlobal] = await Promise.all([
                prod.obterOuIniciarEstadoTrabalhoHoje(),
                this.#obterConfig(),
                (chromeApi && chromeApi.storage && chromeApi.storage.local)
                    ? chromeApi.storage.local.get(['jusgovProdNuvemMeta']).catch(() => ({}))
                    : Promise.resolve({}),
                prod.obterEstadoGlobalBarraPomodoro()
            ]);
            const nuvemMeta = (metaLoc && metaLoc.jusgovProdNuvemMeta) ? metaLoc.jusgovProdNuvemMeta : null;
            const agoraSync = Date.now();
            if (executarReconciliacao) {
                const rec = prod.reconciliarEstadoPomodoroAoVivo(estado, agoraSync, cfg);
                if (rec && rec.alterouEstado) {
                    if (chromeApi && chromeApi.storage && chromeApi.storage.local) {
                        await chromeApi.storage.local.set({ jusgovTrabalhoEstado: estado }).catch(() => { });
                    }
                    if (rec.iniciouDescansoReal || rec.concluiuDescanso) {
                        await prod.fecharModalProdutividadeEmTodasJanelas();
                    }
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, estado);
                }
            }
            let permitirBeep = false;
            const senderTab = (senderMsg && senderMsg.tab) ? senderMsg.tab : null;
            if (senderTab) {
                if (chromeApi && chromeApi.windows && typeof chromeApi.windows.getLastFocused === 'function') {
                    const winFoc = await chromeApi.windows.getLastFocused().catch(() => null);
                    permitirBeep = Boolean(!winFoc || !winFoc.id || senderTab.windowId === winFoc.id);
                } else {
                    permitirBeep = true;
                }
            }
            prod.aplicarIndicadoresChromeAction(cfg, estado, nuvemMeta, agoraSync);
            const snap = prod.construirSnapshotExternoPomodoro(estado, cfg, nuvemMeta, estadoBarraGlobal, agoraSync, permitirBeep);
            return {
                ok: true,
                agoraServidor: snap.agoraServidor,
                estado,
                config: cfg,
                nuvemMeta,
                resumoPomodoro: snap.resumoPomodoro,
                estadoBarra: snap.estadoBarra,
                cfgExib: snap.cfgExib
            };
        }

        /**
         * Roteia mensagens IPC pertencentes ao módulo de Produtividade & IA F1.
         * Retorna `true` se a mensagem foi capturada (assíncrona), `false` se pertence a outro módulo.
         * @param {Object} msg
         * @param {Object} sender
         * @param {Function} sendResponse
         * @param {Object} [chromeApi]
         * @returns {boolean}
         */
        /* PROD-09: Persistencia defensiva em storage.local no roteador IPC */
        async #salvarEstadoLocalSeguro(chromeApi, st) {
            try {
                if (chromeApi && chromeApi.storage && chromeApi.storage.local && typeof chromeApi.storage.local.set === 'function') {
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                }
            } catch (_) { }
        }

        tratarMensagem(msg, sender, sendResponse, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!msg || typeof msg.acao !== 'string') return false;
            const acao = msg.acao;

            if (ACOES_IA_F1.has(acao)) {
                if (this.#produt && typeof this.#produt.abrirAssistenteIaLateral === 'function') {
                    this.#produt.abrirAssistenteIaLateral(msg, chromeApi).catch(() => { });
                }
                try { sendResponse({ ok: true }); } catch (_) { }
                return true;
            }

            if (!ACOES_PRODUTIVIDADE.has(acao)) return false;

            const prod = this.#produt;
            if (!prod) {
                try { sendResponse({ ok: false }); } catch (_) { }
                return true;
            }

            let op;
            if (acao === 'TOCAR_BEEP_POMODORO') {
                op = this.tocarBeepOffscreen(msg.intensidade || 'suave', msg.padraoAlarme || 'BEEP_CURTO', chromeApi);
            } else if (acao === 'SINCRONIZAR_GUIA_ATIVA_POMODORO') {
                op = (async () => {
                    const cfg = await this.#obterConfig();
                    const senderTabId = (sender && sender.tab && typeof sender.tab.id === 'number') ? sender.tab.id : null;
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, null, senderTabId);
                    return { ok: true };
                })();
            } else if (acao === 'FECHAR_MODAL_PRODUTIVIDADE_GLOBAL' || acao === 'CONFIRMAR_DESCANSO_INICIADO_POMODORO') {
                op = (async () => {
                    const [st, cfg] = await Promise.all([prod.obterOuIniciarEstadoTrabalhoHoje(), this.#obterConfig()]);
                    const res = prod.calcularResumoPomodoro(st, cfg, Date.now(), null);
                    const chaveFase = (msg && typeof msg.faseChave === 'string' && msg.faseChave)
                        ? msg.faseChave
                        : `${res.fase}:${res.cicloAtual}:${res.faseInicioTs}`;
                    st.pomodoroModalExibidoChave = chaveFase;
                    st.pomodoroModalDescansoChave = '';
                    st.pomodoroModalFechadoNestaPausa = true;
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    await prod.fecharModalProdutividadeEmTodasJanelas();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st);
                    return { ok: true };
                })();
            } else if (acao === 'SINCRONIZAR_DESCANSO_CONCLUIDO_POMODORO') {
                op = (async () => {
                    const [st, cfg] = await Promise.all([prod.obterOuIniciarEstadoTrabalhoHoje(), this.#obterConfig()]);
                    if (st.pomodoroFase === 'alivio' || st.pomodoroFase === 'pausa_maior') {
                        const agoraConcl = Date.now();
                        st.pomodoroDescansoMinCumprido = true;
                        st.pomodoroDescansoRealizadoNoCiclo = true;
                        st.pomodoroDescansoPendente = false;
                        st.pomodoroUltimoDescansoTipo = st.pomodoroFase;
                        const progConcl = prod.calcularProgressoDescanso(st, agoraConcl, cfg, { mutar: false });
                        const acumConclMs = Math.max(
                            Number(progConcl && progConcl.acumuladoMs || 0),
                            Number(st.pomodoroDescansoAcumuladoMs || 0),
                            Number(st.pomodoroMinutosNaFase || 0) * 60000
                        );
                        if (acumConclMs > 0) {
                            st.pomodoroDescansoAcumuladoMs = acumConclMs;
                            st.pomodoroDescansoSyncTs = agoraConcl;
                        }
                        st.pomodoroUltimoDescansoFimTs = Number(st.pomodoroUltimoDescansoFimTs || agoraConcl);
                        st.pomodoroUltimoDescansoDuracaoMin = prod.arredondarMinutosDescansoExato(
                            acumConclMs || ((st.pomodoroFase === 'pausa_maior' ? 40 : 10) * 60000)
                        );
                        st.pomodoroModalExibidoChave = String((msg && msg.faseChave) || st.pomodoroModalExibidoChave || '');
                        st.pomodoroModalDescansoChave = '';
                        st.pomodoroModalFechadoNestaPausa = true;
                        await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    }
                    await prod.fecharModalProdutividadeEmTodasJanelas();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st);
                    return { ok: true };
                })();
            } else if (acao === 'PING_ATIVIDADE_TRABALHO') {
                op = this.#obterConfig().then((cfg) => prod.registrarAtividadeTrabalho(Date.now(), msg.tipoInteracao || 'click_ou_tecla', cfg).then(async (r) => {
                    if (r && (r.resetouDescanso || r.iniciouFocoPosDescanso || r.iniciouBadgeVerde || r.ocultouBadgeVerde || r.alterouDescanso)) {
                        await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, null, null);
                    } else {
                        const [estado, metaLoc] = await Promise.all([
                            prod.obterOuIniciarEstadoTrabalhoHoje(),
                            (chromeApi && chromeApi.storage && chromeApi.storage.local)
                                ? chromeApi.storage.local.get(['jusgovProdNuvemMeta']).catch(() => ({}))
                                : Promise.resolve({})
                        ]);
                        prod.aplicarIndicadoresChromeAction(cfg, estado, (metaLoc && metaLoc.jusgovProdNuvemMeta) || null, Date.now());
                    }
                    if (msg && msg.retornarSnapshot) {
                        return await this.montarPayloadStatusTrabalho(sender, false, chromeApi);
                    }
                    return { ok: true };
                }));
            } else if (acao === 'OBTER_STATUS_TRABALHO') {
                op = this.montarPayloadStatusTrabalho(sender, true, chromeApi);
            } else if (acao === 'RESETAR_CONTADORES_TRABALHO') {
                op = Promise.all([prod.resetarEstadoTrabalhoHoje(), this.#obterConfig()]).then(async ([estado, cfg]) => {
                    const agoraReset = Date.now();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, estado, null);
                    return {
                        ok: true,
                        agoraServidor: agoraReset,
                        estado,
                        nuvemMeta: null,
                        resumoPomodoro: prod.calcularResumoPomodoro(estado, cfg, agoraReset, null)
                    };
                });
            } else if (acao === 'FECHAR_BARRA_POMODORO_GLOBAL') {
                op = (async () => {
                    const st = await prod.obterOuIniciarEstadoTrabalhoHoje();
                    st.pomodoroBarraOcultadaChave = '';
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    await prod.atualizarEstadoGlobalBarraPomodoro({ minimizadoMicro: true });
                    const cfg = await this.#obterConfig();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st, 'todas');
                    return { ok: true, minimizadoMicro: true };
                })();
            } else if (acao === 'DISPENSAR_POMODORO_DESCANSO_CICLO') {
                op = (async () => {
                    const st = await prod.obterOuIniciarEstadoTrabalhoHoje();
                    st.pomodoroPularProximoPopupFoco = true;
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    return { ok: true };
                })();
            } else if (acao === 'PULAR_DESCANSO_INICIAR_FOCO_POMODORO') {
                op = (async () => {
                    const [st, cfg] = await Promise.all([prod.obterOuIniciarEstadoTrabalhoHoje(), this.#obterConfig()]);
                    const agoraPular = Date.now();
                    prod.pularDescansoEIniciarFoco(st, agoraPular, cfg);
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    if (msg && msg.minimizarMicro) {
                        await prod.atualizarEstadoGlobalBarraPomodoro({
                            minimizadoMicro: true,
                            minimizadoDescansoAdiadoTs: Number(msg.minimizadoDescansoAdiadoTs || agoraPular)
                        });
                    }
                    await prod.fecharModalProdutividadeEmTodasJanelas();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st, 'todas');
                    return await this.montarPayloadStatusTrabalho(sender, false, chromeApi);
                })();
            } else if (acao === 'RETOMAR_DESCANSO_PULADO_POMODORO') {
                op = (async () => {
                    const [st, cfg] = await Promise.all([prod.obterOuIniciarEstadoTrabalhoHoje(), this.#obterConfig()]);
                    const resFlex = prod.retomarDescansoFlexivel(st, Date.now(), cfg);
                    if (!resFlex || !resFlex.ok) {
                        return { ok: false, motivo: (resFlex && resFlex.motivo) || 'Não foi possível retomar o descanso agora.', governanca: resFlex && resFlex.governanca };
                    }
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    await prod.atualizarEstadoGlobalBarraPomodoro({ minimizadoMicro: false, minimizadoDescansoAdiadoTs: 0 });
                    await prod.fecharModalProdutividadeEmTodasJanelas();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st, 'todas');
                    return await this.montarPayloadStatusTrabalho(sender, false, chromeApi);
                })();
            } else if (acao === 'PAUSAR_OU_ADIANTAR_POMODORO') {
                op = (async () => {
                    const [st, cfg] = await Promise.all([prod.obterOuIniciarEstadoTrabalhoHoje(), this.#obterConfig()]);
                    const resFlex = prod.alternarPausaOuAdiantarDescanso(st, Date.now(), cfg, { manual: true });
                    if (!resFlex || !resFlex.ok) {
                        return { ok: false, motivo: (resFlex && resFlex.motivo) || 'Limite diário de pausas atingido.', governanca: resFlex && resFlex.governanca };
                    }
                    await this.#salvarEstadoLocalSeguro(chromeApi, st);
                    await prod.fecharModalProdutividadeEmTodasJanelas();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, st, 'todas');
                    return await this.montarPayloadStatusTrabalho(sender, false, chromeApi);
                })();
            } else if (acao === 'ALTERNAR_EXIBICAO_BARRA_ATIVO_POMODORO') {
                op = (async () => {
                    const cfgAtual = await this.#obterConfig();
                    const modoAtual = (cfgAtual && typeof cfgAtual.pomodoroModoAviso === 'string') ? cfgAtual.pomodoroModoAviso : 'completo';
                    const exibirNoAtivo = Boolean(msg.exibirNoAtivo);
                    let novoModo = modoAtual;
                    if (!exibirNoAtivo) {
                        if (modoAtual === 'completo') novoModo = 'badge_e_barra_descanso';
                        else if (modoAtual === 'barra_sempre') novoModo = 'barra_descanso';
                    } else {
                        if (modoAtual === 'badge_e_barra_descanso' || modoAtual === 'badge' || modoAtual === 'modal') novoModo = 'completo';
                        else if (modoAtual === 'barra_descanso') novoModo = 'barra_sempre';
                        await prod.atualizarEstadoGlobalBarraPomodoro({ modoFixacao: 1, ancorar: true });
                    }
                    if (this.#configMgr && typeof this.#configMgr.aplicarConfigLocalEAgendarSync === 'function') {
                        await this.#configMgr.aplicarConfigLocalEAgendarSync({ pomodoroModoAviso: novoModo }, chromeApi, {
                            moduloNavegador: this.#navegador
                        });
                    }
                    const cfgNova = await this.#obterConfig();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfgNova, null, 'todas');
                    return { ok: true, pomodoroModoAviso: novoModo };
                })();
            } else {
                op = (async () => {
                    const novoEstado = await prod.atualizarEstadoGlobalBarraPomodoro(msg);
                    if (msg && (msg.minimizadoMicro !== undefined || msg.nivelDetalhe === 0 || msg.nivelDetalhe === 1 || msg.nivelDetalhe === 2) && this.#configMgr && typeof this.#configMgr.aplicarConfigLocalEAgendarSync === 'function') {
                        const estiloNovo = novoEstado.minimizadoMicro
                            ? 'micro'
                            : ((novoEstado.nivelDetalhe === 1) ? 'normal' : ((novoEstado.nivelDetalhe === 2) ? 'expandido' : 'compacto'));
                        const cfgAtualEst = await this.#obterConfig();
                        if (cfgAtualEst && cfgAtualEst.pomodoroEstiloMinipopup !== estiloNovo) {
                            await this.#configMgr.aplicarConfigLocalEAgendarSync({ pomodoroEstiloMinipopup: estiloNovo }, chromeApi, {
                                moduloNavegador: this.#navegador
                            });
                        }
                    }
                    const cfg = await this.#obterConfig();
                    await prod.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas');
                    return { ok: true, estadoBarra: novoEstado };
                })();
            }

            /* ADR-250: Publica eventos relevantes de Pomodoro na ponte do mod-kernel (para visibilidade no monitor e comunicação com minipopup/abas) */
            if (acao !== 'PING_ATIVIDADE_TRABALHO' && acao !== 'OBTER_STATUS_TRABALHO' && raiz && raiz.JusGovComunicador && typeof raiz.JusGovComunicador.registrarTrafegoPonte === 'function') {
                raiz.JusGovComunicador.registrarTrafegoPonte({
                    owner: 'produtividade',
                    destinos: ['popup', 'monitor'],
                    canal: 'Comunicador · Ponte Kernel',
                    acao: `POMODORO:${acao}`,
                    prioridade: acao === 'TOCAR_BEEP_POMODORO' ? 'alta' : 'normal',
                    tipo: 'info'
                });
            }
            op.then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
            return true;
        }
    }

    Object.freeze(ProdutIpcRouter.prototype);
    return Object.freeze(ProdutIpcRouter);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "produt_ipc";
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
            origem: "src/mod-produt/produt-ipc.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
