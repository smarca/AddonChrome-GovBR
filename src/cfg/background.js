/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/background.js
- Hash: db7145a08c8affc98a2c1c52d4f341f7
- Sign: 38385c36289b8b83cf656b8426ca848871502abe01d6ecf42caad8390a668bb8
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
(function bootPrioritarioViaKernel() {
    if (typeof importScripts !== 'function') return;
    /* ADR-265 (PRIORIDADE 0 / BOOT FIRST): O Kernel é o ÚNICO ponto de entrada inicial do Service Worker,
     * carregado e iniciado ANTES de qualquer outro módulo ou biblioteca do addon. */
    importScripts('../mod-kernel/kernel-boot.js');
    if (self.JusGovKernelBoot && typeof self.JusGovKernelBoot.iniciarKernelPrimeiro === 'function') {
        self.JusGovKernelBoot.iniciarKernelPrimeiro(importScripts);
    }
    const caminhosHospedeiro = [
        './cfg-defaults.js',
        '../lib-constantes/lib-constantes-catalogo.js',
        '../lib-constantes/lib-constantes.js',
        '../lib/lib-container-modulo.js',
        '../lib/lib-interface-usuario.js',
        '../lib/lib-block-addon.js',
        '../lib-verificadores/lib-verificadores-docs.js',
        '../lib-verificadores/lib-verificadores-boletos.js',
        '../lib-verificadores/lib-verificadores.js',
        '../lib/lib-geradores.js',
        '../lib/lib-calendario-feriados.js',
        '../lib/lib-valor-extenso.js',
        '../lib/lib-urls.js',
        '../lib/lib-injecao.js',
        '../lib/lib-offscreen.js',
        '../lib/lib-sessao-temp.js',
        '../lib/lib-ui-tela.js',
        '../lib-config/lib-config-helpers.js',
        '../lib-config/lib-config-perfis.js',
        '../lib-config/lib-config-exportacao.js',
        '../lib-config/lib-config-icone.js',
        '../lib-config/lib-config-presenca.js',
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
        '../mod-automate/mod-automate.js',
        '../mod-automate/runtime/stdlib-crypto-nativo.js',
        '../mod-automate/runtime/stdlib-matriz-engine.js',
        '../mod-automate/runtime/stdlib-ajuda-introspeccao.js',
        '../mod-automate/runtime/stdlib-crypto-ambiente.js',
        '../mod-automate/runtime/pipe-mv3-bridge.js',
        '../mod-automate/runtime/hal-frame-router-sw.js',
        '../mod-automate/runtime/hal-tab-router-sw.js',
        './lib-background.js'
    ];
    if (self.JusGovKernelBoot && typeof self.JusGovKernelBoot.carregarModulosHospedeiro === 'function') {
        self.JusGovKernelBoot.carregarModulosHospedeiro(importScripts, caminhosHospedeiro);
    }
})();

/* ENG-00.1 / NAT-02: Camada fina de transporte para envio a abas via JusGovComunicador (zero chrome.tabs.sendMessage cru) */
const _comEnviarAbaBg = (tabId, payload, a3, a4) => {
    const com = (typeof self !== 'undefined' && self.JusGovComunicador) || null;
    if (com && typeof com.enviarAbaSegura === 'function') return com.enviarAbaSegura('background', tabId, payload, a3, a4);
    if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.sendMessage === 'function') {
        if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, payload, a3, a4);
        if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, payload, a3);
        return chrome.tabs.sendMessage(tabId, payload);
    }
};
/* ENG-00.1 / ROOT-34: Camada fina de transporte runtime no SW via JusGovComunicador */
const _comEnviarRuntimeBg = (payload, cb) => {
    const com = (typeof self !== 'undefined' && self.JusGovComunicador) || null;
    if (com && typeof com.enviarRuntimeSegura === 'function') return com.enviarRuntimeSegura('background', payload, cb);
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') return chrome.runtime.sendMessage(payload, cb);
};
let _instanciaHalRouterSw = null;
function obterInstanciaHalRouter() {
    if (_instanciaHalRouterSw) return _instanciaHalRouterSw;
    const ClsHalR = (typeof self !== 'undefined' && typeof self.JusGovHalFrameRouterSw === 'function') ? self.JusGovHalFrameRouterSw : null;
    if (!ClsHalR) return null;
    _instanciaHalRouterSw = new ClsHalR({
        garantirHidratacao: () => garantirHidratacaoGenealogiaESessoes(),
        obterSessoes: () => sessoesAutomateAtivas,
        persistirSessoes: () => persistirSessoesAutomate(),
        obterInjecao: () => instanciaInjecao,
        enviarAba: (tabId, pay, opts, cb) => _comEnviarAbaBg(tabId, pay, opts, cb)
    });
    return _instanciaHalRouterSw;
}
let _instanciaHalTabRouterSw = null;
function obterInstanciaHalTabRouter() {
    if (_instanciaHalTabRouterSw) return _instanciaHalTabRouterSw;
    const ClsTabR = (typeof self !== 'undefined' && typeof self.JusGovHalTabRouterSw === 'function') ? self.JusGovHalTabRouterSw : null;
    if (!ClsTabR) return null;
    _instanciaHalTabRouterSw = new ClsTabR({
        garantirHidratacao: () => garantirHidratacaoGenealogiaESessoes(),
        obterSessoes: () => sessoesAutomateAtivas,
        obterDescendentes: (tid) => obterDescendentesRecursivosGuia(tid),
        executarHalFrame: (m, s) => { const r = obterInstanciaHalRouter(); return r ? r.tratarMensagemHal(m, s) : Promise.resolve({ ok: false, erro: 'hal_router_indisponivel' }); }
    });
    return _instanciaHalTabRouterSw;
}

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
const instanciaPresencaNuvem = instanciarModulo('JusGovLibConfigPresenca', undefined, 'JusGovInstanciaPresencaNuvem');
const instanciaBrokerContainers = instanciarModulo('JusGovBrokerContainers', undefined, 'JusGovInstanciaBrokerContainers');
if (instanciaBrokerContainers && typeof instanciaBrokerContainers.reidratarDeSessao === 'function') {
    instanciaBrokerContainers.reidratarDeSessao(chrome).catch(() => { });
}
if (instanciaBrokerContainers && typeof JusGovContainerModulo === 'function') {
    const _ctrPresenca = new JusGovContainerModulo('sw_presenca_nuvem', { nome: 'Presença Nuvem (SW)', concorrenciaMax: 1, obrigatorio: false, ttlBaseMs: 30000, pesoMemoria: 1 });
    _ctrPresenca.registrarConsumidor('atualizar_presenca', async (dados) => {
        if (!instanciaPresencaNuvem) return { ok: false };
        return await instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome, dados || {});
    });
    const _ctrSaude = new JusGovContainerModulo('sw_saude_telemetria', { nome: 'Saúde & Telemetria (SW)', concorrenciaMin: 1, concorrenciaMax: 1, concorrenciaTeto: 1, autoScaling: false, obrigatorio: true, pesoMemoria: 1 });
    _ctrSaude.registrarConsumidor('coletar_saude', async () => {
        const hcC = obterInstanciaHealthCentral();
        return hcC ? hcC.obterResumo() : { estado: 'saudavel' };
    });
    const _ctrOrq = new JusGovContainerModulo('sw_orquestrador_eventos', { nome: 'Orquestrador Eventos (SW)', concorrenciaMin: 1, concorrenciaMax: 1, concorrenciaTeto: 1, autoScaling: false, modoExecucao: 'offscreen_worker', obrigatorio: true, pesoMemoria: 2 });
    _ctrOrq.registrarConsumidor('evento_idle_mudou', async (dados) => ({ recebido: true, estado: dados && dados.estado }));
    instanciaBrokerContainers.registrarContainer(_ctrPresenca, true);
    instanciaBrokerContainers.registrarContainer(_ctrSaude, true);
    instanciaBrokerContainers.registrarContainer(_ctrOrq, true);
    instanciaBrokerContainers.inscrever('sw_presenca_nuvem', 'evento_idle_mudou', async (dados) => {
        if (dados && dados.estado === 'active' && instanciaPresencaNuvem) {
            return await instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome);
        }
        return { ok: true, idle: true };
    });
    instanciaBrokerContainers.inscrever('sw_orquestrador_eventos', 'evento_idle_mudou');

}

const instanciaVerificadores = instanciarModulo('JusGovVerificadores', undefined, 'JusGovInstanciaVerificadores');
const instanciaGeradores = instanciarModulo('JusGovGeradores', undefined, 'JusGovInstanciaGeradores');
const instanciaUrls = instanciarModulo('JusGovUrls', undefined, 'JusGovInstanciaUrls');
const instanciaOffscreen = instanciarModulo('JusGovOffscreenManager', undefined, 'instanciaOffscreen');
if (instanciaOffscreen) self.JusGovInstanciaOffscreen = instanciaOffscreen;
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
/* BUG-210.8 / ADR-139: Registro dos containers 1b apos todas as instancias estarem inicializadas (zero TDZ) */
if (instanciaBrokerContainers && typeof JusGovContainerModulo === 'function') {
    const _ctrNavegador = new JusGovContainerModulo('mod_navegador', {
        nome: 'Gestão de Navegador/Abas', dominio: 'modulos_funcionais',
        obrigatorio: false, concorrenciaMin: 1, concorrenciaMax: 2, concorrenciaTeto: 4, autoScaling: true, ttlBaseMs: 35000, pesoMemoria: 2
    });
    _ctrNavegador.registrarConsumidor('fechar_duplicadas', async (d) => { const n = _obterNavSw(); return n ? await n.fecharGuiasDuplicadas(d && d.windowId, chrome) : { ok: false }; });
    _ctrNavegador.registrarConsumidor('descartar_inativas', async (d) => { const n = _obterNavSw(); return n ? await n.descartarGuiasEmSegundoPlano(d && d.windowId, chrome) : { ok: false }; });

    const _ctrProdut = new JusGovContainerModulo('mod_produt', {
        nome: 'Produtividade & Pomodoro', dominio: 'modulos_funcionais',
        obrigatorio: false, concorrenciaMin: 1, concorrenciaMax: 2, concorrenciaTeto: 3, autoScaling: true, ttlBaseMs: 45000, pesoMemoria: 2
    });
    _ctrProdut.registrarConsumidor('tick_trabalho', async () => { const p = _obterProdutSw(); return p ? await p.processarTickTrabalho(obterConfiguracoesGerais) : { ok: false }; });
    _ctrProdut.registrarConsumidor('evento_idle_mudou', async (d) => ({ ok: true, estadoIdle: d && d.estado }));

    const _ctrManut = new JusGovContainerModulo('mod_manut', {
        nome: 'Manutenção & Cookies', dominio: 'modulos_funcionais',
        obrigatorio: false, concorrenciaMin: 1, concorrenciaMax: 1, concorrenciaTeto: 2, autoScaling: true, ttlBaseMs: 25000, pesoMemoria: 3
    });
    _ctrManut.registrarConsumidor('auto_limpeza', async (d) => { const m = _obterManutSw(); return m ? await m.executarAutoLimpezaCacheECookies(Boolean(d && d.forcar), false, obterConfiguracoesGerais) : { ok: false }; });

    const _ctrCopia = new JusGovContainerModulo('mod_copia', {
        nome: 'Seleção & Cópia Inteligente (Bridge)', dominio: 'modulos_funcionais',
        obrigatorio: false, concorrenciaMin: 1, concorrenciaMax: 2, concorrenciaTeto: 4, autoScaling: true, ttlBaseMs: 30000, pesoMemoria: 2
    });
    _ctrCopia.registrarConsumidor('estatistica_copia', async (d) => ({ ok: true, recebidoEmTs: Date.now(), resumo: d || {} }));

    instanciaBrokerContainers.registrarContainer(_ctrNavegador, true);
    instanciaBrokerContainers.registrarContainer(_ctrProdut, true);
    instanciaBrokerContainers.registrarContainer(_ctrManut, true);
    instanciaBrokerContainers.registrarContainer(_ctrCopia, true);
    instanciaBrokerContainers.inscrever('mod_produt', 'evento_idle_mudou');
}
const instanciaModuloAutomate = instanciarModulo(
    'JusGovModuloAutomate',
    { ativo: false },
    'JusGovInstanciaAutomate'
);
/* ADR-244: Verificação estrita de vivacidade singleton (detecta _destruido sem criar instância por efeito colateral) */
const _estaInstanciaAtivaSw = (inst) => Boolean(inst && typeof inst === 'object' && inst._destruido !== true && (typeof inst.estaVivo !== 'function' || inst.estaVivo()));
/* ADR-266 (BUG-K24): Getters vivos via KernelRuntimeManager evitando referências estagnadas após recuperação */
const _obterModuloVivoSw = (idMod, fallback) => {
    const rtm = (typeof self !== 'undefined' && self.JusGovInstanciaKernelRuntimeManager) || null;
    const vivo = (rtm && typeof rtm.obterInstancia === 'function') ? rtm.obterInstancia(idMod) : null;
    return _estaInstanciaAtivaSw(vivo) ? vivo : (_estaInstanciaAtivaSw(fallback) ? fallback : null);
};
const _obterProdutSw = () => _obterModuloVivoSw('mod_produt', typeof instanciaModuloProdutividade !== 'undefined' ? instanciaModuloProdutividade : null);
const _obterNavSw = () => _obterModuloVivoSw('mod_navegador', typeof instanciaModuloNavegador !== 'undefined' ? instanciaModuloNavegador : null);
const _obterManutSw = () => _obterModuloVivoSw('mod_manut', typeof instanciaModuloManutencao !== 'undefined' ? instanciaModuloManutencao : null);
const _obterAutomateSw = () => _obterModuloVivoSw('mod_automate_host', typeof instanciaModuloAutomate !== 'undefined' ? instanciaModuloAutomate : null);
const _encerrarInstanciaAntigaSw = (inst) => {
    if (!inst || inst._destruido === true) return;
    try { if (typeof inst.destruir === 'function') inst.destruir({ intencional: true, silencioso: true, motivo: 'substituicao_singleton' }); else inst._destruido = true; } catch (_) { }
};
const _obterTriadeCoordSw = () => (typeof self !== 'undefined' && self.__JUSGOV_TRIADE_COORD__) || null;

let _instanciaMonitorAutomateGlobalSw = null;
let _instanciaWatchdogParaleloSw = null;
let _instanciaHealthCentralSw = null;
let _instanciaKernelMemoriaSw = null;
let _instanciaKernelSw = null;
function obterInstanciaKernelMemoria() {
    if (_estaInstanciaAtivaSw(_instanciaKernelMemoriaSw)) return _instanciaKernelMemoriaSw;
    /* ADR-268 (BUG-K36): Reutiliza o singleton criado no boot Prioridade 0 pelo JusGovModuloKernel (zero duplicação!) */
    if (_estaInstanciaAtivaSw(self.JusGovInstanciaKernelMemoria)) {
        _instanciaKernelMemoriaSw = self.JusGovInstanciaKernelMemoria;
    } else {
        _encerrarInstanciaAntigaSw(_instanciaKernelMemoriaSw);
        _instanciaKernelMemoriaSw = instanciarModulo('JusGovKernelMemoria', undefined, 'JusGovInstanciaKernelMemoria');
    }
    if (_instanciaKernelMemoriaSw && typeof _instanciaKernelMemoriaSw.inicializar === 'function') {
        if (!_instanciaKernelMemoriaSw._inicializado) _instanciaKernelMemoriaSw.inicializar().catch(() => { });
        if (self.JusGovInstanciaAutomateSupervisor && typeof self.JusGovInstanciaAutomateSupervisor.podarMemoriaInterna === 'function') {
            _instanciaKernelMemoriaSw.registrarPodador('supervisor', (op) => self.JusGovInstanciaAutomateSupervisor.podarMemoriaInterna(op));
            if (typeof _instanciaKernelMemoriaSw.registrarMedidorMemoria === 'function') _instanciaKernelMemoriaSw.registrarMedidorMemoria('supervisor', () => self.JusGovInstanciaAutomateSupervisor.obterContagemCache());
        }
    }
    return _instanciaKernelMemoriaSw;
}
function obterInstanciaKernel() {
    if (_estaInstanciaAtivaSw(_instanciaKernelSw)) return _instanciaKernelSw;
    const memSw = obterInstanciaKernelMemoria();
    /* ADR-265: Reutiliza o singleton criado no boot Prioridade 0 pelo JusGovKernelBoot (zero recriação!) */
    if (_estaInstanciaAtivaSw(self.JusGovInstanciaKernel)) {
        _instanciaKernelSw = self.JusGovInstanciaKernel;
        if (_instanciaKernelSw._inicializado) return _instanciaKernelSw;
    } else {
        _encerrarInstanciaAntigaSw(_instanciaKernelSw);
        _instanciaKernelSw = instanciarModulo('JusGovModuloKernel', { memoria: memSw }, 'JusGovInstanciaKernel');
    }
    if (_instanciaKernelSw && typeof _instanciaKernelSw.inicializar === 'function') {
        /* ADR-256 / ADR-264 (BUG-K11): Registra classificadores, páginas internas e coletores ANTES do inicializar() */
        const abK = typeof _instanciaKernelSw.obterContextoAbas === 'function' ? _instanciaKernelSw.obterContextoAbas() : null;
        const eBusK = typeof _instanciaKernelSw.obterEventBus === 'function' ? _instanciaKernelSw.obterEventBus() : null;
        if (abK && typeof abK.registrarClassificadorUrl === 'function') {
            [
                ['pje', /(?:^|\.)pje[\w-]*\.|\/pje(?:\/|$|\?)/i],
                ['eproc', /(?:^|\.)eproc[\w-]*\.|\/eproc(?:\/|$|\?)/i],
                ['projudi', /projudi/i],
                ['seeu', /(?:^|\.)seeu\.|\/seeu(?:\/|$)/i],
                ['saj', /esaj|\/saj(?:pg|sg|c)/i],
                ['creta', /creta\./i],
                ['pdpj', /pdpj\.jus\.br/i],
                ['stf', /(?:^|\.)stf\.jus\.br/i],
                ['stj', /(?:^|\.)stj\.jus\.br/i]
            ].forEach(([idS, rxS]) => abK.registrarClassificadorUrl(idS, rxS));
            abK.registrarPaginaInterna('automate-studio.html', 'addon_studio', 'Studio');
            abK.registrarPaginaInterna('sidepanel.html', 'addon_sidepanel', 'Painel Lateral');
            abK.registrarPaginaInterna('options.html', 'addon_options', 'Opções');
            abK.registrarPaginaInterna('popup.html', 'addon_popup', 'Popup');
            abK.registrarPaginaInterna('ministatus.html', 'addon_ministatus', 'Monitor');
            abK.registrarPaginaInterna('offscreen.html', 'addon_offscreen', 'Auxiliar (Offscreen)');
            /* M1: Armazena e cancela assinatura anterior antes de re-assinar mudanças de abas */
            if (typeof self._unsubAbasKernelSw === 'function') { try { self._unsubAbasKernelSw(); } catch (_) { } self._unsubAbasKernelSw = null; }
            if (eBusK && typeof abK.assinarMudancas === 'function') {
                self._unsubAbasKernelSw = abK.assinarMudancas((regAba) => { eBusK.emitir('aba:alterada', regAba, { origem: 'contexto_abas', reter: Boolean(regAba && regAba.ativa) }); });
            }
        }
        const dgK = typeof _instanciaKernelSw.obterDiagnostico === 'function' ? _instanciaKernelSw.obterDiagnostico() : null;
        if (dgK && typeof dgK.registrarColetorDiagnostico === 'function') {
            dgK.registrarColetorDiagnostico('containers', () => (typeof instanciaBrokerContainers !== 'undefined' && instanciaBrokerContainers && typeof instanciaBrokerContainers.obterResumoGlobal === 'function') ? instanciaBrokerContainers.obterResumoGlobal() : null);
            dgK.registrarColetorDiagnostico('offscreen', () => (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.obterStatus === 'function') ? instanciaOffscreen.obterStatus() : null);
            dgK.registrarColetorDiagnostico('sessoes_ativas', () => (typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas) ? { total: sessoesAutomateAtivas.size } : { total: 0 });
            dgK.registrarColetorDiagnostico('boot_import_errors', () => (self.JusGovKernelBoot && typeof self.JusGovKernelBoot.obterStatusBoot === 'function') ? self.JusGovKernelBoot.obterStatusBoot() : { ok: true, totalErrosImport: 0 });
        }
        const ubK = typeof _instanciaKernelSw.obterUiBridgeHost === 'function' ? _instanciaKernelSw.obterUiBridgeHost() : null;
        if (ubK && typeof ubK.definirColetorSnapshot === 'function') {
            ubK.definirColetorSnapshot((reqS) => coletarTelemetriaPainelKernelSw((reqS && reqS.filtroPainel) || 'ocultar', 120));
        }
        _instanciaKernelSw.inicializar().then(() => {
            if (abK && typeof abK.reclassificarTodasAbas === 'function') abK.reclassificarTodasAbas();
        }).catch(() => { });
    }
    return _instanciaKernelSw;
}
const _recuperarKernelMemoriaSw = async () => {
    _encerrarInstanciaAntigaSw(_instanciaKernelMemoriaSw);
    _instanciaKernelMemoriaSw = null;
    const memNovo = obterInstanciaKernelMemoria();
    if (memNovo && _estaInstanciaAtivaSw(_instanciaKernelSw)) _instanciaKernelSw._memoria = memNovo;
    return _estaInstanciaAtivaSw(memNovo);
};
const _recuperarModKernelSw = async () => {
    if (typeof self._unsubAbasKernelSw === 'function') { try { self._unsubAbasKernelSw(); } catch (_) { } self._unsubAbasKernelSw = null; }
    _encerrarInstanciaAntigaSw(_instanciaKernelSw);
    _instanciaKernelSw = null;
    const kNovo = obterInstanciaKernel();
    if (typeof registrarModulosHospedeiroNoKernelRuntime === 'function') registrarModulosHospedeiroNoKernelRuntime(kNovo);
    if (typeof registrarTarefasKernelSchedulerSw === 'function') registrarTarefasKernelSchedulerSw(kNovo);
    return _estaInstanciaAtivaSw(kNovo);
};
function obterInstanciaMonitorAutomateGlobal() {
    if (_estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw)) return _instanciaMonitorAutomateGlobalSw;
    _encerrarInstanciaAntigaSw(_instanciaMonitorAutomateGlobalSw);
    _instanciaMonitorAutomateGlobalSw = instanciarModulo('JusGovAutomateMonitorGlobal', undefined, 'JusGovInstanciaMonitorAutomateGlobal');
    if (_instanciaMonitorAutomateGlobalSw && typeof _instanciaMonitorAutomateGlobalSw.inicializar === 'function') {
        _instanciaMonitorAutomateGlobalSw.inicializar().catch(() => { });
    }
    return _instanciaMonitorAutomateGlobalSw;
}
const _revincularSupervisoresSw = (mNovo, wpNovo) => {
    const mRef = _estaInstanciaAtivaSw(mNovo) ? mNovo : (_estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw) ? _instanciaMonitorAutomateGlobalSw : null);
    const wpRef = _estaInstanciaAtivaSw(wpNovo) ? wpNovo : (_estaInstanciaAtivaSw(_instanciaWatchdogParaleloSw) ? _instanciaWatchdogParaleloSw : null);
    if (mRef && mRef.watchdog && mRef.observer && typeof mRef.watchdog.definirObserver === 'function') mRef.watchdog.definirObserver(mRef.observer);
    if (wpRef && mRef && typeof wpRef.vincularMonitorGlobal === 'function') wpRef.vincularMonitorGlobal(mRef);
    if (_estaInstanciaAtivaSw(_instanciaHealthCentralSw) && typeof _instanciaHealthCentralSw.vincularDependencias === 'function') {
        _instanciaHealthCentralSw.vincularDependencias({
            monitorGlobal: mRef,
            watchdogParalelo: wpRef,
            observer: mRef ? mRef.observer : null
        });
    }
};
const _recuperarMonitorGlobalSw = async () => {
    _encerrarInstanciaAntigaSw(_instanciaMonitorAutomateGlobalSw);
    _instanciaMonitorAutomateGlobalSw = null;
    const m = obterInstanciaMonitorAutomateGlobal();
    if (m && typeof m.inicializar === 'function') await m.inicializar();
    _revincularSupervisoresSw(m, null);
    return _estaInstanciaAtivaSw(m);
};
const _recuperarObserverSw = async () => {
    const m = obterInstanciaMonitorAutomateGlobal();
    if (!m) return false;
    if (!_estaInstanciaAtivaSw(m.observer) && typeof self.JusGovAutomateBarramentoObserver === 'function') {
        _encerrarInstanciaAntigaSw(m.observer);
        m.observer = new self.JusGovAutomateBarramentoObserver();
    }
    _revincularSupervisoresSw(m, null);
    return _estaInstanciaAtivaSw(m.observer);
};
const _recuperarWatchdogPrimarioSw = async () => {
    const m = obterInstanciaMonitorAutomateGlobal();
    if (!m) return false;
    if (typeof m.garantirSubmodulosVivos === 'function') m.garantirSubmodulosVivos();
    if (!_estaInstanciaAtivaSw(m.watchdog) && typeof self.JusGovAutomateWatchdog === 'function') {
        _encerrarInstanciaAntigaSw(m.watchdog);
        m.watchdog = new self.JusGovAutomateWatchdog({ observer: m.observer });
    }
    if (m.watchdog && m.observer && typeof m.watchdog.definirObserver === 'function') m.watchdog.definirObserver(m.observer);
    if (m.watchdog && typeof m.watchdog.hidratarDeSessao === 'function') await m.watchdog.hidratarDeSessao();
    return _estaInstanciaAtivaSw(m.watchdog);
};
const _recuperarComunicadorSw = async () => {
    const com = self.JusGovComunicador;
    if (com && typeof com.tentarAutoRecuperacao === 'function') return Boolean(com.tentarAutoRecuperacao('recuperacao_externa_sw'));
    return _estaInstanciaAtivaSw(com);
};

