/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/lib-background.js
- Hash: d3775994c8b387c50b3a29c68ea0e980
- Sign: b26ea9895c88637479d39970161dd3353d2817b1003b4fa5012e9771fb50426e
- ============================================================================ */

/*
 * MÓDULO: Acessório Exclusivo do Service Worker (Helpers, Boot, Cache IPC & Roteamento Geral)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/lib-background.js
 * - Classe Exportada: LibBackground (self.JusGovLibBackground) extends BaseModulo
 * - Métodos Públicos: obterCssAntiAmpulhetaDoPacote, obterJsonEstaticoDoPacote,
 *   registrarErroSw, garantirAlarmePeriodico, agendarSincronizacaoNuvemDebounced,
 *   sincronizarAoSairNavegador, executarRecargaLimpaExtensao, verificarBootFrioOuMudancaVersaoSw,
 *   tratarMensagemGeral(msg, sender, sendResponse)
 * - Regras / Seções: ENG-00 (background.js estritamente associador de eventos), ENG-05, Seção 6.288
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO:
 * 1) FINALIDADE:
 *    Concentra todos os procedimentos pesados e utilitários exclusivos do
 *    Service Worker MV3 (servidor interno de JSON/CSS, alarmes periódicos,
 *    boot frio/recarga limpa, sincronização na nuvem ao sair e roteamento IPC
 *    geral de perfis, injeção, UI tela, manutenção e navegador), permitindo que
 *    `src/cfg/background.js` atue apenas como registrador limpo de eventos.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovLibBackground = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'LibBackground'; }
        };

    const ARQUIVOS_JSON_ESTATICOS_PERMITIDOS = Object.freeze({
        'perfis.json': 'src/cfg/perfis.json',
        'interface.json': 'src/cfg/interface.json',
        'dados-forenses.json': 'src/cfg/dados-forenses.json',
        'regras-sistema.json': 'src/cfg/regras-sistema.json',
        'catalogo-elementos-sistemas.json': 'src/cfg/catalogo-elementos-sistemas.json',
        'estilos-temas.json': 'src/cfg/estilos-temas.json',
        'automate-studio-catalogo.json': 'src/mod-automate/automate-studio-catalogo.json',
        'definicao-linguagem-marca.json': 'src/mod-automate/compiler/definicao-linguagem-marca.json',
        'contratos-wit-webidl.json': 'src/mod-automate/compiler/contratos-wit-webidl.json',
        'catalogo-funcoes-pipe.json': 'src/mod-automate/compiler/catalogo-funcoes-pipe.json'
    });

    const ARQUIVOS_PACOTES_MD_AUTOMATE = Object.freeze({
        // Apenas arquivos sequenciais 1.md, 2.md... (sem index.json)
        '1.md': 'src/mod-automate/pacotes/1.md'
    });

    const ARQUIVOS_CSS_ANTI_AMPULHETA_PERMITIDOS = Object.freeze({
        'pje-anti-ampulheta.css': 'src/mod-anti-ampulheta/pje-anti-ampulheta.css',
        'eproc-anti-ampulheta.css': 'src/mod-anti-ampulheta/eproc-anti-ampulheta.css',
        'seeu-projudi-anti-ampulheta.css': 'src/mod-anti-ampulheta/seeu-projudi-anti-ampulheta.css',
        'saj-anti-ampulheta.css': 'src/mod-anti-ampulheta/saj-anti-ampulheta.css',
        'pdpj-stf-stj-anti-ampulheta.css': 'src/mod-anti-ampulheta/pdpj-stf-stj-anti-ampulheta.css',
        'creta-anti-ampulheta.css': 'src/mod-anti-ampulheta/creta-anti-ampulheta.css',
        'generico-anti-ampulheta.css': 'src/mod-anti-ampulheta/generico-anti-ampulheta.css'
    });

    const ACOES_PERFIL = new Set([
        'OBTER_PERFIS', 'ALTERNAR_PERFIL', 'CRIAR_PERFIL', 'RENOMEAR_PERFIL', 'EXCLUIR_PERFIL', 'RESETAR_PERFIS'
    ]);

    const ALARMES = Object.freeze({
        DESCARTE_RAM: 'jusgov-descarte-ram',
        SYNC_NUVEM: 'jusgov-sync-nuvem-debounced',
        AUTO_LIMPEZA_5M: 'JUSGOV_AUTO_LIMPEZA_5M',
        TRABALHO_TICK: 'JUSGOV_TICK_TRABALHO',
        SYNC_STATS_30M: 'JUSGOV_SYNC_STATS_30M'
    });

    class LibBackground extends Base {
        #deps = {};
        #cacheJson = new Map();
        #cacheCss = new Map();
        #promessaRecargaLimpa = null;
        #recargaLimpaConcluida = false;

        static get ALARMES() {
            return ALARMES;
        }

        /**
         * @param {Object} deps Referências injetadas das fachadas do Service Worker
         */
        constructor(deps = {}) {
            super('LibBackground');
            this.#deps = deps || {};
        }

        registrarErroSw(origem, erro) {
            if (typeof self !== 'undefined' && self.__JUSGOV_DEBUG_SW__ === true && typeof console !== 'undefined' && console.warn) {
                console.warn(`[JusGovBR SW:${origem}]`, erro && erro.message ? erro.message : erro);
            }
        }

        async obterCssAntiAmpulhetaDoPacote(nomeArquivo, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const caminhoRel = ARQUIVOS_CSS_ANTI_AMPULHETA_PERMITIDOS[String(nomeArquivo || '')];
            if (!caminhoRel) return null;
            if (this.#cacheCss.has(caminhoRel)) return this.#cacheCss.get(caminhoRel);
            if (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getURL === 'function' && typeof fetch === 'function') {
                try {
                    const resp = await fetch(chromeApi.runtime.getURL(caminhoRel));
                    if (resp && resp.ok) {
                        const txt = await resp.text();
                        this.#cacheCss.set(caminhoRel, txt);
                        return txt;
                    }
                } catch (err) {
                    this.registrarErroSw('obterCssAntiAmpulhetaDoPacote', err);
                }
            }
            return null;
        }

        async obterJsonEstaticoDoPacote(nomeArquivo, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const caminhoRel = ARQUIVOS_JSON_ESTATICOS_PERMITIDOS[String(nomeArquivo || '')];
            if (!caminhoRel) return null;
            if (this.#cacheJson.has(caminhoRel)) return this.#cacheJson.get(caminhoRel);
            if (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getURL === 'function' && typeof fetch === 'function') {
                try {
                    const resp = await fetch(chromeApi.runtime.getURL(caminhoRel));
                    if (resp && resp.ok) {
                        const txt = await resp.text();
                        const dados = (typeof self !== 'undefined' && self.JusGovCfgDefaults && typeof self.JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                            ? self.JusGovCfgDefaults.parsearJsonComComentarios(txt)
                            : JSON.parse(String(txt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim());
                        this.#cacheJson.set(caminhoRel, dados);
                        return dados;
                    }
                } catch (err) {
                    this.registrarErroSw('obterJsonEstaticoDoPacote', err);
                }
            }
            return null;
        }

        garantirAlarmePeriodico(nome, periodInMinutes, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!chromeApi || !chromeApi.alarms || !chromeApi.alarms.get) return;
            try {
                chromeApi.alarms.get(nome, (existente) => {
                    if (chromeApi.runtime && chromeApi.runtime.lastError) return;
                    if (!existente) {
                        chromeApi.alarms.create(nome, { periodInMinutes });
                    }
                });
            } catch (err) {
                this.registrarErroSw(`garantirAlarmePeriodico:${nome}`, err);
            }
        }

        agendarSincronizacaoNuvemDebounced(minutosAtraso = 5, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (chromeApi && chromeApi.alarms) {
                try {
                    chromeApi.alarms.create(ALARMES.SYNC_NUVEM, { delayInMinutes: Math.max(1, Number(minutosAtraso) || 5) });
                    return;
                } catch (err) {
                    this.registrarErroSw('agendarSincronizacaoNuvemDebounced', err);
                }
            }
            const { config, urls, injecao, navegador } = this.#deps;
            if (config && typeof config.executarSincronizacaoNuvemCoalescida === 'function') {
                config.executarSincronizacaoNuvemCoalescida(chromeApi, { urls, injecao, navegador })
                    .catch((err) => this.registrarErroSw('syncFallback', err));
            }
        }

        async sincronizarAoSairNavegador(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            const { config, urls, injecao, navegador, produtividade } = this.#deps;
            try {
                if (config && typeof config.executarSincronizacaoNuvemCoalescida === 'function') {
                    await config.executarSincronizacaoNuvemCoalescida(chromeApi, { urls, injecao, navegador });
                }
            } catch (_) { }
            try {
                if (produtividade && typeof produtividade.salvarResumoProdutividadeNuvemAoSair === 'function') {
                    await produtividade.salvarResumoProdutividadeNuvemAoSair(chromeApi, { encerradoLimpo: true });
                }
            } catch (_) { }
        }

        async executarRecargaLimpaExtensao(motivo = 'boot', chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (this.#recargaLimpaConcluida) return;
            if (this.#promessaRecargaLimpa) return this.#promessaRecargaLimpa;
            const { injecao } = this.#deps;
            this.#promessaRecargaLimpa = (async () => {
                try {
                    const versaoAtual = (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getManifest === 'function')
                        ? String((chromeApi.runtime.getManifest() || {}).version || '')
                        : '';
                    if (injecao && typeof injecao.limparUisOrfasEmAbasAbertas === 'function') {
                        await injecao.limparUisOrfasEmAbasAbertas(chromeApi).catch(() => { });
                    }
                    if (chromeApi && chromeApi.storage && chromeApi.storage.session && typeof chromeApi.storage.session.set === 'function') {
                        await chromeApi.storage.session.set({
                            jusgovSwBootToken: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                            jusgovSwMotivoBoot: String(motivo || 'boot')
                        }).catch(() => { });
                    }
                    if (chromeApi && chromeApi.storage && chromeApi.storage.local) {
                        const payloadBoot = { jusgovAutomateMonitorSessao: { ativo: false, ts: Date.now() } };
                        if (versaoAtual) payloadBoot.jusgovUltimaVersaoExecutada = versaoAtual;
                        await chromeApi.storage.local.set(payloadBoot).catch(() => { });
                    }
                    this.#recargaLimpaConcluida = true;
                } catch (err) {
                    this.registrarErroSw(`executarRecargaLimpaExtensao:${motivo}`, err);
                } finally {
                    this.#promessaRecargaLimpa = null;
                }
            })();
            return this.#promessaRecargaLimpa;
        }

        async verificarBootFrioOuMudancaVersaoSw(sincronizarEstadoFn, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (this.#recargaLimpaConcluida || this.#promessaRecargaLimpa) return;
            try {
                const versaoAtual = (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getManifest === 'function')
                    ? String((chromeApi.runtime.getManifest() || {}).version || '')
                    : '';
                let precisaLimpar = false;
                if (chromeApi && chromeApi.storage && chromeApi.storage.session && typeof chromeApi.storage.session.get === 'function') {
                    const ses = await chromeApi.storage.session.get(['jusgovSwBootToken']).catch(() => ({}));
                    if (!ses || !ses.jusgovSwBootToken) precisaLimpar = true;
                }
                if (!precisaLimpar && versaoAtual && chromeApi && chromeApi.storage && chromeApi.storage.local) {
                    const loc = await chromeApi.storage.local.get(['jusgovUltimaVersaoExecutada']).catch(() => ({}));
                    if (!loc || loc.jusgovUltimaVersaoExecutada !== versaoAtual) precisaLimpar = true;
                }
                if (this.#recargaLimpaConcluida || this.#promessaRecargaLimpa) return;
                if (precisaLimpar) {
                    await this.executarRecargaLimpaExtensao('boot_frio_ou_versao', chromeApi);
                    if (typeof sincronizarEstadoFn === 'function') await sincronizarEstadoFn();
                } else {
                    this.#recargaLimpaConcluida = true;
                }
            } catch (_) { }
        }

        /**
         * Roteador geral de mensagens IPC do Service Worker (exceto Produtividade/Pomodoro, que reside em produt-ipc.js).
         * @param {Object} msg
         * @param {Object} sender
         * @param {Function} sendResponse
         * @param {Object} [chromeApi]
         * @returns {boolean}
         */
        tratarMensagemGeral(msg, sender, sendResponse, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (!msg || typeof msg.acao !== 'string') return false;
            const acao = msg.acao;
            const {
                urls, injecao, navegador, config, manutencao, produtividade, automate, uiTela,
                obterConfiguracoesGerais, sincronizarEstado
            } = this.#deps;
            const depsConfig = { urls, injecao, navegador };

            if (acao === 'OBTER_ORIGENS_ABA') {
                const ClsOrig = (typeof self !== 'undefined' && typeof self.JusGovNavegadorOrigensAba === 'function') ? self.JusGovNavegadorOrigensAba : null;
                if (!ClsOrig) { sendResponse({ ok: false, origens: [] }); return false; }
                const instOrig = new ClsOrig();
                const alvoTabId = msg.tabId || (sender && sender.tab && sender.tab.id) || 0;
                instOrig.coletarOrigensDaAba(alvoTabId, chromeApi)
                    .then((r) => sendResponse(r))
                    .catch(() => sendResponse({ ok: false, origens: [] }));
                return true;
            }

            if (acao === 'OBTER_PACOTES_MODULO') {
                const mod = String(msg.modulo || 'mod-automate').replace(/[^A-Za-z0-9_-]/g, '');
                if (!mod || !chromeApi || !chromeApi.runtime || typeof fetch !== 'function') {
                    sendResponse({ ok: false, itens: [] });
                    return false;
                }
                (async () => {
                    const itens = [];
                    const LIMITE_SEQ = 200;
                    // Carga sequencial 1.md, 2.md, 3.md... parando imediatamente no primeiro arquivo inexistente
                    for (let i = 1; i <= LIMITE_SEQ; i++) {
                        const nomeArq = i + '.md';
                        const urlArq = chromeApi.runtime.getURL('src/' + mod + '/pacotes/' + nomeArq);
                        const rArq = await fetch(urlArq).catch(() => null);
                        if (!rArq || !rArq.ok) break;
                        const texto = await rArq.text().catch(() => '');
                        if (texto && texto.trim()) itens.push({ arquivo: nomeArq, tipo: 'md', texto });
                    }
                    // Carga sequencial 1.json, 2.json, 3.json... (suporta cabeçalho de hash /* ... */ e reporta JSON quebrado para o Studio)
                    for (let j = 1; j <= LIMITE_SEQ; j++) {
                        const nomeArq = j + '.json';
                        const urlArq = chromeApi.runtime.getURL('src/' + mod + '/pacotes/' + nomeArq);
                        const rArq = await fetch(urlArq).catch(() => null);
                        if (!rArq || !rArq.ok) break;
                        const txtJson = await rArq.text().catch(() => '');
                        if (!txtJson || !txtJson.trim()) continue;
                        try {
                            const limpoJ = txtJson.replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
                            const dados = JSON.parse(limpoJ);
                            itens.push({ arquivo: nomeArq, tipo: 'json', dados, texto: txtJson });
                        } catch (eJson) {
                            itens.push({ arquivo: nomeArq, tipo: 'json', dados: null, texto: txtJson, erroCarga: String((eJson && eJson.message) || eJson) });
                        }
                    }
                    return { ok: true, itens };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false, itens: [] }));
                return true;
            }

            if (acao === 'OBTER_PACOTE_MD_AUTOMATE') {
                const arqMd = String(msg.arquivo || '1.md');
                const relMd = ARQUIVOS_PACOTES_MD_AUTOMATE[arqMd];
                if (!relMd || !chromeApi || !chromeApi.runtime || typeof fetch !== 'function') {
                    sendResponse({ ok: false, texto: '' });
                    return false;
                }
                fetch(chromeApi.runtime.getURL(relMd))
                    .then((r) => (r && r.ok ? r.text() : ''))
                    .then((texto) => sendResponse({ ok: Boolean(texto), sucesso: Boolean(texto), texto }))
                    .catch(() => sendResponse({ ok: false, sucesso: false, texto: '' }));
                return true;
            }

            if (acao === 'OBTER_JSON_ESTATICO' || acao === 'OBTER_ARQUIVO_JSON_ESTATICO') {
                this.obterJsonEstaticoDoPacote(msg.arquivo, chromeApi)
                    .then((dados) => sendResponse({ ok: Boolean(dados), sucesso: Boolean(dados), dados }))
                    .catch(() => sendResponse({ ok: false, sucesso: false, dados: null }));
                return true;
            }

            if (acao === 'OBTER_CSS_ANTI_AMPULHETA') {
                this.obterCssAntiAmpulhetaDoPacote(msg.arquivo, chromeApi)
                    .then((css) => sendResponse({ ok: typeof css === 'string', css: css || '' }))
                    .catch(() => sendResponse({ ok: false, css: '' }));
                return true;
            }

            if (acao === 'AUTOMATE_GARANTIR_INJECAO_ABA') {
                (async () => {
                    let tabId = Number(msg.tabId);
                    if (!tabId && chromeApi.tabs && chromeApi.tabs.query) {
                        const abas = await chromeApi.tabs.query({ active: true, currentWindow: true }).catch(() => []);
                        if (abas && abas[0] && abas[0].id) tabId = abas[0].id;
                    }
                    if (!tabId) return { ok: false, motivo: 'ABA_INDISPONIVEL' };
                    if (injecao && typeof injecao.garantirModuloAutomateNaAba === 'function') {
                        await injecao.garantirModuloAutomateNaAba(tabId, chromeApi);
                    }
                    if (msg.ativo !== undefined && chromeApi.tabs && chromeApi.tabs.sendMessage) {
                        await chromeApi.tabs.sendMessage(tabId, {
                            acao: 'atualizarEstadoModulo',
                            automatePjeAtivo: Boolean(msg.ativo),
                            restaurarBarra: msg.restaurarBarra !== false,
                            expandirBarra: Boolean(msg.expandirBarra)
                        }).catch(() => { });
                    }
                    return { ok: true, tabId };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
                return true;
            }

            if (acao.startsWith('AUTOMATE_') && automate && typeof automate.tratarMensagemRuntime === 'function') {
                return automate.tratarMensagemRuntime(msg, sender, sendResponse);
            }

            if (acao === 'forcarSincronizacaoNuvem' || acao === 'AGENDAR_SYNC_NUVEM_DIFERIDO') {
                (async () => {
                    let cfgAtual = null;
                    if (config && msg.payload && typeof msg.payload === 'object' && typeof config.aplicarConfigLocalEAgendarSync === 'function') {
                        const resAplic = await config.aplicarConfigLocalEAgendarSync(msg.payload, chromeApi, depsConfig);
                        cfgAtual = (resAplic && resAplic.config) || await obterConfiguracoesGerais();
                    } else {
                        cfgAtual = await sincronizarEstado();
                    }
                    if (produtividade) {
                        if (!cfgAtual || !cfgAtual.pomodoroAtivo) {
                            await produtividade.fecharModalProdutividadeEmTodasJanelas();
                        }
                        await produtividade.sincronizarIndicadoresGlobaisPomodoro(cfgAtual, null, 'todas');
                    }
                    this.agendarSincronizacaoNuvemDebounced(5, chromeApi);
                    return { ok: true, agendado: true, atrasoMinutos: 5 };
                })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
                return true;
            }

            if (ACOES_PERFIL.has(acao)) {
                if (!config) { sendResponse({ ok: false }); return false; }
                config.gerenciarRequisicaoPerfil(msg, chromeApi, depsConfig)
                    .then((res) => sendResponse(res || { ok: false }))
                    .catch((err) => sendResponse({ ok: false, erro: err ? err.message : 'Erro no perfil.' }));
                return true;
            }

            if (acao === 'EXECUTAR_AUTO_LIMPEZA_AGORA') {
                if (!manutencao) { sendResponse({ ok: false }); return false; }
                manutencao.executarAutoLimpezaCacheECookies(true, false, obterConfiguracoesGerais)
                    .then((res) => sendResponse(res))
                    .catch(() => sendResponse({ ok: false }));
                return true;
            }

            if (acao === 'garantirInjecaoSubframes') {
                const tabId = sender && sender.tab ? sender.tab.id : null;
                if (tabId && injecao) {
                    obterConfiguracoesGerais().then((cfg) => {
                        if (cfg && cfg.modoTurbo !== 'desligado') injecao.agendarInjecaoSeguraNaAba(tabId, null, chromeApi, 'subframes');
                    }).catch(() => { });
                }
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'EXIBIR_MENSAGEM_NA_TELA') {
                (async () => {
                    try {
                        let tabId = (sender && sender.tab && typeof sender.tab.id === 'number')
                            ? sender.tab.id
                            : (typeof msg.tabId === 'number' ? msg.tabId : null);
                        if (tabId === null && chromeRef && chromeRef.tabs && typeof chromeRef.tabs.query === 'function') {
                            const ativas = await chromeRef.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
                            if (Array.isArray(ativas) && ativas[0] && typeof ativas[0].id === 'number') tabId = ativas[0].id;
                        }
                        if (tabId !== null && uiTela && typeof uiTela.exibirNaAba === 'function') {
                            const ok = await uiTela.exibirNaAba(tabId, msg.payload || msg);
                            sendResponse({ ok: Boolean(ok) });
                            return;
                        }
                    } catch (_) { }
                    sendResponse({ ok: false });
                })();
                return true;
            }

            if (acao === 'OCULTAR_MENSAGEM_NA_TELA') {
                (async () => {
                    try {
                        const tabId = (sender && sender.tab && typeof sender.tab.id === 'number') ? sender.tab.id : null;
                        if (tabId !== null && uiTela && typeof uiTela.ocultarNaAba === 'function') {
                            const ok = await uiTela.ocultarNaAba(tabId, msg.idHost || null);
                            sendResponse({ ok: Boolean(ok) });
                            return;
                        }
                    } catch (_) { }
                    sendResponse({ ok: false });
                })();
                return true;
            }

            if (acao === 'broadcastDeselecionarGeral') {
                try {
                    if (sender && sender.tab && sender.tab.id) {
                        chromeApi.tabs.sendMessage(sender.tab.id, { acao: 'executarDeselecaoGeral' }).catch(() => { });
                    }
                } catch (_) { }
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'abrirPaginaAparenciaChrome') {
                if (chromeApi.tabs && typeof chromeApi.tabs.create === 'function') {
                    chromeApi.tabs.create({ url: 'chrome://settings/appearance', active: true }).catch(() => { });
                }
                sendResponse({ ok: true });
                return true;
            }

            if (acao === 'abrirPaginaLimparDadosChrome') {
                if (chromeApi.tabs && typeof chromeApi.tabs.create === 'function') {
                    chromeApi.tabs.create({ url: 'chrome://settings/clearBrowserData', active: true }).catch(() => { });
                }
                sendResponse({ ok: true });
                return true;
            }

            if (!navegador) return false;

            if (acao === 'TROCAR_GUIA_ULTIMA_ATIVA' || (acao === 'navegarAba' && msg.modo === 'ultima_ativa')) {
                const winId = (sender && sender.tab && sender.tab.windowId) ? sender.tab.windowId : null;
                navegador.alternarParaUltimaAbaAtiva(winId, chromeApi).catch(() => { });
                sendResponse({ ok: true });
                return false;
            }

            const dirNav = acao === 'TROCAR_GUIA_ANTERIOR' ? 'anterior'
                : (acao === 'TROCAR_GUIA_PROXIMA' ? 'proxima'
                    : (acao === 'navegarAba' && (msg.direcao === 'anterior' || msg.direcao === 'proxima') ? msg.direcao : null));
            if (dirNav) {
                navegador.navegarAbaCircular(dirNav, sender, chromeApi).catch(() => { });
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'verificarOuAtivarAba' && msg.url) {
                obterConfiguracoesGerais()
                    .then((cfg) => navegador.verificarOuAtivarAba(msg.url, sender, cfg, chromeApi))
                    .then((res) => sendResponse(res || { reutilizada: false }))
                    .catch(() => sendResponse({ reutilizada: false }));
                return true;
            }

            if (acao === 'abrirNovaAba' && msg.url) {
                obterConfiguracoesGerais()
                    .then((cfg) => navegador.abrirNovaAba(msg.url, sender, cfg, chromeApi))
                    .catch(() => { });
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'baixarLink' && msg.url) {
                navegador.baixarLink(msg.url, sender, chromeApi).catch(() => { });
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'registrarPaginaModificada') {
                const tabId = (sender && sender.tab) ? sender.tab.id : null;
                if (tabId) navegador.marcarPaginaModificada(tabId, true, chromeApi);
                sendResponse({ ok: true });
                return false;
            }

            if (acao === 'fecharGuiasDuplicadasAgora' || acao === 'ordenarGuiasAgora' || acao === 'ordenarGuiasPorCriterio' ||
                acao === 'agruparDominioAgora' || acao === 'desagruparGuiasAgora' || acao === 'restaurarOrdemGuiasPadrao' ||
                acao === 'descartarGuiasInativasAgora') {
                (async () => {
                    try {
                        const winAlvo = await navegador.obterWindowIdAlvo(sender, chromeApi);
                        if (acao === 'fecharGuiasDuplicadasAgora') {
                            const total = await navegador.fecharGuiasDuplicadas(winAlvo, chromeApi);
                            sendResponse({ ok: true, totalFechadas: total });
                        } else if (acao === 'agruparDominioAgora') {
                            if (winAlvo) await navegador.agruparGuiasPorDominio(winAlvo, chromeApi);
                            sendResponse({ ok: true });
                        } else if (acao === 'desagruparGuiasAgora') {
                            const total = await navegador.desagruparGuias(winAlvo, chromeApi);
                            sendResponse({ ok: true, totalDesagrupadas: total });
                        } else if (acao === 'descartarGuiasInativasAgora') {
                            const total = await navegador.descartarGuiasEmSegundoPlano(winAlvo, chromeApi);
                            sendResponse({ ok: true, totalDescartadas: total });
                        } else if (acao === 'restaurarOrdemGuiasPadrao') {
                            if (winAlvo) {
                                await navegador.desagruparGuias(winAlvo, chromeApi);
                                if (navegador.ordenacao) {
                                    const mapa = (navegador.antiDuplicacao && typeof navegador.antiDuplicacao.obterMapaAbasUrls === 'function')
                                        ? navegador.antiDuplicacao.obterMapaAbasUrls() : null;
                                    await navegador.ordenacao.executarOrdenacaoGuias(winAlvo, {
                                        criterioOrdenacaoGuias: 'ordem_criacao', sentidoOrdenacaoGuias: 'esq_dir', ordenarGuiasFixadas: false
                                    }, chromeApi, mapa);
                                }
                            }
                            sendResponse({ ok: true });
                        } else {
                            const cfg = await obterConfiguracoesGerais();
                            const cfgEfetivo = {
                                ...cfg,
                                criterioOrdenacaoGuias: msg.criterio || cfg.criterioOrdenacaoGuias || 'dominio_criacao',
                                sentidoOrdenacaoGuias: msg.sentido || cfg.sentidoOrdenacaoGuias || 'esq_dir',
                                ordenarGuiasFixadas: false
                            };
                            if (winAlvo && navegador.ordenacao) {
                                const mapa = (navegador.antiDuplicacao && typeof navegador.antiDuplicacao.obterMapaAbasUrls === 'function')
                                    ? navegador.antiDuplicacao.obterMapaAbasUrls() : null;
                                await navegador.ordenacao.executarOrdenacaoGuias(winAlvo, cfgEfetivo, chromeApi, mapa);
                            }
                            sendResponse({ ok: true });
                        }
                    } catch (_) {
                        sendResponse({ ok: false });
                    }
                })();
                return true;
            }

            if (acao === 'AUTOMATE_ABRIR_SIDEPANEL') {
                const tabOrigId = (sender && sender.tab && sender.tab.id) || msg.tabId || null;
                const winOrigId = (sender && sender.tab && sender.tab.windowId) || msg.windowId || null;
                const modoIni = (msg.modoInicial && ['monitor', 'debug', 'dividir'].includes(String(msg.modoInicial))) ? String(msg.modoInicial) : 'dividir';
                const ativarFamFn = (typeof self !== 'undefined' && typeof self.jusgovAtivarSidePanelFamiliaCompleta === 'function')
                    ? self.jusgovAtivarSidePanelFamiliaCompleta
                    : null;

                const abrirJanelaLateralFallback = async (tabAlvoFinal, winAlvoFinal, ctxFinal) => {
                    if (!chromeApi || !chromeApi.windows || !chromeApi.runtime) return { ok: false, erro: 'windows_indisponivel' };
                    const qs = new URLSearchParams();
                    if (tabAlvoFinal) qs.set('tabId', String(tabAlvoFinal));
                    if (modoIni) qs.set('modo', modoIni);
                    if (ctxFinal) qs.set('ctx', String(ctxFinal));
                    const urlSp = chromeApi.runtime.getURL('src/cfg/sidepanel.html' + (qs.toString() ? ('?' + qs.toString()) : ''));
                    const baseSp = chromeApi.runtime.getURL('src/cfg/sidepanel.html');
                    try {
                        const abasExist = await chromeApi.tabs.query({}).catch(() => []);
                        const jaAberta = (abasExist || []).find((a) => a && a.url && String(a.url).startsWith(baseSp));
                        if (jaAberta && jaAberta.id) {
                            await chromeApi.tabs.update(jaAberta.id, { url: urlSp, active: true }).catch(() => { });
                            if (jaAberta.windowId) await chromeApi.windows.update(jaAberta.windowId, { focused: true }).catch(() => { });
                            return { ok: true, modoFallbackJanela: true, reutilizada: true, tabPaiId: tabAlvoFinal };
                        }
                        const winRef = winAlvoFinal ? await chromeApi.windows.get(winAlvoFinal).catch(() => null) : null;
                        const larg = 415;
                        const alt = (winRef && winRef.height) ? Math.max(540, winRef.height - 20) : 760;
                        const leftPos = (winRef && typeof winRef.left === 'number' && typeof winRef.width === 'number')
                            ? Math.max(0, winRef.left + winRef.width - larg - 8)
                            : undefined;
                        const topPos = (winRef && typeof winRef.top === 'number') ? Math.max(0, winRef.top + 8) : undefined;
                        await chromeApi.windows.create(Object.assign(
                            { url: urlSp, type: 'popup', width: larg, height: alt, focused: true },
                            leftPos !== undefined ? { left: leftPos } : {},
                            topPos !== undefined ? { top: topPos } : {}
                        ));
                        return { ok: true, modoFallbackJanela: true, tabPaiId: tabAlvoFinal };
                    } catch (eWin) {
                        return { ok: false, erro: String((eWin && eWin.message) || eWin) };
                    }
                };

                /* ADR-075: Resolve guia Pai e ativa Side Panel em Pai + TODAS as Filhas + Studio do contexto */
                (async () => {
                    let tabPaiRes = Number(msg.tabPaiId || tabOrigId || 0) || null;
                    let winAlvoRes = winOrigId;
                    let ctxRes = String(msg.contextoId || '');
                    if (ativarFamFn) {
                        const fam = await ativarFamFn(tabOrigId, ctxRes, {
                            modoInicial: modoIni,
                            tabPaiHint: Number(msg.tabPaiId || 0),
                            autoStart: Boolean(msg.autoStart)
                        }).catch(() => null);
                        if (fam && fam.tabPaiId) tabPaiRes = fam.tabPaiId;
                        if (fam && fam.windowPaiId && !winAlvoRes) winAlvoRes = fam.windowPaiId;
                        if (fam && fam.contextoId) ctxRes = fam.contextoId;
                    } else if (chromeApi && chromeApi.storage && chromeApi.storage.local) {
                        chromeApi.storage.local.set({
                            jusgovSidePanelModo: modoIni,
                            jusgovSidePanelDebugAlvo: { contextoId: ctxRes, tabId: tabPaiRes || 0, autoStart: Boolean(msg.autoStart), ts: Date.now() }
                        }).catch(() => { });
                    }
                    /* ADR-081 (Fix Bolinha): Sempre tentar abrir Side Panel nativo ou focar/criar Janela Lateral Acoplada!
                     * Em MV3, cliques vindos de content script não carregam Extension User Gesture para chrome.sidePanel.open();
                     * portanto, quando sidePanel.open() rejeita (ou se janela fallback existir minimizada), focamos/abrimos a janela lateral! */
                    const baseSpUrl = (chromeApi && chromeApi.runtime && typeof chromeApi.runtime.getURL === 'function')
                        ? chromeApi.runtime.getURL('src/cfg/sidepanel.html')
                        : '';
                    let janelaFallbackAberta = null;
                    if (baseSpUrl && chromeApi && chromeApi.tabs && typeof chromeApi.tabs.query === 'function') {
                        const abasAll = await chromeApi.tabs.query({}).catch(() => []);
                        janelaFallbackAberta = (abasAll || []).find((a) => a && a.url && String(a.url).startsWith(baseSpUrl)) || null;
                    }
                    if (janelaFallbackAberta && janelaFallbackAberta.id) {
                        const qsUp = new URLSearchParams();
                        if (tabPaiRes) qsUp.set('tabId', String(tabPaiRes));
                        if (modoIni) qsUp.set('modo', modoIni);
                        if (ctxRes) qsUp.set('ctx', String(ctxRes));
                        const urlUp = baseSpUrl + (qsUp.toString() ? ('?' + qsUp.toString()) : '');
                        await chromeApi.tabs.update(janelaFallbackAberta.id, { url: urlUp, active: true }).catch(() => { });
                        if (janelaFallbackAberta.windowId && chromeApi.windows && typeof chromeApi.windows.update === 'function') {
                            await chromeApi.windows.update(janelaFallbackAberta.windowId, { focused: true, state: 'normal' }).catch(() => { });
                        }
                        return { ok: true, modoFallbackJanela: true, focada: true, tabPaiId: tabPaiRes, contextoId: ctxRes };
                    }
                    const alvoSp = tabOrigId ? { tabId: tabOrigId } : (winAlvoRes ? { windowId: winAlvoRes } : (tabPaiRes ? { tabId: tabPaiRes } : null));
                    if (chromeApi && chromeApi.sidePanel && typeof chromeApi.sidePanel.open === 'function' && alvoSp) {
                        try {
                            await chromeApi.sidePanel.open(alvoSp);
                            return { ok: true, nativo: true, tabPaiId: tabPaiRes, contextoId: ctxRes };
                        } catch (_) {
                            /* Se já havia Side Panel nativo aberto (sem ser janela fallback), não duplicar a menos que origemBolinha force quando sem portas */
                            if (Number((typeof self !== 'undefined' && self.jusgovSidePanelPortas) || 0) > 0 && !msg.forcarNovaJanela && !msg.origemBolinha) {
                                return { ok: true, jaAbertoNativo: true, tabPaiId: tabPaiRes, contextoId: ctxRes };
                            }
                            return abrirJanelaLateralFallback(tabPaiRes, winAlvoRes, ctxRes);
                        }
                    }
                    return abrirJanelaLateralFallback(tabPaiRes, winAlvoRes, ctxRes);
                })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                return true;
            }
            /* ADR-089: Botão direito na bolinha em guia filha foca a guia pai e abre a tela de configuração do contexto */
            if (acao === 'AUTOMATE_ABRIR_CFG_PAI') {
                const tPai = Number(msg.tabPaiId || 0);
                const ctxC = String(msg.contextoId || '');
                if (!tPai || !chromeApi || !chromeApi.tabs) { sendResponse({ ok: false }); return false; }
                (async () => {
                    try {
                        await chromeApi.tabs.update(tPai, { active: true }).catch(() => { });
                        const rCfg = await new Promise((res) => {
                            chromeApi.tabs.sendMessage(tPai, { acao: 'AUTOMATE_ABRIR_CFG', contextoId: ctxC }, (r) => {
                                res((chromeApi.runtime && chromeApi.runtime.lastError) ? { ok: false } : (r || { ok: true }));
                            });
                        });
                        return Object.assign({ ok: true, tabPaiId: tPai }, rCfg || {});
                    } catch (eCp) {
                        return { ok: false, erro: String(eCp) };
                    }
                })().then((r) => sendResponse(r));
                return true;
            }
            if (acao === 'AUTOMATE_SIDEPANEL_CONSULTAR_PRESENCA') {
                sendResponse({ ok: true, aberto: Number((typeof self !== 'undefined' && self.jusgovSidePanelPortas) || 0) > 0 });
                return false;
            }
            if (acao === 'OFFSCREEN_STATUS') {
                const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
                sendResponse(mgr ? Object.assign({ ok: true }, mgr.obterStatus()) : { ok: false, motivo: 'indisponivel' });
                return false;
            }
            if (acao === 'OFFSCREEN_FECHAR') {
                const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
                if (!mgr) { sendResponse({ ok: false }); return false; }
                mgr.fecharSeOcioso(chromeApi, true).then((fechou) => sendResponse({ ok: true, fechou })).catch(() => sendResponse({ ok: false }));
                return true;
            }
            if (acao === 'OFFSCREEN_AUTOMATE_EXECUTAR') {
                const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
                if (!mgr) { sendResponse({ ok: false, erro: 'Offscreen Manager indisponível.' }); return false; }
                mgr.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_EXECUTAR_AST', {
                    unidadeIrAst: msg.unidadeIrAst || null,
                    codigoFonte: msg.codigoFonte || '',
                    arquivo: msg.arquivo || 'offscreen.marca',
                    modoExecucao: msg.modoExecucao || 'modo2_hibrido',
                    estado: msg.estado || {},
                    maxGas: msg.maxGas || 0,
                    maxTempoMs: msg.maxTempoMs || 5000,
                    contextoId: msg.contextoId || 'offscreen_isolado'
                }, chromeApi).then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                return true;
            }

            if (acao === 'COPIAR_CLIPBOARD_OFFSCREEN') {
                const mgr = (typeof self !== 'undefined' && self.instanciaOffscreen) || null;
                if (!mgr) { sendResponse({ ok: false, motivo: 'offscreen_indisponivel' }); return false; }
                mgr.enviarParaModulo('clipboard', 'OFFSCREEN_COPIAR_CLIPBOARD', {
                    texto: String(msg.texto ?? ''),
                    html: String(msg.html ?? ''),
                    extras: (msg.extras && typeof msg.extras === 'object') ? msg.extras : {}
                }, chromeApi).then((r) => sendResponse(r || { ok: false })).catch((e) => sendResponse({ ok: false, erro: String(e) }));
                return true;
            }

            /* ADR-115: Ponte privilegiada MV3 para Pipe Engine (Categorias 69..86) */
            if (acao === 'PIPE_MV3_EXEC') {
                const Bridge = (typeof self !== 'undefined' && self.JusGovMarcaPipeMv3Bridge) || null;
                if (!Bridge || typeof Bridge.executarComando !== 'function') {
                    sendResponse({ ok: false, error: 'JusGovMarcaPipeMv3Bridge indisponível no Service Worker.' });
                    return false;
                }
                Bridge.executarComando(msg.command, msg.input, msg.args || [], sender, chromeApi)
                    .then((r) => sendResponse(r || { ok: false }))
                    .catch((e) => sendResponse({ ok: false, error: String((e && e.message) || e) }));
                return true;
            }

            return false;
        }
    }

    Object.freeze(LibBackground.prototype);
    return Object.freeze(LibBackground);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_background";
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
            origem: "src/cfg/lib-background.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
