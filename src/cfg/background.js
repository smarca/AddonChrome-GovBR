/* ==========================================================================
 * ARQUIVO: src/cfg/background.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/background.js
 * - Natureza: Service Worker Manifest V3 (Non-Persistent) - Ciclo de Vida e Despachante IPC
 * - Modulos Carregados via importScripts: cfg-defaults, lib-constantes, lib-block-addon,
 *   lib-verificadores, lib-geradores, lib-urls, lib-injecao, lib-config, mod-navegador,
 *   mod-manut, mod-produt.
 * - Responsabilidade Estrita (ARQ-01 / BP-06):
 *   Contem APENAS ciclo de vida do Service Worker, roteamento IPC (chrome.runtime.onMessage)
 *   e despachantes finos para listeners nativos do Chrome. Regras de negocio ficam
 *   exclusivamente nas bibliotecas (src/lib/) e modulos de dominio (src/mod-* /).
 * - Canais IPC (onMessage):
 *   * 'OBTER_JSON_ESTATICO' (serve perfis.json, interface.json, dados-forenses.json, regras-sistema.json)
 *   * 'forcarSincronizacaoNuvem'
 *   * Perfis (lib-config): 'OBTER_PERFIS', 'ALTERNAR_PERFIL', 'CRIAR_PERFIL', 'RENOMEAR_PERFIL', 'EXCLUIR_PERFIL', 'RESETAR_PERFIS'
 *   * Manutencao (mod-manut): 'EXECUTAR_AUTO_LIMPEZA_AGORA'
 *   * Produtividade (mod-produt): 'PING_ATIVIDADE_TRABALHO', 'OBTER_STATUS_TRABALHO', 'RESETAR_CONTADORES_TRABALHO', 'abrirGeminiLateral', 'abrirAssistenteIaLateral', 'ABRIR_PAINEL_F1_GEMINI'
 *   * Navegador (mod-navegador): 'TROCAR_GUIA_ANTERIOR', 'TROCAR_GUIA_PROXIMA', 'TROCAR_GUIA_ULTIMA_ATIVA', 'navegarAba', 'verificarOuAtivarAba', 'abrirNovaAba', 'baixarLink', 'registrarPaginaModificada', 'fecharGuiasDuplicadasAgora', 'ordenarGuiasAgora', 'ordenarGuiasPorCriterio', 'agruparDominioAgora', 'desagruparGuiasAgora', 'restaurarOrdemGuiasPadrao', 'descartarGuiasInativasAgora'
 *   * Injecao / Tab UX: 'garantirInjecaoSubframes', 'abrirPaginaAparenciaChrome', 'broadcastDeselecionarGeral'
 * - Regras / Secoes: Diretrizes 11/15/16, Seção 6.19 (debounce 350ms), Seção 6.47, Seção 6.64, ADR-011
 *
 * DIRETIVAS DE RECONSTRUCAO CLEAN-ROOM (COMENTARIOS PARA RECRIACAO INTEGRAL):
 * 1) IMPORTACAO TOLERANTE A FALHAS: importScripts carrega cada arquivo em try/catch individual
 *    e instancia as fachadas em self.JusGovInstancia* para permitir isolamento modular.
 * 2) ESTADO VOLATIL PROIBIDO: No MV3 o SW hiberna em ~30s. Nenhum historico critico fica
 *    apenas em RAM - configuracoes sao espelhadas em storage.session (lib-config) e historico
 *    de guias para Ctrl+Tab em storage.session (mod-navegador).
 * 3) STATIC ASSETS SEM WEB_ACCESSIBLE_RESOURCES: Os JSONs em src/cfg/ nao ficam expostos
 *    a sites externos (web_accessible_resources: []). Content Scripts requisitam via IPC
 *    'OBTER_JSON_ESTATICO' validado contra allowlist imutavel neste Service Worker.
 * ========================================================================== */

'use strict';

// =====================================================================
// SECAO 1: IMPORTACAO ISOLADA E INSTANCIACAO DAS FACHADAS
// =====================================================================
(function carregarScriptsComIsolamentoModular() {
    if (typeof importScripts !== 'function') return;
    const caminhosScripts = [
        './cfg-defaults.js',
        '../lib-constantes/lib-constantes-catalogo.js',
        '../lib-constantes/lib-constantes.js',
        '../lib/lib-base-modulo.js',
        '../lib/lib-block-addon.js',
        '../lib-verificadores/lib-verificadores-docs.js',
        '../lib-verificadores/lib-verificadores-boletos.js',
        '../lib-verificadores/lib-verificadores.js',
        '../lib/lib-geradores.js',
        '../lib/lib-urls.js',
        '../lib/lib-injecao.js',
        '../lib/lib-ui-tela.js',
        '../lib-config/lib-config-helpers.js',
        '../lib-config/lib-config-perfis.js',
        '../lib-config/lib-config-exportacao.js',
        '../lib-config/lib-config-icone.js',
        '../lib-config/lib-config.js',
        '../mod-navegador/navegador-janela-unica.js',
        '../mod-navegador/navegador-urls-normalizacao.js',
        '../mod-navegador/navegador-anti-duplicacao.js',
        '../mod-navegador/navegador-ordenacao-dominios.js',
        '../mod-navegador/navegador-ordenacao-grupos.js',
        '../mod-navegador/navegador-ordenacao.js',
        '../mod-navegador/navegador-descarte.js',
        '../mod-navegador/navegador-historico-abas.js',
        '../mod-navegador/navegador-acoes-abas.js',
        '../mod-navegador/navegador-origens-aba.js',
    '../mod-navegador/mod-navegador.js',
        '../mod-manut/mod-manut.js',
        '../mod-produt/produt-bem-estar-cards.js',
        '../mod-produt/lib-produt-bem-estar.js',
        '../mod-produt/produt-resumo-ui.js',
        '../mod-produt/produt-sync-nuvem.js',
        '../mod-produt/produt-barra-backdrop.js',
        '../mod-produt/produt-barra-injecao.js',
        '../mod-produt/produt-estatisticas-inteligente.js',
        '../mod-produt/produt-planos-inteligente.js',
        '../mod-produt/produt-estado-trabalho.js',
        '../mod-produt/produt-motor-descanso.js',
        '../mod-produt/produt-motor-flexivel.js',
        '../mod-produt/produt-motor-ciclos.js',
        '../mod-produt/produt-barra-geometria.js',
        '../mod-produt/mod-produt.js',
        '../mod-produt/produt-ipc.js',
        '../mod-automate/automate-contextos.js',
        '../mod-automate/automate-barra-pje.js',
        '../mod-automate/mod-automate.js',
        './lib-background.js'
    ];
    for (let i = 0; i < caminhosScripts.length; i++) {
        try { importScripts(caminhosScripts[i]); } catch (_) { }
    }
})();

function instanciarModulo(nomeClasse, args, nomeGlobal) {
    try {
        if (typeof self !== 'undefined' && typeof self[nomeClasse] === 'function') {
            const inst = args !== undefined ? new self[nomeClasse](args) : new self[nomeClasse]();
            if (nomeGlobal) self[nomeGlobal] = inst;
            return inst;
        }
    } catch (_) { }
    return null;
}

const instanciaVerificadores = instanciarModulo('JusGovVerificadores', undefined, 'JusGovInstanciaVerificadores');
const instanciaGeradores = instanciarModulo('JusGovGeradores', undefined, 'JusGovInstanciaGeradores');
const instanciaUrls = instanciarModulo('JusGovUrls', undefined, 'JusGovInstanciaUrls');
const instanciaInjecao = instanciarModulo('JusGovInjecaoScripts', { urls: instanciaUrls }, 'JusGovInstanciaInjecao');
const instanciaUiTela = instanciarModulo('JusGovLibUiTela', undefined, 'JusGovInstanciaUiTela');
const instanciaModuloNavegador = instanciarModulo('JusGovModuloNavegador', undefined, 'JusGovInstanciaNavegador');

const obterConfiguracoesGerais = async () => (
    instanciaConfig ? instanciaConfig.obterConfiguracoesGerais(chrome) : {}
);