function obterInstanciaWatchdogParalelo() {
    if (_estaInstanciaAtivaSw(_instanciaWatchdogParaleloSw)) return _instanciaWatchdogParaleloSw;
    _encerrarInstanciaAntigaSw(_instanciaWatchdogParaleloSw);
    const mon = obterInstanciaMonitorAutomateGlobal();
    _instanciaWatchdogParaleloSw = instanciarModulo('JusGovWatchdogParalelo', { monitorGlobal: mon, observer: mon ? mon.observer : null }, 'JusGovInstanciaWatchdogParalelo');
    if (_instanciaWatchdogParaleloSw && mon && typeof _instanciaWatchdogParaleloSw.vincularMonitorGlobal === 'function') {
        _instanciaWatchdogParaleloSw.vincularMonitorGlobal(mon);
    }
    if (_instanciaWatchdogParaleloSw && typeof _instanciaWatchdogParaleloSw.registrarProcessoCritico === 'function') {
        _instanciaWatchdogParaleloSw.inicializar().catch(() => { });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('monitor_global', {
            nome: 'Monitor Global (Central)', categoria: 'nucleo', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw),
            recuperar: _recuperarMonitorGlobalSw
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('observer_barramento', {
            nome: 'Barramento Observer', categoria: 'nucleo', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw && _instanciaMonitorAutomateGlobalSw.observer),
            recuperar: _recuperarObserverSw
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('watchdog_primario', {
            nome: 'Watchdog Primário', categoria: 'supervisao', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw && _instanciaMonitorAutomateGlobalSw.watchdog),
            recuperar: _recuperarWatchdogPrimarioSw
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('comunicador', {
            nome: 'Comunicação', categoria: 'nucleo', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(self.JusGovComunicador),
            recuperar: _recuperarComunicadorSw
        });
        obterInstanciaKernel();
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('kernel_memoria', {
            nome: 'Gestão de Memória (Kernel)', categoria: 'nucleo', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(_instanciaKernelMemoriaSw),
            recuperar: _recuperarKernelMemoriaSw
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('mod_kernel', {
            nome: 'Núcleo do Sistema (Kernel)', categoria: 'nucleo', nuncaFechar: true,
            sonda: () => _estaInstanciaAtivaSw(_instanciaKernelSw),
            recuperar: _recuperarModKernelSw
        });
        [
            ['kernel_storage_sync', 'Storage Sync (Kernel)', 'JusGovInstanciaKernelStorageSync'],
            ['kernel_contexto_abas', 'Contexto Abas (Kernel)', 'JusGovInstanciaKernelContextoAbas'],
            ['kernel_scheduler', 'Scheduler (Kernel)', 'JusGovInstanciaKernelScheduler'],
            ['kernel_permissoes', 'Permissões (Kernel)', 'JusGovInstanciaKernelPermissoes'],
            ['kernel_diagnostico', 'Diagnóstico (Kernel)', 'JusGovInstanciaKernelDiagnostico'],
            ['kernel_ui_bridge', 'Ponte UI (Kernel)', 'JusGovInstanciaKernelUiBridgeHost'],
            ['kernel_resiliencia_clone', 'Clones CAS (Kernel)', 'JusGovInstanciaKernelResilienciaClone'],
            ['kernel_event_bus', 'Barramento Eventos (Kernel)', 'JusGovInstanciaKernelEventBus'],
            ['kernel_runtime_manager', 'Gerenciador Runtimes (Kernel)', 'JusGovInstanciaKernelRuntimeManager']
        ].forEach(([kId, kNome, kGlob]) => {
            _instanciaWatchdogParaleloSw.registrarProcessoCritico(kId, {
                nome: kNome, categoria: 'nucleo', nuncaFechar: true,
                sonda: () => _estaInstanciaAtivaSw(self[kGlob]),
                recuperar: _recuperarModKernelSw
            });
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('observador_interface', {
            nome: 'Observador de Interface (DOM)', categoria: 'interface_dom', nuncaFechar: true, limiteSilencioMs: 180000,
            sonda: () => ({ ok: true })
        });
        _instanciaWatchdogParaleloSw.registrarProcessoCritico('offscreen_host', {
            nome: 'Host Offscreen Unificado', categoria: 'offscreen', nuncaFechar: false,
            sonda: () => Boolean(typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen)
        });
    }
    return _instanciaWatchdogParaleloSw;
}

function obterInstanciaHealthCentral() {
    if (_estaInstanciaAtivaSw(_instanciaHealthCentralSw)) return _instanciaHealthCentralSw;
    _encerrarInstanciaAntigaSw(_instanciaHealthCentralSw);
    const mon = obterInstanciaMonitorAutomateGlobal();
    const wdtPar = obterInstanciaWatchdogParalelo();
    _instanciaHealthCentralSw = instanciarModulo('JusGovHealthCentral', {
        monitorGlobal: mon, watchdogParalelo: wdtPar, observer: mon ? mon.observer : null
    }, 'JusGovInstanciaHealthCentral');
    const _recuperarWatchdogParaleloSw = async () => {
        _encerrarInstanciaAntigaSw(_instanciaWatchdogParaleloSw);
        _instanciaWatchdogParaleloSw = null;
        const wp = obterInstanciaWatchdogParalelo();
        _revincularSupervisoresSw(null, wp);
        return _estaInstanciaAtivaSw(wp);
    };
    const _recuperarHealthCentralSw = async () => {
        _encerrarInstanciaAntigaSw(_instanciaHealthCentralSw);
        _instanciaHealthCentralSw = null;
        return _estaInstanciaAtivaSw(obterInstanciaHealthCentral());
    };
    if (_instanciaHealthCentralSw && typeof _instanciaHealthCentralSw.vincularDependencias === 'function') {
        _instanciaHealthCentralSw.inicializar().catch(() => { });
        _instanciaHealthCentralSw.vincularDependencias({
            monitorGlobal: mon, watchdogParalelo: wdtPar, observer: mon ? mon.observer : null,
            recuperarWatchdogPrimario: _recuperarWatchdogPrimarioSw,
            recuperarWatchdogParalelo: _recuperarWatchdogParaleloSw,
            recuperarMonitorGlobal: _recuperarMonitorGlobalSw,
            recuperarObserver: _recuperarObserverSw
        });
        if (wdtPar && typeof wdtPar.registrarProcessoCritico === 'function') {
            wdtPar.registrarProcessoCritico('health_central', {
                nome: 'Central de Saúde (Health)', categoria: 'nucleo', nuncaFechar: true,
                sonda: () => _estaInstanciaAtivaSw(_instanciaHealthCentralSw),
                recuperar: _recuperarHealthCentralSw
            });
        }
        const coordSw = _obterTriadeCoordSw();
        if (coordSw) {
            coordSw.registrarSondaExterna('health_central', () => _estaInstanciaAtivaSw(_instanciaHealthCentralSw));
            coordSw.registrarRecuperadorExterno('health_central', _recuperarHealthCentralSw);
            coordSw.registrarSondaExterna('watchdog_paralelo', () => _estaInstanciaAtivaSw(_instanciaWatchdogParaleloSw));
            coordSw.registrarRecuperadorExterno('watchdog_paralelo', _recuperarWatchdogParaleloSw);
            coordSw.registrarSondaExterna('watchdog_primario', () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw && _instanciaMonitorAutomateGlobalSw.watchdog));
            coordSw.registrarRecuperadorExterno('watchdog_primario', _recuperarWatchdogPrimarioSw);
            coordSw.registrarSondaExterna('observer_barramento', () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw && _instanciaMonitorAutomateGlobalSw.observer));
            coordSw.registrarRecuperadorExterno('observer_barramento', _recuperarObserverSw);
            coordSw.registrarSondaExterna('monitor_global', () => _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw));
            coordSw.registrarRecuperadorExterno('monitor_global', _recuperarMonitorGlobalSw);
            coordSw.registrarSondaExterna('comunicador', () => _estaInstanciaAtivaSw(self.JusGovComunicador));
            coordSw.registrarRecuperadorExterno('comunicador', _recuperarComunicadorSw);
            coordSw.registrarSondaExterna('kernel_memoria', () => _estaInstanciaAtivaSw(_instanciaKernelMemoriaSw));
            coordSw.registrarRecuperadorExterno('kernel_memoria', _recuperarKernelMemoriaSw);
            coordSw.registrarSondaExterna('mod_kernel', () => _estaInstanciaAtivaSw(_instanciaKernelSw));
            coordSw.registrarRecuperadorExterno('mod_kernel', _recuperarModKernelSw);
            ['kernel_storage_sync:JusGovInstanciaKernelStorageSync', 'kernel_contexto_abas:JusGovInstanciaKernelContextoAbas', 'kernel_scheduler:JusGovInstanciaKernelScheduler', 'kernel_permissoes:JusGovInstanciaKernelPermissoes', 'kernel_diagnostico:JusGovInstanciaKernelDiagnostico', 'kernel_ui_bridge:JusGovInstanciaKernelUiBridgeHost', 'kernel_resiliencia_clone:JusGovInstanciaKernelResilienciaClone', 'kernel_event_bus:JusGovInstanciaKernelEventBus', 'kernel_runtime_manager:JusGovInstanciaKernelRuntimeManager'].forEach((par) => {
                const [kId, kGlob] = par.split(':');
                coordSw.registrarSondaExterna(kId, () => _estaInstanciaAtivaSw(self[kGlob]));
                coordSw.registrarRecuperadorExterno(kId, _recuperarModKernelSw);
            });
        }
    }
    return _instanciaHealthCentralSw;
}

const coletarTelemetriaPainelKernelSw = (filtroPainel = 'ocultar', limite = 120) => {
    const hcP = obterInstanciaHealthCentral();
    const wpP = obterInstanciaWatchdogParalelo();
    const monP = obterInstanciaMonitorAutomateGlobal();
    const kP = obterInstanciaKernel();
    const comP = self.JusGovComunicador;
    const coordP = _obterTriadeCoordSw();
    if (hcP && typeof hcP.receberRelatoPassivo === 'function') {
        const snapP = coletarSnapshotModulosSw();
        Object.keys(snapP).forEach((idS) => hcP.receberRelatoPassivo(idS, Object.assign({ heartbeat: Boolean(snapP[idS].rodando) }, snapP[idS])));
    }
    return {
        ok: true,
        health: (hcP && typeof hcP.obterStatusPublicoErros === 'function') ? hcP.obterStatusPublicoErros() : null,
        watchdog: (wpP && typeof wpP.obterStatusPublicoModulos === 'function') ? wpP.obterStatusPublicoModulos() : null,
        resiliencia: coordP ? coordP.obterResumoResiliencia() : null,
        trafego: (comP && typeof comP.obterTrafegoRecente === 'function') ? comP.obterTrafegoRecente({ filtroPainel, limite }) : [],
        comunicador: (comP && typeof comP.obterMetricas === 'function') ? comP.obterMetricas() : null,
        triade: (comP && typeof comP.obterStatusTriade === 'function') ? comP.obterStatusTriade() : null,
        saudeMonitor: monP && typeof monP.obterResumoSaude === 'function' ? anexarOffscreenSaude(monP.obterResumoSaude()) : null,
        executandoQtd: (typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas) ? sessoesAutomateAtivas.size : 0,
        atividade: (hcP && typeof hcP.obterResumo === 'function') ? hcP.obterResumo() : null,
        containers: (typeof instanciaBrokerContainers !== 'undefined' && instanciaBrokerContainers && typeof instanciaBrokerContainers.obterResumoGlobal === 'function') ? instanciaBrokerContainers.obterResumoGlobal() : null,
        workers: (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.obterStatus === 'function') ? instanciaOffscreen.obterStatus() : null,
        kernel: (kP && typeof kP.obterResumoConsolidado === 'function') ? kP.obterResumoConsolidado() : null,
        ts: Date.now()
    };
};
/* BUG-185: Promovidos ao escopo global para acesso seguro em tick, onConnect (hidratação/passivo) e onMessage */
const coletarSnapshotModulosSw = () => {
    /* ADR-244: Leitura puramente passiva sem recriar módulos fechados por efeito colateral */
    const mon = _estaInstanciaAtivaSw(_instanciaMonitorAutomateGlobalSw) ? _instanciaMonitorAutomateGlobalSw : null;
    const wdtPar = _estaInstanciaAtivaSw(_instanciaWatchdogParaleloSw) ? _instanciaWatchdogParaleloSw : null;
    const offSt = (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.obterStatus === 'function')
        ? instanciaOffscreen.obterStatus()
        : { modulosAtivos: [], tarefasEmAndamento: 0 };
    /* BUG-217: Usa metodo real obterEstatisticasConexoes() do Barramento Observer */
    const obsStats = (mon && mon.observer && typeof mon.observer.obterEstatisticasConexoes === 'function') ? mon.observer.obterEstatisticasConexoes() : {};
    const wpRes = (wdtPar && typeof wdtPar.obterResumo === 'function') ? wdtPar.obterResumo() : {};
    const uiObs = wpRes.observadorInterface || {};
    const abasUi = uiObs.abasObservadas ? Object.keys(uiObs.abasObservadas).length : 0;
    const temSessao = (typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas && sessoesAutomateAtivas.size > 0);
    const mapaAtiv = (self.JusGovBaseModulo && typeof self.JusGovBaseModulo.obterMapaAtividadeModulos === 'function')
        ? self.JusGovBaseModulo.obterMapaAtividadeModulos(15000)
        : {};
    const comAtiv = (self.JusGovComunicador && typeof self.JusGovComunicador.obterEstadoAtividade === 'function')
        ? self.JusGovComunicador.obterEstadoAtividade(15000)
        : { ultimoTrabalhoTs: 0, totalTrabalhos: 0 };
    const mesclarTrab = (idMod, baseObj) => {
        const regT = mapaAtiv[idMod] || null;
        if (!regT) return baseObj;
        return Object.assign({}, baseObj, {
            ultimoTrabalhoTs: Number(regT.ultimoTrabalhoTs || 0),
            totalTrabalhos: Number(regT.totalTrabalhos || 0),
            ultimaAcaoTrabalho: String(regT.ultimaAcaoTrabalho || '')
        });
    };
    const outSnap = {
        monitor_global: { funcional: _estaInstanciaAtivaSw(mon), rodando: _estaInstanciaAtivaSw(mon), ultimoTrabalhoTs: Number(comAtiv.ultimoTrabalhoTs || 0) },
        observer_barramento: { funcional: _estaInstanciaAtivaSw(mon && mon.observer), rodando: _estaInstanciaAtivaSw(mon && mon.observer) },
        watchdog_primario: { funcional: _estaInstanciaAtivaSw(mon && mon.watchdog), rodando: _estaInstanciaAtivaSw(mon && mon.watchdog) },
        watchdog_paralelo: { funcional: _estaInstanciaAtivaSw(wdtPar), rodando: _estaInstanciaAtivaSw(wdtPar) },
        comunicador: { funcional: _estaInstanciaAtivaSw(self.JusGovComunicador), rodando: _estaInstanciaAtivaSw(self.JusGovComunicador), ultimoTrabalhoTs: Number(comAtiv.ultimoTrabalhoTs || 0) },
        kernel_memoria: { funcional: _estaInstanciaAtivaSw(_instanciaKernelMemoriaSw), rodando: _estaInstanciaAtivaSw(_instanciaKernelMemoriaSw) },
        kernel_storage_sync: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelStorageSync), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelStorageSync) },
        kernel_contexto_abas: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelContextoAbas), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelContextoAbas) },
        kernel_scheduler: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelScheduler), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelScheduler) },
        kernel_permissoes: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelPermissoes), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelPermissoes) },
        kernel_diagnostico: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelDiagnostico), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelDiagnostico) },
        kernel_ui_bridge: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelUiBridgeHost), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelUiBridgeHost) },
        kernel_resiliencia_clone: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelResilienciaClone), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelResilienciaClone) },
        kernel_event_bus: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelEventBus), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelEventBus) },
        kernel_runtime_manager: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelRuntimeManager), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaKernelRuntimeManager) },
        kernel_supervisor: { funcional: _estaInstanciaAtivaSw(self.JusGovInstanciaAutomateSupervisor), rodando: _estaInstanciaAtivaSw(self.JusGovInstanciaAutomateSupervisor) },
        kernel_boot: { funcional: Boolean(self.JusGovKernelBoot && typeof self.JusGovKernelBoot.obterStatusBoot === 'function'), rodando: Number(self.__JUSGOV_KERNEL_BOOT_TS__ || 0) > 0 },
        mod_kernel: { funcional: _estaInstanciaAtivaSw(_instanciaKernelSw), rodando: _estaInstanciaAtivaSw(_instanciaKernelSw) },
        observador_interface: { funcional: true, rodando: abasUi > 0, ultimoHeartbeatTs: Number(uiObs.ultimoHeartbeatTs || 0) },
        /* BUG-217: Usa propriedade real mon.observabilidade (mantendo fallback mon._otel) */
        observabilidade_otel: { funcional: Boolean(mon && (mon.observabilidade || mon._otel)), rodando: Boolean(mon && (mon.observabilidade || mon._otel)) },
        offscreen_host: { funcional: Boolean(typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen), rodando: Boolean((offSt.modulosAtivos || []).length > 0 || (offSt.tarefasEmAndamento || 0) > 0) },
        /* ADR-216: Pipe Engine roda sob demanda em abas/Offscreen/Studio (não carregado no SW por economia de RAM ENG-00.1) */
        pipe_engine: { funcional: true, rodando: typeof self.JusGovMarcaPipeEngine === 'function' },
        pipe_mv3_bridge: { funcional: typeof self.JusGovMarcaPipeMv3Bridge === 'function', rodando: typeof self.JusGovMarcaPipeMv3Bridge === 'function' },
        browser_hal_driver: { funcional: true, rodando: temSessao },
        lib_config: { funcional: Boolean(typeof instanciaConfig !== 'undefined' && instanciaConfig), rodando: Boolean(typeof instanciaConfig !== 'undefined' && instanciaConfig) },
        lib_config_presenca: { funcional: Boolean(typeof instanciaPresencaNuvem !== 'undefined' && instanciaPresencaNuvem), rodando: Boolean(typeof instanciaPresencaNuvem !== 'undefined' && instanciaPresencaNuvem) },
        lib_container_modulo: { funcional: Boolean(typeof instanciaBrokerContainers !== 'undefined' && instanciaBrokerContainers), rodando: Boolean(typeof instanciaBrokerContainers !== 'undefined' && instanciaBrokerContainers) },
        lib_infra_nativa: { funcional: Boolean(typeof self.JusGovInfraNativa !== 'undefined'), rodando: Boolean(typeof self.JusGovInfraNativa !== 'undefined') },
        lib_nucleo_worker: { funcional: true, rodando: Boolean(offSt && offSt.nucleoWorkerAtivo) },
        lib_worker_nucleo_host: { funcional: Boolean(typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen), rodando: Boolean(offSt && offSt.nucleoWorkerAtivo) },
        mod_produt: (() => { const v = Boolean(_obterProdutSw()); return { funcional: v, rodando: v }; })(),
        mod_navegador: (() => { const v = Boolean(_obterNavSw()); return { funcional: v, rodando: v }; })(),
        mod_manut: (() => { const v = Boolean(_obterManutSw()); return { funcional: v, rodando: v }; })()
    };
    Object.keys(outSnap).forEach((kS) => { outSnap[kS] = mesclarTrab(kS, outSnap[kS]); });
    Object.keys(mapaAtiv).forEach((kA) => {
        if (!outSnap[kA]) {
            const ra = mapaAtiv[kA];
            outSnap[kA] = { funcional: true, rodando: !ra.emIdle, ultimoTrabalhoTs: Number(ra.ultimoTrabalhoTs || 0), totalTrabalhos: Number(ra.totalTrabalhos || 0), ultimaAcaoTrabalho: String(ra.ultimaAcaoTrabalho || '') };
        }
    });
    return outSnap;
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
    try {
        if (mon && mon.observer && typeof mon.observer.publicar === 'function') {
            mon.observer.publicar('saude_completa', anexarOffscreenSaude(mon.obterResumoSaude()));
        }
    } catch (_) { }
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
            navegador: _obterNavSw()
        })
        : null;
    const _pSync = _obterProdutSw();
    if (_pSync && cfg) {
        if (!cfg.pomodoroAtivo) _pSync.fecharModalProdutividadeEmTodasJanelas().catch(() => { });
        _pSync.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas').catch(() => { });
    }
    return cfg;
};

