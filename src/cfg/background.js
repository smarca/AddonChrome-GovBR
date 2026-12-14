/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/background.js
- Hash: 0f64255bd5c0b6e4501c1855812a3938
- Sign: 009e6d5376d8b6b54511414361b1792f4590371ecd70a37063a468a9d3596c50
- ============================================================================ */

/*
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
 * - Canal Beta Auto-Reset (BETA-06/ADR-025): verificarEResetarSeAtualizacaoBeta em onInstalled | Regras / Secoes: Diretrizes 11/15/16, Seção 6.19 (debounce 350ms), Seção 6.47, Seção 6.64, ADR-011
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
 */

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
        '../lib/lib-offscreen.js',
        '../lib/lib-sessao-temp.js',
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
        '../mod-automate/runtime/nucleo-failback-ci.js',
        '../mod-automate/automate-barramento-observer.js',
        '../mod-automate/automate-watchdog.js',
    '../mod-automate/automate-watchdog-paralelo.js',
    '../mod-automate/automate-health-central.js',
        '../mod-automate/runtime/observabilidade-otel.js',
        '../mod-automate/runtime/replay-debugger.js',
        '../mod-automate/automate-monitor-global.js',
        '../mod-automate/automate-contextos.js',
        '../mod-automate/automate-barra-pje.js',
        '../mod-automate/mod-automate.js',
        '../mod-automate/runtime/pipe-engine.js',
        '../mod-automate/runtime/pipe-mv3-bridge.js',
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
const instanciaOffscreen = instanciarModulo('JusGovOffscreenManager', undefined, 'instanciaOffscreen');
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
let _instanciaMonitorAutomateGlobalSw = null;
function obterInstanciaMonitorAutomateGlobal() {
    if (_instanciaMonitorAutomateGlobalSw) return _instanciaMonitorAutomateGlobalSw;
    _instanciaMonitorAutomateGlobalSw = instanciarModulo('JusGovAutomateMonitorGlobal', undefined, 'JusGovInstanciaMonitorAutomateGlobal');
    return _instanciaMonitorAutomateGlobalSw;
}
let _instanciaWatchdogParaleloSw = null;
function obterInstanciaWatchdogParalelo() {
    if (_instanciaWatchdogParaleloSw) return _instanciaWatchdogParaleloSw;
    const mon = obterInstanciaMonitorAutomateGlobal();
    _instanciaWatchdogParaleloSw = instanciarModulo('JusGovWatchdogParalelo', { monitorGlobal: mon, observer: mon ? mon.observer : null }, 'JusGovInstanciaWatchdogParalelo');
    if (_instanciaWatchdogParaleloSw && typeof _instanciaWatchdogParaleloSw.registrarProcessoCritico === 'function') {
        _instanciaWatchdogParaleloSw.inicializar().catch(() => { });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('monitor_global', {
            nome: 'Monitor Global (Central)',
            categoria: 'nucleo',
            nuncaFechar: true,
            sonda: () => Boolean(obterInstanciaMonitorAutomateGlobal()),
            recuperar: async () => { _instanciaMonitorAutomateGlobalSw = null; const m = obterInstanciaMonitorAutomateGlobal(); if (m) await m.inicializar(); return Boolean(m); }
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('observer_barramento', {
            nome: 'Barramento Observer',
            categoria: 'nucleo',
            nuncaFechar: true,
            sonda: () => { const m = obterInstanciaMonitorAutomateGlobal(); return Boolean(m && m.observer); },
            recuperar: async () => { const m = obterInstanciaMonitorAutomateGlobal(); if (m && !m.observer && typeof self.JusGovAutomateBarramentoObserver === 'function') m.observer = new self.JusGovAutomateBarramentoObserver(); return Boolean(m && m.observer); }
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('watchdog_primario', {
            nome: 'Auto-Watchdog Primário',
            categoria: 'supervisao',
            nuncaFechar: true,
            sonda: () => { const m = obterInstanciaMonitorAutomateGlobal(); return Boolean(m && m.watchdog); },
            recuperar: async () => { const m = obterInstanciaMonitorAutomateGlobal(); if (m && m.watchdog && typeof m.watchdog.hidratarDeSessao === 'function') await m.watchdog.hidratarDeSessao(); return Boolean(m && m.watchdog); }
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('observador_interface', {
            nome: 'Observador de Interface (DOM)',
            categoria: 'interface_dom',
            nuncaFechar: true,
            limiteSilencioMs: 180000,
            sonda: () => ({ ok: true })
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('offscreen_host', {
            nome: 'Host Offscreen Unificado',
            categoria: 'offscreen',
            nuncaFechar: false,
            sonda: () => Boolean(typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen)
        });
    }
    return _instanciaWatchdogParaleloSw;
}

let _instanciaHealthCentralSw = null;
function obterInstanciaHealthCentral() {
    if (_instanciaHealthCentralSw) return _instanciaHealthCentralSw;
    const mon = obterInstanciaMonitorAutomateGlobal();
    const wdtPar = obterInstanciaWatchdogParalelo();
    _instanciaHealthCentralSw = instanciarModulo('JusGovHealthCentral', {
        monitorGlobal: mon,
        watchdogParalelo: wdtPar,
        observer: mon ? mon.observer : null
    }, 'JusGovInstanciaHealthCentral');
    if (_instanciaHealthCentralSw && typeof _instanciaHealthCentralSw.vincularDependencias === 'function') {
        _instanciaHealthCentralSw.inicializar().catch(() => { });
        _instanciaHealthCentralSw.vincularDependencias({
            monitorGlobal: mon,
            watchdogParalelo: wdtPar,
            observer: mon ? mon.observer : null,
            recuperarWatchdogPrimario: async () => {
                const m = obterInstanciaMonitorAutomateGlobal();
                if (m && typeof m.inicializar === 'function') await m.inicializar();
                return Boolean(m && m.watchdog);
            },
            recuperarWatchdogParalelo: async () => {
                _instanciaWatchdogParaleloSw = null;
                const wp = obterInstanciaWatchdogParalelo();
                return Boolean(wp);
            },
            recuperarMonitorGlobal: async () => {
                _instanciaMonitorAutomateGlobalSw = null;
                const m = obterInstanciaMonitorAutomateGlobal();
                if (m && typeof m.inicializar === 'function') await m.inicializar();
                return Boolean(m);
            },
            recuperarObserver: async () => {
                const m = obterInstanciaMonitorAutomateGlobal();
                if (m && !m.observer && typeof self.JusGovAutomateBarramentoObserver === 'function') {
                    m.observer = new self.JusGovAutomateBarramentoObserver();
                }
                return Boolean(m && m.observer);
            }
        });
        /* Registra o Health Central no Watchdog Paralelo (supervisão mútua segura) */
        if (wdtPar && typeof wdtPar.registrarProcessoCritico === 'function') {
            wdtPar.registrarProcessoCritico('health_central', {
                nome: 'Central de Saúde (Health)',
                categoria: 'nucleo',
                nuncaFechar: true,
                sonda: () => Boolean(_instanciaHealthCentralSw),
                recuperar: async () => { _instanciaHealthCentralSw = null; return Boolean(obterInstanciaHealthCentral()); }
            });
        }
    }
    return _instanciaHealthCentralSw;
}

/* ADR-116 / ADR-119 / ADR-120: Ciclo top-level do Auto-Watchdog + Watchdog Paralelo + Health Central */
async function executarTickWatchdogMonitorAutomate() {
    const mon = obterInstanciaMonitorAutomateGlobal();
    const wdtPar = obterInstanciaWatchdogParalelo();
    if (!mon) return null;
    await mon.inicializar();
    try {
        await garantirHidratacaoGenealogiaESessoes();
        if (chrome.tabs && typeof chrome.tabs.query === 'function') {
            const todas = await chrome.tabs.query({}).catch(() => []);
            const idsVivos = new Set((todas || []).filter((a) => a && a.id).map((a) => Number(a.id)));
            Array.from(sessoesAutomateAtivas.entries()).forEach(([ch, ses]) => {
                const tMae = Number((ses && (ses.tabMestreId || ses.tabOrigemId)) || 0);
                if (tMae > 0 && idsVivos.size > 0 && !idsVivos.has(tMae)) {
                    sessoesAutomateAtivas.delete(ch);
                    mon.encerrarSupervisaoWorker(`sessao:${ch}`);
                    if (wdtPar && typeof wdtPar.registrarFechamentoIndevido === 'function') {
                        wdtPar.registrarFechamentoIndevido(`sessao:${ch}`, 'aba_mestre_fechada_com_sessao_ativa', { tabId: tMae, contextoId: (ses && ses.contextoId) || '' });
                    }
                }
            });
        }
    } catch (_) { }
    const [resPrim, resPar] = await Promise.allSettled([
        mon.executarCicloWatchdog({
            aoDetectarTrava: (alvo) => {
                mon.registrarDiagnostico({
                    origem: 'watchdog',
                    fase: 'supervisao',
                    syslogNivel: 1,
                    severidade: 'alert',
                    codigo: 'WATCHDOG_TRAVADO',
                    contextoId: (alvo && alvo.contextoId) || '',
                    tabId: Number((alvo && alvo.tabId) || 0),
                    mensagem: `Worker/sessão "${(alvo && alvo.id) || 'desconhecido'}" sem heartbeat há ${Math.round(((alvo && alvo.atrasoMs) || 0) / 1000)}s.`
                });
            }
        }),
        wdtPar && typeof wdtPar.executarCicloParalelo === 'function' ? wdtPar.executarCicloParalelo() : Promise.resolve(null),
        (() => { const hc = obterInstanciaHealthCentral(); return hc && typeof hc.executarSondagemParalela === 'function' ? hc.executarSondagemParalela() : Promise.resolve(null); })()
    ]);
    return {
        primario: resPrim.status === 'fulfilled' ? resPrim.value : null,
        paralelo: resPar.status === 'fulfilled' ? resPar.value : null
    };
}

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

/* ADR-025 / ADR-039 / ROOT-20: Diferenciação estrita Modo Desenvolvimento vs. Modo Usuário definida UNICAMENTE no manifest.json.
 * Funcionalidades exclusivas de desenvolvimento (como o auto-reset ao atualizar versão) SEMPRE existem no código,
 * mas executam SOMENTE em Modo Desenvolvimento (-beta, -alpha, -alfa, -dev, -canary, -nightly, -debug, -local, -wip, -snapshot, -exp, -lab).
 * Em Modo Usuário (Produção/Entrega Final OU Pré-Release -rc/-pre-release/-preview/-candidate), o auto-reset NUNCA executa. */
const CHAVE_BETA_VERSAO_APLICADA = 'jusgovBetaUltimaVersaoAplicada';

function obterPerfilExecucaoManifestoSw(manObj = null) {
    try {
        const man = (manObj && typeof manObj === 'object')
            ? manObj
            : ((chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {});
        const verName = String(man.version_name || '').trim();
        const canalDecl = String(man.canal || man.channel || '').trim().toLowerCase();
        const rxPreRelease = /(?:^|[-._\s])(rc\d*|pre[-._]?release|prerelease|preview|candidate|entrega)(?:$|[-._\s\d])/i;
        const rxDev = /(?:^|[-._\s])(dev|alpha|alfa|beta|canary|nightly|debug|local|wip|snapshot|exp|lab)(?:$|[-._\s\d])/i;
        if (rxPreRelease.test(canalDecl) || rxPreRelease.test(verName)) {
            return { modo: 'usuario', canal: 'pre-release', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: true, ehProducao: false, versionName: verName };
        }
        const mDev = canalDecl.match(rxDev) || verName.match(rxDev);
        if (mDev) {
            return { modo: 'desenvolvimento', canal: String(mDev[1] || 'dev').toLowerCase(), ehDesenvolvimento: true, ehUsuario: false, ehPreRelease: false, ehProducao: false, versionName: verName };
        }
        return { modo: 'usuario', canal: 'producao', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: false, ehProducao: true, versionName: verName };
    } catch (_) {
        return { modo: 'usuario', canal: 'producao', ehDesenvolvimento: false, ehUsuario: true, ehPreRelease: false, ehProducao: true, versionName: '' };
    }
}

function ehModoDesenvolvimentoManifesto(manObj = null) {
    return obterPerfilExecucaoManifestoSw(manObj).ehDesenvolvimento;
}

function ehAddonRodandoEmBeta(manObj = null) {
    return ehModoDesenvolvimentoManifesto(manObj);
}

/* ADR-074 / ARQ-106: Rotina única de Stop-All + Clean-All de dados temporários de sessão
 * (executada no Startup do navegador, no auto-reset em Modo Beta/Dev e na Lixeira de fábrica) */
async function executarStopECleanGlobalSessao(motivo = 'reset', opcoes = {}) {
    const limparCacheConfig = Boolean(opcoes && opcoes.limparCacheConfig);
    try {
        if (typeof encerrarSessoesAutomate === 'function') {
            await encerrarSessoesAutomate({ escopo: 'todas' }).catch(() => { });
        }
    } catch (_) { }
    /* Aborta sessões de Debug remoto em todas as abas abertas */
    try {
        if (chrome.tabs && typeof chrome.tabs.query === 'function') {
            const abas = await chrome.tabs.query({}).catch(() => []);
            (abas || []).forEach((a) => {
                if (a && a.id && a.url && /^https?:\/\//i.test(a.url)) {
                    chrome.tabs.sendMessage(a.id, { acao: 'AUTOMATE_DEBUG_STOP' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            });
        }
    } catch (_) { }
    /* Limpa caches em RAM do Service Worker (Side Panel, Monitor, Genealogia e Sessões) */
    try {
        if (typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas instanceof Map) sessoesAutomateAtivas.clear();
        if (typeof mapaGenealogiaGuias !== 'undefined' && mapaGenealogiaGuias instanceof Map) mapaGenealogiaGuias.clear();
        if (self.jusgovMonitorSnapshotPorAba instanceof Map) self.jusgovMonitorSnapshotPorAba.clear();
        if (self.jusgovUltimoDebugEventoPorAba instanceof Map) self.jusgovUltimoDebugEventoPorAba.clear();
        if (self.jusgovSidePanelAbasForcadas instanceof Set) self.jusgovSidePanelAbasForcadas.clear();
        if (self.jusgovBolinhaEstadoPorPai instanceof Map) self.jusgovBolinhaEstadoPorPai.clear();
        if (self.jusgovStudioPorts instanceof Map) self.jusgovStudioPorts.forEach((pr) => { if (pr && pr.ultimosEventos) pr.ultimosEventos.length = 0; });
        self.jusgovSidePanelFamiliaAtiva = null;
        if (self.jusgovSidePanelCatalogoCache) self.jusgovSidePanelCatalogoCache = { ts: 0, itens: [] };
        if (typeof broadcastParaSidePanels === 'function') {
            broadcastParaSidePanels({ tipo: 'SESSAO_RESETADA', motivo: String(motivo || 'reset'), ts: Date.now() });
        }
    } catch (_) { }
    /* Limpa UIs órfãs nas páginas */
    try {
        if (instanciaInjecao && typeof instanciaInjecao.limparUisOrfasEmAbasAbertas === 'function') {
            await instanciaInjecao.limparUisOrfasEmAbasAbertas(chrome).catch(() => { });
        }
    } catch (_) { }
    /* Zera rapidamente todo o repositório centralizado de estado temporário de sessão */
    try {
        if (self.JusGovSessaoTemporaria && typeof self.JusGovSessaoTemporaria.limparTudoSessao === 'function') {
            await self.JusGovSessaoTemporaria.limparTudoSessao(motivo, chrome, { limparCacheConfig });
        } else if (limparCacheConfig && chrome.storage && chrome.storage.session && typeof chrome.storage.session.clear === 'function') {
            await chrome.storage.session.clear().catch(() => { });
        }
    } catch (_) { }
    return { ok: true, motivo };
}

async function verificarEResetarSeAtualizacaoBeta(detalhes) {
    try {
        const manAtual = (chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {};
        const ver = String(manAtual.version || '');
        const verName = String(manAtual.version_name || '');
        const perfilExec = obterPerfilExecucaoManifestoSw(manAtual);
        const assinaturaAtual = `${ver}|${verName}`;
        const motivo = String((detalhes && detalhes.reason) || '');

        /* Executa auto-reset APENAS em Modo Desenvolvimento (jamais em Modo Usuário: Produção ou Pré-Release, nem em chrome_update) */
        if (!perfilExec.ehDesenvolvimento || motivo === 'chrome_update' || !chrome.storage || !chrome.storage.local) return false;

        const stAnt = await chrome.storage.local.get([CHAVE_BETA_VERSAO_APLICADA, 'jusgovUltimaVersaoExecutada']).catch(() => ({}));
        const assinaturaAnt = String((stAnt && stAnt[CHAVE_BETA_VERSAO_APLICADA]) || '');
        const versaoPrev = String((detalhes && detalhes.previousVersion) || (stAnt && stAnt.jusgovUltimaVersaoExecutada) || '');

        const versaoMudou = Boolean(
            (motivo === 'update' && (assinaturaAnt !== assinaturaAtual || (versaoPrev && versaoPrev !== ver))) ||
            (assinaturaAnt && assinaturaAnt !== assinaturaAtual) ||
            (versaoPrev && versaoPrev !== ver)
        );

        if (versaoMudou) {
            /* ADR-074: Stop em tudo + Clean em tudo antes do reset integral de fábrica (mesma rotina da Lixeira) */
            await executarStopECleanGlobalSessao('beta_auto_reset', { limparCacheConfig: true });
            let resetOk = false;
            try {
                if (typeof self !== 'undefined' && typeof self.JusGovConfigPerfis === 'function') {
                    const instPerf = new self.JusGovConfigPerfis();
                    if (typeof instPerf.limparTodasConfiguracoesFabrica === 'function') {
                        const rLimpa = await instPerf.limparTodasConfiguracoesFabrica(chrome);
                        resetOk = Boolean(rLimpa && rLimpa.ok);
                    }
                }
            } catch (_) { resetOk = false; }
            if (!resetOk) {
                try { if (chrome.storage.sync && chrome.storage.sync.clear) await chrome.storage.sync.clear(); } catch (_) { }
                try { if (chrome.storage.local && chrome.storage.local.clear) await chrome.storage.local.clear(); } catch (_) { }
                try { if (chrome.storage.session && chrome.storage.session.clear) await chrome.storage.session.clear(); } catch (_) { }
            }
            await chrome.storage.local.set({
                [CHAVE_BETA_VERSAO_APLICADA]: assinaturaAtual,
                jusgovUltimaVersaoExecutada: ver,
                jusgovBetaUltimoResetTs: Date.now()
            }).catch(() => { });
            return true;
        }

        if (!assinaturaAnt) {
            await chrome.storage.local.set({
                [CHAVE_BETA_VERSAO_APLICADA]: assinaturaAtual,
                jusgovUltimaVersaoExecutada: ver
            }).catch(() => { });
        }
    } catch (_) { }
    return false;
}

chrome.runtime.onInstalled.addListener(async (detalhes) => {
    await verificarEResetarSeAtualizacaoBeta(detalhes);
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
    /* ADR-074: Limpa rapidamente todo estado temporário da sessão anterior ao iniciar o navegador */
    await executarStopECleanGlobalSessao('onStartup', { limparCacheConfig: false });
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

/* ADR-061 / ADR-068: Hub Global Tempo Real do Painel Lateral (Monitor + Debug, Zero-CPU quando fechado) */
self.jusgovSidePanelPortasSet = new Set();
self.jusgovSidePanelPortas = 0;
self.jusgovMonitorSnapshotPorAba = new Map();
self.jusgovUltimoDebugEventoPorAba = new Map();
self.jusgovSidePanelCatalogoCache = { ts: 0, itens: [] };
self.jusgovSidePanelAbasForcadas = new Set();
self.jusgovBolinhaEstadoPorPai = new Map();
self.jusgovSidePanelFamiliaAtiva = null;

async function obterCatalogoContextosSidePanelSw(forcar = false) {
    const agora = Date.now();
    if (!forcar && self.jusgovSidePanelCatalogoCache.itens.length > 0 && (agora - self.jusgovSidePanelCatalogoCache.ts < 15000)) {
        return self.jusgovSidePanelCatalogoCache.itens;
    }
    const lista = [];
    const vistos = new Set();
    const adicionar = (c) => {
        if (!c || !c.id || c.id === 'navegador_geral' || c.habilitado === false) return;
        const idL = String(c.id).toLowerCase();
        if (vistos.has(idL)) return;
        vistos.add(idL);
        lista.push({
            id: String(c.id),
            urlsBase: Array.isArray(c.urlsBase) ? c.urlsBase : [],
            dominiosAutoAtivacao: Array.isArray(c.dominiosAutoAtivacao) ? c.dominiosAutoAtivacao : []
        });
    };
    try {
        if (chrome.storage && chrome.storage.local) {
            const loc = await chrome.storage.local.get(['jusgovAutomateCatalogoMonitor', 'jusgovAutomateContextosUsuario', 'jusgovAutomateContextosOcultos', 'jusgovAutomateContextosExcluidos']).catch(() => ({}));
            const excl = new Set([].concat((loc && loc.jusgovAutomateContextosOcultos) || [], (loc && loc.jusgovAutomateContextosExcluidos) || []));
            if (Array.isArray(loc && loc.jusgovAutomateContextosUsuario)) {
                loc.jusgovAutomateContextosUsuario.forEach((c) => { if (c && !excl.has(c.id)) adicionar(c); });
            }
            if (Array.isArray(loc && loc.jusgovAutomateCatalogoMonitor)) {
                loc.jusgovAutomateCatalogoMonitor.forEach((c) => { if (c && !excl.has(c.id)) adicionar(c); });
            }
        }
    } catch (_) { }
    if (lista.length === 0 && typeof fetch === 'function' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
        try {
            const rMd = await fetch(chrome.runtime.getURL('src/mod-automate/pacotes/1.md')).catch(() => null);
            const txtMd = (rMd && rMd.ok) ? await rMd.text().catch(() => '') : '';
            if (txtMd) {
                let atual = null, emCab = false;
                txtMd.replace(/\r\n?/g, '\n').split('\n').forEach((ln0) => {
                    const ln = ln0.trim();
                    if (/^#\s*(?:Contexto|Classe):/i.test(ln)) {
                        const resto = ln.replace(/^#\s*(?:Contexto|Classe):/i, '').trim();
                        const pH = resto.indexOf(' - ');
                        atual = { id: (pH >= 0 ? resto.slice(0, pH) : resto).trim(), habilitado: true, urlsBase: [], dominiosAutoAtivacao: [] };
                        emCab = true;
                        adicionar(atual);
                        return;
                    }
                    if (!atual) return;
                    if (/^##\s+/.test(ln)) { emCab = false; return; }
                    if (!emCab) return;
                    const mp = ln.match(/^-\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
                    if (!mp) return;
                    if (mp[1] === 'habilitado' && mp[2].trim().toLowerCase() === 'false') atual.habilitado = false;
                    else if (mp[1] === 'urlsBase') atual.urlsBase = mp[2].split('|').map((x) => x.trim()).filter(Boolean);
                    else if (mp[1] === 'dominiosAutoAtivacao') atual.dominiosAutoAtivacao = mp[2].split('|').map((x) => x.trim()).filter(Boolean);
                });
            }
        } catch (_) { }
    }
    self.jusgovSidePanelCatalogoCache = { ts: agora, itens: lista };
    return lista;
}

function urlCasaComContextoSidePanel(urlRaw, ctxItem) {
    const u = String(urlRaw || '').trim().toLowerCase();
    if (!u || !/^https?:\/\//i.test(u) || !ctxItem) return false;
    const bases = Array.isArray(ctxItem.urlsBase) ? ctxItem.urlsBase : [];
    const doms = Array.isArray(ctxItem.dominiosAutoAtivacao) ? ctxItem.dominiosAutoAtivacao : [];
    const uSemProto = u.replace(/^https?:/i, '');
    if (bases.some((b) => {
        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
        if (!bl) return false;
        return bl.startsWith('//') ? uSemProto.startsWith(bl) : u.startsWith(bl);
    })) return true;
    return doms.some((d) => {
        const dl = String(d || '').trim().toLowerCase().replace(/^\*:\/\//, '').replace(/\*/g, '');
        return Boolean(dl && u.includes(dl));
    });
}


/* ADR-075 / ARQ-107: Resolve a guia Pai autoritativa, todas as suas guias Filhas e as guias do Studio */
async function resolverFamiliaContextoGuia(tabOrigemId, contextoIdHint = '', tabPaiHint = 0) {
    try { await garantirHidratacaoGenealogiaESessoes(); } catch (_) { }
    const tOrig = Number(tabOrigemId || 0);
    let tabPaiId = Number(tabPaiHint || 0);
    let contextoId = String(contextoIdHint || '').trim();

    const todasAbas = (chrome.tabs && typeof chrome.tabs.query === 'function')
        ? await chrome.tabs.query({}).catch(() => [])
        : [];
    const mapaAbas = new Map((todasAbas || []).filter((a) => a && a.id).map((a) => [Number(a.id), a]));

    /* Se tabPaiHint foi fechado, descarta */
    if (tabPaiId > 0 && !mapaAbas.has(tabPaiId)) tabPaiId = 0;

    /* 1) Tenta achar ancestral/pai via genealogia + sessões ativas + snapshots de monitoramento + estado de bolinha */
    const ancestraisOrig = tOrig > 0 ? obterAncestralidadeGuia(tOrig) : [];
    const buscarPaiNosAncestrais = () => {
        for (let i = 0; i < ancestraisOrig.length; i++) {
            const anc = Number(ancestraisOrig[i]);
            if (!mapaAbas.has(anc)) continue;
            if (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.has(anc)) return anc;
            if (self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.has(anc)) return anc;
            let bateuSes = false;
            if (typeof sessoesAutomateAtivas !== 'undefined') {
                sessoesAutomateAtivas.forEach((s) => {
                    if (s && s.ativo !== false && (Number(s.tabOrigemId) === anc || Number(s.tabMestreId) === anc)) {
                        bateuSes = true;
                        if (!contextoId && s.contextoId) contextoId = String(s.contextoId);
                    }
                });
            }
            if (bateuSes) return anc;
        }
        return 0;
    };

    if (!tabPaiId) {
        const paiAnc = buscarPaiNosAncestrais();
        if (paiAnc > 0) tabPaiId = paiAnc;
    }

    /* 2) Se ainda não achou, verifica sessões ativas pelo contextoId ou pela aba */
    if (!tabPaiId && typeof sessoesAutomateAtivas !== 'undefined') {
        sessoesAutomateAtivas.forEach((s) => {
            if (tabPaiId || !s || s.ativo === false) return;
            const tM = Number(s.tabMestreId || s.tabOrigemId || 0);
            if (!tM || !mapaAbas.has(tM)) return;
            if ((contextoId && s.contextoId === contextoId) || tM === tOrig || ancestraisOrig.includes(tM)) {
                tabPaiId = tM;
                if (!contextoId && s.contextoId) contextoId = String(s.contextoId);
            }
        });
    }

    /* 3) Se ainda não achou, tenta snapshot do monitor ou estado de bolinha por contextoId */
    if (!tabPaiId && contextoId) {
        if (self.jusgovBolinhaEstadoPorPai) {
            self.jusgovBolinhaEstadoPorPai.forEach((stB, tidB) => {
                if (!tabPaiId && stB && stB.contextoId === contextoId && mapaAbas.has(Number(tidB))) {
                    tabPaiId = Number(tidB);
                }
            });
        }
        if (!tabPaiId && self.jusgovMonitorSnapshotPorAba) {
            self.jusgovMonitorSnapshotPorAba.forEach((sn, tidS) => {
                if (!tabPaiId && sn && sn.ok && sn.contextoId === contextoId && mapaAbas.has(Number(tidS))) {
                    tabPaiId = Number(tidS);
                }
            });
        }
    }

    /* 4) Se tOrig é uma guia filha cujo ancestral imediato ainda está aberto e tem contexto compatível, sobe ao pai */
    if (!tabPaiId && ancestraisOrig.length > 0) {
        const cats = await obterCatalogoContextosSidePanelSw(false);
        for (let i = 0; i < ancestraisOrig.length; i++) {
            const anc = Number(ancestraisOrig[i]);
            const abAnc = mapaAbas.get(anc);
            if (!abAnc || !abAnc.url) continue;
            const ctxHit = cats.find((c) => urlCasaComContextoSidePanel(abAnc.url, c));
            if (ctxHit) {
                tabPaiId = anc;
                if (!contextoId) contextoId = ctxHit.id;
                break;
            }
        }
    }

    /* 5) Fallback: se tOrig for o próprio Studio, usa a família ativa ou a 1ª guia compatível */
    const urlStudioBase = (chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL('src/mod-automate/automate-studio.html') : '';
    const abOrig = mapaAbas.get(tOrig) || null;
    const origEhStudio = Boolean(abOrig && abOrig.url && urlStudioBase && String(abOrig.url).startsWith(urlStudioBase));
    if (!tabPaiId && origEhStudio && self.jusgovSidePanelFamiliaAtiva && mapaAbas.has(Number(self.jusgovSidePanelFamiliaAtiva.tabPaiId))) {
        tabPaiId = Number(self.jusgovSidePanelFamiliaAtiva.tabPaiId);
        if (!contextoId) contextoId = String(self.jusgovSidePanelFamiliaAtiva.contextoId || '');
    }

    /* 6) Se tOrig é a própria guia Pai (não é filha nem Studio) */
    if (!tabPaiId && tOrig > 0 && !origEhStudio && mapaAbas.has(tOrig)) {
        tabPaiId = tOrig;
    }

    /* Descobre contextoId se ainda vazio */
    if (!contextoId && tabPaiId > 0) {
        const stB = self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(tabPaiId);
        const snP = self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.get(tabPaiId);
        if (stB && stB.contextoId) contextoId = String(stB.contextoId);
        else if (snP && snP.contextoId) contextoId = String(snP.contextoId);
        else if (mapaAbas.get(tabPaiId) && mapaAbas.get(tabPaiId).url) {
            const cats = await obterCatalogoContextosSidePanelSw(false);
            const hitC = cats.find((c) => urlCasaComContextoSidePanel(mapaAbas.get(tabPaiId).url, c));
            if (hitC) contextoId = hitC.id;
        }
    }

    /* Coleta TODAS as guias filhas (descendentes recursivos na genealogia + guias da mesma família/contexto) */
    const filhasSet = new Set();
    if (tabPaiId > 0) {
        const desc = obterDescendentesRecursivosGuia(tabPaiId);
        desc.forEach((d) => {
            if (d && d.tabId && Number(d.tabId) !== tabPaiId && mapaAbas.has(Number(d.tabId))) {
                filhasSet.add(Number(d.tabId));
            }
        });
        /* Inclui também abas abertas cujo openerTabId aponta para o pai ou alguma filha já coletada */
        let cresceu = true;
        while (cresceu) {
            cresceu = false;
            (todasAbas || []).forEach((ab) => {
                if (!ab || !ab.id || Number(ab.id) === tabPaiId || filhasSet.has(Number(ab.id))) return;
                const opId = Number(ab.openerTabId || 0);
                if (opId > 0 && (opId === tabPaiId || filhasSet.has(opId))) {
                    filhasSet.add(Number(ab.id));
                    cresceu = true;
                }
            });
        }
        /* Se há sessão global ativa ou contexto conhecido, inclui também outras guias filhas/compatíveis do mesmo contexto */
        if (contextoId) {
            const cats = await obterCatalogoContextosSidePanelSw(false);
            const defC = cats.find((c) => c && c.id === contextoId);
            if (defC) {
                (todasAbas || []).forEach((ab) => {
                    if (!ab || !ab.id || Number(ab.id) === tabPaiId) return;
                    if (urlCasaComContextoSidePanel(ab.url, defC)) {
                        filhasSet.add(Number(ab.id));
                    }
                });
            }
        }
    }
    if (tOrig > 0 && tabPaiId > 0 && tOrig !== tabPaiId && !origEhStudio && mapaAbas.has(tOrig)) {
        filhasSet.add(tOrig);
    }

    /* Coleta todas as guias abertas do Studio */
    const studioIds = [];
    if (urlStudioBase) {
        (todasAbas || []).forEach((ab) => {
            if (ab && ab.id && ab.url && String(ab.url).startsWith(urlStudioBase)) {
                studioIds.push(Number(ab.id));
            }
        });
    }

    const abPai = mapaAbas.get(tabPaiId) || null;
    return {
        tabPaiId: tabPaiId || 0,
        windowPaiId: (abPai && abPai.windowId) || (abOrig && abOrig.windowId) || 0,
        contextoId,
        ehFilha: Boolean(tOrig > 0 && tabPaiId > 0 && tOrig !== tabPaiId && !origEhStudio),
        origEhStudio,
        filhasIds: Array.from(filhasSet),
        studioIds
    };
}

async function propagarEstadoBolinhaParaFilhas(tabPaiId, estadoBolinha) {
    const tPai = Number(tabPaiId || 0);
    if (!tPai || !estadoBolinha || typeof estadoBolinha !== 'object') return;
    const estFinal = Object.assign({}, estadoBolinha, { tabPaiId: tPai, ts: Date.now() });
    if (self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.set(tPai, estFinal);
    const fam = await resolverFamiliaContextoGuia(tPai, estFinal.contextoId || '', tPai);
    const filhas = Array.isArray(fam && fam.filhasIds) ? fam.filhasIds : [];
    for (let i = 0; i < filhas.length; i++) {
        const fId = Number(filhas[i]);
        if (!fId || fId === tPai) continue;
        if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
            chrome.sidePanel.setOptions({ tabId: fId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
        }
        try {
            chrome.tabs.sendMessage(fId, {
                acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA',
                estadoPai: estFinal
            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        } catch (_) { }
    }
}

async function ativarSidePanelFamiliaCompleta(tabOrigemId, contextoIdHint = '', opcoes = {}) {
    const fam = await resolverFamiliaContextoGuia(tabOrigemId, contextoIdHint, Number((opcoes && opcoes.tabPaiHint) || 0));
    const tabPaiId = fam.tabPaiId || Number(tabOrigemId || 0);
    const ctxId = fam.contextoId || String(contextoIdHint || '');
    const modoIni = (opcoes && opcoes.modoInicial && ['monitor', 'debug', 'dividir'].includes(String(opcoes.modoInicial)))
        ? String(opcoes.modoInicial)
        : 'dividir';

    /* Habilita o Side Panel em TODAS as guias da família: Pai + TODAS as Filhas + Studio do contexto */
    const alvosHabilitar = new Set();
    if (tabPaiId > 0) alvosHabilitar.add(tabPaiId);
    if (tabOrigemId > 0) alvosHabilitar.add(Number(tabOrigemId));
    (fam.filhasIds || []).forEach((id) => alvosHabilitar.add(Number(id)));
    (fam.studioIds || []).forEach((id) => alvosHabilitar.add(Number(id)));

    if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
        await Promise.all(Array.from(alvosHabilitar).map((tid) =>
            chrome.sidePanel.setOptions({ tabId: tid, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { })
        ));
    }

    self.jusgovSidePanelFamiliaAtiva = { tabPaiId, contextoId: ctxId, ts: Date.now() };
    const alvoObj = { contextoId: ctxId, tabId: tabPaiId, autoStart: Boolean(opcoes && opcoes.autoStart), ts: Date.now() };
    try {
        if (self.JusGovSessaoTemporaria && typeof self.JusGovSessaoTemporaria.definirChave === 'function') {
            self.JusGovSessaoTemporaria.definirChave('sidePanel', 'familiaAtiva', self.jusgovSidePanelFamiliaAtiva, chrome).catch(() => { });
            self.JusGovSessaoTemporaria.definirChave('sidePanel', 'ultimoAlvo', { tabId: tabPaiId, contextoId: ctxId, ts: Date.now() }, chrome).catch(() => { });
        }
        if (chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({
                jusgovSidePanelModo: modoIni,
                jusgovSidePanelDebugAlvo: alvoObj,
                jusgovSidePanelUltimoAlvo: { tabId: tabPaiId, contextoId: ctxId, ts: Date.now() }
            }).catch(() => { });
        }
    } catch (_) { }

    /* Garante que todas as guias filhas recebam imediatamente o espelho atualizado da bolinha do Pai */
    const estPai = (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(tabPaiId)) || null;
    if (estPai) {
        propagarEstadoBolinhaParaFilhas(tabPaiId, estPai).catch(() => { });
    }
    if (tabPaiId > 0) {
        notificarAbasPresencaSidePanel(true, tabPaiId);
    }
    broadcastParaSidePanels({
        tipo: 'VINCULAR_PAI_CONTEXTO',
        tabPaiId,
        contextoId: ctxId,
        modoInicial: modoIni,
        snapshot: (self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.get(tabPaiId)) || null
    });
    return Object.assign({}, fam, { tabPaiId, contextoId: ctxId, modoInicial: modoIni });
}
self.jusgovAtivarSidePanelFamiliaCompleta = ativarSidePanelFamiliaCompleta;
self.jusgovResolverFamiliaContextoGuia = resolverFamiliaContextoGuia;

async function sincronizarVisibilidadeSidePanelAba(tabObj) {
    if (typeof chrome === 'undefined' || !chrome.sidePanel || typeof chrome.sidePanel.setOptions !== 'function') return false;
    if (!tabObj || !tabObj.id) return false;
    const url = String(tabObj.url || tabObj.pendingUrl || '');
    const urlStudioBase = (chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL('src/mod-automate/automate-studio.html') : '';
    const ehStudio = Boolean(urlStudioBase && url.startsWith(urlStudioBase));
    let habilitar = ehStudio || self.jusgovMonitorSnapshotPorAba.has(tabObj.id) || (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.has(tabObj.id)) || (self.jusgovSidePanelAbasForcadas && self.jusgovSidePanelAbasForcadas.has(tabObj.id));
    if (!habilitar && tabObj.id) {
        const ancs = obterAncestralidadeGuia(tabObj.id);
        habilitar = ancs.some((anc) =>
            (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.has(anc)) ||
            (self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.has(anc)) ||
            (self.jusgovSidePanelFamiliaAtiva && Number(self.jusgovSidePanelFamiliaAtiva.tabPaiId) === anc)
        );
    }
    if (!habilitar && /^https?:\/\//i.test(url)) {
        const cats = await obterCatalogoContextosSidePanelSw(false);
        habilitar = cats.some((c) => urlCasaComContextoSidePanel(url, c));
    }
    try {
        if (habilitar) {
            await chrome.sidePanel.setOptions({ tabId: tabObj.id, path: 'src/cfg/sidepanel.html', enabled: true });
        } else {
            await chrome.sidePanel.setOptions({ tabId: tabObj.id, enabled: false });
        }
    } catch (_) { }
    return habilitar;
}

async function sincronizarVisibilidadeSidePanelTodasAbas(forcarCatalogo = false) {
    if (typeof chrome === 'undefined' || !chrome.sidePanel || typeof chrome.sidePanel.setOptions !== 'function') return;
    /* ADR-071: Desabilita o Painel Lateral por padrão em guias sem contexto de automação */
    try { await chrome.sidePanel.setOptions({ enabled: false }); } catch (_) { }
    await obterCatalogoContextosSidePanelSw(forcarCatalogo);
    if (!chrome.tabs || typeof chrome.tabs.query !== 'function') return;
    const abas = await chrome.tabs.query({}).catch(() => []);
    for (let i = 0; i < (abas || []).length; i++) {
        await sincronizarVisibilidadeSidePanelAba(abas[i]);
    }
}
sincronizarVisibilidadeSidePanelTodasAbas(false).catch(() => { });

function broadcastParaSidePanels(payload) {
    if (!self.jusgovSidePanelPortasSet || self.jusgovSidePanelPortasSet.size === 0) return;
    Array.from(self.jusgovSidePanelPortasSet).forEach((p) => {
        try { p.postMessage(payload); } catch (_) {
            self.jusgovSidePanelPortasSet.delete(p);
            self.jusgovSidePanelPortas = self.jusgovSidePanelPortasSet.size;
        }
    });
}

function notificarAbasPresencaSidePanel(ativo, tabIdEspecifico = null) {
    if (typeof chrome === 'undefined' || !chrome.tabs) return;
    const enviar = (tId) => {
        try {
            chrome.tabs.sendMessage(tId, { acao: 'AUTOMATE_SIDEPANEL_PRESENCA_ALTERADA', ativo: Boolean(ativo) }, () => {
                if (chrome.runtime) void chrome.runtime.lastError;
            });
        } catch (_) { }
    };
    if (tabIdEspecifico) { enviar(tabIdEspecifico); return; }
    if (typeof chrome.tabs.query !== 'function') return;
    chrome.tabs.query({}, (abas) => {
        if (chrome.runtime && chrome.runtime.lastError) return;
        (abas || []).forEach((a) => {
            if (a && a.id && a.url && /^https?:\/\//i.test(a.url)) enviar(a.id);
        });
    });
}

/* ADR-082 / ARQ-112: Switch Transparente Persistente do StudioMessageBus por tabId (studio-ui:<tabId> <-> studio-content:<tabId>) */
self.jusgovStudioPorts = new Map(); // tabId -> { uiPorts: Set<Port>, contentPort: Port|null, ultimosEventos: Array }

if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onConnect) {
    chrome.runtime.onConnect.addListener((port) => {
        if (!port || !port.name) return;

        /* 0) Canal Oficial do Barramento Observer (`JUSGOV_OBSERVER::<perfil>`) — ADR-116 */
        if (port.name.startsWith('JUSGOV_OBSERVER::')) {
            const perfilObs = port.name.split('::')[1] || 'studio';
            const monObs = obterInstanciaMonitorAutomateGlobal();
            if (monObs) {
                monObs.inicializar().catch(() => { });
                const portIdObs = monObs.conectarConsumidorPorta(port, perfilObs);
                if (port.onMessage && typeof port.onMessage.addListener === 'function') {
                    port.onMessage.addListener((pkt) => {
                        if (!pkt || typeof pkt !== 'object') return;
                        if (pkt.acao === 'OBSERVER_ATUALIZAR_FILTRO' && Array.isArray(pkt.topicos) && monObs.observer && typeof monObs.observer.atualizarTopicosPorta === 'function') {
                            monObs.observer.atualizarTopicosPorta(portIdObs, pkt.topicos);
                        }
                    });
                }
            }
            return;
        }

        /* 1) Canal Persistente ChromePortBridge (studio-ui:<tabId> <-> studio-content:0) */
        if (port.name.startsWith('studio-ui:') || port.name.startsWith('studio-content:')) {
            const partes = port.name.split(':');
            const role = partes[0];
            const rawTabId = Number(partes[1] || 0);
            const tabId = role === 'studio-content'
                ? Number((port.sender && port.sender.tab && port.sender.tab.id) || rawTabId || 0)
                : rawTabId;
            if (!tabId) return;

            if (!self.jusgovStudioPorts.has(tabId)) {
                self.jusgovStudioPorts.set(tabId, { uiPorts: new Set(), contentPorts: new Set(), ultimosEventos: [] });
            }
            const pair = self.jusgovStudioPorts.get(tabId);

            if (role === 'studio-ui') {
                pair.uiPorts.add(port);
                /* Se a guia ainda não tem nenhum Content Port conectado (aba pré-existente), garante injeção segura sob demanda */
                if (pair.contentPorts.size === 0 && instanciaInjecao && typeof instanciaInjecao.agendarInjecaoSeguraNaAba === 'function') {
                    try { instanciaInjecao.agendarInjecaoSeguraNaAba(tabId, null, chrome); } catch (_) { }
                }
                if (Array.isArray(pair.ultimosEventos) && pair.ultimosEventos.length > 0) {
                    pair.ultimosEventos.slice(-30).forEach((evCached) => {
                        try { port.postMessage(evCached); } catch (_) { }
                    });
                }
            } else if (role === 'studio-content') {
                pair.contentPorts.add(port);
            }

            port.onMessage.addListener((packet) => {
                if (!packet || typeof packet !== 'object') return;
                if (role === 'studio-ui') {
                    /* Encaminha comandos da UI para todos os frames (topo + iframes) conectados daquela aba */
                    pair.contentPorts.forEach((cPort) => {
                        try { cPort.postMessage(packet); } catch (_) { pair.contentPorts.delete(cPort); }
                    });
                    if (packet.kind === 'EVENT') {
                        pair.uiPorts.forEach((otherUi) => {
                            if (otherUi !== port) {
                                try { otherUi.postMessage(packet); } catch (_) { pair.uiPorts.delete(otherUi); }
                            }
                        });
                    }
                } else {
                    if (packet.kind === 'EVENT') {
                        pair.ultimosEventos.push(packet);
                        if (pair.ultimosEventos.length > 60) pair.ultimosEventos.shift();
                    }
                    pair.uiPorts.forEach((uiP) => {
                        try { uiP.postMessage(packet); } catch (_) { pair.uiPorts.delete(uiP); }
                    });
                }
            });

            port.onDisconnect.addListener(() => {
                if (role === 'studio-ui') pair.uiPorts.delete(port);
                if (role === 'studio-content') pair.contentPorts.delete(port);
                if (pair.uiPorts.size === 0 && pair.contentPorts.size === 0) self.jusgovStudioPorts.delete(tabId);
            });
            return;
        }

        /* 2) Hub Global legado/paralelo do Painel Lateral (jusgov-sidepanel-live) */
        if (port.name !== 'jusgov-sidepanel-live') return;
        const estavaFechado = self.jusgovSidePanelPortasSet.size === 0;
        self.jusgovSidePanelPortasSet.add(port);
        self.jusgovSidePanelPortas = self.jusgovSidePanelPortasSet.size;
        /* Envia imediatamente o último snapshot e evento de debug em cache para renderização sem delay */
        try {
            const snaps = {};
            self.jusgovMonitorSnapshotPorAba.forEach((v, k) => { snaps[k] = v; });
            const dbgs = {};
            self.jusgovUltimoDebugEventoPorAba.forEach((v, k) => { dbgs[k] = v; });
            port.postMessage({ tipo: 'INIT_GLOBAL', snapshotsPorAba: snaps, debugPorAba: dbgs });
        } catch (_) { }
        if (estavaFechado) notificarAbasPresencaSidePanel(true);
        else {
            chrome.tabs.query({ active: true, windowType: 'normal' }, (abas) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                (abas || []).forEach((a) => { if (a && a.id && a.url && /^https?:\/\//i.test(a.url)) notificarAbasPresencaSidePanel(true, a.id); });
            });
        }
        port.onDisconnect.addListener(() => {
            self.jusgovSidePanelPortasSet.delete(port);
            self.jusgovSidePanelPortas = self.jusgovSidePanelPortasSet.size;
            if (self.jusgovSidePanelPortasSet.size === 0) {
                notificarAbasPresencaSidePanel(false);
            }
        });
    });
}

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
        /* ADR-066 / ADR-073: Abertura obrigatória na guia atual (com ou sem contexto), preservando User Gesture e mantendo a guia atual intacta */
        if (menuId === 'abrir-painel-lateral' || menuId === 'automate-ctx-sidepanel') {
            const tabAlvoId = (tab && tab.id) ? Number(tab.id) : 0;
            const winAlvoId = (tab && tab.windowId) ? Number(tab.windowId) : 0;
            if (tabAlvoId > 0) {
                if (self.jusgovSidePanelAbasForcadas) self.jusgovSidePanelAbasForcadas.add(tabAlvoId);
                if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                    chrome.sidePanel.setOptions({ tabId: tabAlvoId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
                }
                if (chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({
                        jusgovSidePanelDebugAlvo: {
                            tabId: tabAlvoId,
                            url: (tab && tab.url) || '',
                            titulo: (tab && tab.title) || '',
                            contextoId: '',
                            forcarAbaAtual: true,
                            ts: Date.now()
                        }
                    }).catch(() => { });
                }
                broadcastParaSidePanels({
                    tipo: 'FORCAR_ABA_ATUAL',
                    tabId: tabAlvoId,
                    url: (tab && tab.url) || '',
                    titulo: (tab && tab.title) || ''
                });
            }
            if (chrome.sidePanel && typeof chrome.sidePanel.open === 'function') {
                const abrirPorTab = () => tabAlvoId ? chrome.sidePanel.open({ tabId: tabAlvoId }) : Promise.reject(new Error('sem_tab'));
                const abrirPorWin = () => winAlvoId ? chrome.sidePanel.open({ windowId: winAlvoId }) : Promise.reject(new Error('sem_win'));
                abrirPorTab().catch(() => abrirPorWin()).catch(() => {
                    if (instanciaLibBackground && typeof instanciaLibBackground.tratarMensagemGeral === 'function') {
                        instanciaLibBackground.tratarMensagemGeral({
                            acao: 'AUTOMATE_ABRIR_SIDEPANEL',
                            tabId: tabAlvoId || null,
                            windowId: winAlvoId || null,
                            modoInicial: 'debug'
                        }, { tab }, () => { }, chrome);
                    }
                });
                return;
            }
        }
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
    if (namespace === 'local' && changes && (changes.jusgovAutomateCatalogoMonitor || changes.jusgovAutomateContextosUsuario || changes.jusgovAutomateContextosOcultos || changes.jusgovAutomateContextosExcluidos)) {
        sincronizarVisibilidadeSidePanelTodasAbas(true).catch(() => { });
    }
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
    if (!msg || typeof msg !== 'object') return false;
    /* ADR-068: Hub Global — repassa snapshots do Monitor e eventos de Debug em tempo real para todos os Side Panels conectados */
    if (msg.acao === 'AUTOMATE_SIDEPANEL_PUBLICAR_SNAPSHOT') {
        const tabIdPub = Number((sender && sender.tab && sender.tab.id) || msg.tabId || 0);
        if (tabIdPub > 0 && msg.snapshot) {
            self.jusgovMonitorSnapshotPorAba.set(tabIdPub, msg.snapshot);
            if (msg.snapshot.ok && chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                chrome.sidePanel.setOptions({ tabId: tabIdPub, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
            }
            broadcastParaSidePanels({ tipo: 'SNAPSHOT_MONITOR', tabId: tabIdPub, snapshot: msg.snapshot });
        }
        sendResponse({ ok: true, portas: self.jusgovSidePanelPortas || 0 });
        return false;
    }
    if (msg.acao === 'AUTOMATE_ENGINE_DEBUG_EVENT' || msg.type === 'ENGINE_DEBUG_EVENT') {
        const tabIdDbg = Number((sender && sender.tab && sender.tab.id) || msg.tabId || 0);
        const regAnt = self.jusgovUltimoDebugEventoPorAba.get(tabIdDbg) || { ultimoEvento: null, historico: [] };
        regAnt.ultimoEvento = msg;
        regAnt.ts = Date.now();
        regAnt.historico.unshift({
            ts: msg.ts || Date.now(),
            event: msg.event || '',
            nodeId: msg.nodeId || '',
            nodeType: msg.nodeType || '',
            linha: msg.linha || 0,
            trecho: msg.trecho || '',
            erro: msg.erro || '',
            resultado: msg.resultado
        });
        if (regAnt.historico.length > 60) regAnt.historico.length = 60;
        if (tabIdDbg > 0) self.jusgovUltimoDebugEventoPorAba.set(tabIdDbg, regAnt);
        broadcastParaSidePanels({ tipo: 'DEBUG_EVENT', tabId: tabIdDbg, evento: msg });
        return false;
    }
    if (msg.acao === 'AUTOMATE_PUBLICAR_ESTADO_BOLINHA') {
        const tabPaiPub = Number((sender && sender.tab && sender.tab.id) || msg.tabId || 0);
        if (tabPaiPub > 0 && msg.estadoBolinha) {
            propagarEstadoBolinhaParaFilhas(tabPaiPub, msg.estadoBolinha).catch(() => { });
        }
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'AUTOMATE_SOLICITAR_ESPELHO_PAI') {
        const tReq = Number((sender && sender.tab && sender.tab.id) || msg.tabId || 0);
        resolverFamiliaContextoGuia(tReq, msg.contextoId || '', 0).then((fam) => {
            const estP = (fam && fam.tabPaiId && self.jusgovBolinhaEstadoPorPai) ? (self.jusgovBolinhaEstadoPorPai.get(fam.tabPaiId) || null) : null;
            const snP = (fam && fam.tabPaiId && self.jusgovMonitorSnapshotPorAba) ? (self.jusgovMonitorSnapshotPorAba.get(fam.tabPaiId) || null) : null;
            const estadoPai = estP || (snP && snP.ok ? {
                tabPaiId: fam.tabPaiId,
                contextoId: snP.contextoId || fam.contextoId || '',
                contextoNome: snP.contextoNome || fam.contextoId || '',
                executando: Boolean(snP.executando),
                pausado: Boolean(snP.pausado),
                temErroParser: Array.isArray(snP.errosParser) && snP.errosParser.length > 0,
                modo: snP.modo || 'Silente',
                status: snP.status || 'Pronto',
                substatus: snP.substatus || '',
                tooltip: `${snP.status || 'Pronto'}${snP.substatus ? ' > ' + snP.substatus : ''}`
            } : (fam && fam.ehFilha && fam.tabPaiId ? {
                tabPaiId: fam.tabPaiId,
                contextoId: fam.contextoId || '',
                contextoNome: fam.contextoId || 'Automação',
                executando: true,
                pausado: false,
                temErroParser: false,
                modo: 'Silente',
                status: 'Ativo',
                substatus: 'Guia Filha vinculada ao Pai',
                tooltip: `${fam.contextoId || 'Automação'} > Guia Filha`
            } : null));
            sendResponse({ ok: Boolean(estadoPai), ehFilha: Boolean(fam && fam.ehFilha), tabPaiId: (fam && fam.tabPaiId) || 0, contextoId: (fam && fam.contextoId) || '', estadoPai });
        }).catch(() => sendResponse({ ok: false, ehFilha: false, tabPaiId: 0, estadoPai: null }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_RESOLVER_GUIA_PAI') {
        const tReq = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        resolverFamiliaContextoGuia(tReq, msg.contextoId || '', Number(msg.tabPaiHint || 0))
            .then((fam) => sendResponse(Object.assign({ ok: true }, fam)))
            .catch(() => sendResponse({ ok: false, tabPaiId: tReq, ehFilha: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_ATIVAR_FAMILIA_SIDEPANEL') {
        const tReq = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        ativarSidePanelFamiliaCompleta(tReq, msg.contextoId || '', {
            modoInicial: msg.modoInicial || 'dividir',
            tabPaiHint: Number(msg.tabPaiId || 0),
            autoStart: Boolean(msg.autoStart)
        }).then((fam) => sendResponse(Object.assign({ ok: true }, fam)))
          .catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'JUSGOV_STOP_E_CLEAN_TOTAL_SESSAO') {
        executarStopECleanGlobalSessao(String(msg.motivo || 'lixeira_fabrica'), {
            limparCacheConfig: msg.limparCacheConfig !== false
        }).then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_SIDEPANEL_SELECIONAR_CONTEXTO_STUDIO') {
        const ctxAlvoS = String(msg.contextoId || '').trim();
        (async () => {
            if (!ctxAlvoS) return { ok: false };
            let tabMatchId = 0;
            let snapMatch = null;
            self.jusgovMonitorSnapshotPorAba.forEach((sn, tid) => {
                if (!tabMatchId && sn && sn.ok && sn.contextoId === ctxAlvoS) {
                    tabMatchId = Number(tid);
                    snapMatch = sn;
                }
            });
            if (!tabMatchId && chrome.tabs && typeof chrome.tabs.query === 'function') {
                const cats = await obterCatalogoContextosSidePanelSw(false);
                const defC = cats.find((c) => c && c.id === ctxAlvoS);
                if (defC) {
                    const abas = await chrome.tabs.query({}).catch(() => []);
                    const hit = (abas || []).find((a) => a && a.id && urlCasaComContextoSidePanel(a.url, defC));
                    if (hit) tabMatchId = hit.id;
                }
            }
            if (tabMatchId > 0) {
                if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                    chrome.sidePanel.setOptions({ tabId: tabMatchId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
                }
                if (chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({ jusgovSidePanelUltimoAlvo: { tabId: tabMatchId, contextoId: ctxAlvoS, ts: Date.now() } }).catch(() => { });
                }
                broadcastParaSidePanels({ tipo: 'SELECIONAR_CONTEXTO_STUDIO', contextoId: ctxAlvoS, tabId: tabMatchId, snapshot: snapMatch });
                if (self.jusgovSidePanelPortasSet && self.jusgovSidePanelPortasSet.size > 0) {
                    notificarAbasPresencaSidePanel(true, tabMatchId);
                }
            }
            return { ok: Boolean(tabMatchId), tabId: tabMatchId };
        })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (typeof msg.acao !== 'string') return false;
    const coletarSnapshotModulosSw = () => {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const wdtPar = obterInstanciaWatchdogParalelo();
        const offSt = (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.obterStatus === 'function')
            ? instanciaOffscreen.obterStatus()
            : { modulosAtivos: [], tarefasEmAndamento: 0 };
        const obsStats = (mon && mon.observer && typeof mon.observer.obterEstatisticas === 'function') ? mon.observer.obterEstatisticas() : {};
        const wpRes = (wdtPar && typeof wdtPar.obterResumo === 'function') ? wdtPar.obterResumo() : {};
        const uiObs = wpRes.observadorInterface || {};
        const abasUi = uiObs.abasObservadas ? Object.keys(uiObs.abasObservadas).length : 0;
        const temSessao = (typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas && sessoesAutomateAtivas.size > 0);
        return {
            monitor_global: { funcional: Boolean(mon), rodando: Boolean(mon) },
            observer_barramento: { funcional: Boolean(mon && mon.observer), rodando: Boolean(mon && mon.observer && ((obsStats.totalPortas || 0) > 0 || true)) },
            watchdog_primario: { funcional: Boolean(mon && mon.watchdog), rodando: Boolean(mon && mon.watchdog) },
            watchdog_paralelo: { funcional: Boolean(wdtPar), rodando: Boolean(wdtPar) },
            observador_interface: { funcional: true, rodando: abasUi > 0, ultimoHeartbeatTs: Number(uiObs.ultimoHeartbeatTs || 0) },
            observabilidade_otel: { funcional: Boolean(mon && mon._otel), rodando: Boolean(mon && mon._otel) },
            offscreen_host: { funcional: Boolean(typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen), rodando: Boolean((offSt.modulosAtivos || []).length > 0 || (offSt.tarefasEmAndamento || 0) > 0) },
            pipe_engine: { funcional: typeof self.JusGovMarcaPipeEngine === 'function', rodando: typeof self.JusGovMarcaPipeEngine === 'function' },
            pipe_mv3_bridge: { funcional: typeof self.JusGovMarcaPipeMv3Bridge === 'function', rodando: typeof self.JusGovMarcaPipeMv3Bridge === 'function' },
            motor_fluxo: { funcional: true, rodando: temSessao },
            lib_config: { funcional: Boolean(typeof instanciaConfig !== 'undefined' && instanciaConfig), rodando: Boolean(typeof instanciaConfig !== 'undefined' && instanciaConfig) },
            mod_produt: { funcional: Boolean(typeof instanciaModuloProdutividade !== 'undefined' && instanciaModuloProdutividade), rodando: Boolean(typeof instanciaModuloProdutividade !== 'undefined' && instanciaModuloProdutividade) },
            mod_navegador: { funcional: Boolean(typeof instanciaModuloNavegador !== 'undefined' && instanciaModuloNavegador), rodando: Boolean(typeof instanciaModuloNavegador !== 'undefined' && instanciaModuloNavegador) },
            mod_manut: { funcional: Boolean(typeof instanciaModuloManutencao !== 'undefined' && instanciaModuloManutencao), rodando: Boolean(typeof instanciaModuloManutencao !== 'undefined' && instanciaModuloManutencao) }
        };
    };
    const anexarOffscreenSaude = (saudeObj) => {
        if (!saudeObj || typeof saudeObj !== 'object') return saudeObj;
        try {
            if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.obterStatus === 'function') {
                saudeObj.offscreen = instanciaOffscreen.obterStatus();
            }
            const wdtParS = obterInstanciaWatchdogParalelo();
            if (wdtParS && typeof wdtParS.obterResumo === 'function') {
                saudeObj.watchdogParalelo = wdtParS.obterResumo();
            }
            const hcInv = obterInstanciaHealthCentral();
            const snapSw = coletarSnapshotModulosSw();
            if (hcInv && typeof hcInv.obterInventarioModulos === 'function') {
                Object.keys(snapSw).forEach((idS) => hcInv.receberRelatoPassivo(idS, Object.assign({ heartbeat: Boolean(snapSw[idS].rodando) }, snapSw[idS])));
                saudeObj.healthCentral = hcInv.obterResumo();
                saudeObj.modulosOnline = hcInv.obterInventarioModulos();
            } else {
                const monInv = obterInstanciaMonitorAutomateGlobal();
                if (monInv && typeof monInv.obterInventarioModulosOnline === 'function') {
                    saudeObj.modulosOnline = monInv.obterInventarioModulosOnline(snapSw);
                }
            }
        } catch (_) { }
        return saudeObj;
    };
    if (msg.acao === 'AUTOMATE_MONITOR_OBTER_SAUDE') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        garantirHidratacaoGenealogiaESessoes().then(async () => {
            if (mon) await mon.inicializar();
            sendResponse({ ok: true, saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        }).catch(() => sendResponse({ ok: false, saude: null }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_PUBLICAR_DIAGNOSTICO') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        if (mon) {
            const tabOrigDiag = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
            const pDiag = Object.assign({ tabId: tabOrigDiag }, msg.diagnostico || msg);
            mon.registrarDiagnostico(pDiag);
            const hcD = obterInstanciaHealthCentral();
            if (hcD && typeof hcD.receberRelatoPassivo === 'function') hcD.receberRelatoPassivo(pDiag.moduloId || pDiag.origem, pDiag);
        }
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_PUBLICAR_COMPILACAO') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        if (mon) {
            mon.publicarResultadoCompilacao(msg.contextoId || 'padrao', msg.resultado || {});
        }
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_REPORTAR_EXECUCAO') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const tabRes = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        const reg = mon ? mon.registrarResultadoExecucao(Object.assign({ tabId: tabRes }, msg.resultado || msg.payload || msg)) : null;
        sendResponse({ ok: Boolean(reg), registro: reg });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_REGISTRAR_AUTOCURA') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const reg = mon ? mon.registrarAlertaAutoCura(msg.alerta || msg) : null;
        sendResponse({ ok: Boolean(reg), alerta: reg });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_LIMPAR_FILA') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const okL = mon && typeof mon.limparFila === 'function' ? mon.limparFila(String(msg.topico || 'erros')) : false;
        sendResponse({ ok: Boolean(okL), saude: mon ? mon.obterResumoSaude() : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_FORCAR_WATCHDOG') {
        executarTickWatchdogMonitorAutomate().then((relW) => {
            const mon = obterInstanciaMonitorAutomateGlobal();
            sendResponse({ ok: true, watchdog: relW, saude: mon ? mon.obterResumoSaude() : null });
        }).catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_RESETAR_CIRCUIT_BREAKER') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const okR = mon && typeof mon.resetarCircuitBreaker === 'function' ? mon.resetarCircuitBreaker(String(msg.contextoId || '')) : false;
        sendResponse({ ok: Boolean(okR), saude: mon ? mon.obterResumoSaude() : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_SILENCIAR_CODIGO') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const okS = mon && typeof mon.silenciarCodigo === 'function' ? mon.silenciarCodigo(String(msg.codigo || ''), msg.silenciar !== false) : false;
        sendResponse({ ok: Boolean(okS), saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_REPORTAR_BUG_MODULO') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const regM = mon && typeof mon.registrarEventoModulo === 'function'
            ? mon.registrarEventoModulo(msg.moduloId || msg.origem || 'monitor_global', {
                ehBugProprio: msg.ehBugProprio !== false,
                ehErroFuncional: Boolean(msg.ehErroFuncional),
                mensagem: String(msg.mensagem || 'Bug interno reportado'),
                funcional: typeof msg.funcional === 'boolean' ? msg.funcional : undefined,
                rodando: typeof msg.rodando === 'boolean' ? msg.rodando : undefined
            })
            : null;
        sendResponse({ ok: Boolean(regM), modulo: regM });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_DESILENCIAR_TODOS') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const okD = mon && typeof mon.limparSilenciados === 'function' ? mon.limparSilenciados() : false;
        sendResponse({ ok: Boolean(okD), saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_OFFSCREEN_PING') {
        (async () => {
            const mon = obterInstanciaMonitorAutomateGlobal();
            const ping = (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function')
                ? await instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_PING', { timeoutMs: 5000 }, chrome)
                : { ok: false, erro: 'offscreen_indisponivel' };
            const saudeOut = mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : {};
            if (saudeOut && saudeOut.offscreen) saudeOut.offscreen.ultimoPing = ping;
            sendResponse({ ok: Boolean(ping && ping.ok), ping, saude: saudeOut });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    /* Status publico datado+hora do Watchdog e do Health (ARQ-131) */
    if (msg.acao === 'AUTOMATE_WATCHDOG_STATUS_PUBLICO') {
        const wdtPub = typeof self.obterInstanciaWatchdogParaleloAutomate === 'function' ? self.obterInstanciaWatchdogParaleloAutomate() : self.JusGovInstanciaWatchdogParalelo;
        sendResponse({ ok: true, statusPublico: (wdtPub && typeof wdtPub.obterStatusPublicoModulos === 'function') ? wdtPub.obterStatusPublicoModulos() : null });
        return true;
    }
    if (msg.acao === 'AUTOMATE_HEALTH_STATUS_PUBLICO') {
        const hcPub = typeof self.obterInstanciaHealthCentralAutomate === 'function' ? self.obterInstanciaHealthCentralAutomate() : self.JusGovInstanciaHealthCentral;
        sendResponse({ ok: true, statusPublico: (hcPub && typeof hcPub.obterStatusPublicoErros === 'function') ? hcPub.obterStatusPublicoErros() : null });
        return true;
    }
    if (msg.acao === 'AUTOMATE_HEALTH_SONDAR_AGORA') {
        (async () => {
            const hc = obterInstanciaHealthCentral();
            const mon = obterInstanciaMonitorAutomateGlobal();
            const snapAt = coletarSnapshotModulosSw();
            const resH = hc && typeof hc.executarSondagemParalela === 'function' ? await hc.executarSondagemParalela(snapAt) : null;
            /* ADR-122: Sincroniza segunda via (espelho) no Offscreen com isolamento de falha */
            try {
                if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
                    await instanciaOffscreen.enviarParaModulo('supervisao', 'OFFSCREEN_SUPERVISAO_SYNC', { snapshotSw: snapAt, timeoutMs: 4000 }, chrome).catch(() => null);
                }
            } catch (_) { }
            sendResponse({ ok: true, healthCentral: resH, saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_COMUNICACAO_ENVIAR') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const obs = mon && mon.observer;
        if (!obs || typeof obs.enviarComunicacao !== 'function') {
            sendResponse({ ok: false, ackRecebimento: false, erro: 'comunicacao_indisponivel' });
            return false;
        }
        const modoAviso = msg.modoAvisoEntrega || (msg.solicitarConfirmacaoRepasse ? 'ativo' : undefined);
        const solicitarRep = Boolean(msg.solicitarConfirmacaoRepasse || modoAviso === 'ativo' || modoAviso === 'ambos');
        const ack = obs.enviarComunicacao({
            origem: msg.origem || (sender && sender.tab ? `tab_${sender.tab.id}` : 'externo'),
            owner: String(msg.owner || msg.origem || (sender && sender.tab ? `tab_${sender.tab.id}` : 'externo')).trim(),
            destino: msg.destino || '*',
            acao: msg.subacao || msg.tipo || 'evento',
            payload: msg.payload || {},
            eventoUid: msg.eventoUid || '',
            eventHash: msg.eventHash || '',
            modoAvisoEntrega: modoAviso,
            ttlAvisoMs: msg.ttlAvisoMs,
            timeoutRepasseMs: msg.timeoutRepasseMs,
            solicitarConfirmacaoRepasse: solicitarRep
        });
        if (solicitarRep && ack && ack.promessaRepasse && typeof ack.promessaRepasse.then === 'function') {
            ack.promessaRepasse.then((rep) => {
                sendResponse({
                    ok: Boolean(ack.ok),
                    ackRecebimento: Boolean(ack.ackRecebimento),
                    deduplicado: Boolean(ack.deduplicado),
                    eventoUid: ack.eventoUid,
                    eventHash: ack.eventHash,
                    owner: ack.owner || '',
                    dataMensagemIso: ack.dataMensagemIso || new Date().toISOString(),
                    ackRepasse: rep
                });
            }).catch(() => sendResponse({ ok: Boolean(ack.ok), ackRecebimento: Boolean(ack.ackRecebimento), eventoUid: ack.eventoUid, ackRepasse: { ok: false } }));
            return true;
        }
        sendResponse({
            ok: Boolean(ack && ack.ok),
            ackRecebimento: Boolean(ack && ack.ackRecebimento),
            deduplicado: Boolean(ack && ack.deduplicado),
            eventoUid: ack && ack.eventoUid,
            eventHash: ack && ack.eventHash
        });
        return false;
    }
    if (msg.acao === 'AUTOMATE_COMUNICACAO_CONSULTAR_ENTREGA') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const obs = mon && mon.observer;
        const resQ = (obs && typeof obs.consultarAvisoEntrega === 'function')
            ? obs.consultarAvisoEntrega(msg.eventoUid || msg.uid, Boolean(msg.consumir))
            : { ok: false, encontrado: false, erro: 'comunicacao_indisponivel' };
        sendResponse(resQ);
        return false;
    }
    if (msg.acao === 'AUTOMATE_COMUNICACAO_NEGOCIAR_POLITICA') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const obs = mon && mon.observer;
        const resN = (obs && typeof obs.negociarPoliticaComunicacao === 'function')
            ? obs.negociarPoliticaComunicacao(msg.moduloId || msg.origem, msg.proposta || msg)
            : { ok: false, erro: 'comunicacao_indisponivel' };
        sendResponse(resN);
        return false;
    }
    if (msg.acao === 'AUTOMATE_HEALTH_ABORT_MODULO') {
        const hc = obterInstanciaHealthCentral();
        const wp = obterInstanciaWatchdogParalelo();
        const modIdAb = String(msg.moduloId || msg.origem || 'desconhecido');
        const motAb = String(msg.motivo || msg.mensagem || 'abort_modulo');
        const dadosAb = Object.assign({
            ehBugProprio: msg.ehBugProprio !== false,
            codigo: String(msg.codigo || 'MODULO_ABORT'),
            mensagem: motAb,
            eventoUid: msg.eventoUid || '',
            eventHash: msg.eventHash || '',
            tabId: Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0)
        }, msg.detalhes || {});
        if (hc && typeof hc.receberRelatoPassivo === 'function') hc.receberRelatoPassivo(modIdAb, dadosAb);
        if (wp && typeof wp.registrarFechamentoIndevido === 'function') wp.registrarFechamentoIndevido(modIdAb, motAb, dadosAb);
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'AUTOMATE_HEALTH_REPORTAR_MODULO') {
        const hc = obterInstanciaHealthCentral();
        const regH = hc && typeof hc.receberRelatoPassivo === 'function' ? hc.receberRelatoPassivo(msg.moduloId || msg.origem, msg.dados || msg) : null;
        sendResponse({ ok: Boolean(regH), modulo: regH });
        return false;
    }
    if (msg.acao === 'AUTOMATE_WATCHDOG_PARALELO_VERIFICAR_AGORA') {
        (async () => {
            const wdtPar = obterInstanciaWatchdogParalelo();
            const mon = obterInstanciaMonitorAutomateGlobal();
            const relP = wdtPar && typeof wdtPar.executarCicloParalelo === 'function' ? await wdtPar.executarCicloParalelo() : null;
            sendResponse({ ok: true, watchdogParalelo: relP, saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_WATCHDOG_PARALELO_LIMPAR_LOGS') {
        const wdtPar = obterInstanciaWatchdogParalelo();
        const mon = obterInstanciaMonitorAutomateGlobal();
        const okL = wdtPar && typeof wdtPar.limparLogsIndevidos === 'function' ? wdtPar.limparLogsIndevidos() : false;
        sendResponse({ ok: Boolean(okL), saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_WATCHDOG_PARALELO_EVENTO_UI') {
        const wdtPar = obterInstanciaWatchdogParalelo();
        const tabUi = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        const resUi = wdtPar && typeof wdtPar.receberEventoObservadorInterface === 'function'
            ? wdtPar.receberEventoObservadorInterface(msg.evento || msg, tabUi)
            : { ok: false };
        sendResponse(resUi);
        return false;
    }
    if (msg.acao === 'AUTOMATE_WATCHDOG_PARALELO_REGISTRAR_CRITICO') {
        const wdtPar = obterInstanciaWatchdogParalelo();
        const regP = wdtPar && typeof wdtPar.registrarProcessoCritico === 'function'
            ? wdtPar.registrarProcessoCritico(msg.id || msg.processoId, msg.opcoes || msg)
            : null;
        sendResponse({ ok: Boolean(regP), processoId: regP ? regP.id : null });
        return false;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_OFFSCREEN_FECHAR') {
        (async () => {
            const mon = obterInstanciaMonitorAutomateGlobal();
            const fechou = (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.fecharSeOcioso === 'function')
                ? await instanciaOffscreen.fecharSeOcioso(chrome, true)
                : false;
            sendResponse({ ok: true, fechou: Boolean(fechou), saude: mon ? anexarOffscreenSaude(mon.obterResumoSaude()) : null });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_PIPELINE_PUBLICAR_TELEMETRIA' || msg.acao === 'AUTOMATE_PIPELINE_OBTER_ESTADO') {
        if (!self.__jusGovPipelineTelemetriaSw) {
            self.__jusGovPipelineTelemetriaSw = {
                mestreEscravoPorCtx: {},
                automatoEstadoPorCtx: {},
                eventosRecentes: [],
                atualizadoEm: 0
            };
        }
        const stPipe = self.__jusGovPipelineTelemetriaSw;
        if (msg.acao === 'AUTOMATE_PIPELINE_PUBLICAR_TELEMETRIA') {
            const cId = String(msg.contextoId || 'padrao');
            if (msg.mestreEscravo) stPipe.mestreEscravoPorCtx[cId] = msg.mestreEscravo;
            if (msg.automatoEstado) stPipe.automatoEstadoPorCtx[cId] = msg.automatoEstado;
            stPipe.eventosRecentes.push({
                ts: Date.now(),
                origem: String(msg.origem || 'runtime'),
                contextoId: cId,
                eventoTipo: String(msg.eventoTipo || (msg.automatoEstado && msg.automatoEstado.evento) || 'update')
            });
            if (stPipe.eventosRecentes.length > 60) stPipe.eventosRecentes.shift();
            stPipe.atualizadoEm = Date.now();
            sendResponse({ ok: true });
            return false;
        }
        const cFiltro = String(msg.contextoId || '');
        sendResponse({
            ok: true,
            mestreEscravo: cFiltro ? (stPipe.mestreEscravoPorCtx[cFiltro] || null) : stPipe.mestreEscravoPorCtx,
            automatoEstado: cFiltro ? (stPipe.automatoEstadoPorCtx[cFiltro] || null) : stPipe.automatoEstadoPorCtx,
            eventosRecentes: stPipe.eventosRecentes.slice(-25),
            atualizadoEm: stPipe.atualizadoEm
        });
        return false;
    }
    if (msg.acao === 'AUTOMATE_REPLAY_SALVAR_TRACE' || msg.acao === 'AUTOMATE_REPLAY_LISTAR_TRACES' || msg.acao === 'AUTOMATE_REPLAY_OBTER_TRACE' || msg.acao === 'AUTOMATE_REPLAY_LIMPAR') {
        if (!self.__jusGovReplayDebuggerSw && typeof self.JusGovAutomateReplayDebugger === 'function') {
            self.__jusGovReplayDebuggerSw = new self.JusGovAutomateReplayDebugger();
        }
        const repSw = self.__jusGovReplayDebuggerSw || null;
        if (!repSw) { sendResponse({ ok: false, traces: [], trace: null }); return false; }
        (async () => {
            if (msg.acao === 'AUTOMATE_REPLAY_SALVAR_TRACE') {
                const tr = Object.assign({}, msg.trace || {});
                if (!tr.tabId && sender && sender.tab && sender.tab.id) tr.tabId = sender.tab.id;
                const okS = await repSw.salvarTraceRecebido(tr);
                return { ok: okS };
            }
            if (msg.acao === 'AUTOMATE_REPLAY_LISTAR_TRACES') {
                const traces = await repSw.listarTraces({ contextoId: msg.contextoId || '', filtroStatus: msg.filtroStatus || 'todos', limite: msg.limite || 40 });
                return { ok: true, traces };
            }
            if (msg.acao === 'AUTOMATE_REPLAY_OBTER_TRACE') {
                const trace = await repSw.obterTrace(msg.traceId || '');
                return { ok: Boolean(trace), trace };
            }
            if (msg.acao === 'AUTOMATE_REPLAY_LIMPAR') {
                await repSw.limparTraces(msg.contextoId || '');
                return { ok: true };
            }
            return { ok: false };
        })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false, traces: [], trace: null }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_MONITOR_EXPORTAR_CSV') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        sendResponse({ ok: true, csv: mon ? mon.exportarResultadosCsv() : '' });
        return false;
    }
    if (msg.acao === 'AUTOMATE_WATCHDOG_HEARTBEAT') {
        const mon = obterInstanciaMonitorAutomateGlobal();
        const tabHb = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        const chaveHb = String(msg.chave || (`worker:${msg.contextoId || 'padrao'}:${tabHb}`));
        if (mon) mon.registrarHeartbeatWorker(chaveHb, { contextoId: msg.contextoId || '', tabId: tabHb, etapa: msg.etapa || '' });
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'AUTOMATE_LISTAR_ESTADO_MONITOR') {
        /* Retorna inventario completo de automacoes em execucao (Global/Local + filhas) e dormindo (aguardando guia-mae) */
        garantirHidratacaoGenealogiaESessoes().then(async () => {
            const todasAbas = (chrome.tabs && chrome.tabs.query) ? await chrome.tabs.query({}).catch(() => []) : [];
            const mapaAbas = new Map(todasAbas.filter((a) => a && a.id).map((a) => [a.id, a]));
            const stLoc = (chrome.storage && chrome.storage.local)
                ? await chrome.storage.local.get(['jusgovAutomateCatalogoMonitor', 'jusgovAutomateContextosCustom']).catch(() => ({}))
                : {};
            const catalogoBase = Array.isArray(stLoc && stLoc.jusgovAutomateCatalogoMonitor) ? stLoc.jusgovAutomateCatalogoMonitor : [];

            const executando = [];
            const contextosComSessaoAtiva = new Set();
            Array.from(sessoesAutomateAtivas.entries()).forEach(([chave, ses]) => {
                if (!ses || ses.ativo === false) return;
                const tabMae = Number(ses.tabMestreId || ses.tabOrigemId || 0);
                const abaMae = mapaAbas.get(tabMae);
                if (tabMae > 0 && todasAbas.length > 0 && !abaMae) {
                    sessoesAutomateAtivas.delete(chave);
                    return;
                }
                contextosComSessaoAtiva.add(ses.contextoId);
                const descVivos = tabMae > 0
                    ? obterDescendentesRecursivosGuia(tabMae).filter((d) => d && mapaAbas.has(d.tabId)).map((d) => ({
                        tabId: d.tabId,
                        profundidade: d.profundidade || 1,
                        titulo: String((mapaAbas.get(d.tabId) && mapaAbas.get(d.tabId).title) || ('Guia #' + d.tabId)).slice(0, 48),
                        url: String((mapaAbas.get(d.tabId) && mapaAbas.get(d.tabId).url) || '')
                    }))
                    : [];
                const metaCat = catalogoBase.find((c) => c && c.id === ses.contextoId) || {};
                executando.push({
                    chave,
                    contextoId: ses.contextoId,
                    nome: metaCat.nome || ses.contextoId,
                    escopoExecucao: ses.escopoExecucao || 'global_browser',
                    modoPartida: ses.modoPartida || 'manual_guia',
                    numeroInstancia: Number(ses.numeroInstancia || 1),
                    tabOrigemId: tabMae,
                    windowId: abaMae ? abaMae.windowId : 0,
                    tabTitulo: abaMae ? String(abaMae.title || '').slice(0, 48) : ses.contextoId,
                    estado: ses.estado || 'executando',
                    modo: ses.modo || 'Silente',
                    inicioTs: Number(ses.inicioTs || 0),
                    dataModificacao: String(metaCat.dataModificacao || ''),
                    guiasFilhas: descVivos
                });
            });

            /* Automações 'dormindo': contextos habilitados prontos aguardando abertura de uma guia-mãe compatível */
            const dormindo = [];
            catalogoBase.forEach((c) => {
                if (!c || !c.id || c.habilitado === false) return;
                if (contextosComSessaoAtiva.has(c.id)) return;
                const urlsBase = Array.isArray(c.urlsBase) ? c.urlsBase : [];
                const temGuiaCompativel = todasAbas.some((ab) => {
                    const u = String((ab && ab.url) || '').toLowerCase();
                    if (!u) return false;
                    return urlsBase.some((b) => {
                        const limpo = String(b || '').replace(/^https?:/i, '').replace(/\/+$/, '').toLowerCase();
                        return limpo && u.replace(/^https?:/i, '').includes(limpo);
                    });
                });
                if (!temGuiaCompativel || c.modoPartida === 'auto_url') {
                    dormindo.push({
                        contextoId: c.id,
                        nome: c.nome || c.id,
                        escopoExecucao: c.escopoExecucao || 'global_browser',
                        modoPartida: c.modoPartida || 'manual_guia',
                        urlsBase,
                        dataModificacao: String(c.dataModificacao || ''),
                        motivo: temGuiaCompativel ? 'Pronta na guia aberta (aguardando acionamento)' : 'Dormindo (aguardando abertura da guia-mãe)'
                    });
                }
            });

            const monPub = obterInstanciaMonitorAutomateGlobal();
            const payloadEst = { ok: true, executando, dormindo, totalExecutando: executando.length, totalDormindo: dormindo.length };
            if (monPub) {
                await monPub.inicializar();
                monPub.publicarEstadoSessoes(payloadEst);
                payloadEst.saude = monPub.obterResumoSaude();
            }
            sendResponse(payloadEst);
        }).catch(() => sendResponse({ ok: false, executando: [], dormindo: [] }));
        return true;
    }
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
            /* Garante registro atualizado do openerTabId na genealogia de guias */
            if (tId > 0 && sender && sender.tab && sender.tab.openerTabId && !mapaGenealogiaGuias.has(tId)) {
                mapaGenealogiaGuias.set(tId, { paiId: sender.tab.openerTabId, windowId: sender.tab.windowId || null, criadaEm: Date.now() });
                persistirSessoesAutomate();
            }
            const res = resolverAutorizacaoSessaoGuia(tId, msg.contextoId, msg.escopoExecucao, msg.modoPartida, Boolean(msg.ehSubtelaFilhaPassiva));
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

            /* Bloqueia qualquer tentativa de guia filha criar ou sobrescrever sessao mae */
            const ancestraisAtiv = tId > 0 ? obterAncestralidadeGuia(tId) : [];
            const sesGlobalEx = sessoesAutomateAtivas.get('global::' + ctxId);
            const ehFilhaDeGlobal = Boolean(sesGlobalEx && sesGlobalEx.ativo !== false && Number(sesGlobalEx.tabOrigemId) > 0 && Number(sesGlobalEx.tabOrigemId) !== tId && (ancestraisAtiv.includes(Number(sesGlobalEx.tabOrigemId)) || msg.ehSubtelaFilhaPassiva === true || msg.papelGuia === 'filha'));
            if (ehFilhaDeGlobal) {
                sendResponse({ ok: true, sessao: sesGlobalEx, ignoradoFilha: true });
                return;
            }
            for (let i = 0; i < ancestraisAtiv.length; i++) {
                const sesAnc = sessoesAutomateAtivas.get('guia::' + ctxId + '::' + ancestraisAtiv[i]);
                if (sesAnc && sesAnc.ativo !== false) {
                    sendResponse({ ok: true, sessao: sesAnc, ignoradoFilha: true });
                    return;
                }
            }
            if (msg.papelGuia === 'filha' || msg.ehSubtelaFilhaPassiva === true) {
                sendResponse({ ok: false, ignoradoFilha: true });
                return;
            }

            /* Regra multicontexto: contexto Global e instancia unica no navegador (proibido rodar 2 simultaneos) */
            if (escopo === 'global_browser' && sesGlobalEx && sesGlobalEx.ativo !== false && Number(sesGlobalEx.tabOrigemId) !== tId) {
                const abaTitularViva = sesGlobalEx.tabOrigemId ? await chrome.tabs.get(sesGlobalEx.tabOrigemId).catch(() => null) : null;
                if (abaTitularViva) {
                    sendResponse({ ok: true, sessao: sesGlobalEx, jaEmExecucaoGlobal: true });
                    return;
                }
            }

            /* Regra multicontexto: contexto Local numera cada guia-mae independente (#1, #2, ...) */
            const existenteMesmaChave = sessoesAutomateAtivas.get(chave);
            let numeroInstancia = (existenteMesmaChave && existenteMesmaChave.numeroInstancia) ? existenteMesmaChave.numeroInstancia : 1;
            if (!existenteMesmaChave && escopo === 'guia_mestre') {
                const numsUsados = new Set();
                sessoesAutomateAtivas.forEach((s) => {
                    if (s && s.contextoId === ctxId && s.escopoExecucao === 'guia_mestre') {
                        numsUsados.add(Number(s.numeroInstancia || 1));
                    }
                });
                while (numsUsados.has(numeroInstancia)) numeroInstancia++;
            }

            const ses = {
                chave,
                contextoId: ctxId,
                escopoExecucao: escopo,
                modoPartida: msg.modoPartida || 'manual_guia',
                tabMestreId: escopo === 'global_browser' ? 0 : tId,
                tabOrigemId: tId,
                numeroInstancia,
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

function resolverAutorizacaoSessaoGuia(tabId, contextoId, escopoCfg = 'global_browser', modoPartidaCfg = 'manual_guia', ehSubtelaFilhaPassiva = false) {
    const tId = Number(tabId);
    const ctxId = String(contextoId || '').trim();
    const escopo = escopoCfg === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
    const partida = modoPartidaCfg === 'auto_url' ? 'auto_url' : 'manual_guia';
    const ancestraisGlobal = obterAncestralidadeGuia(tId);

    const sesGlobal = sessoesAutomateAtivas.get('global::' + ctxId);
    if (sesGlobal && sesGlobal.ativo !== false) {
        const origemGlobalId = Number(sesGlobal.tabOrigemId || 0);
        const idxAncGlobal = origemGlobalId > 0 ? ancestraisGlobal.indexOf(origemGlobalId) : -1;
        /* Classifica corretamente guias filhas (por genealogia ou subtela filha passiva) vinculadas a sessao global ativa */
        if (origemGlobalId > 0 && tId !== origemGlobalId && (idxAncGlobal >= 0 || ehSubtelaFilhaPassiva)) {
            return {
                autorizada: true,
                papel: 'filha',
                escopoEfetivo: 'global_browser',
                modoPartida: partida,
                tabMestreId: origemGlobalId,
                profundidade: idxAncGlobal >= 0 ? (idxAncGlobal + 1) : 1,
                numeroInstancia: Number(sesGlobal.numeroInstancia || 1),
                sessao: sesGlobal
            };
        }
        return {
            autorizada: true,
            papel: (origemGlobalId > 0 && tId === origemGlobalId) ? 'mestre' : 'global_browser',
            escopoEfetivo: 'global_browser',
            modoPartida: partida,
            tabMestreId: origemGlobalId,
            profundidade: 0,
            numeroInstancia: Number(sesGlobal.numeroInstancia || 1),
            sessao: sesGlobal
        };
    }
    if (escopo === 'global_browser' && partida === 'auto_url') {
        if (ehSubtelaFilhaPassiva) {
            return { autorizada: false, papel: 'filha', escopoEfetivo: 'global_browser', modoPartida: 'auto_url', tabMestreId: 0, profundidade: 1, numeroInstancia: 1, sessao: null };
        }
        return { autorizada: true, papel: 'global_auto', escopoEfetivo: 'global_browser', modoPartida: 'auto_url', tabMestreId: 0, profundidade: 0, numeroInstancia: 1, sessao: null };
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
    chrome.tabs.onRemoved.addListener(async (tabId) => {
        const descendentesAntes = obterDescendentesRecursivosGuia(tabId);
        let alterouSessoes = false;
        const tarefasPromocao = [];
        const abasPararLocal = [];

        Array.from(sessoesAutomateAtivas.entries()).forEach(([ch, ses]) => {
            if (!ses) return;
            /* Regra Local: fechar a guia-mae encerra toda a automacao correspondente e limpa suas filhas */
            if (ses.escopoExecucao === 'guia_mestre' && Number(ses.tabMestreId) === Number(tabId)) {
                sessoesAutomateAtivas.delete(ch);
                alterouSessoes = true;
                descendentesAntes.forEach((d) => {
                    if (d && d.tabId) abasPararLocal.push({ tabId: d.tabId, contextoId: ses.contextoId });
                });
            }
            /* Regra Global: se a guia titular fechar e houver filha ativa, uma filha assume o ministatus ate tudo fechar */
            if (ses.escopoExecucao === 'global_browser' && Number(ses.tabOrigemId) === Number(tabId)) {
                tarefasPromocao.push({ ch, ses, descendentes: descendentesAntes.slice() });
            }
        });

        for (const itemParar of abasPararLocal) {
            try {
                chrome.tabs.sendMessage(itemParar.tabId, { acao: 'AUTOMATE_PARAR_CONTEXTO', contextoId: itemParar.contextoId || '', origemBackground: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
        }

        if (tarefasPromocao.length > 0 && chrome.tabs && chrome.tabs.query) {
            const todasAbertas = await chrome.tabs.query({}).catch(() => []);
            const idsVivos = new Set(todasAbertas.filter((t) => t && t.id && t.id !== tabId).map((t) => t.id));
            for (const itemP of tarefasPromocao) {
                const filhaAssumir = itemP.descendentes.find((d) => d && idsVivos.has(d.tabId));
                if (filhaAssumir) {
                    itemP.ses.tabOrigemId = filhaAssumir.tabId;
                    sessoesAutomateAtivas.set(itemP.ch, itemP.ses);
                    alterouSessoes = true;
                    try {
                        chrome.tabs.sendMessage(filhaAssumir.tabId, {
                            acao: 'AUTOMATE_PROMOVER_TITULAR_GLOBAL',
                            contextoId: itemP.ses.contextoId,
                            modo: itemP.ses.modo || 'Silente'
                        }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                } else {
                    sessoesAutomateAtivas.delete(itemP.ch);
                    alterouSessoes = true;
                }
            }
        }

        const removido = mapaGenealogiaGuias.get(tabId);
        const avoId = removido ? removido.paiId : null;
        mapaGenealogiaGuias.delete(tabId);
        if (avoId !== null && avoId !== undefined) {
            mapaGenealogiaGuias.forEach((meta) => {
                if (meta && meta.paiId === tabId) meta.paiId = avoId;
            });
        }
        if (alterouSessoes) persistirSessoesAutomate();
    });
}

if (chrome.tabs && chrome.tabs.onCreated) {
    chrome.tabs.onCreated.addListener(async (tab) => {
        try {
            if (tab && tab.id) {
                mapaGenealogiaGuias.set(tab.id, { paiId: tab.openerTabId || null, windowId: tab.windowId || null, criadaEm: Date.now() });
                sincronizarVisibilidadeSidePanelAba(tab).catch(() => { });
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
            if (changeInfo.url || changeInfo.status === 'complete') {
                sincronizarVisibilidadeSidePanelAba(Object.assign({}, tab || {}, { id: tabId, url })).catch(() => { });
                if (changeInfo.status === 'complete' && /^https?:\/\//i.test(url)) {
                    resolverFamiliaContextoGuia(tabId, '', 0).then((fam) => {
                        if (fam && fam.ehFilha && fam.tabPaiId > 0) {
                            if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                                chrome.sidePanel.setOptions({ tabId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
                            }
                            const estP = self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(fam.tabPaiId);
                            if (estP) {
                                chrome.tabs.sendMessage(tabId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', estadoPai: estP }, () => {
                                    if (chrome.runtime) void chrome.runtime.lastError;
                                });
                            }
                        }
                    }).catch(() => { });
                }
            }
            if (instanciaModuloManutencao && (changeInfo.url || changeInfo.status === 'complete')) {
                instanciaModuloManutencao.registrarAcessoUrl(url).catch(() => { });
            }
            if (/^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(url) || (/^about:/i.test(url) && url !== 'about:blank')) return;
            const config = await obterConfiguracoesGerais();
            if (instanciaInjecao) {
                if (config.modoTurbo !== 'desligado') instanciaInjecao.agendarInjecaoSeguraNaAba(tabId, null, chrome);
                if (changeInfo.status === 'complete' || changeInfo.url) {
                    /* Adocao dinamica: avisa a guia que houve navegacao para reavaliar contextos auto_url ou sessoes globais ativas
                     * sem jamais sequestrar guias manuais de contextos locais manuais (guia_mestre + manual_guia). */
                    if (config.automatePjeAtivo && changeInfo.status === 'complete') {
                        try {
                            chrome.tabs.sendMessage(tabId, {
                                acao: 'AUTOMATE_NOTIFICAR_NAVEGACAO_CONTEXTO',
                                url,
                                tabId
                            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        } catch (_) { }
                    }
                }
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
    /* ADR-056: Detecção nativa de navegação SPA (pushState/replaceState sem #hash) */
    if (chrome.webNavigation.onHistoryStateUpdated) chrome.webNavigation.onHistoryStateUpdated.addListener(garantirInjecaoEmFrameNavegado('spa_history'));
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
        garantirAlarmePeriodico('JUSGOV_AUTOMATE_WATCHDOG_1M', 1);
        garantirAlarmePeriodico('JUSGOV_WATCHDOG_PARALELO_1M', 1);
        garantirAlarmePeriodico('JUSGOV_HEALTH_CENTRAL_1M', 1);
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
                } else if (alarme.name === 'JUSGOV_AUTOMATE_WATCHDOG_1M') {
                    await executarTickWatchdogMonitorAutomate();
                } else if (alarme.name === 'JUSGOV_WATCHDOG_PARALELO_1M') {
                    const wpAl = obterInstanciaWatchdogParalelo();
                    if (wpAl && typeof wpAl.executarCicloParalelo === 'function') await wpAl.executarCicloParalelo();
                } else if (alarme.name === 'JUSGOV_HEALTH_CENTRAL_1M') {
                    const hcAl = obterInstanciaHealthCentral();
                    if (hcAl && typeof hcAl.executarSondagemParalela === 'function') await hcAl.executarSondagemParalela();
                } else if (alarme.name === 'JUSGOV_OFFSCREEN_IDLE_1M' && typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.fecharSeOcioso === 'function') {
                    await instanciaOffscreen.fecharSeOcioso(chrome, false);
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
        if (info && info.tabId) {
            if (chrome.tabs && typeof chrome.tabs.get === 'function') {
                chrome.tabs.get(info.tabId).then((tAt) => { if (tAt) sincronizarVisibilidadeSidePanelAba(tAt); }).catch(() => { });
            }
            if (self.jusgovSidePanelPortasSet && self.jusgovSidePanelPortasSet.size > 0) {
                notificarAbasPresencaSidePanel(true, info.tabId);
                broadcastParaSidePanels({ tipo: 'ABA_ATIVADA', tabId: info.tabId });
            }
        }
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
            chrome.tabs.onRemoved.addListener((tabId) => {
        _origAbaSw.limparAba(tabId);
        if (self.jusgovMonitorSnapshotPorAba) self.jusgovMonitorSnapshotPorAba.delete(tabId);
        if (self.jusgovUltimoDebugEventoPorAba) self.jusgovUltimoDebugEventoPorAba.delete(tabId);
        if (self.jusgovSidePanelAbasForcadas) self.jusgovSidePanelAbasForcadas.delete(tabId);
        if (self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.delete(tabId);
        if (self.jusgovStudioPorts) self.jusgovStudioPorts.delete(tabId);
        broadcastParaSidePanels({ tipo: 'ABA_REMOVIDA', tabId });
    });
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

/* ADR-115: Listener opcional da barra de endereços (Omnibox "pipe") para o Pipe Engine */
if (typeof chrome !== 'undefined' && chrome.omnibox && chrome.omnibox.onInputEntered) {
    chrome.omnibox.onInputEntered.addListener(async (text) => {
        const clean = String(text || '').trim();
        if (!clean) return;
        const Bridge = (typeof self !== 'undefined' && self.JusGovMarcaPipeMv3Bridge) || null;
        const ix = clean.indexOf(' ');
        const pref = ix > 0 ? clean.slice(0, ix).trim() : clean;
        const payload = ix > 0 ? clean.slice(ix + 1).trim() : '';
        const exprReg = Bridge && typeof Bridge.obterComandoOmnibox === 'function' ? Bridge.obterComandoOmnibox(pref) : null;
        const exprFinal = exprReg ? `${JSON.stringify(payload)} | ${exprReg}` : clean;
        try {
            const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (aba && typeof aba.id === 'number') {
                await chrome.scripting.executeScript({
                    target: { tabId: aba.id },
                    func: async (e) => { const PA = window.JusGovMarcaPipeAsync; if (PA) await PA.avaliarPipelineAsync(e); },
                    args: [exprFinal]
                });
            }
        } catch (_) { }
    });
}

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "background";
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
            origem: "src/cfg/background.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