const instanciaModuloManutencao = instanciarModulo(
    'JusGovModuloManutencao',
    { obterConfiguracoes: () => obterConfiguracoesGerais() },
    'JusGovInstanciaManutencao'
);
const instanciaModuloProdutividade = instanciarModulo(
    'JusGovModuloProdutividade',
    { obterConfiguracoes: () => obterConfiguracoesGerais() },
    'JusGovInstanciaProdutividade'
);
const instanciaModuloAutomate = instanciarModulo(
    'JusGovModuloAutomate',
    { ativo: false },
    'JusGovInstanciaAutomate'
);
const instanciaConfig = instanciarModulo(
    'JusGovConfiguracoes',
    { urls: instanciaUrls, injecao: instanciaInjecao, navegador: instanciaModuloNavegador },
    'JusGovInstanciaConfig'
);

const sincronizarEstado = async () => {
    const cfg = instanciaConfig
        ? await instanciaConfig.sincronizarEstado(chrome, {
            urls: instanciaUrls,
            injecao: instanciaInjecao,
            navegador: instanciaModuloNavegador
        })
        : null;
    if (instanciaModuloProdutividade && cfg) {
        if (!cfg.pomodoroAtivo) {
            instanciaModuloProdutividade.fecharModalProdutividadeEmTodasJanelas().catch(() => { });
        }
        instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas').catch(() => { });
    }
    return cfg;
};

const garantirConfigModuloNavegador = async () => {
    if (!instanciaModuloNavegador) return {};
    if (instanciaModuloNavegador.configuracoes && Object.keys(instanciaModuloNavegador.configuracoes).length > 0) {
        return instanciaModuloNavegador.configuracoes;
    }
    let cfg = await obterConfiguracoesGerais();
    if (!cfg || Object.keys(cfg).length === 0) {
        cfg = await sincronizarEstado();
    }
    if (cfg && typeof cfg === 'object' && Object.keys(cfg).length > 0) {
        instanciaModuloNavegador.atualizarConfiguracoes(cfg);
    }
    return cfg || {};
};

// =====================================================================
// SECAO 2: INSTANCIACAO DOS ROTEADORES MODULARES (PRODUT-IPC E LIB-BACKGROUND)
// =====================================================================
const instanciaProdutIpc = instanciarModulo(
    'JusGovProdutIpcRouter',
    {
        produtividade: instanciaModuloProdutividade,
        obterConfiguracoesGerais,
        configMgr: instanciaConfig,
        navegador: instanciaModuloNavegador
    },
    'JusGovInstanciaProdutIpc'
);

const instanciaLibBackground = instanciarModulo(
    'JusGovLibBackground',
    {
        urls: instanciaUrls,
        injecao: instanciaInjecao,
        navegador: instanciaModuloNavegador,
        config: instanciaConfig,
        manutencao: instanciaModuloManutencao,
        produtividade: instanciaModuloProdutividade,
        automate: instanciaModuloAutomate,
        uiTela: instanciaUiTela,
        obterConfiguracoesGerais,
        sincronizarEstado
    },
    'JusGovInstanciaLibBackground'
);

const ALARMES_SW = (self.JusGovLibBackground && self.JusGovLibBackground.ALARMES) || {
    DESCARTE_RAM: 'jusgov-descarte-ram',
    SYNC_NUVEM: 'jusgov-sync-nuvem-debounced',
    AUTO_LIMPEZA_5M: 'JUSGOV_AUTO_LIMPEZA_5M',
    TRABALHO_TICK: 'JUSGOV_TICK_TRABALHO',
    SYNC_STATS_30M: 'JUSGOV_SYNC_STATS_30M'
};
const NOME_ALARME_DESCARTE_RAM = ALARMES_SW.DESCARTE_RAM;
const NOME_ALARME_SYNC_NUVEM = ALARMES_SW.SYNC_NUVEM;
const NOME_ALARME_AUTO_LIMPEZA_5M = ALARMES_SW.AUTO_LIMPEZA_5M;
const NOME_ALARME_TRABALHO_TICK = ALARMES_SW.TRABALHO_TICK;
const NOME_ALARME_SYNC_STATS_30M = ALARMES_SW.SYNC_STATS_30M;

const garantirAlarmePeriodico = (nome, period) => instanciaLibBackground && instanciaLibBackground.garantirAlarmePeriodico(nome, period, chrome);
const sincronizarAoSairNavegador = () => instanciaLibBackground ? instanciaLibBackground.sincronizarAoSairNavegador(chrome) : Promise.resolve();
const executarRecargaLimpaExtensao = (motivo) => instanciaLibBackground ? instanciaLibBackground.executarRecargaLimpaExtensao(motivo, chrome) : Promise.resolve();
const verificarBootFrioOuMudancaVersaoSw = () => instanciaLibBackground ? instanciaLibBackground.verificarBootFrioOuMudancaVersaoSw(sincronizarEstado, chrome) : Promise.resolve();
const registrarErroSw = (origem, erro) => {
    if (instanciaLibBackground && typeof instanciaLibBackground.registrarErroSw === 'function') {
        instanciaLibBackground.registrarErroSw(origem, erro);
    }
};

chrome.runtime.onInstalled.addListener(async (detalhes) => {
    try {
        if (chrome.storage && chrome.storage.local) {
            await chrome.storage.local.set({ jusgovSessaoEntradaTs: Date.now() });
        }
    } catch (_) { }
    if (instanciaModuloProdutividade && typeof instanciaModuloProdutividade.recuperarResumoProdutividadeNuvemAoAbrir === 'function') {
        try { await instanciaModuloProdutividade.recuperarResumoProdutividadeNuvemAoAbrir(chrome); } catch (_) { }
    }
    await executarRecargaLimpaExtensao(`onInstalled:${(detalhes && detalhes.reason) || 'reload'}`);
    await sincronizarEstado();
    if (instanciaModuloNavegador) {
        try { await instanciaModuloNavegador.inicializarSessaoAbas(chrome); } catch (_) { }
    }
    if (instanciaModuloManutencao) {
        try { await instanciaModuloManutencao.inicializarRastreamentoCookies(); } catch (_) { }
    }
    if (instanciaConfig) {
        await instanciaConfig.sincronizarMenusContexto(chrome, false);
        atualizarMenuContextoAbaAtiva().catch(() => { });
    }
    try {
        if (detalhes && detalhes.reason === 'install' && chrome.tabs && typeof chrome.tabs.create === 'function') {
            const locOnb = (chrome.storage && chrome.storage.local)
                ? await chrome.storage.local.get(['jusgovOnboardingConcluido']).catch(() => ({}))
                : {};
            if (!locOnb || !locOnb.jusgovOnboardingConcluido) {
                chrome.tabs.create({
                    url: chrome.runtime.getURL('src/cfg/onboarding.html'),
                    active: true
                }).catch(() => { });
            }
        }
    } catch (_) { }
});

chrome.runtime.onStartup.addListener(async () => {
    try {
        if (chrome.storage && chrome.storage.local) {
            await chrome.storage.local.set({ jusgovSessaoEntradaTs: Date.now() });
        }
    } catch (_) { }
    if (instanciaModuloProdutividade && typeof instanciaModuloProdutividade.recuperarResumoProdutividadeNuvemAoAbrir === 'function') {
        try { await instanciaModuloProdutividade.recuperarResumoProdutividadeNuvemAoAbrir(chrome); } catch (_) { }
    }
    await executarRecargaLimpaExtensao('onStartup');
    await sincronizarEstado();
    if (instanciaModuloNavegador) {
        try { await instanciaModuloNavegador.inicializarSessaoAbas(chrome); } catch (_) { }
    }
    try {
        if (instanciaModuloProdutividade) await instanciaModuloProdutividade.registrarAtividadeTrabalho();
        if (instanciaModuloManutencao) await instanciaModuloManutencao.inicializarRastreamentoCookies();
        if (typeof chrome !== 'undefined' && chrome.alarms) {
            try { await chrome.alarms.clear('JUSGOV_AUTO_LIMPEZA_1M'); } catch (_) { }
            try { await chrome.alarms.clear('JUSGOV_AUTO_LIMPEZA_15M'); } catch (_) { }
            chrome.alarms.create(NOME_ALARME_AUTO_LIMPEZA_5M, { delayInMinutes: 5 });
        }
    } catch (_) { }
});