const garantirConfigModuloNavegador = async () => {
    const navIni = _obterNavSw();
    if (!navIni) return {};
    if (navIni.configuracoes && Object.keys(navIni.configuracoes).length > 0) {
        return navIni.configuracoes;
    }
    let cfg = await obterConfiguracoesGerais();
    if (!cfg || Object.keys(cfg).length === 0) {
        cfg = await sincronizarEstado();
    }
    const navPos = _obterNavSw();
    if (navPos && cfg && typeof cfg === 'object' && Object.keys(cfg).length > 0) {
        navPos.atualizarConfiguracoes(cfg);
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
        obterHalRouter: obterInstanciaHalRouter,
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
                    _comEnviarAbaBg(a.id, { acao: 'AUTOMATE_DEBUG_STOP', _silenciarSemReceptor: true }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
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
if (self.jusgovFilhasNotificadasPorPai instanceof Map) self.jusgovFilhasNotificadasPorPai.clear();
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
                const ClsPerfReset = (typeof self !== 'undefined' && (self.JusGovLibConfigPerfis || self.JusGovConfigPerfis)) || null;
                if (typeof ClsPerfReset === 'function') {
                    const instPerf = new ClsPerfReset();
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
    const pInst = _obterProdutSw();
    if (pInst && typeof pInst.recuperarResumoProdutividadeNuvemAoAbrir === 'function') {
        try { await pInst.recuperarResumoProdutividadeNuvemAoAbrir(chrome); } catch (_) { }
    }
    await executarRecargaLimpaExtensao(`onInstalled:${(detalhes && detalhes.reason) || 'reload'}`);
    await sincronizarEstado();
    const nInst = _obterNavSw();
    if (nInst) { try { await nInst.inicializarSessaoAbas(chrome); } catch (_) { } }
    const mInst = _obterManutSw();
    if (mInst) { try { await mInst.inicializarRastreamentoCookies(); } catch (_) { } }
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
    const pStUp = _obterProdutSw();
    if (pStUp && typeof pStUp.recuperarResumoProdutividadeNuvemAoAbrir === 'function') {
        try { await pStUp.recuperarResumoProdutividadeNuvemAoAbrir(chrome); } catch (_) { }
    }
    await executarRecargaLimpaExtensao('onStartup');
    await sincronizarEstado();
    const nStUp = _obterNavSw();
    if (nStUp) { try { await nStUp.inicializarSessaoAbas(chrome); } catch (_) { } }
    try {
        const pStUp2 = _obterProdutSw();
        if (pStUp2) await pStUp2.registrarAtividadeTrabalho();
        const mStUp = _obterManutSw();
        if (mStUp) await mStUp.inicializarRastreamentoCookies();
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
/* ADR-131: Chave única de segurança das comunicações (versão + sal + nome do addon + UID startup) */
try {
    if (chrome.storage && chrome.storage.session && typeof chrome.storage.session.setAccessLevel === 'function') {
        chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' }).catch(() => { });
    }
} catch (_) { }

self.jusgovBolinhaEstadoPorPai = new Map();
self.jusgovFilhasNotificadasPorPai = new Map();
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
            /* ROOT-MENOS-99 / ADR-243: Leitura sequencial automatica (Base.md opcional + 1.md..N.md) sem indice.json */
            const textosMdLidos = [];
            const tentarLerMdPac = async (nmArq) => {
                const rMd = await fetch(chrome.runtime.getURL('src/mod-automate/pacotes/' + nmArq)).catch(() => null);
                if (!rMd || !rMd.ok) return false;
                const txtMd = await rMd.text().catch(() => '');
                if (!txtMd) return false;
                textosMdLidos.push(txtMd);
                return true;
            };
            /* Leitura sequencial estrita 0, 1, 2, 3, 4... ate existir (cada .md e 100% independente, sem Base.md) */
            for (let nSeq = 0; nSeq <= 200; nSeq++) {
                if (!(await tentarLerMdPac(nSeq + '.md'))) break;
            }
            const porIdLeve = new Map();
            const lidosLeve = [];
            for (const txtMd of textosMdLidos) {
                let atual = null, emCab = false;
                txtMd.replace(/\r\n?/g, '\n').split('\n').forEach((ln0) => {
                    const ln = ln0.trim();
                    if (/^#\s*(?:Contexto|Classe):/i.test(ln)) {
                        const resto = ln.replace(/^#\s*(?:Contexto|Classe):/i, '').trim();
                        const pH = resto.indexOf(' - ');
                        atual = { id: (pH >= 0 ? resto.slice(0, pH) : resto).trim(), habilitado: true, somenteBase: false, herda: [], urlsBase: [], dominiosAutoAtivacao: [] };
                        emCab = true;
                        porIdLeve.set(atual.id.toLowerCase(), atual);
                        lidosLeve.push(atual);
                        return;
                    }
                    if (!atual) return;
                    if (/^##\s+/.test(ln)) { emCab = false; return; }
                    if (!emCab) return;
                    const mp = ln.match(/^-\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
                    if (!mp) return;
                    const chL = mp[1], vlL = mp[2].trim();
                    if (chL === 'habilitado' && vlL.toLowerCase() === 'false') atual.habilitado = false;
                    else if (chL === 'somenteBase' && vlL.toLowerCase() === 'true') atual.somenteBase = true;
                    else if (chL === 'herda' || chL === 'herdaContextos') atual.herda = vlL.split(/[|,]/).map((x) => x.trim()).filter(Boolean);
                    else if (chL === 'urlsBase') atual.urlsBase = vlL.split('|').map((x) => x.trim()).filter(Boolean);
                    else if (chL === 'dominiosAutoAtivacao') atual.dominiosAutoAtivacao = vlL.split('|').map((x) => x.trim()).filter(Boolean);
                });
            }
            lidosLeve.forEach((ctxL) => {
                if (ctxL.somenteBase) return;
                (ctxL.herda || []).forEach((idPai) => {
                    const pai = porIdLeve.get(String(idPai || '').toLowerCase());
                    if (!pai) return;
                    if (ctxL.urlsBase.length === 0 && pai.urlsBase.length > 0) ctxL.urlsBase = pai.urlsBase.slice();
                    if (ctxL.dominiosAutoAtivacao.length === 0 && pai.dominiosAutoAtivacao.length > 0) ctxL.dominiosAutoAtivacao = pai.dominiosAutoAtivacao.slice();
                });
                adicionar(ctxL);
            });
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
        if (bl.includes('*.')) { try { const hU = new URL(u).hostname.toLowerCase(); const suf = bl.replace(/^https?:\/\//, '').replace(/^\/\//, '').replace(/^\*\./, '').split('/')[0]; if (suf && (hU === suf || hU.endsWith('.' + suf))) return true; } catch (_) { } }
        return bl.startsWith('//') ? uSemProto.startsWith(bl) : u.startsWith(bl);
    })) return true;
    return doms.some((d) => {
        const dl = String(d || '').trim().toLowerCase().replace(/^\*:\/\//, '').replace(/\*/g, '');
        return Boolean(dl && u.includes(dl));
    });
}


/* BUG-191: Verifica se uma aba possui de fato uma automacao em execucao ativa ou pausada */
function obterExecucaoAtivaAbaAutomate(tabId) {
    const tid = Number(tabId || 0);
    if (!tid) return { ativa: false, inicioTs: 0, contextoId: '' };
    const stB = (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(tid)) || null;
    if (stB && (stB.executando === true || stB.pausado === true)) {
        return { ativa: true, inicioTs: Number(stB.inicioTs || stB.ts || 0), contextoId: String(stB.contextoId || '') };
    }
    const snP = (self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.get(tid)) || null;
    if (snP && snP.ok && (snP.executando === true || snP.pausado === true)) {
        return { ativa: true, inicioTs: Number(snP.inicioTs || snP.ts || 0), contextoId: String(snP.contextoId || '') };
    }
    if (typeof sessoesAutomateAtivas !== 'undefined') {
        for (const s of sessoesAutomateAtivas.values()) {
            if (s && s.ativo !== false && (Number(s.tabOrigemId) === tid || Number(s.tabMestreId) === tid)) {
                return { ativa: true, inicioTs: Number(s.inicioTs || 0), contextoId: String(s.contextoId || '') };
            }
        }
    }
    return { ativa: false, inicioTs: 0, contextoId: '' };
}

function tabFoiAbertaPelaAutomacaoSw(tabId, tabPaiId) {
    try {
        const instAuto = _obterAutomateSw();
        const mapaAb = instAuto && instAuto._abasAbertasAutomacao;
        if (!(mapaAb instanceof Map)) return false;
        const reg = mapaAb.get(Number(tabId));
        if (!reg) return false;
        if (Number(tabPaiId) > 0 && Number(reg.tabMaeId || 0) > 0) {
            return Number(reg.tabMaeId) === Number(tabPaiId);
        }
        return true;
    } catch (_) {
        return false;
    }
}

function urlsCompartilhamDominioAutomate(urlA, urlB) {
    try {
        if (!urlA || !urlB) return false;
        const hA = new URL(String(urlA)).hostname.toLowerCase();
        const hB = new URL(String(urlB)).hostname.toLowerCase();
        if (!hA || !hB) return false;
        if (hA === hB) return true;
        const pA = hA.split('.').slice(-3).join('.');
        const pB = hB.split('.').slice(-3).join('.');
        return Boolean(pA && pB && pA === pB && pA.includes('.'));
    } catch (_) {
        return false;
    }
}

function ehFilhaGenuinaDeExecucao(abCand, tabPaiId, execPai, defCtx, abPai) {
    if (!abCand || !abCand.id || Number(abCand.id) === Number(tabPaiId)) return false;
    if (!execPai || !execPai.ativa) return false;
    const tid = Number(abCand.id);
    if (tabFoiAbertaPelaAutomacaoSw(tid, tabPaiId)) return true;
    const urlCand = String(abCand.url || '').trim();
    if (!urlCand || /^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(urlCand)) return false;
    if (defCtx && urlCasaComContextoSidePanel(urlCand, defCtx)) return true;
    if (abPai && abPai.url && urlsCompartilhamDominioAutomate(urlCand, abPai.url)) return true;
    if (/^(?:about:blank|blob:)/i.test(urlCand)) {
        const metaG = mapaGenealogiaGuias.get(tid);
        if (metaG && (!execPai.inicioTs || Number(metaG.criadaEm || 0) >= (execPai.inicioTs - 2000))) return true;
    }
    return false;
}

/* ADR-075 / ARQ-107 / BUG-191: Resolve a guia Pai autoritativa e SOMENTE guias Filhas genuinas de execucao ativa */
async function resolverFamiliaContextoGuia(tabOrigemId, contextoIdHint = '', tabPaiHint = 0) {
    try { await garantirHidratacaoGenealogiaESessoes(); } catch (_) { }
    const tOrig = Number(tabOrigemId || 0);
    let tabPaiId = Number(tabPaiHint || 0);
    let contextoId = String(contextoIdHint || '').trim();

    const todasAbas = (chrome.tabs && typeof chrome.tabs.query === 'function')
        ? await chrome.tabs.query({}).catch(() => [])
        : [];
    const mapaAbas = new Map((todasAbas || []).filter((a) => a && a.id).map((a) => [Number(a.id), a]));
    const urlStudioBase = (chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL('src/mod-automate/automate-studio.html') : '';
    const abOrig = mapaAbas.get(tOrig) || null;
    const origEhStudio = Boolean(abOrig && abOrig.url && urlStudioBase && String(abOrig.url).startsWith(urlStudioBase));

    if (tabPaiId > 0 && !mapaAbas.has(tabPaiId)) tabPaiId = 0;

    const catsCache = await obterCatalogoContextosSidePanelSw(false);
    const ancestraisOrig = tOrig > 0 ? obterAncestralidadeGuia(tOrig) : [];

    /* 1) Busca ancestral que esteja EFETIVAMENTE em execucao ativa e cuja aba filha seja genuina dessa automacao */
    if (!tabPaiId && ancestraisOrig.length > 0 && !origEhStudio) {
        for (let i = 0; i < ancestraisOrig.length; i++) {
            const anc = Number(ancestraisOrig[i]);
            if (!mapaAbas.has(anc)) continue;
            const execAnc = obterExecucaoAtivaAbaAutomate(anc);
            if (!execAnc.ativa) continue;
            const ctxIdAnc = execAnc.contextoId || contextoId;
            const defAnc = ctxIdAnc ? catsCache.find((c) => c && c.id === ctxIdAnc) : null;
            if (ehFilhaGenuinaDeExecucao(abOrig, anc, execAnc, defAnc, mapaAbas.get(anc))) {
                tabPaiId = anc;
                if (!contextoId && ctxIdAnc) contextoId = ctxIdAnc;
                break;
            }
        }
    }

    /* 2) Verifica sessoes ativas (somente se tOrig for o proprio mestre OU filha genuina de mestre em execucao) */
    if (!tabPaiId && typeof sessoesAutomateAtivas !== 'undefined') {
        for (const s of sessoesAutomateAtivas.values()) {
            if (tabPaiId || !s || s.ativo === false) continue;
            const tM = Number(s.tabMestreId || s.tabOrigemId || 0);
            if (!tM || !mapaAbas.has(tM)) continue;
            if (tM === tOrig) {
                tabPaiId = tM;
                if (!contextoId && s.contextoId) contextoId = String(s.contextoId);
                break;
            }
            if (!origEhStudio && ancestraisOrig.includes(tM)) {
                const execM = { ativa: true, inicioTs: Number(s.inicioTs || 0), contextoId: String(s.contextoId || '') };
                const defM = execM.contextoId ? catsCache.find((c) => c && c.id === execM.contextoId) : null;
                if (ehFilhaGenuinaDeExecucao(abOrig, tM, execM, defM, mapaAbas.get(tM))) {
                    tabPaiId = tM;
                    if (!contextoId && s.contextoId) contextoId = String(s.contextoId);
                    break;
                }
            }
        }
    }

    /* 3) Para o proprio Studio, permite resolver a familia ativa ou a aba principal pelo contextoId */
    if (!tabPaiId && origEhStudio) {
        if (contextoId && self.jusgovBolinhaEstadoPorPai) {
            self.jusgovBolinhaEstadoPorPai.forEach((stB, tidB) => {
                if (!tabPaiId && stB && stB.contextoId === contextoId && mapaAbas.has(Number(tidB))) {
                    tabPaiId = Number(tidB);
                }
            });
        }
        if (!tabPaiId && self.jusgovSidePanelFamiliaAtiva && mapaAbas.has(Number(self.jusgovSidePanelFamiliaAtiva.tabPaiId))) {
            tabPaiId = Number(self.jusgovSidePanelFamiliaAtiva.tabPaiId);
            if (!contextoId) contextoId = String(self.jusgovSidePanelFamiliaAtiva.contextoId || '');
        }
    }

    /* 4) Se tOrig nao e filha genuina de nenhuma automacao em execucao, tOrig e sua propria guia principal */
    if (!tabPaiId && tOrig > 0 && !origEhStudio && mapaAbas.has(tOrig)) {
        tabPaiId = tOrig;
    }

    /* Descobre contextoId do Pai se ainda vazio */
    if (!contextoId && tabPaiId > 0) {
        const stB = self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(tabPaiId);
        const snP = self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.get(tabPaiId);
        if (stB && stB.contextoId) contextoId = String(stB.contextoId);
        else if (snP && snP.contextoId) contextoId = String(snP.contextoId);
        else if (mapaAbas.get(tabPaiId) && mapaAbas.get(tabPaiId).url) {
            const hitC = catsCache.find((c) => urlCasaComContextoSidePanel(mapaAbas.get(tabPaiId).url, c));
            if (hitC) contextoId = hitC.id;
        }
    }

    /* 5) Coleta guias filhas SOMENTE quando o Pai tem execucao ativa real e cada candidata e filha genuina */
    const filhasSet = new Set();
    const abPai = mapaAbas.get(tabPaiId) || null;
    const execPai = tabPaiId > 0 ? obterExecucaoAtivaAbaAutomate(tabPaiId) : { ativa: false, inicioTs: 0, contextoId: '' };
    const defCtxPai = contextoId ? catsCache.find((c) => c && c.id === contextoId) : null;

    const escopoPaiEfetivo = (defCtxPai && defCtxPai.escopoExecucao) || '';
    if (tabPaiId > 0 && execPai.ativa && escopoPaiEfetivo !== 'apenas_principal') {
        const desc = obterDescendentesRecursivosGuia(tabPaiId);
        desc.forEach((d) => {
            const tidD = Number(d && d.tabId);
            if (!tidD || tidD === tabPaiId) return;
            const abD = mapaAbas.get(tidD);
            if (ehFilhaGenuinaDeExecucao(abD, tabPaiId, execPai, defCtxPai, abPai)) {
                filhasSet.add(tidD);
            }
        });
        let cresceu = true;
        while (cresceu) {
            cresceu = false;
            (todasAbas || []).forEach((ab) => {
                if (!ab || !ab.id || Number(ab.id) === tabPaiId || filhasSet.has(Number(ab.id))) return;
                const opId = Number(ab.openerTabId || 0);
                if (opId > 0 && (opId === tabPaiId || filhasSet.has(opId))) {
                    if (ehFilhaGenuinaDeExecucao(ab, tabPaiId, execPai, defCtxPai, abPai)) {
                        filhasSet.add(Number(ab.id));
                        cresceu = true;
                    }
                }
            });
        }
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

    const ehFilhaFinal = Boolean(tOrig > 0 && tabPaiId > 0 && tOrig !== tabPaiId && !origEhStudio && execPai.ativa && filhasSet.has(tOrig));
    return {
        tabPaiId: tabPaiId || 0,
        windowPaiId: (abPai && abPai.windowId) || (abOrig && abOrig.windowId) || 0,
        contextoId,
        ehFilha: ehFilhaFinal,
        origEhStudio,
        execucaoAtiva: Boolean(execPai.ativa),
        filhasIds: Array.from(filhasSet),
        studioIds
    };
}

async function propagarEstadoBolinhaParaFilhas(tabPaiId, estadoBolinha) {
    const tPai = Number(tabPaiId || 0);
    if (!tPai || !estadoBolinha || typeof estadoBolinha !== 'object') return;
    const estFinal = Object.assign({}, estadoBolinha, { tabPaiId: tPai, ts: Date.now() });
    const estaAtiva = Boolean(estFinal.executando === true || estFinal.pausado === true);

    if (estaAtiva) {
        if (self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.set(tPai, estFinal);
    } else {
        if (self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.delete(tPai);
    }

    const anteriores = (self.jusgovFilhasNotificadasPorPai && self.jusgovFilhasNotificadasPorPai.get(tPai))
        ? new Set(self.jusgovFilhasNotificadasPorPai.get(tPai))
        : new Set();

    if (!estaAtiva) {
        anteriores.forEach((fId) => {
            if (!fId || fId === tPai) return;
            try {
                _comEnviarAbaBg(fId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', limpar: true }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                });
            } catch (_) { }
        });
        if (self.jusgovFilhasNotificadasPorPai) self.jusgovFilhasNotificadasPorPai.delete(tPai);
        return;
    }

    const fam = await resolverFamiliaContextoGuia(tPai, estFinal.contextoId || '', tPai);
    const filhasAtuais = new Set(Array.isArray(fam && fam.filhasIds) ? fam.filhasIds.map(Number).filter((x) => x > 0 && x !== tPai) : []);

    anteriores.forEach((antId) => {
        if (!filhasAtuais.has(antId)) {
            try {
                _comEnviarAbaBg(antId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', limpar: true }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                });
            } catch (_) { }
        }
    });

    filhasAtuais.forEach((fId) => {
        if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
            chrome.sidePanel.setOptions({ tabId: fId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
        }
        try {
            _comEnviarAbaBg(fId, {
                acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA',
                estadoPai: estFinal
            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        } catch (_) { }
    });

    if (self.jusgovFilhasNotificadasPorPai) {
        self.jusgovFilhasNotificadasPorPai.set(tPai, filhasAtuais);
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
            const ctxAb = self.JusGovInstanciaKernelContextoAbas;
            const metaT = (ctxAb && typeof ctxAb.obterAba === 'function') ? ctxAb.obterAba(tId) : null;
            if (metaT && metaT.url && !/^https?:\/\//i.test(metaT.url)) return;
            _comEnviarAbaBg(tId, { acao: 'AUTOMATE_SIDEPANEL_PRESENCA_ALTERADA', ativo: Boolean(ativo), _silenciarSemReceptor: true }, () => {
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
    if (port && port.sender && port.sender.id && chrome.runtime && chrome.runtime.id && port.sender.id !== chrome.runtime.id) {
        try { port.disconnect(); } catch (_) { }
        return;
    }
        if (!port || !port.name) return;

        /* 0A) Canal Genérico On-Demand da Ponte UI do Kernel (`JUSGOV_KERNEL_UI_BRIDGE::<uiId>`) - ADR-253 */
        if (port.name.startsWith('JUSGOV_KERNEL_UI_BRIDGE::')) {
            const kBridge = obterInstanciaKernel();
            const hostUi = kBridge && typeof kBridge.obterUiBridgeHost === 'function' ? kBridge.obterUiBridgeHost() : self.JusGovInstanciaKernelUiBridgeHost;
            if (hostUi && typeof hostUi.conectarPorta === 'function') {
                hostUi.definirColetorSnapshot((reqS) => coletarTelemetriaPainelKernelSw((reqS && reqS.filtroPainel) || 'ocultar', 120));
                hostUi.inicializar().catch(() => { });
                hostUi.conectarPorta(port);
            }
            return;
        }
        /* 0) Canal Oficial do Barramento Observer (`JUSGOV_OBSERVER::<perfil>`) - ADR-116 */
        if (port.name.startsWith('JUSGOV_OBSERVER::')) {
            const perfilObs = port.name.split('::')[1] || 'studio';
            const monObs = obterInstanciaMonitorAutomateGlobal();
            if (monObs) {
                monObs.inicializar().catch(() => { });
                const portIdObs = monObs.conectarConsumidorPorta(port, perfilObs);
                if (port.onMessage && typeof port.onMessage.addListener === 'function') {
                    port.onMessage.addListener((pkt) => {
                        if (!pkt || typeof pkt !== 'object') return;
                        if (pkt.secSig && self.JusGovComunicador && typeof self.JusGovComunicador.verificarAssinatura === 'function') {
                            const metaSecP = self.JusGovComunicador.obterMetadadosSeguranca();
                            if (metaSecP && metaSecP.hidratada && !self.JusGovComunicador.verificarAssinatura(`${pkt.acao || ''}|${pkt.perfil || ''}|${pkt.reqId || ''}`, pkt.secSig, 'observer_port', pkt.secMode || 'sessao')) {
                                return;
                            }
                        }
                        if (pkt.acao === 'OBSERVER_ATIVAR_BATCH' && monObs.observer && typeof monObs.observer.ativarModoBatchPorta === 'function') {
                            monObs.observer.ativarModoBatchPorta(portIdObs, true);
                            if (Array.isArray(pkt.topicos) && typeof monObs.observer.atualizarTopicosPorta === 'function') {
                                monObs.observer.atualizarTopicosPorta(portIdObs, pkt.topicos);
                            }
                            return;
                        }
                        if (pkt.acao === 'OBSERVER_HIDRATAR_UNICO') {
                            monObs.inicializar().then(() => {
                                const saudeHid = anexarOffscreenSaude(monObs.obterResumoSaude());
                                try {
                                    port.postMessage({
                                        __jusgovBatch: true,
                                        __jusgovObserver: true,
                                        tipo: 'hidratacao_unica',
                                        ts: Date.now(),
                                        itens: [{ topico: 'saude_completa', ts: Date.now(), prioridade: 'P0', dados: saudeHid }]
                                    });
                                } catch (_) { }
                            }).catch(() => { });
                            return;
                        }
                        if (pkt.acao === 'OBSERVER_SOLICITAR_PASSIVO' && pkt.reqId) {
                            (async () => {
                                let dadosR = { ok: false };
                                const sub = String(pkt.subacao || '');
                                if (sub === 'AUTOMATE_MONITOR_OBTER_SAUDE') {
                                    await monObs.inicializar();
                                    dadosR = { ok: true, saude: anexarOffscreenSaude(monObs.obterResumoSaude()) };
                                } else if (sub === 'AUTOMATE_HEALTH_SONDAR_AGORA') {
                                    const hcP = obterInstanciaHealthCentral();
                                    const snapP = coletarSnapshotModulosSw();
                                    const resP = hcP && typeof hcP.executarSondagemParalela === 'function' ? await hcP.executarSondagemParalela(snapP) : null;
                                    dadosR = { ok: true, healthCentral: resP, saude: anexarOffscreenSaude(monObs.obterResumoSaude()) };
                                } else if (sub === 'AUTOMATE_WATCHDOG_PARALELO_VERIFICAR_AGORA') {
                                    const wpP = obterInstanciaWatchdogParalelo();
                                    const relP = wpP && typeof wpP.executarCicloParalelo === 'function' ? await wpP.executarCicloParalelo() : null;
                                    dadosR = { ok: true, watchdogParalelo: relP, saude: anexarOffscreenSaude(monObs.obterResumoSaude()) };
                                }
                                try { port.postMessage({ __jusgovRespPassiva: true, reqId: pkt.reqId, ok: Boolean(dadosR.ok), dados: dadosR }); } catch (_) { }
                            })().catch(() => {
                                try { port.postMessage({ __jusgovRespPassiva: true, reqId: pkt.reqId, ok: false, dados: { ok: false } }); } catch (_) { }
                            });
                            return;
                        }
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
        const nCmd = _obterNavSw();
        if (command === 'switch-to-last-tab' && nCmd) {
            nCmd.alternarParaUltimaAbaAtiva(null, chrome).catch(() => { });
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
        /* Parte 2.2 (ARQ-142 / ADR-187): Despacho de menus dinâmicos (hidrata de storage.session apos suspensao SW MV3) */
        if (menuId.startsWith('automate-dyn-')) {
            if ((!self.__JUSGOV_MENUS_DINAMICOS__ || self.__JUSGOV_MENUS_DINAMICOS__.size === 0) && chrome.storage && chrome.storage.session) {
                const stMd = await chrome.storage.session.get(['jusgovMenusDinamicosV1']).catch(() => ({}));
                if (stMd && stMd.jusgovMenusDinamicosV1 && typeof stMd.jusgovMenusDinamicosV1 === 'object') {
                    self.__JUSGOV_MENUS_DINAMICOS__ = new Map(Object.entries(stMd.jusgovMenusDinamicosV1));
                }
            }
            const regM = self.__JUSGOV_MENUS_DINAMICOS__ && self.__JUSGOV_MENUS_DINAMICOS__.get(menuId);
            const payEv = { evento: (regM && regM.evento) || menuId, menuId, selectionText: String((info && info.selectionText) || ''), linkUrl: String((info && info.linkUrl) || ''), pageUrl: String((info && info.pageUrl) || (tab && tab.url) || ''), contextoId: (regM && regM.contextoId) || '', sessaoId: (regM && regM.sessaoId) || '', ts: Date.now() };
            if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
                instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_EVENTO_BINDINGS', { tabId: (tab && tab.id) || 0, payload: payEv }, chrome).catch(() => { });
            }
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
            _comEnviarAbaBg(tabId, { acao: 'AUTOMATE_ABRIR_CONSOLE' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
        /* Estabilizacao Base (Dual-Plane): Menu de contexto aciona o Coordenador Offscreen diretamente */
        if (menuId === 'automate-ctx-iniciar-guia' || menuId === 'automate-ctx-iniciar-global') {
            const escopoForcado = menuId === 'automate-ctx-iniciar-global' ? 'global_browser' : 'guia_mestre';
            await chrome.storage.sync.set({ automatePjeAtivo: true }).catch(() => { });
            if (instanciaInjecao && typeof instanciaInjecao.garantirModuloAutomateNaAba === 'function') {
                await instanciaInjecao.garantirModuloAutomateNaAba(tabId, chrome).catch(() => { });
            }
            const tabUrlCtx = (tab && (tab.url || tab.pendingUrl)) || '';
            const payloadCtx = { tabId, tabAlvoId: tabId, url: tabUrlCtx, contextoId: '', escopoExecucao: escopoForcado, origemDisparo: 'context_menu' };
            if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
                const rMenuPlay = await instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_PLAY_CONTEXTO', payloadCtx, chrome).catch(() => null);
                if (rMenuPlay && rMenuPlay.contextoIndefinido) {
                    ativarSidePanelFamiliaCompleta(tabId, '', { modoInicial: 'monitor' }).catch(() => { });
                }
            }
        }
    });
}

chrome.storage.onChanged.addListener(async (changes, namespace) => {
    if (namespace === 'local' && changes && (changes.jusgovAutomateCatalogoMonitor || changes.jusgovAutomateContextosUsuario || changes.jusgovAutomateContextosOcultos || changes.jusgovAutomateContextosExcluidos)) {
        sincronizarVisibilidadeSidePanelTodasAbas(true).catch(() => { });
    }
    if (namespace === 'sync') {
        if (changes && changes.jusgovPresencaNavegadoresCloud && instanciaPresencaNuvem && typeof instanciaPresencaNuvem.processarSincronizacaoRecebida === 'function') {
            instanciaPresencaNuvem.processarSincronizacaoRecebida(changes.jusgovPresencaNavegadoresCloud.newValue, chrome).catch(() => { });
        }
        /* CYC-02: Re-sincroniza scripts imediatamente quando modulosDesabilitados mudar no sync */
        if (!instanciaConfig || instanciaConfig.houveMudancaDeConfiguracao(changes) || (changes && changes.modulosDesabilitados)) {
            await sincronizarEstado();
        }
        if ((changes.automatePjeAtivo && changes.automatePjeAtivo.newValue === false) || (changes.ativo && changes.ativo.newValue === false)) {
            encerrarSessoesAutomate({ escopo: 'todas' }).catch(() => { });
        }
        if (_obterProdutSw() && (
            changes.tempoTrabalhoCorridoAtivo || changes.tempoTrabalhoCorridoHoras ||
            changes.tempoTrabalhoAtivoAtivo || changes.tempoTrabalhoAtivoHoras ||
            changes.pomodoroAtivo || changes.pomodoroProporcao || changes.pomodoroFocoMinutos ||
            changes.pomodoroCiclos || changes.pomodoroPausasAutomaticas || changes.pomodoroModoAviso ||
            changes.pomodoroEstiloMinipopup || changes.pomodoroBeepConclusaoAtivo || changes.pomodoroBeepIntensidade
        )) {
            (async () => {
                const pCh1 = _obterProdutSw();
                if (pCh1 && changes.pomodoroEstiloMinipopup) {
                    const estNovo = changes.pomodoroEstiloMinipopup.newValue;
                    const ehMicro = (estNovo === 'micro');
                    const nivel = (estNovo === 'normal') ? 1 : ((estNovo === 'expandido') ? 2 : 0);
                    await pCh1.atualizarEstadoGlobalBarraPomodoro({
                        minimizadoMicro: ehMicro,
                        ...(ehMicro ? {} : { minimizadoDescansoAdiadoTs: 0 }),
                        nivelDetalhe: nivel
                    });
                }
                const cfg = await obterConfiguracoesGerais();
                const pCh2 = _obterProdutSw();
                if (pCh2) {
                    if (!cfg || !cfg.pomodoroAtivo) await pCh2.fecharModalProdutividadeEmTodasJanelas();
                    await pCh2.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas');
                }
            })().catch(() => { });
        }
    } else if (namespace === 'local') {
        if (changes.perfilAtivoId && instanciaPresencaNuvem && typeof instanciaPresencaNuvem.atualizarPresencaLocalPassiva === 'function') {
            instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome).catch(() => { });
        }
        if (changes.perfilAtivoId || changes.jusgovConfigSyncPendente) {
            obterConfiguracoesGerais().then(async (cfg) => {
                if (!cfg || !cfg.automatePjeAtivo || cfg.ativo === false) {
                    await encerrarSessoesAutomate({ escopo: 'todas' }).catch(() => { });
                }
                const pLoc = _obterProdutSw();
                if (pLoc) {
                    if (!cfg || !cfg.pomodoroAtivo) await pLoc.fecharModalProdutividadeEmTodasJanelas();
                    await pLoc.sincronizarIndicadoresGlobaisPomodoro(cfg, null, 'todas');
                }
            }).catch(() => { });
        }
    }
});

// =====================================================================
// SECAO 5: ROTEADOR DE MENSAGENS IPC (DESPACHANTE FINO PARA MODULOS)
// =====================================================================
/* ENG-00.2 / ROOT-35 / ADR-143: Rejeita nativamente qualquer mensagem externa de outros addons ou paginas */
if (chrome.runtime && chrome.runtime.onMessageExternal && typeof chrome.runtime.onMessageExternal.addListener === 'function') {
    chrome.runtime.onMessageExternal.addListener((_msgExt, _senderExt, sendResponseExt) => {
        try { if (typeof sendResponseExt === 'function') sendResponseExt({ ok: false, erro: 'origem_externa_bloqueada' }); } catch (_) { }
        return false;
    });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;
    /* ENG-17: Blindagem contra origens externas e modulos desconhecidos */
    if (sender && sender.id && chrome.runtime && chrome.runtime.id && sender.id !== chrome.runtime.id) {
        if (self.JusGovComunicador && typeof self.JusGovComunicador.validarEnvelopeRecebido === 'function') {
            self.JusGovComunicador.validarEnvelopeRecebido(msg, sender);
        }
        sendResponse({ ok: false, erro: 'origem_externa_bloqueada' });
        return false;
    }
    if ((msg.viaComunicacao || msg.owner) && self.JusGovComunicador && typeof self.JusGovComunicador.validarEnvelopeRecebido === 'function') {
        const valEnv = self.JusGovComunicador.validarEnvelopeRecebido(msg, sender);
        if (!valEnv.ok) {
            sendResponse({ ok: false, erro: valEnv.motivo || 'modulo_desconhecido' });
            return false;
        }
    }
    /* ADR-247: Registra todo tráfego real que chega ao Service Worker (exceto polling interno marcado _monitorInterno) */
    if (self.JusGovComunicador && typeof self.JusGovComunicador.registrarTrafegoRecebido === 'function') {
        self.JusGovComunicador.registrarTrafegoRecebido(msg, sender);
    }
    /* ADR-132: Consulta do histórico circular unificado de todos os módulos no Service Worker */
    if (msg.acao === 'MODULOS_OBTER_HISTORICO_GLOBAL') {
        const histG = (self.JusGovBaseModulo && typeof self.JusGovBaseModulo.obterHistoricoGlobal === 'function')
            ? self.JusGovBaseModulo.obterHistoricoGlobal(msg.limite || 80, msg.modulo || '')
            : [];
        sendResponse({ ok: true, total: histG.length, itens: histG, historico: histG });
        return false;
    }
    /* ADR-068: Hub Global - repassa snapshots do Monitor e eventos de Debug em tempo real para todos os Side Panels conectados */
    if (msg.acao === 'INTERFACE_USUARIO_RETORNO_FALLBACK' && msg.correlationId) {
        if (msg.origemTabId && self.JusGovComunicador && typeof self.JusGovComunicador.enviarAba === 'function') {
            self.JusGovComunicador.enviarAba('comunicador', Number(msg.origemTabId), msg);
        }
        sendResponse({ ok: true, roteado: true });
        return false;
    }
    if (msg.acao === 'INTERFACE_USUARIO_EXIBIR_REMOTO' && msg.payloadUi) {
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'INTERFACE_USUARIO_REFRESH_BIDIRECIONAL') {
        const monRef = obterInstanciaMonitorAutomateGlobal();
        const hcRef = obterInstanciaHealthCentral();
        const snapSwRef = coletarSnapshotModulosSw();
        if (hcRef && typeof hcRef.receberRelatoPassivo === 'function') {
            Object.keys(snapSwRef).forEach((idS) => hcRef.receberRelatoPassivo(idS, Object.assign({ heartbeat: Boolean(snapSwRef[idS].rodando) }, snapSwRef[idS])));
        }
        const saudeRef = monRef ? anexarOffscreenSaude(monRef.obterResumoSaude()) : null;
        const temSesAtiva = Boolean(typeof sessoesAutomateAtivas !== 'undefined' && sessoesAutomateAtivas.size > 0);
        const stResp = (saudeRef && saudeRef.healthCentral && saudeRef.healthCentral.totalComBugProprio > 0)
            ? 'erro'
            : (temSesAtiva ? 'executando' : 'conectado');
        if (monRef && monRef.observer && typeof monRef.observer.publicar === 'function') {
            monRef.observer.publicar('estado', { origem: msg.origem || 'refresh_bidirecional', ts: Date.now(), status: stResp, refreshManual: true });
        }
        const totalTrabAtv = Number((saudeRef && saudeRef.healthCentral && saudeRef.healthCentral.totalTrabalhandoAtivo) || 0);
        const emIdleResp = !temSesAtiva && totalTrabAtv === 0;
        sendResponse({ ok: true, status: stResp, emIdle: emIdleResp, totalTrabalhandoAtivo: totalTrabAtv, ts: Date.now(), saude: saudeRef });
        return false;
    }
    if (msg.acao === 'PRESENCA_NUVEM_OBTER_ESTADO') {
        (async () => {
            if (!instanciaPresencaNuvem) { sendResponse({ ok: false, motivo: 'presenca_indisponivel' }); return; }
            const resP = await instanciaPresencaNuvem.obterResumoPresenca(chrome);
            sendResponse(resP);
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'PRESENCA_NUVEM_DEFINIR_APELIDO') {
        (async () => {
            if (!instanciaPresencaNuvem) { sendResponse({ ok: false }); return; }
            const resAp = await instanciaPresencaNuvem.definirApelidoLocal(msg.apelido || '', chrome);
            sendResponse(resAp);
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    /* AUD-04 / FEAT-170: Exclusao manual de navegador no controle passivo em nuvem */
    /* CYC-02: Re-registra scripts imediatamente ao habilitar/desabilitar modulos no Gerenciador de Modulos */
    if (msg.acao === 'modulosHabilitadosAtualizados') {
        (async () => {
            await sincronizarEstado();
            sendResponse({ ok: true });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'PRESENCA_NUVEM_REMOVER_NAVEGADOR') {
        (async () => {
            if (!instanciaPresencaNuvem || typeof instanciaPresencaNuvem.removerNavegador !== 'function') { sendResponse({ ok: false }); return; }
            const resRem = await instanciaPresencaNuvem.removerNavegador(msg.uid || '', chrome);
            sendResponse(resRem);
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'CONTAINERS_OBTER_STATUS_GLOBAL') {
        if (!instanciaBrokerContainers || typeof instanciaBrokerContainers.obterResumoGlobal !== 'function') {
            sendResponse({ ok: false, motivo: 'broker_indisponivel' });
            return false;
        }
        if (typeof instanciaBrokerContainers.executarVarreduraSobrevida === 'function') {
            instanciaBrokerContainers.executarVarreduraSobrevida(Date.now());
        }
        sendResponse(instanciaBrokerContainers.obterResumoGlobal());
        return false;
    }
    if (msg.acao === 'NUCLEO_WORKER_OBTER_STATUS') {
        (async () => {
            if (!instanciaOffscreen || typeof instanciaOffscreen.enviarParaModulo !== 'function') {
                sendResponse({ ok: false, motivo: 'offscreen_indisponivel' });
                return;
            }
            const stW = await instanciaOffscreen.enviarParaModulo('nucleo_worker', 'OFFSCREEN_NUCLEO_WORKER_STATUS', { timeoutMs: 4000 }, chrome);
            if (stW && stW.ok && typeof instanciaOffscreen.definirModoNucleoWorker === 'function') {
                instanciaOffscreen.definirModoNucleoWorker(Boolean(stW.emThreadWorkerReal));
            }
            sendResponse(stW || { ok: false });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'NUCLEO_WORKER_ESCALAR_MODULO') {
        (async () => {
            if (!instanciaOffscreen || typeof instanciaOffscreen.enviarParaModulo !== 'function') {
                sendResponse({ ok: false, motivo: 'offscreen_indisponivel' });
                return;
            }
            const resEsc = await instanciaOffscreen.enviarParaModulo('nucleo_worker', 'OFFSCREEN_NUCLEO_WORKER_ESCALAR', {
                dockerId: String(msg.dockerId || 'modulo'),
                ehNucleo: Boolean(msg.ehNucleo),
                ttlMs: Number(msg.ttlMs || 30000)
            }, chrome);
            sendResponse(resEsc || { ok: false });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'NUCLEO_WORKER_EXEC' || msg.acao === 'NUCLEO_KEEPALIVE_RENOVAR') {
        (async () => {
            if (!instanciaOffscreen || typeof instanciaOffscreen.enviarParaModulo !== 'function') {
                sendResponse({ ok: false, motivo: 'offscreen_indisponivel' });
                return;
            }
            const tipoCmd = msg.acao === 'NUCLEO_KEEPALIVE_RENOVAR' ? 'KEEPALIVE_RENOVAR' : String(msg.tipoComando || 'STATUS');
            if (msg.acao === 'NUCLEO_KEEPALIVE_RENOVAR' && typeof instanciaOffscreen.renovarLeaseModulo === 'function') {
                instanciaOffscreen.renovarLeaseModulo(msg.moduloId || (msg.payload && msg.payload.moduloId) || 'modulo', Number(msg.ttlMs || 30000));
            }
            const resW = await instanciaOffscreen.enviarParaModulo('nucleo_worker', 'OFFSCREEN_NUCLEO_WORKER_EXEC', {
                tipoComando: tipoCmd,
                payload: msg.payload || { moduloId: msg.moduloId || '' },
                timeoutMs: Number(msg.timeoutMs || 5000)
            }, chrome);
            sendResponse(resW || { ok: false });
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }

    if (msg.acao === 'AUTOMATE_SIDEPANEL_PUBLICAR_SNAPSHOT') {
        const tabIdPub = Number((sender && sender.tab && sender.tab.id) || msg.tabId || 0);
        if (tabIdPub > 0 && msg.snapshot) {
            self.jusgovMonitorSnapshotPorAba.set(tabIdPub, msg.snapshot);
            if (msg.snapshot.ok && chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                chrome.sidePanel.setOptions({ tabId: tabIdPub, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
            }
            broadcastParaSidePanels({ tipo: 'SNAPSHOT_MONITOR', tabId: tabIdPub, snapshot: msg.snapshot });
            if (self.__JUSGOV_DESTAQUE_ESTADO__ && self.__JUSGOV_DESTAQUE_ESTADO__.aberto && chrome.tabs && typeof chrome.tabs.sendMessage === 'function') {
                chrome.tabs.sendMessage(tabIdPub, { acao: 'MINISTATUS_ATUALIZAR_AUTOMATE', tabId: tabIdPub, snapshot: msg.snapshot }, () => { void chrome.runtime.lastError; });
            }
            if (Number(self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ || 0) > 0 && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'MINISTATUS_ATUALIZAR_AUTOMATE', tabId: tabIdPub, snapshot: msg.snapshot }, () => { void chrome.runtime.lastError; });
            }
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
        /* Responde de forma síncrona para evitar erro "message port closed before a response was received" */
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'MINISTATUS_DESCOLAR_JANELA') {
        const urlMini = String(msg.url || chrome.runtime.getURL('src/cfg/ministatus.html'));
        if (chrome.windows && typeof chrome.windows.create === 'function') {
            chrome.windows.create({ url: urlMini, type: 'popup', width: Number(msg.largura) || 490, height: Number(msg.altura) || 590, focused: true })
                .then(() => sendResponse({ ok: true }))
                .catch(() => sendResponse({ ok: false }));
            return true;
        }
        sendResponse({ ok: false });
        return false;
    }
    if (msg.acao === 'MINISTATUS_RECOLAR_PAGINA') {
        const est = (msg.estado && typeof msg.estado === 'object') ? msg.estado : { aberto: true, kernel: true, automate: false };
        if (chrome.tabs && typeof chrome.tabs.query === 'function') {
            chrome.tabs.query({ active: true, windowType: 'normal' }, (tabs) => {
                const alvo = (tabs || []).find((t) => t && t.id && /^https?:\/\//i.test(String(t.url || '')));
                if (alvo && alvo.id) {
                    _comEnviarAbaBg(alvo.id, { acao: 'MINISTATUS_ABRIR', kernel: est.kernel !== false, automate: Boolean(est.automate), tabId: alvo.id }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                }
                sendResponse({ ok: true });
            });
            return true;
        }
        sendResponse({ ok: true });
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
        resolverFamiliaContextoGuia(tReq, msg.contextoId || '', 0).then(async (fam) => {
            const buscarSessaoPai = (tabIdBusca) => {
                if (!sessoesAutomateAtivas) return null;
                for (const s of sessoesAutomateAtivas.values()) {
                    if (s && s.ativo !== false && (Number(s.tabOrigemId) === tabIdBusca || Number(s.tabMestreId) === tabIdBusca)) return s;
                }
                return null;
            };
            const tabPaiRef = (fam && fam.tabPaiId) ? Number(fam.tabPaiId) : tReq;
            const sesPai = buscarSessaoPai(tabPaiRef);
            const numeroMestre = Number((sesPai && sesPai.numeroInstancia) || 1);
            if (!fam || !fam.ehFilha || !fam.tabPaiId || (!fam.execucaoAtiva && !sesPai)) {
                                /* Fallback Dual-Plane: consulta sessoes ativas no Coordenador Offscreen via openerTabId */
                try {
                    const stOff = await encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_STATUS_SESSOES', {}, null).catch(() => null);
                    const sesOffLista = (stOff && Array.isArray(stOff.sessoes)) ? stOff.sessoes.filter((s) => s && !s.ehRotinaExterna) : [];
                    if (sesOffLista.length > 0) {
                        const tabReqInfo = (chrome.tabs && typeof chrome.tabs.get === 'function') ? await chrome.tabs.get(tReq).catch(() => null) : null;
                        const openerId = Number((tabReqInfo && tabReqInfo.openerTabId) || (fam && fam.tabPaiId) || 0);
                        let sOff = sesOffLista.find((s) => openerId > 0 && Number(s.tabAlvoId) === openerId)
                            || sesOffLista.find((s) => fam && Number(fam.tabPaiId) > 0 && Number(s.tabAlvoId) === Number(fam.tabPaiId))
                            || null;
                        if (!sOff && tabReqInfo && tabReqInfo.url) {
                            try {
                                const hostReq = new URL(tabReqInfo.url).hostname;
                                for (const sc of sesOffLista) {
                                    if (!sc || Number(sc.tabAlvoId) === tReq) continue;
                                    const tSc = (chrome.tabs && typeof chrome.tabs.get === 'function') ? await chrome.tabs.get(Number(sc.tabAlvoId)).catch(() => null) : null;
                                    if (tSc && tSc.url) {
                                        const hostSc = new URL(tSc.url).hostname;
                                        if (hostSc && hostSc === hostReq) { sOff = sc; break; }
                                    }
                                }
                            } catch (_) { }
                        }
                        if (sOff && Number(sOff.tabAlvoId) !== tReq) {
                            const nM = 1, nF = 1;
                            sendResponse({
                                ok: true, ehFilha: true, tabPaiId: Number(sOff.tabAlvoId), numeroMestre: nM, numeroFilha: nF,
                                contextoId: sOff.contextoId || '',
                                estadoPai: {
                                    tabPaiId: Number(sOff.tabAlvoId), numeroMestre: nM, numeroFilha: nF,
                                    contextoId: sOff.contextoId || '', contextoNome: sOff.contextoNome || sOff.contextoId || '',
                                    executando: !sOff.pausada, pausado: Boolean(sOff.pausada),
                                    modo: sOff.modo || 'Silente', inicioTs: sOff.iniciadaEm || 0
                                }
                            });
                            return;
                        }
                    }
                } catch (_) { }
                sendResponse({ ok: false, ehFilha: false, tabPaiId: tabPaiRef, numeroMestre, numeroFilha: 0, contextoId: (sesPai && sesPai.contextoId) || '', estadoPai: null });
                return;
            }
            const filhasOrd = Array.isArray(fam.filhasIds) ? fam.filhasIds.map(Number).filter((x) => x > 0 && x !== fam.tabPaiId) : [];
            const idxF = filhasOrd.indexOf(tReq);
            const numeroFilha = idxF >= 0 ? (idxF + 1) : (filhasOrd.length + 1);
            const estP = (self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(fam.tabPaiId)) || null;
            const snP = (self.jusgovMonitorSnapshotPorAba && self.jusgovMonitorSnapshotPorAba.get(fam.tabPaiId)) || null;
            let estadoPai = null;
            if (estP && (estP.executando === true || estP.pausado === true)) {
                estadoPai = Object.assign({}, estP, { numeroMestre, numeroFilha });
            } else if (snP && snP.ok && (snP.executando === true || snP.pausado === true)) {
                estadoPai = {
                    tabPaiId: fam.tabPaiId,
                    numeroMestre,
                    numeroFilha,
                    contextoId: snP.contextoId || fam.contextoId || (sesPai && sesPai.contextoId) || '',
                    contextoNome: snP.contextoNome || fam.contextoId || (sesPai && sesPai.contextoId) || '',
                    executando: Boolean(snP.executando),
                    pausado: Boolean(snP.pausado),
                    temErroParser: Array.isArray(snP.errosParser) && snP.errosParser.length > 0,
                    modo: snP.modo || (sesPai && sesPai.modo) || 'Silente',
                    inicioTs: (sesPai && sesPai.inicioTs) || 0,
                    status: snP.status || 'Em execução',
                    substatus: snP.substatus || '',
                    fluxo: snP.fluxoAtual || '',
                    onde: snP.ondeFluxo || '',
                    detalhe: snP.detalhe || ''
                };
            } else if (sesPai && sesPai.ativo !== false) {
                estadoPai = {
                    tabPaiId: fam.tabPaiId,
                    numeroMestre,
                    numeroFilha,
                    contextoId: sesPai.contextoId || fam.contextoId || '',
                    contextoNome: sesPai.contextoNome || sesPai.contextoId || fam.contextoId || '',
                    executando: true,
                    pausado: Boolean(sesPai.pausado),
                    temErroParser: false,
                    modo: sesPai.modo || 'Silente',
                    inicioTs: sesPai.inicioTs || 0,
                    status: sesPai.pausado ? 'Pausada' : 'Em execução',
                    substatus: '',
                    fluxo: '',
                    onde: '',
                    detalhe: ''
                };
            }
            const valido = Boolean(estadoPai && (estadoPai.executando === true || estadoPai.pausado === true));
            if (valido && self.jusgovFilhasNotificadasPorPai) {
                const conj = self.jusgovFilhasNotificadasPorPai.get(fam.tabPaiId) || new Set();
                conj.add(tReq);
                self.jusgovFilhasNotificadasPorPai.set(fam.tabPaiId, conj);
            }
            sendResponse({
                ok: valido,
                ehFilha: valido,
                tabPaiId: valido ? fam.tabPaiId : 0,
                numeroMestre,
                numeroFilha: valido ? numeroFilha : 0,
                contextoId: valido ? (estadoPai.contextoId || fam.contextoId || '') : '',
                estadoPai: valido ? estadoPai : null
            });
        }).catch(() => sendResponse({ ok: false, ehFilha: false, tabPaiId: 0, numeroMestre: 1, numeroFilha: 0, contextoId: '', estadoPai: null }));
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
            /* A5: Evita gravacao duplicada quando MonitorGlobal e HealthCentral compartilham o mesmo AutomateSupervisor */
            if (hcD && typeof hcD.receberRelatoPassivo === 'function' && !(mon._sup && hcD._sup && mon._sup === hcD._sup)) {
                hcD.receberRelatoPassivo(pDiag.moduloId || pDiag.origem, pDiag);
            }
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

    if (msg.acao === 'AUTOMATE_COMUNICACAO_OBTER_TRAFEGO') {
        const comSw = self.JusGovComunicador;
        const filtroPainelSw = String(msg.filtroPainel || (msg.incluirMonitorInterno ? 'incluir' : 'ocultar')).toLowerCase();
        const itensSw = (comSw && typeof comSw.obterTrafegoRecente === 'function')
            ? comSw.obterTrafegoRecente({ origem: msg.origem || '', destino: msg.destino || '', prioridade: msg.prioridade || '', tipo: msg.tipo || '', filtroPainel: filtroPainelSw, limite: Number(msg.limite || 120) })
            : [];
        sendResponse({
            ok: true,
            itens: itensSw,
            totalBuffer: (comSw && Array.isArray(comSw.ultimasMensagens)) ? comSw.ultimasMensagens.length : itensSw.length,
            totalPainelBuffer: (comSw && Array.isArray(comSw.ultimasMonitorInterno)) ? comSw.ultimasMonitorInterno.length : 0,
            metricas: (comSw && typeof comSw.obterMetricas === 'function') ? comSw.obterMetricas() : null,
            triade: (comSw && typeof comSw.obterStatusTriade === 'function') ? comSw.obterStatusTriade() : null
        });
        return false;
    }
    if (msg.acao === 'AUTOMATE_COMUNICACAO_LIMPAR_DLQ') {
        if (self.JusGovComunicador && typeof self.JusGovComunicador.limparDlq === 'function') self.JusGovComunicador.limparDlq();
        if (self.JusGovInstanciaKernelUiBridgeHost && typeof self.JusGovInstanciaKernelUiBridgeHost.notificarEventoPassivo === 'function') self.JusGovInstanciaKernelUiBridgeHost.notificarEventoPassivo('trafego', { acao: 'dlq_limpa' });
        sendResponse({ ok: true });
        return false;
    }
    /* ADR-250: IPCs universais do módulo independente src/mod-kernel/ (Memória, Resumo Global e Ponte Cross-Contexto) */
    /* ADR-252 / ADR-253: Coletor unificado reutilizado tanto pelo Pull Ativo quanto pelo Push Passivo da Ponte UI */
    if (msg.acao === 'KERNEL_OBTER_TELEMETRIA_PAINEL') {
        sendResponse(coletarTelemetriaPainelKernelSw(String(msg.filtroPainel || 'ocultar').toLowerCase(), Number(msg.limite || 120)));
        return false;
    }
    if (msg.acao === 'KERNEL_EXPORTAR_DIAGNOSTICO') {
        const kD = obterInstanciaKernel();
        const diagInst = (kD && typeof kD.obterDiagnostico === 'function') ? kD.obterDiagnostico() : self.JusGovInstanciaKernelDiagnostico;
        const pacote = (diagInst && typeof diagInst.gerarPacoteDiagnostico === 'function')
            ? diagInst.gerarPacoteDiagnostico({ anonimizar: msg.anonimizar !== false })
            : { ok: false, erro: 'diagnostico_indisponivel' };
        sendResponse({ ok: Boolean(pacote && pacote.ok), pacote });
        return false;
    }
    /* ADR-258 / ADR-259 / C3: Snapshot de monitoramento por aba com fallback Dual-Plane direto no Coordenador Offscreen */
    if (msg.acao === 'AUTOMATE_MONITOR_OBTER_SNAPSHOT_ABA') {
        (async () => {
            let tabReq = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
            if (!tabReq && chrome.tabs && typeof chrome.tabs.query === 'function') {
                const ativas = await chrome.tabs.query({ active: true, windowType: 'normal' }).catch(() => []);
                if (Array.isArray(ativas) && ativas[0] && ativas[0].id) tabReq = Number(ativas[0].id);
            }
            let snap = (tabReq > 0 && self.jusgovMonitorSnapshotPorAba) ? (self.jusgovMonitorSnapshotPorAba.get(tabReq) || null) : null;
            if (!snap && tabReq > 0 && typeof resolverFamiliaContextoGuia === 'function') {
                const fam = await resolverFamiliaContextoGuia(tabReq, '', 0).catch(() => null);
                if (fam && fam.tabPaiId && self.jusgovMonitorSnapshotPorAba) {
                    snap = self.jusgovMonitorSnapshotPorAba.get(fam.tabPaiId) || null;
                }
            }
            const precisaConsultar = Boolean(msg.forcarConsulta === true || !snap || !snap.camadas);
            /* Consulta direta ao Coordenador Offscreen (evita TDZ de const declarada abaixo no listener onMessage) */
            if (precisaConsultar && tabReq > 0 && typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
                const tabInfo = (chrome.tabs && typeof chrome.tabs.get === 'function') ? await chrome.tabs.get(tabReq).catch(() => null) : null;
                const urlTab = String((tabInfo && (tabInfo.url || tabInfo.pendingUrl)) || msg.url || '').trim();
                if (/^https?:\/\//i.test(urlTab)) {
                    const paySn = { acao: 'OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL', destinoOffscreen: true, tabId: tabReq, tabAlvoId: tabReq, url: urlTab };
                    const snOff = await instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL', paySn, chrome).catch(() => null);
                    if (snOff && typeof snOff === 'object') {
                        snap = snOff;
                        if (self.jusgovMonitorSnapshotPorAba) self.jusgovMonitorSnapshotPorAba.set(tabReq, snOff);
                    }
                }
            }
            sendResponse({ ok: true, tabId: tabReq, snapshot: snap });
        })().catch(() => sendResponse({ ok: false, snapshot: null }));
        return true;
    }
    /* ADR-263: Destaque Sem Bordas In-Page (Shadow DOM Top-Layer) com fallback enxuto ministatus.html para chrome:// */
    if (msg.acao === 'POPUP_FLUTUANTE_ABRIR_OU_FOCAR') {
        _abrirDestaqueSemBordasSw(String(msg.painel || ''), Number(msg.tabId || 0))
            .then((res) => sendResponse(res || { ok: false }))
            .catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'MINISTATUS_DESTAQUE_OBTER_ESTADO') {
        if (self.__JUSGOV_DESTAQUE_ESTADO__) {
            sendResponse({ ok: true, estado: self.__JUSGOV_DESTAQUE_ESTADO__ });
            return false;
        }
        if (chrome.storage && chrome.storage.session) {
            chrome.storage.session.get('jusgovMinistatusDestaqueV1').then((d) => {
                const st = (d && d.jusgovMinistatusDestaqueV1) || { aberto: false, kernel: true, automate: false };
                self.__JUSGOV_DESTAQUE_ESTADO__ = st;
                sendResponse({ ok: true, estado: st });
            }).catch(() => sendResponse({ ok: true, estado: { aberto: false, kernel: true, automate: false } }));
            return true;
        }
        sendResponse({ ok: true, estado: { aberto: false, kernel: true, automate: false } });
        return false;
    }
    if (msg.acao === 'MINISTATUS_DESTAQUE_SALVAR_PAINEIS') {
        const stAt = self.__JUSGOV_DESTAQUE_ESTADO__ || { aberto: true, kernel: true, automate: false };
        stAt.kernel = typeof msg.kernel === 'boolean' ? msg.kernel : stAt.kernel;
        stAt.automate = typeof msg.automate === 'boolean' ? msg.automate : stAt.automate;
        self.__JUSGOV_DESTAQUE_ESTADO__ = stAt;
        if (chrome.storage && chrome.storage.session) chrome.storage.session.set({ jusgovMinistatusDestaqueV1: stAt }).catch(() => { });
        sendResponse({ ok: true, estado: stAt });
        return false;
    }
    if (msg.acao === 'MINISTATUS_DESTAQUE_FECHAR') {
        _fecharDestaqueGlobalSw().then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'MINISTATUS_ABRIR_OPCOES_KERNEL') {
        const urlOptBase = chrome.runtime.getURL('src/cfg/options.html');
        const urlOpt = urlOptBase + '#kernel';
        if (chrome.tabs && typeof chrome.tabs.query === 'function') {
            chrome.tabs.query({ url: urlOptBase + '*' }, (abasOpt) => {
                void chrome.runtime.lastError;
                const ab = Array.isArray(abasOpt) && abasOpt[0];
                if (ab && ab.id) {
                    chrome.tabs.update(ab.id, { active: true, url: urlOpt }).catch(() => { });
                    if (ab.windowId && chrome.windows && typeof chrome.windows.update === 'function') chrome.windows.update(ab.windowId, { focused: true }).catch(() => { });
                } else if (chrome.tabs.create) {
                    chrome.tabs.create({ url: urlOpt });
                }
            });
        }
        sendResponse({ ok: true });
        return false;
    }

    if (msg.acao === 'KERNEL_MEMORIA_OTIMIZAR') {
        (async () => {
            const memSw = obterInstanciaKernelMemoria();
            const resM = (memSw && typeof memSw.otimizarMemoria === 'function')
                ? await memSw.otimizarMemoria({ agressivo: Boolean(msg.agressivo) })
                : { ok: false, itensRemovidos: 0 };
            if (self.JusGovInstanciaKernelUiBridgeHost && typeof self.JusGovInstanciaKernelUiBridgeHost.notificarEventoPassivo === 'function') self.JusGovInstanciaKernelUiBridgeHost.notificarEventoPassivo('memoria', resM);
            sendResponse(resM);
        })().catch(() => sendResponse({ ok: false, itensRemovidos: 0 }));
        return true;
    }
    if (msg.acao === 'KERNEL_OBTER_RESUMO_GLOBAL') {
        (async () => {
            obterInstanciaHealthCentral();
            const kSw = obterInstanciaKernel();
            const resBase = (kSw && typeof kSw.obterResumoConsolidado === 'function') ? kSw.obterResumoConsolidado() : { ok: false };
            let pomRes = null;
            try {
                const pRes = _obterProdutSw();
                if (pRes && typeof pRes.obterOuIniciarEstadoTrabalhoHoje === 'function') {
                    const stP = await pRes.obterOuIniciarEstadoTrabalhoHoje();
                    pomRes = { estado: (stP && stP.pomodoroEmDescanso) ? 'descanso' : ((stP && stP.pomodoroPausado) ? 'pausado' : 'foco'), ativo: Boolean(stP) };
                }
            } catch (_) { }
            sendResponse(Object.assign({ ok: true }, resBase, { pomodoro: pomRes }));
        })().catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'KERNEL_PONTE_ENCAMINHAR') {
        (async () => {
            const destinosP = Array.isArray(msg.destinos) && msg.destinos.length > 0
                ? msg.destinos.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean)
                : [String(msg.destino || 'background').trim().toLowerCase()];
            const origP = String(msg.origem || msg.owner || 'kernel').trim().toLowerCase();
            const subAcao = String(msg.subacao || 'evento').trim();
            const payloadP = (msg.payload && typeof msg.payload === 'object') ? msg.payload : {};
            const entregas = [];
            for (const dest of destinosP) {
                if (dest === 'memoria') {
                    const memSw = obterInstanciaKernelMemoria();
                    const rM = memSw
                        ? (subAcao === 'otimizar' && typeof memSw.otimizarMemoria === 'function' ? await memSw.otimizarMemoria(payloadP) : (typeof memSw.coletarDiagnostico === 'function' ? memSw.coletarDiagnostico() : null))
                        : null;
                    entregas.push({ destino: dest, ok: Boolean(memSw), dados: rM });
                } else if (dest === 'produtividade' || dest === 'pomodoro') {
                    const pPonte = _obterProdutSw();
                    const okP = Boolean(pPonte);
                    if (pPonte && subAcao === 'sincronizar_pomodoro' && typeof pPonte.sincronizarIndicadoresGlobaisPomodoro === 'function') {
                        const cfgP = await obterConfiguracoesGerais();
                        const pPonte2 = _obterProdutSw();
                        if (pPonte2) await pPonte2.sincronizarIndicadoresGlobaisPomodoro(cfgP, null, 'todas');
                    }
                    entregas.push({ destino: dest, ok: okP });
                } else if (dest === 'aba' && Number(msg.tabIdAlvo) > 0) {
                    const rA = await new Promise((resA) => _comEnviarAbaBg(Number(msg.tabIdAlvo), Object.assign({ acao: subAcao, origem: origP }, payloadP), (respA) => resA(respA || { ok: false, erro: 'sem_resposta_aba' })));
                    entregas.push({ destino: dest, ok: Boolean(rA && rA.ok !== false), dados: rA });
                } else {
                    const monP = obterInstanciaMonitorAutomateGlobal();
                    let rPub = null;
                    if (monP && monP.observer && typeof monP.observer.publicar === 'function') {
                        rPub = monP.observer.publicar(dest === 'monitor' ? 'telemetria' : dest, Object.assign({ origem: origP, destino: dest, acao: subAcao }, payloadP));
                    }
                    const okPub = Boolean(dest === 'monitor' || (rPub && Number(rPub.entregues || 0) > 0));
                    entregas.push({ destino: dest, ok: okPub });
                }
            }
            if (self.JusGovComunicador && typeof self.JusGovComunicador.registrarTrafegoPonte === 'function') {
                self.JusGovComunicador.registrarTrafegoPonte({ owner: origP, destinos: destinosP, canal: 'Comunicador · Ponte Kernel', acao: subAcao, prioridade: msg.prioridade || 'normal', tipo: msg.tipoTrafego || 'info' });
            }
            sendResponse({ ok: entregas.some((e) => e.ok), entregas, ts: Date.now() });
        })().catch((eP) => sendResponse({ ok: false, erro: String((eP && eP.message) || eP) }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_TRIADE_VERIFICAR_REDUNDANCIA') {
        (async () => {
            obterInstanciaHealthCentral();
            const coordVr = _obterTriadeCoordSw();
            const verificacao = coordVr ? await coordVr.verificarDisponibilidadeRedundante() : { ok: false, totalVerificados: 0, resultados: {} };
            sendResponse({ ok: Boolean(verificacao && verificacao.ok), verificacao, resiliencia: coordVr ? coordVr.obterResumoResiliencia() : null });
        })().catch(() => sendResponse({ ok: false }));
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
            eventHash: ack && ack.eventHash,
            owner: (ack && ack.owner) || '',
            dataMensagemIso: (ack && ack.dataMensagemIso) || new Date().toISOString()
        });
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

            /* MON-02: Automações em espera ('dormindo'): ignora contextos Base/somenteBase e inclui tambem contextos manuais prontos em guias abertas */
            const dormindo = [];
            catalogoBase.forEach((c) => {
                if (!c || !c.id || c.habilitado === false || c.somenteBase === true) return;
                if (contextosComSessaoAtiva.has(c.id)) return;
                const urlsBase = Array.isArray(c.urlsBase) ? c.urlsBase : [];
                const temGuiaCompativel = todasAbas.some((ab) => {
                    const u = String((ab && ab.url) || '').toLowerCase();
                    if (!u) return false;
                    return urlsBase.some((b) => {
                        const limpo = String(b || '').replace(/^https?:/i, '').replace(/\/+$/, '').toLowerCase();
                        if (limpo.includes('*.')) { try { const hU = new URL(u).hostname.toLowerCase(); const suf = limpo.replace(/^\/\//, '').replace(/^\*\./, '').split('/')[0]; if (suf && (hU === suf || hU.endsWith('.' + suf))) return true; } catch (_) { } }
                        return limpo && u.replace(/^https?:/i, '').includes(limpo);
                    });
                });
                dormindo.push({
                    contextoId: c.id,
                    nome: c.nome || c.id,
                    escopoExecucao: c.escopoExecucao || 'global_browser',
                    modoPartida: c.modoPartida || 'manual_guia',
                    urlsBase,
                    dataModificacao: String(c.dataModificacao || ''),
                    prontaNaGuia: Boolean(temGuiaCompativel),
                    motivo: temGuiaCompativel ? 'Pronta na guia aberta (aguardando acionamento)' : 'Dormindo (aguardando abertura da guia-mãe)'
                });
            });

            const monPub = obterInstanciaMonitorAutomateGlobal();
            const payloadEst = { ok: true, executando, dormindo, totalExecutando: executando.length, totalDormindo: dormindo.length };
            if (monPub) {
                await monPub.inicializar();
                /* MON-01: Leitura passiva atualiza estado interno/watchdog sem rebroadcastar topico 'estado' (elimina loop infinito 60 FPS com Opcoes/Popup) */
                monPub.publicarEstadoSessoes(payloadEst, { emitirObserver: false });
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
            const escopo = msg.escopoExecucao === 'global_browser' ? 'global_browser' : (msg.escopoExecucao === 'apenas_principal' ? 'apenas_principal' : 'guia_mestre');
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
                framesPorSubtela: {},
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
        const payloadCap = (msg.iniciarCapturaPayload && typeof msg.iniciarCapturaPayload === 'object')
            ? msg.iniciarCapturaPayload
            : { acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO', modoDestino: 'mapeamento' };
        (async () => {
            try {
                if (wId && chrome.windows && chrome.windows.update) {
                    await chrome.windows.update(wId, { focused: true }).catch(() => { });
                }
                if (!tId || !chrome.tabs || !chrome.tabs.update) return { ok: false };
                await chrome.tabs.update(tId, { active: true });
                await new Promise((r) => setTimeout(r, 140));
                const enviarCapturaAba = () => new Promise((res) => {
                    try {
                        _comEnviarAbaBg(tId, payloadCap, (rA) => {
                            const errL = chrome.runtime && chrome.runtime.lastError;
                            res({ ok: Boolean(!errL && (!rA || rA.ok !== false)), err: errL ? errL.message : '' });
                        });
                    } catch (e) { res({ ok: false, err: String(e) }); }
                });
                /* Injeta pilha leve de captura/inspetor em todos os frames (incluindo iframes dinamicos) antes de ativar */
                const arquivosCapturaXPath = [
                    'src/lib/lib-base-modulo.js',
                    'src/lib/lib-comunicador.js',
                    'src/lib/lib-ui-tela.js',
                    'src/lib/lib-ui-tema.js',
                    'src/lib/lib-ui-componentes.js',
                    'src/lib/lib-ui-ancorado.js',
                    'src/lib-seletor/lib-seletor-extratores.js',
                    'src/lib-seletor/lib-seletor-dialogo.js',
                    'src/mod-XPath/xpath-inspetor-ui.js',
                    'src/mod-XPath/xpath-regras-inspetor.js',
                    'src/mod-XPath/mod-xpath.js'
                ];
                if (chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                    await chrome.scripting.executeScript({
                        target: { tabId: tId, allFrames: true },
                        files: arquivosCapturaXPath
                    }).catch(() => { });
                    await new Promise((r) => setTimeout(r, 80));
                }
                let r1 = await enviarCapturaAba();
                if (!r1.ok) {
                    await new Promise((r) => setTimeout(r, 180));
                    r1 = await enviarCapturaAba();
                }
                return { ok: true, capturaIniciada: Boolean(r1 && r1.ok) };
            } catch (e) {
                return { ok: false, erro: String((e && e.message) || e) };
            }
        })().then((r) => sendResponse(r));
        return true;
    }
    if (msg.acao === 'AUTOMATE_ENCERRAR_SESSAO') {
        const tEnc = Number(msg.tabId || (sender && sender.tab && sender.tab.id) || 0);
        if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
            instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_PARAR_SESSAO', { contextoId: msg.contextoId || '', tabId: tEnc, tabAlvoId: tEnc, motivo: 'encerrar_sessao' }, chrome).catch(() => { });
        }
        encerrarSessoesAutomate({
            contextoId: msg.contextoId || '',
            tabMestreId: tEnc,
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
    /* ARQ-140 / ADR-173 (Parte 2/3): Ponte SW da Camada BrowserHAL (Zoom, Reload e Retangulo Cross-Origin via webNavigation - zero novas permissoes) */
    if (msg.acao === 'HAL_EXEC_FRAME' || msg.acao === 'HAL_DIALOG_EXEC' || msg.acao === 'HAL_TAB_GET_ZOOM' || msg.acao === 'HAL_TAB_SET_ZOOM' || msg.acao === 'HAL_TAB_RELOAD' || msg.acao === 'HAL_RECT_GLOBAL_CROSS_ORIGIN' || msg.acao === 'HAL_CSS_INSERT' || msg.acao === 'HAL_CSS_REMOVE' || msg.acao === 'AUTOMATE_INFRAME_CROSS_ORIGIN') {
        const routerHal = obterInstanciaHalRouter();
        if (!routerHal) { sendResponse({ ok: false, erro: 'hal_router_indisponivel' }); return false; }
        routerHal.tratarMensagemHal(msg, sender).then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    /* Parte 2.2 (ARQ-142 / ADR-187): Download seguro sob optional_permissions: ["downloads"] e menus dinâmicos */
    if (msg.acao === 'HAL_FILE_DOWNLOAD') {
        (async () => {
            if (!chrome.downloads || typeof chrome.downloads.download !== 'function') return { ok: false, erro: 'permissao_downloads_nao_concedida' };
            const kPrm = obterInstanciaKernel() && obterInstanciaKernel().obterPermissoes ? obterInstanciaKernel().obterPermissoes() : null;
            const temPerm = kPrm && typeof kPrm.verificarPermissaoAsync === 'function'
                ? await kPrm.verificarPermissaoAsync('downloads')
                : (chrome.permissions && typeof chrome.permissions.contains === 'function' ? await chrome.permissions.contains({ permissions: ['downloads'] }).catch(() => false) : true);
            if (!temPerm) return { ok: false, erro: 'permissao_downloads_nao_concedida' };
            if (kPrm && typeof kPrm.verificarLimiteAcao === 'function') {
                const limDl = kPrm.verificarLimiteAcao('hal', 'download', 15, 10000);
                if (!limDl.permitido) return { ok: false, erro: 'rate_limit_download_excedido', tentarEmMs: limDl.tentarEmMs };
            }
            const nomeOuUrl = String(msg.nomeOuUrl || '').trim();
            let urlDl = '';
            const sanitizarNomeArq = (s) => String(s || '').replace(/\\/g, '/').replace(/\.\./g, '').replace(/^[A-Za-z]:/, '').replace(/^\/+/, '').replace(/[^A-Za-z0-9._/-]/g, '_').trim();
            let filename = sanitizarNomeArq(msg.filename) || undefined;
            if (/^https?:\/\//i.test(nomeOuUrl) && msg.conteudo === undefined) {
                urlDl = nomeOuUrl;
            } else {
                const mimeBase = String(msg.mime || 'text/plain').trim();
                const mimeHeader = /charset=/i.test(mimeBase) ? mimeBase : `${mimeBase};charset=utf-8`;
                const txt = typeof msg.conteudo === 'string' ? msg.conteudo : JSON.stringify(msg.conteudo ?? '');
                urlDl = `data:${mimeHeader},${encodeURIComponent(txt)}`;
                if (!filename && nomeOuUrl) filename = sanitizarNomeArq(nomeOuUrl) || undefined;
            }
            if (!urlDl) return { ok: false, erro: 'download_sem_origem' };
            const dlId = await chrome.downloads.download({ url: urlDl, filename, saveAs: Boolean(msg.saveAs) });
            return { ok: Boolean(dlId), downloadId: dlId || 0 };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    if (msg.acao === 'HAL_MENU_REGISTER' || msg.acao === 'HAL_MENU_REMOVE') {
        (async () => {
            if (!chrome.contextMenus) return { ok: false, erro: 'contextMenus_indisponivel' };
            if (!self.__JUSGOV_MENUS_DINAMICOS__) self.__JUSGOV_MENUS_DINAMICOS__ = new Map();
            const idLimpo = 'automate-dyn-' + String(msg.id || 'item').replace(/[^A-Za-z0-9_-]/g, '_');
            const persistirMenus = () => { if (chrome.storage && chrome.storage.session) chrome.storage.session.set({ jusgovMenusDinamicosV1: Object.fromEntries(self.__JUSGOV_MENUS_DINAMICOS__) }).catch(() => { }); };
            if (msg.acao === 'HAL_MENU_REMOVE') {
                self.__JUSGOV_MENUS_DINAMICOS__.delete(idLimpo);
                persistirMenus();
                await new Promise((res) => chrome.contextMenus.remove(idLimpo, () => { if (chrome.runtime) void chrome.runtime.lastError; res(true); }));
                return { ok: true, id: idLimpo };
            }
            await new Promise((res) => chrome.contextMenus.remove(idLimpo, () => { if (chrome.runtime) void chrome.runtime.lastError; res(true); }));
            const ctxs = Array.isArray(msg.contexts) && msg.contexts.length > 0 ? msg.contexts : ['page', 'selection', 'link'];
            self.__JUSGOV_MENUS_DINAMICOS__.set(idLimpo, { evento: String(msg.evento || idLimpo), contextoId: String(msg.contextoId || ''), sessaoId: String(msg.sessaoId || '') });
            persistirMenus();
            const okM = await new Promise((res) => chrome.contextMenus.create({ id: idLimpo, title: String(msg.titulo || msg.id || 'Ação Automação'), contexts: ctxs, documentUrlPatterns: Array.isArray(msg.documentUrlPatterns) ? msg.documentUrlPatterns : undefined }, () => res(!(chrome.runtime && chrome.runtime.lastError))));
            return { ok: Boolean(okM), id: idLimpo };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    /* FEAT-168 / DEC-17: Busca estritamente como dados (.ics texto puro, https:// obrigatorio, opt-in) */
    if (msg.acao === 'HAL_CALENDARIO_FETCH_ICS') {
        (async () => {
            if (msg.optInConfirmado !== true) return { ok: false, erro: 'opt_in_obrigatorio' };
            const urlIcs = String(msg.url || '').trim();
            let uObj = null;
            try { uObj = new URL(urlIcs); } catch (_) { return { ok: false, erro: 'url_invalida' }; }
            if (uObj.protocol !== 'https:' || uObj.username || uObj.password) return { ok: false, erro: 'somente_https_permitido' };
            const r = await fetch(uObj.toString(), { method: 'GET', signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(12000) : undefined });
            if (!r || !r.ok) return { ok: false, status: r ? r.status : 0, erro: 'falha_http_ics' };
            const clHdr = Number(r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-length') : 0);
            if (clHdr > 2 * 1024 * 1024) return { ok: false, erro: 'ics_excede_limite_2mb' };
            const texto = await r.text();
            if (texto.length > 2 * 1024 * 1024) return { ok: false, erro: 'ics_excede_limite_2mb' };
            return { ok: true, status: r.status, texto };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    if (msg.acao === 'HAL_HTTP_REQUEST') {
        (async () => {
            const urlH = String(msg.url || '').trim();
            const opH = (msg.opcoes && typeof msg.opcoes === 'object') ? msg.opcoes : {};
            if (!urlH || typeof fetch !== 'function') return { ok: false, status: 0, erro: 'url_ou_fetch_indisponivel' };
            const r = await fetch(urlH, {
                method: String(opH.method || 'GET'),
                headers: opH.headers || undefined,
                body: opH.body !== undefined ? (typeof opH.body === 'string' ? opH.body : JSON.stringify(opH.body)) : undefined,
                signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(Math.min(30000, Number(opH.timeoutMs) || 12000)) : undefined
            });
            const ct = (r.headers && r.headers.get) ? String(r.headers.get('content-type') || '') : '';
            const data = ct.includes('application/json') ? await r.json().catch(() => null) : await r.text().catch(() => '');
            return { ok: r.ok, status: r.status, data };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, status: 0, erro: String((e && e.message) || e) }));
        return true;
    }
    if (msg.acao === 'HAL_TAB_EXEC') {
        const routerTab = obterInstanciaHalTabRouter();
        if (!routerTab) { sendResponse({ ok: false, erro: 'hal_tab_router_indisponivel' }); return false; }
        routerTab.tratarMensagemTab(msg, sender).then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    if (msg.acao === 'OFFSCREEN_AUTOMATE_LEASE_RENOVAR') {
        if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen) {
            if (msg.liberar && typeof instanciaOffscreen.liberarLeaseModulo === 'function') instanciaOffscreen.liberarLeaseModulo(msg.moduloId || 'automate_sessoes');
            else if (typeof instanciaOffscreen.renovarLeaseModulo === 'function') instanciaOffscreen.renovarLeaseModulo(msg.moduloId || 'automate_sessoes', Number(msg.ttlMs || 90000));
        }
        sendResponse({ ok: true });
        return false;
    }
    if (msg.acao === 'OFFSCREEN_SW_STORAGE_BRIDGE') {
        (async () => {
            const area = msg.area === 'session' ? chrome.storage.session : chrome.storage.local;
            if (!area) return { ok: false, erro: 'storage_indisponivel' };
            if (msg.op === 'get') return { ok: true, dados: await area.get(msg.chaves ?? null) };
            if (msg.op === 'set') { await area.set(msg.dados || {}); return { ok: true }; }
            if (msg.op === 'remove') { await area.remove(msg.chaves || []); return { ok: true }; }
            return { ok: false, erro: 'op_storage_desconhecida' };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    if (msg.acao === 'OFFSCREEN_SW_ALARME') {
        (async () => {
            const nomeAl = 'JUSGOV_SCHED_' + String(msg.nome || 'padrao').replace(/[^a-zA-Z0-9_-]/g, '_');
            const meta = msg.meta || {};
            if (JSON.stringify(meta).length > 1024) return { ok: false, erro: 'meta_excede_1024b' };
            if (chrome.storage && chrome.storage.session) await chrome.storage.session.set({ ['alarme_' + nomeAl]: meta }).catch(() => { });
            if (chrome.alarms && typeof chrome.alarms.create === 'function') {
                chrome.alarms.create(nomeAl, { delayInMinutes: Number(msg.delayInMinutes || 1), periodInMinutes: msg.periodInMinutes ? Number(msg.periodInMinutes) : undefined });
            }
            return { ok: true, nome: nomeAl };
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String((e && e.message) || e) }));
        return true;
    }
    const encaminharAoCoordenadorAutomate = async (acaoOffscreen, dados = {}, senderMsg = null) => {
        let tabAlvoId = Number(dados.tabAlvoId || dados.tabId || (senderMsg && senderMsg.tab && senderMsg.tab.id) || 0);
        let urlAlvo = String(dados.url || (senderMsg && senderMsg.tab && senderMsg.tab.url) || '');
        if (!tabAlvoId && chrome.tabs && chrome.tabs.query) {
            const abas = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
            if (abas && abas[0]) { tabAlvoId = Number(abas[0].id || 0); if (!urlAlvo) urlAlvo = String(abas[0].url || ''); }
        }
        if (tabAlvoId > 0 && !urlAlvo && chrome.tabs && typeof chrome.tabs.get === 'function') {
            const tInfo = await chrome.tabs.get(tabAlvoId).catch(() => null);
            if (tInfo && (tInfo.url || tInfo.pendingUrl)) urlAlvo = String(tInfo.url || tInfo.pendingUrl || '');
        }
        const payloadOff = Object.assign({}, dados, { acao: acaoOffscreen, destinoOffscreen: true, tabId: tabAlvoId, tabAlvoId, url: urlAlvo });
        if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
            return await instanciaOffscreen.enviarParaModulo('automate', acaoOffscreen, payloadOff, chrome);
        }
        return await new Promise((res) => _comEnviarRuntimeBg(payloadOff, (r) => res(r || { ok: false })));
    };
    const MAPA_CMD_DEBUG_COORD = {
        AUTOMATE_DEBUG_STEP_INTO: 'step_into', DEBUG_STEP_INTO: 'step_into', DEBUG_STEP_NEXT: 'step_into',
        AUTOMATE_DEBUG_STEP_OVER: 'step_over', DEBUG_STEP_OVER: 'step_over',
        AUTOMATE_DEBUG_STEP_OUT: 'step_out', DEBUG_STEP_OUT: 'step_out',
        AUTOMATE_DEBUG_STEP_BACK: 'step_back', DEBUG_STEP_BACK: 'step_back',
        AUTOMATE_DEBUG_REPEAT_STEP: 'repeat_step', DEBUG_REPEAT_STEP: 'repeat_step',
        AUTOMATE_DEBUG_NEXT_CALL: 'next_call', DEBUG_NEXT_CALL: 'next_call',
        AUTOMATE_DEBUG_PAUSE: 'pause', DEBUG_PAUSE: 'pause',
        AUTOMATE_DEBUG_RESUME: 'resume', DEBUG_RESUME: 'resume',
        AUTOMATE_DEBUG_STOP: 'stop', DEBUG_STOP: 'stop',
        AUTOMATE_DEBUG_EVALUATE: 'evaluate', DEBUG_EVALUATE: 'evaluate',
        AUTOMATE_DEBUG_SET_DELAY: 'set_delay', DEBUG_SET_DELAY: 'set_delay',
        AUTOMATE_DEBUG_SET_VELOCIDADE_MODO: 'set_velocidade_modo', DEBUG_SET_VELOCIDADE_MODO: 'set_velocidade_modo',
        AUTOMATE_DEBUG_SET_BREAKPOINTS: 'set_breakpoints', DEBUG_SET_BREAKPOINTS: 'set_breakpoints',
        AUTOMATE_DEBUG_OBTER_CODIGO_ROTINA: 'obter_codigo_rotina',
        AUTOMATE_DEBUG_HOT_SWAP: 'hot_swap', DEBUG_HOT_SWAP: 'hot_swap'
    };
    if (msg.acao === 'AUTOMATE_PLAY_CONTEXTO' || msg.acao === 'AUTOMATE_EXECUTAR_ROTINA_EXTERNA' || msg.acao === 'AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL' || msg.acao === 'AUTOMATE_OBTER_PAINEL_PAGINA' || msg.acao === 'AUTOMATE_ABRIR_DIALOGO_CFG' || msg.acao === 'AUTOMATE_ABRIR_CFG' || msg.acao === 'AUTOMATE_LIMPAR_LOGS_MONITOR') {
        const mapaCtrl = {
            AUTOMATE_PLAY_CONTEXTO: 'OFFSCREEN_AUTOMATE_PLAY_CONTEXTO',
            AUTOMATE_EXECUTAR_ROTINA_EXTERNA: 'OFFSCREEN_AUTOMATE_EXECUTAR_ROTINA_EXTERNA',
            AUTOMATE_OBTER_ESTADO_PAINEL_LATERAL: 'OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL',
            AUTOMATE_OBTER_PAINEL_PAGINA: 'OFFSCREEN_AUTOMATE_OBTER_PAINEL_PAGINA',
            AUTOMATE_ABRIR_DIALOGO_CFG: 'OFFSCREEN_AUTOMATE_ABRIR_DIALOGO_CFG',
            AUTOMATE_ABRIR_CFG: 'OFFSCREEN_AUTOMATE_ABRIR_DIALOGO_CFG',
            AUTOMATE_LIMPAR_LOGS_MONITOR: 'OFFSCREEN_AUTOMATE_LIMPAR_LOGS'
        };
        const enviarCoord = async () => {
            let msgEnv = msg;
            const tidEnv = Number(msg.tabId || msg.tabAlvoId || (sender && sender.tab && sender.tab.id) || 0);
            if (tidEnv > 0 && (msg.acao === 'AUTOMATE_PLAY_CONTEXTO' || msg.acao === 'AUTOMATE_EXECUTAR_ROTINA_EXTERNA' || msg.acao === 'AUTOMATE_ABRIR_DIALOGO_CFG' || msg.acao === 'AUTOMATE_ABRIR_CFG') && instanciaInjecao && typeof instanciaInjecao.garantirModuloAutomateNaAba === 'function') {
                await instanciaInjecao.garantirModuloAutomateNaAba(tidEnv, chrome).catch(() => { });
            }
            if (!msg.url && tidEnv > 0 && chrome.tabs && typeof chrome.tabs.get === 'function') {
                const tabInfo = await chrome.tabs.get(tidEnv).catch(() => null);
                if (tabInfo && (tabInfo.url || tabInfo.pendingUrl)) msgEnv = Object.assign({}, msg, { url: tabInfo.url || tabInfo.pendingUrl });
            }
            return await encaminharAoCoordenadorAutomate(mapaCtrl[msg.acao], msgEnv, sender);
        };
        enviarCoord().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_PAUSAR_OU_RETOMAR_CONTEXTO' || msg.acao === 'AUTOMATE_PAUSAR_CONTEXTO') {
        encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_PAUSAR_OU_RETOMAR', msg, sender)
            .then((r) => { pausarOuRetomarSessoesAutomate({ contextoId: msg.contextoId || '', tabMestreId: msg.tabId || 0 }).catch(() => { }); sendResponse(r); })
            .catch((e) => sendResponse({ ok: false, erro: String(e) }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_PARAR_CONTEXTO') {
        encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_PARAR_SESSAO', msg, sender)
            .then((r) => {
                const tidParar = Number(msg.tabId || msg.tabAlvoId || (sender && sender.tab && sender.tab.id) || 0);
                if (tidParar > 0 && self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.delete(tidParar);
                if (tidParar > 0) propagarEstadoBolinhaParaFilhas(tidParar, { executando: false, pausado: false }).catch(() => { });
                encerrarSessoesAutomate({ contextoId: msg.contextoId || '', tabMestreId: tidParar }).catch(() => { });
                sendResponse(r);
            })
            .catch((e) => sendResponse({ ok: false, erro: String(e) }));
        return true;
    }
    if (msg.acao === 'AUTOMATE_DEBUG_RUN_AST') {
        (async () => {
            const tidDbg = Number(msg.tabId || msg.tabAlvoId || (sender && sender.tab && sender.tab.id) || 0);
            if (tidDbg > 0 && instanciaInjecao && typeof instanciaInjecao.garantirModuloAutomateNaAba === 'function') {
                await instanciaInjecao.garantirModuloAutomateNaAba(tidDbg, chrome).catch(() => { });
            }
            const resIniOff = await encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_INICIAR_SESSAO', Object.assign({ debugMode: Boolean(msg.debugMode) }, msg), sender);
            if (tidDbg > 0 && resIniOff && resIniOff.ok !== false) {
                const estIni = { tabPaiId: tidDbg, contextoId: msg.contextoId || '', contextoNome: msg.contextoNome || msg.contextoId || '', executando: true, pausado: false, modo: msg.modo || 'Silente', inicioTs: Date.now() };
                if (!self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai = new Map();
                self.jusgovBolinhaEstadoPorPai.set(tidDbg, estIni);
                _comEnviarAbaBg(tidDbg, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', estadoPai: estIni }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                propagarEstadoBolinhaParaFilhas(tidDbg, estIni).catch(() => { });
            }
            return resIniOff;
        })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
        return true;
    }
    if (MAPA_CMD_DEBUG_COORD[msg.acao]) {
        encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_DEBUG_CMD', Object.assign({}, msg, { comando: MAPA_CMD_DEBUG_COORD[msg.acao] }), sender)
            .then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, erro: String(e) }));
        return true;
    }
    if (msg.acao === 'HAL_BINDINGS_UPDATE') {
        encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_EVENTO_BINDINGS', { payload: msg, tabId: sender && sender.tab && sender.tab.id, frameId: sender && sender.frameId, bindings: msg.variavel ? { [msg.variavel]: msg.valor } : {} }, sender)
            .then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false }));
        return true;
    }
    if (msg.acao === 'HAL_OBSERVAR_VINCULOS') {
        const tObs = Number(msg.tabAlvoId || msg.tabId || 0);
        if (tObs > 0 && chrome.tabs && chrome.tabs.sendMessage) {
            (async () => {
                if (instanciaInjecao && typeof instanciaInjecao.garantirModuloAutomateNaAba === 'function') {
                    await instanciaInjecao.garantirModuloAutomateNaAba(tObs, chrome).catch(() => { });
                }
                const frames = (chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function')
                    ? await chrome.webNavigation.getAllFrames({ tabId: tObs }).catch(() => [{ frameId: 0 }])
                    : [{ frameId: 0 }];
                const listaFr = (Array.isArray(frames) && frames.length > 0) ? frames : [{ frameId: 0 }];
                let totalReg = 0;
                for (let i = 0; i < listaFr.length; i++) {
                    const fid = Number(listaFr[i].frameId || 0);
                    const rFr = await new Promise((resFr) => {
                        try {
                            chrome.tabs.sendMessage(tObs, msg, { frameId: fid }, (resp) => {
                                if (chrome.runtime) void chrome.runtime.lastError;
                                resFr(resp || null);
                            });
                        } catch (_) { resFr(null); }
                    });
                    if (rFr && Number(rFr.registrados) > 0) totalReg += Number(rFr.registrados);
                }
                return { ok: true, registrados: totalReg, framesConsultados: listaFr.length };
            })().then((r) => sendResponse(r)).catch(() => sendResponse({ ok: false, erro: 'hal_obs_falha' }));
            return true;
        }
        sendResponse({ ok: false, erro: 'tab_obs_indisponivel' });
        return false;
    }
    /* Estabilizacao Base + Parte 1.5: Propaga estado para a aba e eventos debug para Side Panel (porta) e Studio (runtime) */
    if (msg.acao === 'OFFSCREEN_AUTOMATE_EVENTO_SESSAO') {
        const tabIdOffEv = Number(msg.tabId || 0);
        const evMeta = (msg.evento && typeof msg.evento === 'object') ? msg.evento : {};
        const ctxIdOff = String(msg.contextoId || evMeta.contextoId || '');
        const ctxNomeOff = String(msg.contextoNome || evMeta.contextoNome || ctxIdOff);
        const ehFimOff = msg.tipo === 'concluida' || msg.tipo === 'abortada' || msg.tipo === 'erro';
        const escOff = evMeta.escopoExecucao === 'global_browser' ? 'global_browser' : 'guia_mestre';
        const chaveOff = escOff === 'global_browser' ? ('global::' + ctxIdOff) : ('guia::' + ctxIdOff + '::' + tabIdOffEv);
        if (ctxIdOff && msg.tipo !== 'debug_event') {
            if (msg.tipo === 'iniciada') {
                sessoesAutomateAtivas.set(chaveOff, { chave: chaveOff, contextoId: ctxIdOff, escopoExecucao: escOff, modoPartida: 'manual_guia', tabMestreId: escOff === 'global_browser' ? 0 : tabIdOffEv, tabOrigemId: tabIdOffEv, numeroInstancia: 1, ativo: true, pausado: false, estado: 'executando', modo: String(evMeta.modo || 'Silente'), debugMode: Boolean(evMeta.debugMode), inicioTs: Number(evMeta.iniciadaEm || Date.now()) });
                persistirSessoesAutomate();
            } else if (msg.tipo === 'pausada' || msg.tipo === 'retomada') {
                const sAt = sessoesAutomateAtivas.get(chaveOff);
                if (sAt) { sAt.pausado = msg.tipo === 'pausada'; sAt.estado = sAt.pausado ? 'pausada' : 'executando'; persistirSessoesAutomate(); }
            } else if (ehFimOff) {
                if (sessoesAutomateAtivas.delete(chaveOff)) persistirSessoesAutomate();
            }
        }
        if (tabIdOffEv > 0 && chrome.tabs && chrome.tabs.sendMessage && msg.tipo !== 'debug_event') {
            _comEnviarAbaBg(tabIdOffEv, { acao: 'AUTOMATE_SINCRONIZAR_ESTADO_OFFSCREEN', estado: { executando: !ehFimOff, pausado: msg.tipo === 'pausada', debugAtivo: Boolean(evMeta.debugMode), modo: String(evMeta.modo || 'Silente'), contextoAtivoId: ctxIdOff, contextoNome: ctxNomeOff } }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        }
        if (msg.tipo === 'debug_event' && msg.payload && typeof msg.payload === 'object') {
            /* Marca broadcast opcional de telemetria como silencioso caso nenhuma página do Studio esteja aberta */
            const evDbgOff = Object.assign({ acao: 'AUTOMATE_ENGINE_DEBUG_EVENT', type: 'ENGINE_DEBUG_EVENT', tabId: tabIdOffEv, contextoId: ctxIdOff, contextoNome: ctxNomeOff, _silenciarSemReceptor: true }, msg.payload);
            const regOff = self.jusgovUltimoDebugEventoPorAba.get(tabIdOffEv) || { ultimoEvento: null, historico: [] };
            regOff.ultimoEvento = evDbgOff;
            regOff.ts = Date.now();
            regOff.historico.unshift({ ts: evDbgOff.ts || Date.now(), event: evDbgOff.event || '', nodeId: evDbgOff.nodeId || '', nodeType: evDbgOff.nodeType || '', linha: evDbgOff.linha || 0, trecho: evDbgOff.trecho || '', erro: evDbgOff.erro || '', resultado: evDbgOff.resultado });
            if (regOff.historico.length > 60) regOff.historico.length = 60;
            if (tabIdOffEv > 0) self.jusgovUltimoDebugEventoPorAba.set(tabIdOffEv, regOff);
            broadcastParaSidePanels({ tipo: 'DEBUG_EVENT', tabId: tabIdOffEv, evento: evDbgOff });
            if (chrome.runtime && chrome.runtime.sendMessage) {
                try { _comEnviarRuntimeBg(evDbgOff, () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
            }
        } else if (msg.tipo === 'erro') {
            broadcastParaSidePanels({ tipo: 'DEBUG_EVENT', tabId: tabIdOffEv, evento: { event: 'ERROR', tabId: tabIdOffEv, contextoId: ctxIdOff, contextoNome: ctxNomeOff, erro: String(evMeta.erro || 'Erro na execução') } });
        }
        if (msg.tipo !== 'debug_event') {
            const monEv = obterInstanciaMonitorAutomateGlobal();
            if (monEv && typeof monEv.publicarEstadoSessoes === 'function') {
                try { monEv.publicarEstadoSessoes({ executando: Array.from(sessoesAutomateAtivas.values()), dormindo: [], totalExecutando: sessoesAutomateAtivas.size, origem: 'offscreen_evento', tipo: msg.tipo, contextoId: ctxIdOff }, { emitirObserver: true }); } catch (_) { }
            }
            const temSidePanel = Boolean(self.jusgovSidePanelPortasSet && self.jusgovSidePanelPortasSet.size > 0);
            const temMinistatus = Boolean((self.__JUSGOV_DESTAQUE_ESTADO__ && self.__JUSGOV_DESTAQUE_ESTADO__.aberto) || Number(self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ || 0) > 0);
            if ((temSidePanel || temMinistatus) && tabIdOffEv > 0) {
                (async () => {
                    const tbEv = (chrome.tabs && typeof chrome.tabs.get === 'function') ? await chrome.tabs.get(tabIdOffEv).catch(() => null) : null;
                    const urlEv = String((tbEv && (tbEv.url || tbEv.pendingUrl)) || '');
                    const sn = await encaminharAoCoordenadorAutomate('OFFSCREEN_AUTOMATE_OBTER_ESTADO_PAINEL', { tabId: tabIdOffEv, tabAlvoId: tabIdOffEv, contextoId: ctxIdOff, url: urlEv }, null);
                    if (sn && typeof sn === 'object') {
                        self.jusgovMonitorSnapshotPorAba.set(tabIdOffEv, sn);
                        if (temSidePanel) broadcastParaSidePanels({ tipo: 'SNAPSHOT_MONITOR', tabId: tabIdOffEv, snapshot: sn });
                        if (self.__JUSGOV_DESTAQUE_ESTADO__ && self.__JUSGOV_DESTAQUE_ESTADO__.aberto && chrome.tabs && typeof chrome.tabs.sendMessage === 'function') {
                            _comEnviarAbaBg(tabIdOffEv, { acao: 'MINISTATUS_ATUALIZAR_AUTOMATE', tabId: tabIdOffEv, snapshot: sn }, () => { void chrome.runtime.lastError; });
                        }
                        if (Number(self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ || 0) > 0 && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            _comEnviarRuntimeBg({ acao: 'MINISTATUS_ATUALIZAR_AUTOMATE', tabId: tabIdOffEv, snapshot: sn }, () => { void chrome.runtime.lastError; });
                        }
                    }
                })().catch(() => { });
            }
        }
        sendResponse({ ok: true });
        return false;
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
            const nJan = _obterNavSw(); if (nJan) await nJan.tratarNovaJanela(janela, chrome);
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
                const mWin = _obterManutSw();
                if (mWin) {
                    await mWin.executarAutoLimpezaCacheECookies(false, false, obterConfiguracoesGerais);
                }
            }
        } catch (_) { }
    });
}

if (chrome.windows && chrome.windows.onFocusChanged) {
    chrome.windows.onFocusChanged.addListener((winId) => {
        const pFoc = winId !== chrome.windows.WINDOW_ID_NONE ? _obterProdutSw() : null;
        if (pFoc) {
            Promise.all([
                pFoc.registrarAtividadeTrabalho(Date.now(), 'movimento'),
                obterConfiguracoesGerais()
            ]).then(([, cfg]) => {
                const pFoc2 = _obterProdutSw();
                return pFoc2 ? pFoc2.sincronizarIndicadoresGlobaisPomodoro(cfg) : null;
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
    const eBusS = (typeof self !== 'undefined' && self.JusGovInstanciaKernelEventBus) || null;
    if (eBusS && typeof eBusS.emitir === 'function' && eBusS.estaVivo()) {
        eBusS.emitir('sessoes:alteradas', { total: sessoesAutomateAtivas.size }, { origem: 'background' });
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

function resolverAutorizacaoSessaoGuia(tabId, contextoId, escopoCfg = 'guia_mestre', modoPartidaCfg = 'auto_url', ehSubtelaFilhaPassiva = false) {
    const tId = Number(tabId);
    const ctxId = String(contextoId || '').trim();
    const escopo = escopoCfg === 'global_browser' ? 'global_browser' : (escopoCfg === 'apenas_principal' ? 'apenas_principal' : 'guia_mestre');
    const partida = modoPartidaCfg === 'manual_guia' ? 'manual_guia' : 'auto_url';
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

    if (escopo === 'apenas_principal') {
        if (partida === 'auto_url' && tId > 0 && !ehSubtelaFilhaPassiva) {
            const novaSesP = { chave: 'guia::' + ctxId + '::' + tId, contextoId: ctxId, escopoExecucao: 'apenas_principal', modoPartida: 'auto_url', tabMestreId: tId, tabOrigemId: tId, ativo: true, estado: 'executando', inicioTs: Date.now() };
            sessoesAutomateAtivas.set(novaSesP.chave, novaSesP);
            persistirSessoesAutomate();
            return { autorizada: true, papel: 'mestre', escopoEfetivo: 'apenas_principal', modoPartida: 'auto_url', tabMestreId: tId, profundidade: 0, sessao: novaSesP };
        }
        return { autorizada: false, papel: 'inativa_manual', escopoEfetivo: 'apenas_principal', modoPartida: partida, tabMestreId: 0, profundidade: 0, sessao: null };
    }
    if (escopo === 'guia_mestre' && partida === 'auto_url' && tId > 0 && !ehSubtelaFilhaPassiva) {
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
        const instAutoSw = obterInstanciaHalRouter() || (_obterAutomateSw());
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
        todas.forEach((a) => { if (a && a.id && a.url && /^https?:\/\//i.test(a.url)) abasNotificar.add(a.id); });
    }
    abasNotificar.forEach((idAba) => {
        if (self.jusgovBolinhaEstadoPorPai) self.jusgovBolinhaEstadoPorPai.delete(Number(idAba));
        if (self.jusgovFilhasNotificadasPorPai && self.jusgovFilhasNotificadasPorPai.has(Number(idAba))) {
            self.jusgovFilhasNotificadasPorPai.get(Number(idAba)).forEach((fId) => {
                _comEnviarAbaBg(fId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', limpar: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            });
            self.jusgovFilhasNotificadasPorPai.delete(Number(idAba));
        }
        _comEnviarAbaBg(idAba, { acao: 'AUTOMATE_PARAR_CONTEXTO', contextoId: filtro.contextoId || '', origemBackground: true, _silenciarSemReceptor: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
        const instAutoSw = obterInstanciaHalRouter() || (_obterAutomateSw());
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
        todas.forEach((a) => { if (a && a.id && a.url && /^https?:\/\//i.test(a.url)) abasNotificar.add(a.id); });
    }
    abasNotificar.forEach((idAba) => {
        _comEnviarAbaBg(idAba, {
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
                _comEnviarAbaBg(itemParar.tabId, { acao: 'AUTOMATE_PARAR_CONTEXTO', contextoId: itemParar.contextoId || '', origemBackground: true, _silenciarSemReceptor: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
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
                        _comEnviarAbaBg(filhaAssumir.tabId, {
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
        try { const rH = obterInstanciaHalRouter(); if (rH) rH.podarAba(tabId); } catch (_) { }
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
            const nTabC = _obterNavSw(); if (nTabC) await nTabC.tratarNovaAba(tab, chrome);
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
        try {
            await garantirConfigModuloNavegador();
            const nTabU = _obterNavSw(); if (nTabU) await nTabU.tratarAbaAtualizada(tabId, changeInfo, tab, chrome);
            const url = (tab && tab.url) || (changeInfo && changeInfo.url) || '';
            if (!url) return;
            if (changeInfo.url || changeInfo.status === 'complete') {
                sincronizarVisibilidadeSidePanelAba(Object.assign({}, tab || {}, { id: tabId, url })).catch(() => { });
                if (changeInfo.status === 'complete' && /^https?:\/\//i.test(url)) {
                    resolverFamiliaContextoGuia(tabId, '', 0).then((fam) => {
                        if (fam && fam.ehFilha && fam.tabPaiId > 0 && fam.execucaoAtiva) {
                            if (chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function') {
                                chrome.sidePanel.setOptions({ tabId, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
                            }
                            let estP = self.jusgovBolinhaEstadoPorPai && self.jusgovBolinhaEstadoPorPai.get(fam.tabPaiId);
                            if (!estP && sessoesAutomateAtivas) {
                                for (const s of sessoesAutomateAtivas.values()) {
                                    if (s && s.ativo !== false && (Number(s.tabOrigemId) === fam.tabPaiId || Number(s.tabMestreId) === fam.tabPaiId)) {
                                        estP = { tabPaiId: fam.tabPaiId, numeroMestre: Number(s.numeroInstancia || 1), contextoId: s.contextoId || fam.contextoId || '', contextoNome: s.contextoNome || s.contextoId || '', executando: true, pausado: Boolean(s.pausado), modo: s.modo || 'Silente', status: s.pausado ? 'Pausada' : 'Em execução' };
                                        break;
                                    }
                                }
                            }
                            if (estP && (estP.executando === true || estP.pausado === true)) {
                                if (self.jusgovFilhasNotificadasPorPai) {
                                    const conj = self.jusgovFilhasNotificadasPorPai.get(fam.tabPaiId) || new Set();
                                    conj.add(tabId);
                                    self.jusgovFilhasNotificadasPorPai.set(fam.tabPaiId, conj);
                                }
                                const enviarEspelho = () => {
                                    _comEnviarAbaBg(tabId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', estadoPai: estP }, () => {
                                        if (chrome.runtime) void chrome.runtime.lastError;
                                    });
                                };
                                enviarEspelho();
                                setTimeout(enviarEspelho, 750);
                                setTimeout(enviarEspelho, 1800);
                            }
                        }
                    }).catch(() => { });
                }
            }
            const mTabU = (changeInfo.url || changeInfo.status === 'complete') ? _obterManutSw() : null;
            if (mTabU) {
                mTabU.registrarAcessoUrl(url).catch(() => { });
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
                            _comEnviarAbaBg(tabId, {
                                acao: 'AUTOMATE_NOTIFICAR_NAVEGACAO_CONTEXTO',
                                url,
                                tabId
                            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        } catch (_) { }
                    }
                }
                if (tab && tab.id && self.JusGovComunicador && typeof self.JusGovComunicador.registrarMetaAba === 'function') {
                    self.JusGovComunicador.registrarMetaAba(tab.id, { titulo: tab.title, url: tab.url });
                }
                if (changeInfo.status === 'complete') {
                    instanciaInjecao.injetarCssAmpuletasNaAba(tabId, url, config, chrome, instanciaUrls).catch(() => { });
                    const pTabU = tab.active ? _obterProdutSw() : null;
                    if (pTabU) {
                        pTabU.sincronizarIndicadoresGlobaisPomodoro(config, null, tabId).catch(() => { });
                    }
                }
            }
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((activeInfo) => {
        const nAct = _obterNavSw();
        if (nAct) {
            nAct.registrarAbaAtivadaHistorico(activeInfo, chrome).catch(() => { });
            garantirConfigModuloNavegador().then(() => {
                const nAct2 = _obterNavSw();
                if (nAct2 && typeof nAct2.tratarAbaAtivada === 'function') {
                    return nAct2.tratarAbaAtivada(activeInfo, chrome);
                }
                return null;
            }).catch(() => { });
        }
        const pAct = _obterProdutSw();
        if (pAct) {
            Promise.all([
                pAct.registrarAtividadeTrabalho(Date.now(), 'movimento'),
                obterConfiguracoesGerais()
            ]).then(([, cfg]) => {
                const pAct2 = _obterProdutSw();
                if (pAct2 && activeInfo && activeInfo.tabId) {
                    return pAct2.sincronizarIndicadoresGlobaisPomodoro(cfg, null, activeInfo.tabId);
                }
                return null;
            }).catch(() => { });
        }
        if (activeInfo && activeInfo.tabId && chrome.tabs.get) {
            chrome.tabs.get(activeInfo.tabId, (tab) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (tab && tab.id && self.JusGovComunicador && typeof self.JusGovComunicador.registrarMetaAba === 'function') {
                    self.JusGovComunicador.registrarMetaAba(tab.id, { titulo: tab.title, url: tab.url });
                }
                if (tab && (tab.url === 'about:blank' || !tab.url) && instanciaInjecao) {
                    instanciaInjecao.agendarInjecaoSeguraNaAba(activeInfo.tabId, null, chrome);
                }
                const mAct = (tab && tab.url) ? _obterManutSw() : null;
                if (mAct) {
                    mAct.registrarAcessoUrl(tab.url).catch(() => { });
                }
            });
        }
    });
}

if (chrome.tabs && chrome.tabs.onMoved) {
    chrome.tabs.onMoved.addListener(async (tabId, moveInfo) => {
        try {
            await garantirConfigModuloNavegador();
            const nMov = _obterNavSw();
            if (nMov) {
                await nMov.tratarAbaMovida(tabId, moveInfo, chrome);
            }
        } catch (_) { }
    });
}

if (chrome.tabs && chrome.tabs.onAttached) {
    chrome.tabs.onAttached.addListener((tabId) => {
        if (tabId && _obterProdutSw()) {
            obterConfiguracoesGerais().then((cfg) => {
                const pAtt = _obterProdutSw();
                return pAtt ? pAtt.sincronizarIndicadoresGlobaisPomodoro(cfg, null, tabId) : null;
            }).catch(() => { });
        }
    });
}

if (chrome.tabs && chrome.tabs.onRemoved) {
    chrome.tabs.onRemoved.addListener(async (tabId, removeInfo) => {
        try {
            if (tabId && self.JusGovComunicador && typeof self.JusGovComunicador.registrarMetaAba === 'function') {
                self.JusGovComunicador.registrarMetaAba(tabId, { fechada: true });
            }
            await garantirConfigModuloNavegador();
            const nRem = _obterNavSw();
            if (nRem) {
                nRem.removerAbaHistorico(tabId, removeInfo, chrome).catch(() => { });
                nRem.tratarAbaRemovida(tabId, chrome);
            }
            if (instanciaInjecao) instanciaInjecao.limparDebounceAba(tabId);
            const halRmSw = obterInstanciaHalRouter();
            if (halRmSw && typeof halRmSw.liberarBloqueiosPorTabId === 'function') halRmSw.liberarBloqueiosPorTabId(tabId);
            else { const aRem = _obterAutomateSw(); if (aRem && typeof aRem.liberarBloqueiosPorTabId === 'function') aRem.liberarBloqueiosPorTabId(tabId); }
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
                        if (destino && destino !== details.url) { const pNav = chrome.tabs.update(details.tabId, { url: destino }); if (pNav && typeof pNav.catch === 'function') pNav.catch(() => { }); }
                    }
                } catch (_) { }
            }, { url: [{ urlPrefix: prefixoExtensao }] });
        }
    }

    const garantirInjecaoEmFrameNavegado = (fase) => async (details) => {
        try {
            if (!details || !details.tabId) return;
            if (fase === 'committed') { try { const rH = obterInstanciaHalRouter(); if (rH) rH.invalidarFrame(details.tabId, details.frameId); } catch (_) { } }
            if (!instanciaInjecao) return;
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
        const mCk = _obterManutSw();
        if (mCk && typeof mCk.tratarCookieAlterado === 'function') {
            mCk.tratarCookieAlterado(changeInfo).catch(() => { });
        }
    });
}

function registrarTarefasKernelSchedulerSw(kParam = null) {
    const kInst = kParam || obterInstanciaKernel();
    const kSch = kInst && typeof kInst.obterScheduler === 'function' ? kInst.obterScheduler() : null;
    if (!kSch || typeof kSch.registrarTarefa !== 'function') return false;
    kSch.registrarTarefa(NOME_ALARME_DESCARTE_RAM, {
        periodoMin: 5,
        handler: async () => {
            const navAl = _obterNavSw();
            if (navAl) await navAl.tratarIntervaloDescarte(chrome);
            const memAl = obterInstanciaKernelMemoria();
            if (memAl && typeof memAl.verificarETratarAutomatico === 'function') await memAl.verificarETratarAutomatico().catch(() => { });
        }
    });
    kSch.registrarTarefa(NOME_ALARME_TRABALHO_TICK, {
        periodoMin: 1,
        handler: async () => { const pAl = _obterProdutSw(); if (pAl) await pAl.processarTickTrabalho(obterConfiguracoesGerais); }
    });
    kSch.registrarTarefa(NOME_ALARME_SYNC_STATS_30M, {
        periodoMin: 30,
        handler: async () => {
            const pSt = _obterProdutSw();
            if (!pSt) return;
            if (typeof pSt.sincronizarEstatisticasPeriodicoNuvem === 'function') await pSt.sincronizarEstatisticasPeriodicoNuvem(chrome);
            if (instanciaPresencaNuvem && typeof instanciaPresencaNuvem.atualizarPresencaLocalPassiva === 'function') await instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome).catch(() => { });
            const cfgAtual = await obterConfiguracoesGerais();
            const pSt2 = _obterProdutSw();
            if (pSt2) await pSt2.sincronizarIndicadoresGlobaisPomodoro(cfgAtual);
        }
    });
    kSch.registrarTarefa('JUSGOV_AUTOMATE_WATCHDOG_1M', { periodoMin: 1, handler: async () => executarTickWatchdogMonitorAutomate() });
    kSch.registrarTarefa('JUSGOV_WATCHDOG_PARALELO_1M', {
        periodoMin: 1,
        handler: async () => {
            const wpAl = obterInstanciaWatchdogParalelo();
            if (wpAl && typeof wpAl.executarCicloParalelo === 'function') await wpAl.executarCicloParalelo();
            if (self.JusGovComunicador && typeof self.JusGovComunicador.purgarErrosExpirados === 'function') self.JusGovComunicador.purgarErrosExpirados();
            const kCur = obterInstanciaKernel();
            const kRtW = kCur && typeof kCur.obterRuntimeManager === 'function' ? kCur.obterRuntimeManager() : null;
            if (kRtW && typeof kRtW.verificarSaudeERecuperar === 'function') await kRtW.verificarSaudeERecuperar().catch(() => { });
            const ubW = self.JusGovInstanciaKernelUiBridgeHost;
            if (ubW && typeof ubW.sondarInterfacesAtivas === 'function') {
                await ubW.sondarInterfacesAtivas().catch(() => { });
                if (typeof ubW.notificarEventoPassivo === 'function') ubW.notificarEventoPassivo('saude', { origem: 'watchdog_1m' });
            }
        }
    });
    kSch.registrarTarefa('JUSGOV_HEALTH_CENTRAL_1M', {
        periodoMin: 1,
        handler: async () => {
            const hcAl = obterInstanciaHealthCentral();
            if (hcAl && typeof hcAl.executarSondagemParalela === 'function') await hcAl.executarSondagemParalela(coletarSnapshotModulosSw());
            const ubH = self.JusGovInstanciaKernelUiBridgeHost;
            if (ubH && typeof ubH.notificarEventoPassivo === 'function') ubH.notificarEventoPassivo('saude', { origem: 'health_1m' });
        }
    });
    return true;
}

if (typeof chrome !== 'undefined' && chrome.alarms) {
    try {
        /* ADR-264 / ADR-271: Delega os 6 alarmes periódicos do SW ao KernelScheduler (re-registrável após auto-recuperação) */
        if (registrarTarefasKernelSchedulerSw()) {
            /* 6 tarefas registradas no KernelScheduler */
        } else {
            garantirAlarmePeriodico(NOME_ALARME_DESCARTE_RAM, 5);
            garantirAlarmePeriodico(NOME_ALARME_TRABALHO_TICK, 1);
            garantirAlarmePeriodico(NOME_ALARME_SYNC_STATS_30M, 30);
            garantirAlarmePeriodico('JUSGOV_AUTOMATE_WATCHDOG_1M', 1);
            garantirAlarmePeriodico('JUSGOV_WATCHDOG_PARALELO_1M', 1);
            garantirAlarmePeriodico('JUSGOV_HEALTH_CENTRAL_1M', 1);
        }
        chrome.alarms.onAlarm.addListener(async (alarme) => {
            if (!alarme || !alarme.name) return;
            try {
                if (alarme.name === NOME_ALARME_SYNC_NUVEM && instanciaConfig) {
                    await instanciaConfig.executarSincronizacaoNuvemCoalescida(chrome, {
                        urls: instanciaUrls, injecao: instanciaInjecao, navegador: _obterNavSw()
                    });
                } else if (alarme.name === NOME_ALARME_AUTO_LIMPEZA_5M) {
                    const mLim = _obterManutSw();
                    if (mLim) await mLim.executarAutoLimpezaCacheECookies(false, false, obterConfiguracoesGerais);
                } else if (alarme.name.startsWith('JUSGOV_SCHED_')) {
                    const chAl = 'alarme_' + alarme.name;
                    const stAl = (chrome.storage && chrome.storage.session) ? await chrome.storage.session.get(chAl).catch(() => ({})) : {};
                    const metaAl = (stAl && stAl[chAl]) || {};
                    if (typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.enviarParaModulo === 'function') {
                        await instanciaOffscreen.enviarParaModulo('automate', 'OFFSCREEN_AUTOMATE_ALARME_DISPARADO', { nome: alarme.name.replace(/^JUSGOV_SCHED_/, ''), meta: metaAl }, chrome).catch(() => { });
                    }
                } else if (alarme.name === 'JUSGOV_OFFSCREEN_IDLE_1M' && typeof instanciaOffscreen !== 'undefined' && instanciaOffscreen && typeof instanciaOffscreen.fecharSeOcioso === 'function') {
                    if (instanciaBrokerContainers && typeof instanciaBrokerContainers.executarVarreduraSobrevida === 'function') {
                        instanciaBrokerContainers.executarVarreduraSobrevida(Date.now());
                    }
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

/* ADR-249: Hidrata metadados amigáveis (título + domínio) das abas já abertas no boot do SW */
if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function' && self.JusGovComunicador && typeof self.JusGovComunicador.registrarMetaAba === 'function') {
    try {
        chrome.tabs.query({}, (abasInit) => {
            if (chrome.runtime) void chrome.runtime.lastError;
            (Array.isArray(abasInit) ? abasInit : []).forEach((a) => {
                if (a && a.id) self.JusGovComunicador.registrarMetaAba(a.id, { titulo: a.title, url: a.url });
            });
        });
    } catch (_) { }
}
/* ADR-263: Destaque Sem Bordas In-Page (Shadow DOM Top-Layer) + Fallback Enxuto Singleton para Abas Restritas (chrome://) */
let _promAbrindoFlutuanteSw = null;
const _urlInjetavelDestaqueSw = (u) => {
    const s = String(u || '').toLowerCase();
    return Boolean(s && (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('file://')));
};
const _listarJanelasFallbackSw = async () => {
    if (typeof chrome === 'undefined' || !chrome.windows || typeof chrome.windows.getAll !== 'function') return [];
    const todas = await new Promise((r) => chrome.windows.getAll({ populate: true, windowTypes: ['popup'] }, (ws) => { void chrome.runtime.lastError; r(Array.isArray(ws) ? ws : []); }));
    return todas.filter((w) => w && w.id && Array.isArray(w.tabs) && w.tabs.some((t) => String((t && (t.url || t.pendingUrl)) || '').toLowerCase().includes('src/cfg/ministatus.html')));
};
const _injetarDestaqueNaAbaSw = async (tabId, estado) => {
    if (!tabId || !chrome.scripting || typeof chrome.scripting.executeScript !== 'function') return false;
    try {
        await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: ['src/cfg/ministatus-flutuante.js'] });
        if (chrome.tabs && typeof chrome.tabs.sendMessage === 'function') {
            chrome.tabs.sendMessage(tabId, { acao: 'MINISTATUS_DESTAQUE_APLICAR', aberto: true, kernel: estado.kernel, automate: estado.automate, tabId }, () => { void chrome.runtime.lastError; });
        }
        return true;
    } catch (_) { return false; }
};
const _fecharDestaqueGlobalSw = async () => {
    self.__JUSGOV_DESTAQUE_ESTADO__ = { aberto: false, kernel: true, automate: false };
    self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ = 0;
    if (chrome.storage && chrome.storage.session) chrome.storage.session.set({ jusgovMinistatusDestaqueV1: self.__JUSGOV_DESTAQUE_ESTADO__ }).catch(() => { });
    if (chrome.tabs && typeof chrome.tabs.query === 'function') {
        const abas = await new Promise((r) => chrome.tabs.query({}, (ts) => { void chrome.runtime.lastError; r(Array.isArray(ts) ? ts : []); }));
        abas.forEach((a) => {
            if (a && a.id && _urlInjetavelDestaqueSw(a.url)) {
                chrome.tabs.sendMessage(a.id, { acao: 'MINISTATUS_DESTAQUE_APLICAR', aberto: false }, () => { void chrome.runtime.lastError; });
            }
        });
    }
    if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESTAQUE_APLICAR', aberto: false }, () => { void chrome.runtime.lastError; });
    const fbs = await _listarJanelasFallbackSw();
    fbs.forEach((w) => { if (w && w.id && chrome.windows && chrome.windows.remove) chrome.windows.remove(w.id).catch(() => { }); });
};
const _abrirDestaqueSemBordasSw = async (painelRaw = '', tabIdRaw = 0) => {
    if (_promAbrindoFlutuanteSw) { await _promAbrindoFlutuanteSw.catch(() => null); }
    const executar = async () => {
        const ant = self.__JUSGOV_DESTAQUE_ESTADO__ || { aberto: false, kernel: true, automate: false };
        const pNorm = String(painelRaw || '').toLowerCase();
        const estado = {
            aberto: true,
            kernel: pNorm === 'automate' ? (ant.aberto ? ant.kernel : false) : true,
            automate: pNorm === 'automate' ? true : (ant.aberto ? ant.automate : false)
        };
        if (!estado.kernel && !estado.automate) estado.kernel = true;
        self.__JUSGOV_DESTAQUE_ESTADO__ = estado;
        if (chrome.storage && chrome.storage.session) chrome.storage.session.set({ jusgovMinistatusDestaqueV1: estado }).catch(() => { });

        let abaAlvo = null;
        if (tabIdRaw > 0 && chrome.tabs && typeof chrome.tabs.get === 'function') {
            abaAlvo = await new Promise((r) => chrome.tabs.get(tabIdRaw, (t) => { void chrome.runtime.lastError; r(t || null); }));
        }
        if (!abaAlvo && chrome.tabs && typeof chrome.tabs.query === 'function') {
            const abas = await new Promise((r) => chrome.tabs.query({ active: true, windowType: 'normal' }, (ts) => { void chrome.runtime.lastError; r(ts || []); }));
            abaAlvo = (abas && abas[0]) || null;
        }
        if (abaAlvo && abaAlvo.id && _urlInjetavelDestaqueSw(abaAlvo.url || abaAlvo.pendingUrl)) {
            const okInj = await _injetarDestaqueNaAbaSw(abaAlvo.id, estado);
            if (okInj) {
                const fbs = await _listarJanelasFallbackSw();
                fbs.forEach((w) => { if (w && w.id && chrome.windows && chrome.windows.remove) chrome.windows.remove(w.id).catch(() => { }); });
                return { ok: true, modo: 'inpage_sem_bordas', tabId: abaAlvo.id };
            }
        }
        const fbs = await _listarJanelasFallbackSw();
        if (fbs.length > 0) {
            const prin = fbs[0];
            for (let i = 1; i < fbs.length; i++) if (fbs[i] && fbs[i].id) chrome.windows.remove(fbs[i].id).catch(() => { });
            self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ = prin.id;
            chrome.windows.update(prin.id, prin.state === 'minimized' ? { state: 'normal', focused: true } : { focused: true }).catch(() => { });
            chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESTAQUE_APLICAR', aberto: true, kernel: estado.kernel, automate: estado.automate, tabId: Number((abaAlvo && abaAlvo.id) || 0) }, () => { void chrome.runtime.lastError; });
            return { ok: true, modo: 'fallback_enxuto', windowId: prin.id, reutilizada: true };
        }
        const urlFb = chrome.runtime.getURL(`src/cfg/ministatus.html?painel=${encodeURIComponent(pNorm || 'kernel')}${abaAlvo && abaAlvo.id ? '&tabId=' + abaAlvo.id : ''}`);
        const novaWin = await new Promise((r) => chrome.windows.create({ url: urlFb, type: 'popup', width: 452, height: 420, focused: true }, (w) => { void chrome.runtime.lastError; r(w || null); }));
        if (novaWin && novaWin.id) {
            self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ = novaWin.id;
            return { ok: true, modo: 'fallback_enxuto', windowId: novaWin.id };
        }
        return { ok: false };
    };
    _promAbrindoFlutuanteSw = executar();
    try { return await _promAbrindoFlutuanteSw; }
    finally { _promAbrindoFlutuanteSw = null; }
};
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
    chrome.storage.session.get('jusgovMinistatusDestaqueV1').then((d) => {
        if (d && d.jusgovMinistatusDestaqueV1 && d.jusgovMinistatusDestaqueV1.aberto) self.__JUSGOV_DESTAQUE_ESTADO__ = d.jusgovMinistatusDestaqueV1;
    }).catch(() => { });
}
if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener(async (info) => {
        if (!info || !info.tabId) return;
        let st = self.__JUSGOV_DESTAQUE_ESTADO__;
        if (!st && chrome.storage && chrome.storage.session) {
            const d = await chrome.storage.session.get('jusgovMinistatusDestaqueV1').catch(() => ({}));
            st = d && d.jusgovMinistatusDestaqueV1;
            if (st) self.__JUSGOV_DESTAQUE_ESTADO__ = st;
        }
        if (!st || !st.aberto) return;
        const tb = await new Promise((r) => chrome.tabs.get(info.tabId, (t) => { void chrome.runtime.lastError; r(t || null); }));
        if (tb && tb.id && _urlInjetavelDestaqueSw(tb.url)) {
            const okIn = await _injetarDestaqueNaAbaSw(tb.id, st).catch(() => false);
            if (okIn) {
                const fbsAt = await _listarJanelasFallbackSw().catch(() => []);
                fbsAt.forEach((w) => { if (w && w.id && chrome.windows && chrome.windows.remove) chrome.windows.remove(w.id).catch(() => { }); });
                if (fbsAt.length > 0) self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ = 0;
            }
        }
    });
}
if (typeof chrome !== 'undefined' && chrome.webNavigation && chrome.webNavigation.onCompleted) {
    chrome.webNavigation.onCompleted.addListener((det) => {
        if (!det || det.frameId !== 0 || !det.tabId || !_urlInjetavelDestaqueSw(det.url)) return;
        const st = self.__JUSGOV_DESTAQUE_ESTADO__;
        if (st && st.aberto) _injetarDestaqueNaAbaSw(det.tabId, st).catch(() => { });
    });
}
if (typeof chrome !== 'undefined' && chrome.windows && chrome.windows.onRemoved) {
    chrome.windows.onRemoved.addListener((winId) => {
        if (winId && Number(self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ || 0) === Number(winId)) self.__JUSGOV_POPUP_FLUTUANTE_WIN_ID__ = 0;
    });
}
/* ADR-265: Registro declarativo dos módulos do addon (singletons anti-duplicação + runtimes paralelos) no KernelRuntimeManager */
let _busRuntimesVinculadoSw = null;
function registrarModulosHospedeiroNoKernelRuntime(kParam = null) {
    const kMain = kParam || obterInstanciaKernel();
    const rtm = kMain && typeof kMain.obterRuntimeManager === 'function' ? kMain.obterRuntimeManager() : null;
    if (!rtm || typeof rtm.registrarModulo !== 'function') return;
    rtm.registrarModulo('lib_offscreen', { nome: 'Host Offscreen', modo: 'singleton', escopo: 'background', prioridade: 1, instanciaExistente: instanciaOffscreen, nomeGlobal: 'JusGovInstanciaOffscreen', fabrica: () => instanciaOffscreen });
    rtm.registrarModulo('lib_injecao', { nome: 'Injeção de Scripts', modo: 'singleton', escopo: 'hibrido', prioridade: 1, instanciaExistente: instanciaInjecao, nomeGlobal: 'JusGovInstanciaInjecao', fabrica: () => instanciaInjecao });
    rtm.registrarModulo('lib_config', { nome: 'Configurações & Perfis', modo: 'singleton', escopo: 'background', prioridade: 1, instanciaExistente: instanciaConfig, nomeGlobal: 'JusGovInstanciaConfig', fabrica: () => instanciaConfig });
    rtm.registrarModulo('mod_navegador', { nome: 'Gestão de Abas/Navegador', modo: 'singleton', escopo: 'background', prioridade: 2, dependencias: ['lib_config'], recuperavel: true, instanciaExistente: instanciaModuloNavegador, nomeGlobal: 'JusGovInstanciaNavegador', fabrica: () => { const nNovo = instanciarModulo('JusGovModuloNavegador', undefined, 'JusGovInstanciaNavegador'); if (nNovo && typeof instanciaProdutIpc !== 'undefined' && instanciaProdutIpc && typeof instanciaProdutIpc.definirNavegador === 'function') instanciaProdutIpc.definirNavegador(nNovo); if (nNovo && typeof instanciaLibBackground !== 'undefined' && instanciaLibBackground && typeof instanciaLibBackground.atualizarDependencias === 'function') instanciaLibBackground.atualizarDependencias({ navegador: nNovo }); return nNovo; } });
    rtm.registrarModulo('mod_manut', { nome: 'Manutenção & Cookies', modo: 'singleton', escopo: 'background', prioridade: 2, dependencias: ['lib_config'], recuperavel: true, instanciaExistente: instanciaModuloManutencao, nomeGlobal: 'JusGovInstanciaManutencao', fabrica: () => { const mNovo = instanciarModulo('JusGovModuloManutencao', { obterConfiguracoes: () => obterConfiguracoesGerais() }, 'JusGovInstanciaManutencao'); if (mNovo && typeof instanciaLibBackground !== 'undefined' && instanciaLibBackground && typeof instanciaLibBackground.atualizarDependencias === 'function') instanciaLibBackground.atualizarDependencias({ manutencao: mNovo }); return mNovo; } });
    rtm.registrarModulo('mod_produt', {
        nome: 'Produtividade & Pomodoro', modo: 'singleton', escopo: 'hibrido', prioridade: 2, dependencias: ['lib_config'], recuperavel: true,
        instanciaExistente: instanciaModuloProdutividade, nomeGlobal: 'JusGovInstanciaProdutividade',
        fabrica: () => {
            const pNovo = instanciarModulo('JusGovModuloProdutividade', { obterConfiguracoes: () => obterConfiguracoesGerais() }, 'JusGovInstanciaProdutividade');
            if (pNovo && typeof instanciaProdutIpc !== 'undefined' && instanciaProdutIpc && typeof instanciaProdutIpc.definirProdutividade === 'function') instanciaProdutIpc.definirProdutividade(pNovo);
            if (pNovo && typeof instanciaLibBackground !== 'undefined' && instanciaLibBackground && typeof instanciaLibBackground.atualizarDependencias === 'function') instanciaLibBackground.atualizarDependencias({ produtividade: pNovo });
            return pNovo;
        },
        sonda: (inst) => Boolean(inst && (typeof inst.estaVivo !== 'function' || inst.estaVivo()))
    });
    rtm.registrarModulo('mod_automate_host', { nome: 'Host Automação', modo: 'singleton', escopo: 'hibrido', prioridade: 2, dependencias: ['lib_injecao'], recuperavel: true, instanciaExistente: instanciaModuloAutomate, nomeGlobal: 'JusGovInstanciaAutomate', fabrica: () => { const aNovo = instanciarModulo('JusGovModuloAutomate', { ativo: false }, 'JusGovInstanciaAutomate'); if (aNovo && typeof instanciaLibBackground !== 'undefined' && instanciaLibBackground && typeof instanciaLibBackground.atualizarDependencias === 'function') instanciaLibBackground.atualizarDependencias({ automate: aNovo }); return aNovo; } });
    rtm.registrarModulo('mod_automate_runtime', { nome: 'Runtimes Paralelos Automação', modo: 'paralelo', escopo: 'hibrido', prioridade: 3, maxInstancias: 16, autoIniciar: false, dependencias: ['mod_automate_host'] });
    const _syncRuntimesAutomateNoKernel = () => {
        if (typeof sessoesAutomateAtivas === 'undefined' || !sessoesAutomateAtivas) return;
        const ativos = new Set();
        sessoesAutomateAtivas.forEach((ses, ch) => {
            if (!ses || !ch) return;
            ativos.add(String(ch));
            if (!rtm.obterInstancia('mod_automate_runtime', String(ch))) {
                rtm.iniciarInstanciaParalela('mod_automate_runtime', String(ch), { meta: { contextoId: ses.contextoId || '', tabId: Number(ses.tabOrigemId || 0), nome: ses.nome || ch } }).catch(() => { });
            }
        });
        const listaAt = rtm.obterInstancia('mod_automate_runtime') || [];
        listaAt.forEach((it) => { if (it && !ativos.has(it.instanciaId)) rtm.encerrarInstancia('mod_automate_runtime', it.instanciaId, 'sessao_encerrada').catch(() => { }); });
    };
    const eBus = kMain && typeof kMain.obterEventBus === 'function' ? kMain.obterEventBus() : null;
    if (eBus && eBus !== _busRuntimesVinculadoSw && typeof eBus.assinar === 'function') {
        _busRuntimesVinculadoSw = eBus;
        eBus.assinar('aba:alterada', () => _syncRuntimesAutomateNoKernel());
        eBus.assinar('sessoes:alteradas', () => _syncRuntimesAutomateNoKernel());
    }
    _syncRuntimesAutomateNoKernel();
}
registrarModulosHospedeiroNoKernelRuntime();
verificarBootFrioOuMudancaVersaoSw().catch(() => { });
if (instanciaPresencaNuvem && typeof instanciaPresencaNuvem.atualizarPresencaLocalPassiva === 'function') {
    instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome).catch(() => { });
}
/* ADR-136 / ARQ-134: Listener nativo Zero-CPU `chrome.idle.onStateChanged` (permissao `idle` ja existente) */
if (typeof chrome !== 'undefined' && chrome.idle && chrome.idle.onStateChanged && typeof chrome.idle.onStateChanged.addListener === 'function') {
    try {
        chrome.idle.onStateChanged.addListener((novoEstadoIdle) => {
            const ativoAgora = (novoEstadoIdle === 'active');
            try {
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.registrarTrabalhoModulo === 'function' && ativoAgora) {
                    JusGovBaseModulo.registrarTrabalhoModulo('mod_produt', 'idle_retorno_ativo');
                }
            } catch (_) { }
            if (instanciaBrokerContainers && typeof instanciaBrokerContainers.publicar === 'function') {
                instanciaBrokerContainers.publicar('evento_idle_mudou', { estado: novoEstadoIdle, ts: Date.now() }, { origem: 'chrome_idle' }).catch(() => { });
            } else if (ativoAgora && instanciaPresencaNuvem && typeof instanciaPresencaNuvem.atualizarPresencaLocalPassiva === 'function') {
                instanciaPresencaNuvem.atualizarPresencaLocalPassiva(chrome).catch(() => { });
            }
        });
    } catch (_) { }
}

let _cacheUrlsBaseAutomateSw = null;
async function obterUrlsBaseAutomateAtivasSw(forcar = false) {
    if (!forcar && Array.isArray(_cacheUrlsBaseAutomateSw)) return _cacheUrlsBaseAutomateSw;
    const urls = [];
    try {
        const loc = await chrome.storage.local.get(['jusgovAutomateContextosUsuario', 'automateContextosUsuario', 'automatePacoteDados']);
        const ctxs = [];
        if (loc && Array.isArray(loc.jusgovAutomateContextosUsuario)) ctxs.push(...loc.jusgovAutomateContextosUsuario);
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
        const hostBase = limpo.split('/')[0].replace(/^\*\./, '');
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
        if (area === 'local' && changes && (changes.jusgovAutomateContextosUsuario || changes.automateContextosUsuario || changes.automatePacoteDados)) {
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
        if (self.jusgovFilhasNotificadasPorPai) {
            const filhasAnt = self.jusgovFilhasNotificadasPorPai.get(tabId);
            if (filhasAnt) {
                filhasAnt.forEach((fId) => {
                    _comEnviarAbaBg(fId, { acao: 'AUTOMATE_ESPELHAR_BOLINHA_FILHA', limpar: true }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                });
                self.jusgovFilhasNotificadasPorPai.delete(tabId);
            }
            self.jusgovFilhasNotificadasPorPai.forEach((conj) => conj.delete(tabId));
        }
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

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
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