if (chrome.runtime && chrome.runtime.onSuspend) {
    chrome.runtime.onSuspend.addListener(() => {
        sincronizarAoSairNavegador().catch(() => { });
    });
}

if (typeof chrome !== 'undefined' && chrome.commands && chrome.commands.onCommand) {
    chrome.commands.onCommand.addListener((command) => {
        if (command === 'switch-to-last-tab' && instanciaModuloNavegador) {
            instanciaModuloNavegador.alternarParaUltimaAbaAtiva(null, chrome).catch(() => { });
        }
    });
}


if (chrome.contextMenus) {
    chrome.contextMenus.onClicked.addListener(async (info, tab) => {
        const menuId = String(info && info.menuItemId || '');
        if (menuId === 'configurar-extensao') {
            chrome.tabs.create({ url: chrome.runtime.getURL('src/cfg/options.html'), active: true });
            return;
        }
        if (menuId === 'abrir-repositorio-extensao' || menuId === 'abrir-painel-extensao') {
            chrome.tabs.create({ url: 'https://github.com/smarca/AddonChrome-GovBR', active: true });
            return;
        }
        if (menuId === 'jusgov-automate-abrir' || menuId === 'jusgov-automate-pagina-simples' || menuId === 'jusgov-automate-pai' || menuId === 'automate-ctx-studio') {
            let alvoTabStudio = tab;
            if ((!alvoTabStudio || !alvoTabStudio.url) && chrome.tabs && chrome.tabs.query) {
                const ativas = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
                alvoTabStudio = ativas && ativas[0];
            }
            const urlAba = (alvoTabStudio && typeof alvoTabStudio.url === 'string' && /^https?:\/\//i.test(alvoTabStudio.url))
                ? ('?url=' + encodeURIComponent(alvoTabStudio.url))
                : '';
            const urlStudio = chrome.runtime.getURL('src/mod-automate/automate-studio.html' + urlAba);
            chrome.tabs.create({ url: urlStudio, active: true });
            return;
        }
        if (!menuId.startsWith('automate-ctx-')) return;
        let alvoTab = tab;
        if ((!alvoTab || !alvoTab.id) && chrome.tabs && chrome.tabs.query) {
            const ativas = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
            alvoTab = ativas && ativas[0];
        }
        if (menuId === 'automate-ctx-parar-global') {
            await encerrarSessoesAutomate({ escopo: 'todas' });
            return;
        }
        if (!alvoTab || !alvoTab.id) return;
        const tabId = alvoTab.id;
        if (menuId === 'automate-ctx-console') {
            chrome.tabs.sendMessage(tabId, { acao: 'AUTOMATE_ABRIR_CONSOLE' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            return;
        }
        if (menuId === 'automate-ctx-pausar') {
            await pausarOuRetomarSessoesAutomate({ tabMestreId: tabId });
            return;
        }
        if (menuId === 'automate-ctx-parar-guia') {
            await encerrarSessoesAutomate({ tabMestreId: tabId });
            return;
        }
        if (menuId === 'automate-ctx-iniciar-guia' || menuId === 'automate-ctx-iniciar-global') {
            const escopoForcado = menuId === 'automate-ctx-iniciar-global' ? 'global_browser' : 'guia_mestre';
            await chrome.storage.sync.set({ automatePjeAtivo: true }).catch(() => { });
            if (instanciaInjecao && typeof instanciaInjecao.agendarInjecaoSeguraNaAba === 'function') {
                instanciaInjecao.agendarInjecaoSeguraNaAba(tabId, null, chrome);
            }
            setTimeout(() => {
                chrome.tabs.sendMessage(tabId, {
                    acao: 'AUTOMATE_PLAY_CONTEXTO',
                    contextoId: '',
                    escopoExecucao: escopoForcado,
                    origemDisparo: 'context_menu'
                }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }, 180);
        }
    });
}

chrome.storage.onChanged.addListener(async (changes, namespace) => {
    if (namespace === 'sync') {
        if (!instanciaConfig || instanciaConfig.houveMudancaDeConfiguracao(changes)) {
            await sincronizarEstado();
        }
        if ((changes.automatePjeAtivo && changes.automatePjeAtivo.newValue === false) || (changes.ativo && changes.ativo.newValue === false)) {
            encerrarSessoesAutomate({ escopo: 'todas' }).catch(() => { });
        }
        if (instanciaModuloProdutividade && (
            changes.tempoTrabalhoCorridoAtivo || changes.tempoTrabalhoCorridoHoras ||
            changes.tempoTrabalhoAtivoAtivo || changes.tempoTrabalhoAtivoHoras ||
            changes.pomodoroAtivo || changes.pomodoroProporcao || changes.pomodoroFocoMinutos ||
            changes.pomodoroCiclos || changes.pomodoroPausasAutomaticas || changes.pomodoroModoAviso ||
            changes.pomodoroEstiloMinipopup || changes.pomodoroBeepConclusaoAtivo || changes.pomodoroBeepIntensidade
        )) {
            (async () => {
                if (changes.pomodoroEstiloMinipopup) {
                    const estNovo = changes.pomodoroEstiloMinipopup.newValue;
                    const ehMicro = (estNovo === 'micro');
                    const nivel = (estNovo === 'normal') ? 1 : ((estNovo === 'expandido') ? 2 : 0);
                    await instanciaModuloProdutividade.atualizarEstadoGlobalBarraPomodoro({
                        minimizadoMicro: ehMicro,
                        ...(ehMicro ? {} : { minimizadoDescansoAdiadoTs: 0 }),
                        nivelDetalhe: nivel
                    });
                }
                const cfg = await obterConfiguracoesGerais();
                if (!cfg || !cfg.pomodoroAtivo) {
                    await instanciaModuloProdutividade.fecharModalProdutividadeEmTodasJanelas();
                }
                await instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas');
            })().catch(() => { });
        }
    } else if (namespace === 'local') {
        if (changes.perfilAtivoId || changes.jusgovConfigSyncPendente) {
            obterConfiguracoesGerais().then(async (cfg) => {
                if (!cfg || !cfg.automatePjeAtivo || cfg.ativo === false) {
                    await encerrarSessoesAutomate({ escopo: 'todas' }).catch(() => { });
                }
                if (instanciaModuloProdutividade) {
                    if (!cfg || !cfg.pomodoroAtivo) {
                        await instanciaModuloProdutividade.fecharModalProdutividadeEmTodasJanelas();
                    }
                    await instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas');
                }
            }).catch(() => { });
        }
    }
});

// =====================================================================
// SECAO 5: ROTEADOR DE MENSAGENS IPC (DESPACHANTE FINO PARA MODULOS)
// =====================================================================
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg.acao !== 'string') return false;
    if (msg.acao === 'AUTOMATE_OBTER_ARVORE_GUIAS') {
        garantirHidratacaoGenealogiaESessoes().then(async () => {
            const raizId = msg.tabId || (sender && sender.tab && sender.tab.id) || null;
            const descBase = raizId ? obterDescendentesRecursivosGuia(raizId) : [];
            const todasAbas = (chrome.tabs && chrome.tabs.query) ? await chrome.tabs.query({}).catch(() => []) : [];
            const mapaT = new Map(todasAbas.map((a) => [a.id, a]));
            const descendentes = descBase.filter((d) => mapaT.has(d.tabId)).map((d) => {
                const ab = mapaT.get(d.tabId);
                return Object.assign({}, d, { titulo: String((ab && ab.title) || '').slice(0, 48), url: String((ab && ab.url) || '') });
            });
            sendResponse({ ok: true, raizId, ancestrais: raizId ? obterAncestralidadeGuia(raizId) : [], descendentes });
        });
        return true;
    }
    if (msg.acao === 'AUTOMATE_CONSULTAR_AUTORIZACAO_GUIA') {
        garantirHidratacaoGenealogiaESessoes().then(() => {
            const tId = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
            const res = resolverAutorizacaoSessaoGuia(tId, msg.contextoId, msg.escopoExecucao, msg.modoPartida);
            const descendentes = res.tabMestreId ? obterDescendentesRecursivosGuia(res.tabMestreId) : [];
            sendResponse(Object.assign({ ok: true, tabId: tId, filhasCount: descendentes.length }, res));
        });
        return true;
    }
    if (msg.acao === 'AUTOMATE_ATIVAR_SESSAO') {
        garantirHidratacaoGenealogiaESessoes().then(async () => {
            const tId = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
            const ctxId = String(msg.contextoId || 'padrao').trim();
            const escopo = msg.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
            const chave = escopo === 'global_browser' ? ('global::' + ctxId) : ('guia::' + ctxId + '::' + tId);
            const ses = {
                chave,
                contextoId: ctxId,
                escopoExecucao: escopo,
                modoPartida: msg.modoPartida || 'manual_guia',
                tabMestreId: escopo === 'global_browser' ? 0 : tId,
                tabOrigemId: tId,
                ativo: true,
                estado: 'executando',
                modo: msg.modo || 'Silente',
                inicioTs: Date.now()
            };
            sessoesAutomateAtivas.set(chave, ses);
            persistirSessoesAutomate();
            sendResponse({ ok: true, sessao: ses });
        });
        return true;
    }
    if (msg.acao === 'JUSGOV_FOCAR_ABA_ORIGEM') {
        const tId = Number(msg.tabId || 0);
        const wId = Number(msg.windowId || 0);
        if (wId && chrome.windows && chrome.windows.update) chrome.windows.update(wId, { focused: true }).catch(() => { });
        if (tId && chrome.tabs && chrome.tabs.update) chrome.tabs.update(tId, { active: true }).catch(() => { });
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'JUSGOV_LISTAR_GUIAS_SELETOR') {
        chrome.tabs.query({}).then((abas) => {
            const lista = (abas || [])
                .filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')))
                .map((a) => ({ id: a.id, windowId: a.windowId, title: a.title || '(sem título)', url: a.url || '', active: Boolean(a.active) }));
            sendResponse({ ok: true, guias: lista });
        }).catch(() => sendResponse({ ok: false, guias: [] }));
        return true;
    }
    if (msg.acao === 'JUSGOV_TROCAR_GUIA_SELETOR') {
        const tId = Number(msg.tabId || 0);
        const wId = Number(msg.windowId || 0);
        if (wId && chrome.windows && chrome.windows.update) chrome.windows.update(wId, { focused: true }).catch(() => { });
        if (tId && chrome.tabs && chrome.tabs.update) {
            chrome.tabs.update(tId, { active: true }).then(() => {
                if (msg.iniciarCapturaPayload) {
                    setTimeout(() => {
                        try { chrome.tabs.sendMessage(tId, msg.iniciarCapturaPayload, () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
                    }, 180);
                }
                sendResponse({ ok: true });
            }).catch(() => sendResponse({ ok: false }));
            return true;
        }
        sendResponse({ ok: false });
        return false;
    }
    if (msg.acao === 'AUTOMATE_ENCERRAR_SESSAO') {
        encerrarSessoesAutomate({
            contextoId: msg.contextoId || '',
            tabMestreId: msg.tabId || (sender && sender.tab && sender.tab.id) || 0,
            escopo: msg.escopo || ''
        }).then((r) => sendResponse(r));
        return true;
    }
    if (msg.acao === 'AUTOMATE_PAUSAR_SESSAO') {
        pausarOuRetomarSessoesAutomate({
            contextoId: msg.contextoId || '',
            tabMestreId: msg.tabId || (sender && sender.tab && sender.tab.id) || 0,
            escopo: msg.escopo || '',
            pausado: (typeof msg.pausado === 'boolean') ? msg.pausado : undefined
        }).then((r) => sendResponse(r));
        return true;
    }
    if (msg.acao === 'AUTOMATE_ABRIR_STUDIO') {
        (async () => {
            try {
                const sufixo = msg.contextoId ? ('?contexto=' + encodeURIComponent(String(msg.contextoId))) : '';
                const urlStudio = chrome.runtime.getURL('src/mod-automate/automate-studio.html' + sufixo);
                const urlBase = chrome.runtime.getURL('src/mod-automate/automate-studio.html');
                const abas = await chrome.tabs.query({});
                const existente = abas.find((a) => a && a.url && String(a.url).startsWith(urlBase));
                if (existente && existente.id) {
                    if (sufixo && existente.url !== urlStudio) {
                        await chrome.tabs.update(existente.id, { url: urlStudio, active: true });
                    } else {
                        await chrome.tabs.update(existente.id, { active: true });
                    }
                    if (existente.windowId && chrome.windows) await chrome.windows.update(existente.windowId, { focused: true }).catch(() => { });
                    return { sucesso: true, tabId: existente.id };
                }
                const nova = await chrome.tabs.create({ url: urlStudio, active: true });
                return { sucesso: true, tabId: nova && nova.id };
            } catch (e) {
                return { sucesso: false, erro: String(e) };
            }
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ sucesso: false, erro: String(e) }));
        return true;
    }
    if (msg.acao.startsWith('FULLSCREEN_')) {
        (async () => {
            try {
                const winId = (sender && sender.tab && sender.tab.windowId) || undefined;
                if (msg.acao === 'FULLSCREEN_LISTAR_ABAS') {
                    const abas = await chrome.tabs.query(winId ? { windowId: winId } : { currentWindow: true });
                    const grupos = (chrome.tabGroups && chrome.tabGroups.query)
                        ? await chrome.tabGroups.query(winId ? { windowId: winId } : {}).catch(() => [])
                        : [];
                    return { sucesso: true, abas, grupos };
                }
                if (msg.acao === 'FULLSCREEN_ATIVAR_ABA' && msg.tabId) {
                    await chrome.tabs.update(Number(msg.tabId), { active: true });
                    return { sucesso: true };
                }
                if (msg.acao === 'FULLSCREEN_FECHAR_ABA' && msg.tabId) {
                    await chrome.tabs.remove(Number(msg.tabId));
                    return { sucesso: true };
                }
                if (msg.acao === 'FULLSCREEN_FIXAR_ABA' && msg.tabId) {
                    await chrome.tabs.update(Number(msg.tabId), { pinned: Boolean(msg.pinned) });
                    return { sucesso: true };
                }
                if (msg.acao === 'FULLSCREEN_NOVA_ABA') {
                    const urlNova = msg.modo === 'home' ? 'chrome://newtab/' : 'about:blank';
                    await chrome.tabs.create({ windowId: winId, url: urlNova, active: true });
                    return { sucesso: true };
                }
                if (msg.acao === 'FULLSCREEN_ALTERNAR_GRUPO' && msg.groupId && chrome.tabGroups) {
                    await chrome.tabGroups.update(Number(msg.groupId), { collapsed: Boolean(msg.collapsed) });
                    return { sucesso: true };
                }
                if (msg.acao === 'FULLSCREEN_NAVEGAR_URL' && msg.url) {
                    const tabAlvo = (sender && sender.tab && sender.tab.id) || null;
                    if (tabAlvo) await chrome.tabs.update(tabAlvo, { url: String(msg.url) });
                    return { sucesso: true };
                }
                return { sucesso: false };
            } catch (e) {
                return { sucesso: false, erro: String(e) };
            }
        })().then((r) => sendResponse(r));
        return true;
    }
    if (instanciaProdutIpc && instanciaProdutIpc.tratarMensagem(msg, sender, sendResponse, chrome)) {
        return true;
    }
    if (instanciaLibBackground && instanciaLibBackground.tratarMensagemGeral(msg, sender, sendResponse, chrome)) {
        return true;
    }
    return false;
});

// =====================================================================
// SECAO 6: DESPACHANTES NATIVOS (WINDOWS, TABS, WEBNAVIGATION, COOKIES, ALARMS)
// =====================================================================
if (chrome.windows && chrome.windows.onCreated) {
    chrome.windows.onCreated.addListener(async (janela) => {
        try {
            await garantirConfigModuloNavegador();
            if (instanciaModuloNavegador) await instanciaModuloNavegador.tratarNovaJanela(janela, chrome);
            if (janela && janela.id && chrome.storage && chrome.storage.local) {
                const stFs = await chrome.storage.local.get(['fsIniciarTelaCheia']).catch(() => ({}));
                if (stFs && stFs.fsIniciarTelaCheia === true && chrome.windows && chrome.windows.update) {
                    chrome.windows.update(janela.id, { state: 'fullscreen' }).catch(() => { });
                }
            }
        } catch (_) { }
    });
}

if (chrome.windows && chrome.windows.onRemoved) {
    chrome.windows.onRemoved.addListener(async () => {
        try {
            if (!chrome.windows || typeof chrome.windows.getAll !== 'function') return;
            const janelas = await chrome.windows.getAll({});
            if (Array.isArray(janelas) && janelas.length === 0) {
                await sincronizarAoSairNavegador();
                if (instanciaModuloManutencao) {
                    await instanciaModuloManutencao.executarAutoLimpezaCacheECookies(false, false, obterConfiguracoesGerais);
                }
            }
        } catch (_) { }
    });
}

if (chrome.windows && chrome.windows.onFocusChanged) {
    chrome.windows.onFocusChanged.addListener((winId) => {
        if (winId !== chrome.windows.WINDOW_ID_NONE && instanciaModuloProdutividade) {
            Promise.all([
                instanciaModuloProdutividade.registrarAtividadeTrabalho(Date.now(), 'movimento'),
                obterConfiguracoesGerais()
            ]).then(([, cfg]) => {
                return instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg);
            }).catch(() => { });
        }
    });
}

const ultimaGuiaAtivaPorJanela = new Map();
if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((activeInfo) => {
        if (!activeInfo || !activeInfo.tabId || !activeInfo.windowId) return;
        chrome.tabs.get(activeInfo.tabId).then((t) => {
            if (t && t.id) {
                ultimaGuiaAtivaPorJanela.set(activeInfo.windowId, {
                    tabId: t.id,
                    groupId: (typeof t.groupId === 'number') ? t.groupId : -1
                });
            }
        }).catch(() => { });
    });
}

if (chrome.tabGroups && chrome.tabGroups.onUpdated) {
    chrome.tabGroups.onUpdated.addListener((group) => {
        if (group && group.collapsed === true) {
            obterConfiguracoesGerais().then(async (cfg) => {
                if (cfg && cfg.agruparGuiasAutomatico === true) {
                    const abasAtivasNoGrupo = await chrome.tabs.query({ groupId: group.id, active: true }).catch(() => []);
                    const ult = ultimaGuiaAtivaPorJanela.get(group.windowId);
                    const estavaAtivoNoGrupo = (Array.isArray(abasAtivasNoGrupo) && abasAtivasNoGrupo.length > 0) ||
                        Boolean(ult && ult.groupId === group.id);
                    if (estavaAtivoNoGrupo) {
                        await chrome.tabGroups.update(group.id, { collapsed: false }).catch(() => { });
                        if (ult && ult.groupId === group.id && ult.tabId) {
                            await chrome.tabs.update(ult.tabId, { active: true }).catch(() => { });
                        }
                    }
                }
            }).catch(() => { });
        }
    });
}

// FEAT-133 + Orquestrador Global vs Guia Mestre (Browser Mestre ou Guia Mestre + Somente Filhas)
const mapaGenealogiaGuias = new Map();
const sessoesAutomateAtivas = new Map();
let _promessaHidratacaoSessoes = null;

async function garantirHidratacaoGenealogiaESessoes() {
    if (!_promessaHidratacaoSessoes) {
        _promessaHidratacaoSessoes = (async () => {
            try {
                if (chrome.storage && chrome.storage.session) {
                    const st = await chrome.storage.session.get(['jusgovSessoesAutomateAtivas', 'jusgovMapaGenealogiaGuias']).catch(() => ({}));
                    if (st && Array.isArray(st.jusgovMapaGenealogiaGuias)) {
                        st.jusgovMapaGenealogiaGuias.forEach(([k, v]) => {
                            const idNum = Number(k);
                            if (Number.isFinite(idNum) && !mapaGenealogiaGuias.has(idNum)) mapaGenealogiaGuias.set(idNum, v);
                        });
                    }
                    if (st && Array.isArray(st.jusgovSessoesAutomateAtivas)) {
                        st.jusgovSessoesAutomateAtivas.forEach(([k, v]) => { if (v) sessoesAutomateAtivas.set(k, v); });
                    }
                }
                if (chrome.tabs && chrome.tabs.query) {
                    const todas = await chrome.tabs.query({});
                    todas.forEach((t) => {
                        if (t && t.id && !mapaGenealogiaGuias.has(t.id)) {
                            mapaGenealogiaGuias.set(t.id, { paiId: t.openerTabId || null, windowId: t.windowId || null, criadaEm: Date.now() });
                        }
                    });
                }
            } catch (_) { }
        })();
    }
    return _promessaHidratacaoSessoes;
}

function persistirSessoesAutomate() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
        chrome.storage.session.set({
            jusgovSessoesAutomateAtivas: Array.from(sessoesAutomateAtivas.entries()),
            jusgovMapaGenealogiaGuias: Array.from(mapaGenealogiaGuias.entries())
        }).catch(() => { });
    }
}

function obterAncestralidadeGuia(tabId) {
    const id = Number(tabId);
    if (!Number.isFinite(id)) return [];
    const ancestrais = [];
    const vis = new Set([id]);
    let cur = mapaGenealogiaGuias.get(id);
    while (cur && cur.paiId && !vis.has(cur.paiId)) {
        vis.add(cur.paiId);
        ancestrais.push(cur.paiId);
        cur = mapaGenealogiaGuias.get(cur.paiId);
    }
    return ancestrais;
}

function resolverAutorizacaoSessaoGuia(tabId, contextoId, escopoCfg = 'global_browser', modoPartidaCfg = 'manual_guia') {
    const tId = Number(tabId);
    const ctxId = String(contextoId || '').trim();
    const escopo = escopoCfg === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
    const partida = modoPartidaCfg === 'auto_url' ? 'auto_url' : 'manual_guia';

    const sesGlobal = sessoesAutomateAtivas.get('global::' + ctxId);
    if (sesGlobal && sesGlobal.ativo !== false) {
        return { autorizada: true, papel: 'global_browser', escopoEfetivo: 'global_browser', modoPartida: partida, tabMestreId: sesGlobal.tabOrigemId || 0, profundidade: 0, sessao: sesGlobal };
    }
    if (escopo === 'global_browser' && partida === 'auto_url') {
        return { autorizada: true, papel: 'global_auto', escopoEfetivo: 'global_browser', modoPartida: 'auto_url', tabMestreId: 0, profundidade: 0, sessao: null };
    }

    const sesPropria = sessoesAutomateAtivas.get('guia::' + ctxId + '::' + tId);
    if (sesPropria && sesPropria.ativo !== false) {
        return { autorizada: true, papel: 'mestre', escopoEfetivo: 'guia_mestre', modoPartida: partida, tabMestreId: tId, profundidade: 0, sessao: sesPropria };
    }

    const ancestrais = obterAncestralidadeGuia(tId);
    for (let i = 0; i < ancestrais.length; i++) {
        const idAnc = ancestrais[i];
        const sesAnc = sessoesAutomateAtivas.get('guia::' + ctxId + '::' + idAnc);
        if (sesAnc && sesAnc.ativo !== false) {
            return { autorizada: true, papel: 'filha', escopoEfetivo: 'guia_mestre', modoPartida: partida, tabMestreId: idAnc, profundidade: i + 1, sessao: sesAnc };
        }
    }

    if (escopo === 'guia_mestre' && partida === 'auto_url' && tId > 0) {
        const novaSes = { chave: 'guia::' + ctxId + '::' + tId, contextoId: ctxId, escopoExecucao: 'guia_mestre', modoPartida: 'auto_url', tabMestreId: tId, tabOrigemId: tId, ativo: true, estado: 'executando', inicioTs: Date.now() };
        sessoesAutomateAtivas.set(novaSes.chave, novaSes);
        persistirSessoesAutomate();
        return { autorizada: true, papel: 'mestre', escopoEfetivo: 'guia_mestre', modoPartida: 'auto_url', tabMestreId: tId, profundidade: 0, sessao: novaSes };
    }

    return { autorizada: false, papel: 'inativa_manual', escopoEfetivo: escopo, modoPartida: partida, tabMestreId: 0, profundidade: 0, sessao: null };
}

async function encerrarSessoesAutomate(filtro = {}) {
    await garantirHidratacaoGenealogiaESessoes();
    const abasNotificar = new Set();
    let notificarTodasAbas = (filtro.escopo === 'todas');
    Array.from(sessoesAutomateAtivas.entries()).forEach(([ch, ses]) => {
        if (!ses) return;
        const casaCtx = !filtro.contextoId || ses.contextoId === filtro.contextoId;
        const casaEscopo = filtro.escopo === 'todas' || (filtro.escopo === 'global_browser' && ses.escopoExecucao === 'global_browser') || (!filtro.escopo);
        const casaTab = !filtro.tabMestreId || ses.escopoExecucao === 'global_browser' || Number(ses.tabMestreId) === 0 || Number(ses.tabMestreId) === Number(filtro.tabMestreId) || obterAncestralidadeGuia(filtro.tabMestreId).includes(Number(ses.tabMestreId));
        if (casaCtx && casaEscopo && casaTab) {
            sessoesAutomateAtivas.delete(ch);
            if (ses.escopoExecucao === 'global_browser') notificarTodasAbas = true;
            if (ses.tabOrigemId) abasNotificar.add(ses.tabOrigemId);
            if (ses.tabMestreId) {
                abasNotificar.add(ses.tabMestreId);
                obterDescendentesRecursivosGuia(ses.tabMestreId).forEach((d) => abasNotificar.add(d.tabId));
            }
        }
    });
    if (filtro.tabMestreId) {
        abasNotificar.add(Number(filtro.tabMestreId));
        obterDescendentesRecursivosGuia(filtro.tabMestreId).forEach((d) => abasNotificar.add(d.tabId));
    } else {
        notificarTodasAbas = true;
    }
    if (abasNotificar.size === 0) notificarTodasAbas = true;
    persistirSessoesAutomate();
    try {
        const instAutoSw = (typeof instanciaModuloAutomate !== 'undefined') ? instanciaModuloAutomate : null;
        if (instAutoSw && instAutoSw._tarefasGlobaisAtivas instanceof Map) {
            Array.from(instAutoSw._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => {
                if (!t) {
                    instAutoSw._tarefasGlobaisAtivas.delete(k);
                    return;
                }
                const casaCtxT = !filtro.contextoId || t.contextoId === filtro.contextoId;
                const casaTabT = notificarTodasAbas || !filtro.tabMestreId || t.escopoExecucao === 'global_browser' || Number(t.tabOrigemId) === Number(filtro.tabMestreId);
                if (casaCtxT && casaTabT) {
                    instAutoSw._tarefasGlobaisAtivas.delete(k);
                    if (t.escopoExecucao === 'global_browser') notificarTodasAbas = true;
                    if (t.tabOrigemId) abasNotificar.add(t.tabOrigemId);
                }
            });
            if (typeof instAutoSw._persistirTarefasGlobaisSessao === 'function') {
                instAutoSw._persistirTarefasGlobaisSessao();
            }
        }
    } catch (_) { }
    if (notificarTodasAbas && chrome.tabs && chrome.tabs.query) {
        const todas = await chrome.tabs.query({}).catch(() => []);
        todas.forEach((a) => { if (a && a.id) abasNotificar.add(a.id); });
    }
    abasNotificar.forEach((idAba) => {
        chrome.tabs.sendMessage(idAba, { acao: 'AUTOMATE_PARAR_CONTEXTO', contextoId: filtro.contextoId || '', origemBackground: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
    });
    return { ok: true, notificadas: abasNotificar.size };
}

async function pausarOuRetomarSessoesAutomate(filtro = {}) {
    await garantirHidratacaoGenealogiaESessoes();
    const abasNotificar = new Set();
    let notificarTodasAbas = (filtro.escopo === 'todas');
    const sessoesAlvo = [];
    Array.from(sessoesAutomateAtivas.entries()).forEach(([ch, ses]) => {
        if (!ses || ses.ativo === false) return;
        const casaCtx = !filtro.contextoId || ses.contextoId === filtro.contextoId;
        const casaEscopo = filtro.escopo === 'todas' || (filtro.escopo === 'global_browser' && ses.escopoExecucao === 'global_browser') || (!filtro.escopo);
        const casaTab = !filtro.tabMestreId || ses.escopoExecucao === 'global_browser' || Number(ses.tabMestreId) === 0 || Number(ses.tabMestreId) === Number(filtro.tabMestreId) || obterAncestralidadeGuia(filtro.tabMestreId).includes(Number(ses.tabMestreId));
        if (casaCtx && casaEscopo && casaTab) {
            sessoesAlvo.push(ses);
        }
    });
    const algumaAtivaNaoPausada = sessoesAlvo.some((s) => !s.pausado && s.estado !== 'pausada');
    const pausadoNovo = (typeof filtro.pausado === 'boolean')
        ? filtro.pausado
        : (sessoesAlvo.length > 0 ? algumaAtivaNaoPausada : undefined);
    sessoesAlvo.forEach((ses) => {
        const estadoAlvo = (typeof pausadoNovo === 'boolean') ? pausadoNovo : !Boolean(ses.pausado);
        ses.pausado = estadoAlvo;
        ses.estado = estadoAlvo ? 'pausada' : 'executando';
        if (ses.escopoExecucao === 'global_browser') notificarTodasAbas = true;
        if (ses.tabOrigemId) abasNotificar.add(ses.tabOrigemId);
        if (ses.tabMestreId) {
            abasNotificar.add(ses.tabMestreId);
            obterDescendentesRecursivosGuia(ses.tabMestreId).forEach((d) => abasNotificar.add(d.tabId));
        }
    });
    if (filtro.tabMestreId) {
        abasNotificar.add(Number(filtro.tabMestreId));
        obterDescendentesRecursivosGuia(filtro.tabMestreId).forEach((d) => abasNotificar.add(d.tabId));
    } else {
        notificarTodasAbas = true;
    }
    if (abasNotificar.size === 0) notificarTodasAbas = true;
    persistirSessoesAutomate();
    try {
        const instAutoSw = (typeof instanciaModuloAutomate !== 'undefined') ? instanciaModuloAutomate : null;
        if (instAutoSw && instAutoSw._tarefasGlobaisAtivas instanceof Map) {
            instAutoSw._tarefasGlobaisAtivas.forEach((t) => {
                if (!t) return;
                const casaCtxT = !filtro.contextoId || t.contextoId === filtro.contextoId;
                const casaTabT = notificarTodasAbas || !filtro.tabMestreId || t.escopoExecucao === 'global_browser' || Number(t.tabOrigemId) === Number(filtro.tabMestreId);
                if (casaCtxT && casaTabT) {
                    const estT = (typeof pausadoNovo === 'boolean') ? pausadoNovo : (t.estado !== 'pausada');
                    t.estado = estT ? 'pausada' : 'executando';
                    if (t.escopoExecucao === 'global_browser') notificarTodasAbas = true;
                    if (t.tabOrigemId) abasNotificar.add(t.tabOrigemId);
                }
            });
            if (typeof instAutoSw._persistirTarefasGlobaisSessao === 'function') {
                instAutoSw._persistirTarefasGlobaisSessao();
            }
        }
    } catch (_) { }
    if (notificarTodasAbas && chrome.tabs && chrome.tabs.query) {
        const todas = await chrome.tabs.query({}).catch(() => []);
        todas.forEach((a) => { if (a && a.id) abasNotificar.add(a.id); });
    }
    abasNotificar.forEach((idAba) => {
        chrome.tabs.sendMessage(idAba, {
            acao: 'AUTOMATE_PAUSAR_CONTEXTO',
            contextoId: filtro.contextoId || '',
            pausadoForcado: (typeof pausadoNovo === 'boolean') ? pausadoNovo : undefined,
            origemBackground: true
        }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
    });
    return { ok: true, pausado: Boolean(pausadoNovo), notificadas: abasNotificar.size };
}

function obterDescendentesRecursivosGuia(tabIdRaiz) {
    const raiz = Number(tabIdRaiz);
    if (!Number.isFinite(raiz)) return [];
    const visitados = new Set([raiz]);
    const fila = [{ id: raiz, prof: 0 }];
    const resultado = [];
    while (fila.length > 0) {
        const atual = fila.shift();
        mapaGenealogiaGuias.forEach((meta, filhoId) => {
            if (meta && meta.paiId === atual.id && !visitados.has(filhoId)) {
                visitados.add(filhoId);
                const item = { tabId: filhoId, paiId: atual.id, profundidade: atual.prof + 1, windowId: meta.windowId || null };
                resultado.push(item);
                fila.push({ id: filhoId, prof: atual.prof + 1 });
            }
        });
    }
    return resultado;
}
if (chrome.tabs && chrome.tabs.onRemoved) {
    chrome.tabs.onRemoved.addListener((tabId) => {
        Array.from(sessoesAutomateAtivas.entries()).forEach(([ch, ses]) => {
            if (ses && ses.escopoExecucao === 'guia_mestre' && Number(ses.tabMestreId) === Number(tabId)) {
                sessoesAutomateAtivas.delete(ch);
            }
        });
        const removido = mapaGenealogiaGuias.get(tabId);
        const avoId = removido ? removido.paiId : null;
        mapaGenealogiaGuias.delete(tabId);
        if (avoId !== null && avoId !== undefined) {
            mapaGenealogiaGuias.forEach((meta) => {
                if (meta && meta.paiId === tabId) meta.paiId = avoId;
            });
        }
    });
}

if (chrome.tabs && chrome.tabs.onCreated) {
    chrome.tabs.onCreated.addListener(async (tab) => {
        try {
            if (tab && tab.id) {
                mapaGenealogiaGuias.set(tab.id, { paiId: tab.openerTabId || null, windowId: tab.windowId || null, criadaEm: Date.now() });
            }
            if (tab && tab.id && (tab.url === 'about:blank' || !tab.url) && instanciaInjecao) {
                instanciaInjecao.agendarInjecaoSeguraNaAba(tab.id, null, chrome);
            }
            await garantirConfigModuloNavegador();
            if (instanciaModuloNavegador) await instanciaModuloNavegador.tratarNovaAba(tab, chrome);
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
        try {
            await garantirConfigModuloNavegador();
            if (instanciaModuloNavegador) await instanciaModuloNavegador.tratarAbaAtualizada(tabId, changeInfo, tab, chrome);
            const url = (tab && tab.url) || (changeInfo && changeInfo.url) || '';
            if (!url) return;
            if (instanciaModuloManutencao && (changeInfo.url || changeInfo.status === 'complete')) {
                instanciaModuloManutencao.registrarAcessoUrl(url).catch(() => { });
            }
            if (/^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(url) || (/^about:/i.test(url) && url !== 'about:blank')) return;
            const config = await obterConfiguracoesGerais();
            if (instanciaInjecao) {
                if (config.modoTurbo !== 'desligado') instanciaInjecao.agendarInjecaoSeguraNaAba(tabId, null, chrome);
                if (changeInfo.status === 'complete') {
                    instanciaInjecao.injetarCssAmpuletasNaAba(tabId, url, config, chrome, instanciaUrls).catch(() => { });
                    if (instanciaModuloProdutividade && tab.active) {
                        instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(config, null, tabId).catch(() => { });
                    }
                }
            }
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((activeInfo) => {
        if (instanciaModuloNavegador) {
            instanciaModuloNavegador.registrarAbaAtivadaHistorico(activeInfo, chrome).catch(() => { });
            garantirConfigModuloNavegador().then(() => {
                if (typeof instanciaModuloNavegador.tratarAbaAtivada === 'function') {
                    return instanciaModuloNavegador.tratarAbaAtivada(activeInfo, chrome);
                }
                return null;
            }).catch(() => { });
        }
        if (instanciaModuloProdutividade) {
            Promise.all([
                instanciaModuloProdutividade.registrarAtividadeTrabalho(Date.now(), 'movimento'),
                obterConfiguracoesGerais()
            ]).then(([, cfg]) => {
                if (activeInfo && activeInfo.tabId) {
                    return instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg, null, activeInfo.tabId);
                }
                return null;
            }).catch(() => { });
        }
        if (activeInfo && activeInfo.tabId && chrome.tabs.get) {
            chrome.tabs.get(activeInfo.tabId, (tab) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (tab && (tab.url === 'about:blank' || !tab.url) && instanciaInjecao) {
                    instanciaInjecao.agendarInjecaoSeguraNaAba(activeInfo.tabId, null, chrome);
                }
                if (instanciaModuloManutencao && tab && tab.url) {
                    instanciaModuloManutencao.registrarAcessoUrl(tab.url).catch(() => { });
                }
            });
        }
    });
}

if (chrome.tabs && chrome.tabs.onMoved) {
    chrome.tabs.onMoved.addListener(async (tabId, moveInfo) => {
        try {
            await garantirConfigModuloNavegador();
            if (instanciaModuloNavegador) {
                await instanciaModuloNavegador.tratarAbaMovida(tabId, moveInfo, chrome);
            }
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onAttached) {
    chrome.tabs.onAttached.addListener((tabId) => {
        if (instanciaModuloProdutividade && tabId) {
            obterConfiguracoesGerais().then((cfg) => {
                return instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfg, null, tabId);
            }).catch(() => { });
        }
    });
}

if (chrome.tabs && chrome.tabs.onRemoved) {
    chrome.tabs.onRemoved.addListener(async (tabId, removeInfo) => {
        try {
            await garantirConfigModuloNavegador();
            if (instanciaModuloNavegador) {
                instanciaModuloNavegador.removerAbaHistorico(tabId, removeInfo, chrome).catch(() => { });
                instanciaModuloNavegador.tratarAbaRemovida(tabId, chrome);
            }
            if (instanciaInjecao) instanciaInjecao.limparDebounceAba(tabId);
            if (instanciaModuloAutomate && typeof instanciaModuloAutomate.liberarBloqueiosPorTabId === 'function') {
                instanciaModuloAutomate.liberarBloqueiosPorTabId(tabId);
            }
        } catch (_) { }
    });
}

if (typeof chrome !== 'undefined' && chrome.webNavigation) {
    if (chrome.webNavigation.onBeforeNavigate) {
        const idExtensao = (chrome.runtime && chrome.runtime.id) ? chrome.runtime.id : '';
        const prefixoExtensao = idExtensao ? `chrome-extension://${idExtensao}/` : '';
        if (prefixoExtensao) {
            chrome.webNavigation.onBeforeNavigate.addListener((details) => {
                try {
                    if (!details || !details.url || !details.tabId || details.frameId !== 0) return;
                    if (self.JusGovBlockAddon && typeof self.JusGovBlockAddon.rotearUrlNavegacao === 'function') {
                        const destino = self.JusGovBlockAddon.rotearUrlNavegacao(details.url, prefixoExtensao);
                        if (destino && destino !== details.url) chrome.tabs.update(details.tabId, { url: destino });
                    }
                } catch (_) { }
            }, { url: [{ urlPrefix: prefixoExtensao }] });
        }
    }

    const garantirInjecaoEmFrameNavegado = (fase) => async (details) => {
        try {
            if (!details || !details.tabId || !instanciaInjecao) return;
            if (details.url && (/^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(details.url) || (/^about:/i.test(details.url) && details.url !== 'about:blank'))) return;
            const config = await obterConfiguracoesGerais();
            if (config.modoTurbo !== 'desligado') {
                const frameIds = (typeof details.frameId === 'number' && details.frameId > 0) ? [details.frameId] : null;
                instanciaInjecao.agendarInjecaoSeguraNaAba(details.tabId, frameIds, chrome, fase);
            }
        } catch (_) { }
    };
    if (chrome.webNavigation.onCommitted) chrome.webNavigation.onCommitted.addListener(garantirInjecaoEmFrameNavegado('committed'));
    if (chrome.webNavigation.onDOMContentLoaded) chrome.webNavigation.onDOMContentLoaded.addListener(garantirInjecaoEmFrameNavegado('dom'));
    if (chrome.webNavigation.onCompleted) chrome.webNavigation.onCompleted.addListener(garantirInjecaoEmFrameNavegado('completed'));
}

if (typeof chrome !== 'undefined' && chrome.cookies && chrome.cookies.onChanged) {
    chrome.cookies.onChanged.addListener((changeInfo) => {
        if (instanciaModuloManutencao && typeof instanciaModuloManutencao.tratarCookieAlterado === 'function') {
            instanciaModuloManutencao.tratarCookieAlterado(changeInfo).catch(() => { });
        }
    });
}

if (typeof chrome !== 'undefined' && chrome.alarms) {
    try {
        garantirAlarmePeriodico(NOME_ALARME_DESCARTE_RAM, 5);
        garantirAlarmePeriodico(NOME_ALARME_TRABALHO_TICK, 1);
        garantirAlarmePeriodico(NOME_ALARME_SYNC_STATS_30M, 30);
        chrome.alarms.onAlarm.addListener(async (alarme) => {
            if (!alarme || !alarme.name) return;
            try {
                if (alarme.name === NOME_ALARME_DESCARTE_RAM && instanciaModuloNavegador) {
                    await instanciaModuloNavegador.tratarIntervaloDescarte(chrome);
                } else if (alarme.name === NOME_ALARME_SYNC_NUVEM && instanciaConfig) {
                    await instanciaConfig.executarSincronizacaoNuvemCoalescida(chrome, {
                        urls: instanciaUrls, injecao: instanciaInjecao, navegador: instanciaModuloNavegador
                    });
                } else if (alarme.name === NOME_ALARME_SYNC_STATS_30M && instanciaModuloProdutividade) {
                    if (typeof instanciaModuloProdutividade.sincronizarEstatisticasPeriodicoNuvem === 'function') {
                        await instanciaModuloProdutividade.sincronizarEstatisticasPeriodicoNuvem(chrome);
                    }
                    const cfgAtual = await obterConfiguracoesGerais();
                    await instanciaModuloProdutividade.sincronizarIndicadoresGlobaisPomodoro(cfgAtual);
                } else if (alarme.name === NOME_ALARME_AUTO_LIMPEZA_5M && instanciaModuloManutencao) {
                    await instanciaModuloManutencao.executarAutoLimpezaCacheECookies(false, false, obterConfiguracoesGerais);
                } else if (alarme.name === NOME_ALARME_TRABALHO_TICK && instanciaModuloProdutividade) {
                    await instanciaModuloProdutividade.processarTickTrabalho(obterConfiguracoesGerais);
                }
            } catch (err) {
                registrarErroSw(`onAlarm:${alarme.name}`, err);
            }
        });
    } catch (err) {
        registrarErroSw('setupAlarms', err);
    }
}

verificarBootFrioOuMudancaVersaoSw().catch(() => { });

let _cacheUrlsBaseAutomateSw = null;
async function obterUrlsBaseAutomateAtivasSw(forcar = false) {
    if (!forcar && Array.isArray(_cacheUrlsBaseAutomateSw)) return _cacheUrlsBaseAutomateSw;
    const urls = [];
    try {
        const loc = await chrome.storage.local.get(['automateContextosUsuario', 'automatePacoteDados']);
        const ctxs = [];
        if (loc && Array.isArray(loc.automateContextosUsuario)) ctxs.push(...loc.automateContextosUsuario);
        if (loc && loc.automatePacoteDados && Array.isArray(loc.automatePacoteDados.contextos)) ctxs.push(...loc.automatePacoteDados.contextos);
        ctxs.forEach((c) => {
            if (!c || c.habilitado === false) return;
            const lista = Array.isArray(c.urlsBase) ? c.urlsBase : [];
            lista.forEach((u) => { if (typeof u === 'string' && u.trim()) urls.push(u.trim()); });
        });
    } catch (_) { }
    _cacheUrlsBaseAutomateSw = urls;
    return urls;
}

function urlTemContextoAutomateSw(urlStr, urlsBase) {
    if (!urlStr || typeof urlStr !== 'string' || !/^https?:\/\//i.test(urlStr)) return false;
    if (!Array.isArray(urlsBase) || urlsBase.length === 0) return false;
    let hostUrl = '';
    try { hostUrl = new URL(urlStr).hostname.toLowerCase(); } catch (_) { return false; }
    const urlLow = urlStr.toLowerCase();
    for (let i = 0; i < urlsBase.length; i++) {
        const b = String(urlsBase[i] || '').trim().toLowerCase();
        if (!b) continue;
        if (b === '*' || b === '<all_urls>') return true;
        const limpo = b.replace(/^\*:\/\//, '').replace(/^https?:\/\//, '').replace(/^\/\//, '').replace(/\*+$/g, '');
        if (!limpo) continue;
        const hostBase = limpo.split('/')[0];
        if (hostBase && (hostUrl === hostBase || hostUrl.endsWith('.' + hostBase))) return true;
        if (urlLow.includes(limpo)) return true;
    }
    return false;
}

async function atualizarMenuContextoPorUrl(urlStr, forcarCache = false) {
    try {
        if (!instanciaConfig || typeof instanciaConfig.sincronizarMenusContexto !== 'function') return;
        const urlsBase = await obterUrlsBaseAutomateAtivasSw(forcarCache);
        const temCtx = urlTemContextoAutomateSw(urlStr, urlsBase);
        if (instanciaConfig._ultimoEstadoMenuAutomacao !== temCtx) {
            await instanciaConfig.sincronizarMenusContexto(chrome, temCtx);
        }
    } catch (_) { }
}

async function atualizarMenuContextoAbaAtiva(forcarCache = false) {
    try {
        if (!chrome.tabs || typeof chrome.tabs.query !== 'function') return;
        const abas = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
        const aba = Array.isArray(abas) ? abas[0] : null;
        await atualizarMenuContextoPorUrl(aba ? (aba.url || '') : '', forcarCache);
    } catch (_) { }
}

if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((info) => {
        if (!info || !info.tabId) return;
        chrome.tabs.get(info.tabId, (aba) => {
            if (chrome.runtime && chrome.runtime.lastError) return;
            atualizarMenuContextoPorUrl(aba ? (aba.url || '') : '').catch(() => { });
        });
    });
}
if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
        if (!tab || !tab.active) return;
        if (changeInfo && (changeInfo.url || changeInfo.status === 'complete')) {
            atualizarMenuContextoPorUrl(changeInfo.url || tab.url || '').catch(() => { });
        }
    });
}
if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && (changes.automateContextosUsuario || changes.automatePacoteDados)) {
            _cacheUrlsBaseAutomateSw = null;
            atualizarMenuContextoAbaAtiva(true).catch(() => { });
        }
    });
}

try {
    if (typeof self !== 'undefined' && typeof self.JusGovNavegadorOrigensAba === 'function') {
        const _origAbaSw = new self.JusGovNavegadorOrigensAba();
        _origAbaSw.ativarCapturaRedeSePermitido(chrome).catch(() => { });
        if (chrome.tabs && chrome.tabs.onRemoved) {
            chrome.tabs.onRemoved.addListener((tabId) => { _origAbaSw.limparAba(tabId); });
        }
        if (chrome.permissions && chrome.permissions.onAdded) {
            chrome.permissions.onAdded.addListener((perms) => {
                if (perms && Array.isArray(perms.permissions) && perms.permissions.includes('webRequest')) {
                    _origAbaSw.ativarCapturaRedeSePermitido(chrome).catch(() => { });
                }
            });
        }
    }
} catch (_) { }