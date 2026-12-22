/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/options.js
- Hash: dab129a093ae650caa1913b76b69b58e
- Sign: a695c93eddcf863681b3fe0e883b8ce789b1cea49a5e5654b6a1aba1de8f2a91
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/options.js
 * - Natureza: Controlador Principal da Central de Configurações, Ajuda e Sandbox (options.html)
 * - Guarda de Idempotência: window.__JUSGOV_OPTIONS_CARREGADO__
 * - Persistência: chrome.storage.sync (preferências dos Grupos 1..5) e chrome.storage.local (estatísticas e buffers de clipboard simulado)
 * - Integrações: Aciona window.JusGovExecutarAuditoriaAsync / window.JusGovExecutarFuzzingAsync (debug.js) e despacha ações de guias ao Service Worker (background.js)
 * - Regras / Seções: Diretrizes 11/13/16, Seção 6.13 (options centralizado), Seção 6.19, Seção 6.63, Seção 6.64
 *
 * DIRETIVAS DE GERACAO E MANUTENCAO IA [DEV - ENGENHARIA DE CODIGO]:
 * 1) DELIBERACAO PREVIA OBRIGATORIA: Jamais gerar codigo sem comando expresso;
 *    sugerir preliminarmente e na ordem exata: (a) Eventuais Correcoes,
 *    (b) Mudancas de Boas Praticas e (c) Novas Features.
 * 2) PRESERVACAO DOCUMENTAL ABSOLUTA: E terminantemente proibido apagar,
 *    resumir, ocultar ou encurtar comentarios no codigo-fonte. Todo comentario
 *    deve explicar exaustivamente o *porque* e nao apenas o *o que*.
 * 3) INTRA-COMENTARIOS DE RECONSTRUCAO (PSEUDOCODIGO INTERCALADO / BLUEPRINT):
 *    O fluxo de dados ("Passos") deve estar obrigatoriamente INTERCALADO
 *    dentro do corpo de cada metodo.
 * 4) CODIFICACAO UTF-8 NATIVA DIRETA (ACENTOS E CEDILHAS REAIS): O codigo-fonte
 *    e os arquivos de interface utilizam a codificacao padrao UTF-8 com suporte
 *    nativo a acentos e cedilhas (ç, ã, é, etc.) diretamente no texto. E
 *    terminantemente PROIBIDO o uso de entidades HTML (como ç, õ, é)
 *    no codigo ou em templates visuais; entidades HTML devem ser extirpadas,
 *    sendo admitidas exclusivamente dentro de mascaras regex ou parsers de HTML bruto.
 * 5) INTEGRIDADE FUNCIONAL E COPIA SILENCIOSA.
 * 6) SINCRONIZACAO OBRIGATORIA DE BLUE PRINT E SANDBOX: Toda alteracao de regra
 *    de negocio, mascara ou validacao deve manter obrigatoriamente atualizados e
 *    sincronizados o Blue Print (especificacao documental interna nos cabecalhos
 *    e na Central de Ajuda) e o SandBox (area de Testes interativos em
 *    options.html e bateria automatizada em debug.js), garantindo paridade entre
 *    exemplos validos e invalidos para homologacao imediata.
 * 7) REUSO ESTRITO DOS UTILITARIOS LOCAIS E MINIMIZACAO DE TOKENS IA: Todos os
 *    scripts e utilitarios criados na pasta util/ (ex: executar_auditoria.ps1,
 *    verificar_codificacao.ps1, fazer_backup.ps1) devem ser SEMPRE usados e
 *    reutilizados pelo agente em execucoes locais de automacao, testes e validacoes.
 * 8) RESOLUCAO ESTRITA DE FALHAS DE AUDITORIA: Ao receber reporte de falha na
 *    auditoria, e terminantemente proibido desativar, atenuar, suprimir ou
 *    mascarar o teste para simular aprovacao artificial. A correcao DEVE ser
 *    realizada diretamente na implementacao funcional de producao. A desativacao
 *    de uma verificacao so e admissivel se for comprovadamente impossivel de ser
 *    executada no motor ou por restricao insuperavel da plataforma, caso excepcional
 *    em que o desenvolvedor/agente deve documentar a impossibilidade e avisar
 *    expressamente o usuario.
 *
 * [ESPECIFICACAO FUNCIONAL E REGRAS DE NEGOCIO -- HELP BLUEPRINT PERPETUO]
 * (Espelho integral da Central de Ajuda / Options para reconstrucao mutua)
 *
 * 1. GERENCIAMENTO DE ABAS E PERSISTENCIA EM NUVEM (CHROME.STORAGE.SYNC):
 * - Controla a alternancia entre as 3 abas da pagina de Opcoes:
 *   1) "Configuracoes e Listas de Sites" (Basico Limpo + Secao Avancada)
 *   2) "Central de Ajuda (Help Blueprint)"
 *   3) "Laboratorio de Testes e Tabelas (Sandbox)"
 * - Sincroniza os controles basicos ("selectModoTurbo", "checkOpcaoRemoverFormatacoes"
 *   invertido em relacao a "manterFormatacaoBasica", "textoUrlsTurbo") e os controles
 *   avancados ("optSelecaoAutomaticaTextoEditavel", "optValidacaoMatematicaAtiva",
 *   "checkOpcaoAmpuletas", "checkFlashBorder", "optAcumuladorSeparador",
 *   "lblTotalCopias", "lblTotalAlertas").
 *
 * 2. EXPORTACAO E IMPORTACAO DE BACKUP (JSON) E RESTAURACAO DE FABRICA:
 * - Permite exportar todas as configuracoes e listas de dominios para um
 *   arquivo ".json" local e reimporta-las em outro computador.
 * - Possui botao de Restauracao de Fabrica para recuperar imediatamente as
 *   mascaras oficiais dos tribunais (".jus.br", ".gov.br", ".mp.br", ".def.br").
 *
 * 3. INSPETOR AO VIVO DO CLIPBOARD E SUITE AUTOMATIZADA DE AUDITORIA (DEBUG.JS):
 * - Atualiza em tempo real o visor "#previewAreaTransferencia" na aba Laboratorio
 *   ao clicar nos tokens de teste ou no botao "#btnAtualizarPreview".
 * - Conecta o botao "#btnExecutarAuditoriaDebug" ao motor "window.JusGovExecutarAuditoria()",
 *   exibindo o relatorio detalhado de testes diretamente no console escuro da aba Laboratorio.
 */

'use strict';
const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('options');

/* Passo 1.1: Padroes resolvidos dinamicamente de src/cfg/perfis.json e src/cfg/regras-sistema.json via JusGovCfgDefaults */
const obterPadroesFabricaTurbo = () => (typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_TURBO))
    ? JusGovCfgDefaults.PADROES_DEFAULT_TURBO
    : Object.freeze([]);

const obterPadroesFabricaExcecoes = () => (typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES))
    ? JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES
    : Object.freeze([]);

/* Regras de Mapeamento Manual Avancado de Elementos (XPath / CSS) Padroes de Fabrica (Secao 6.20) - Padrao vazio conforme Seção 6.85 */
const PADROES_FABRICA_REGRAS_MAPEAMENTO = Object.freeze([]);

/* Passo 1.1.1: Escalas dos controles deslizantes (sliders) e limite anti-overflow de contadores */
const ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS = Object.freeze([0, 1000, 2000, 3000, 4000, 5000, -1]);
const ROTULOS_TEMPO_CONFERENCIA_DOCUMENTOS_HTML = Object.freeze([
    '0 (Desabilitado)',
    '1s',
    '2s',
    '3s',
    '4s',
    '5s',
    'Até Interação'
]);
const obterPresetsMarcadorConteudoColado = () => (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.obterPresetsMarcadorColado === 'function')
    ? JusGovCfgDefaults.obterPresetsMarcadorColado()
    : Object.freeze({});
const COR_PADRAO_FLASH_BORDER = '#0d9488';
const COR_PADRAO_FUNDO_MARCADOR = '#ccfbf1';
const LIMITE_MAXIMO_CONTADOR_OPERACIONAL = 900000000;
const obterPromptF1GeminiPadrao = () => {
    if (typeof JusGovCfgDefaults === 'undefined' || !JusGovCfgDefaults) return '';
    if (typeof JusGovCfgDefaults.obterPromptF1GeminiPadrao === 'function') return String(JusGovCfgDefaults.obterPromptF1GeminiPadrao() || '');
    return String(JusGovCfgDefaults.PROMPT_F1_GEMINI_PADRAO || '');
};

(typeof window.JusGovAguardarMontagemUI === 'function' ? window.JusGovAguardarMontagemUI : (fn) => document.addEventListener('DOMContentLoaded', fn))(() => {
    /* Exibir versao oficial dinamica do manifesto no subtitulo do cabecalho */
    try {
        const aplicarVersao = (v) => {
            const elVersao = document.getElementById('addonVersao');
            if (elVersao && v) elVersao.textContent = v;
        };

        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
            const manifest = chrome.runtime.getManifest();
            if (manifest && (manifest.version_name || manifest.version)) {
                aplicarVersao(manifest.version_name || manifest.version);
            }
        } else if (typeof fetch === 'function') {
            fetch('../../manifest.json')
                .then(r => r.json())
                .then(manifest => {
                    if (manifest && (manifest.version_name || manifest.version)) {
                        aplicarVersao(manifest.version_name || manifest.version);
                    }
                })
                .catch(() => {});
        }
    } catch (_) { }

    /* Previne navegacao padrao em links de teste da interface */
    const linkAltDemo = document.getElementById('linkAltCliqueDemo');
    if (linkAltDemo) {
        linkAltDemo.addEventListener('click', (e) => e.preventDefault());
    }

    /* Passo 1.2: Mapear elementos DOM da pagina de Opcoes */
    const botoesAbas = document.querySelectorAll('.btn-aba');
    const paineisAbas = document.querySelectorAll('.painel-aba');

    const selectModoTurbo = document.getElementById('selectModoTurbo');
    const iconeOptionsBg = document.getElementById('iconeOptionsBg');
    const iconeOptionsRaio = document.getElementById('iconeOptionsRaio');
    const checkOpcaoRemoverFormatacoes = document.getElementById('checkOpcaoRemoverFormatacoes');
    const containerNivelFiltroEstilos = document.getElementById('containerNivelFiltroEstilos');
    const optNivelFiltroEstilos = document.getElementById('optNivelFiltroEstilos');
    const lblValorNivelFiltro = document.getElementById('lblValorNivelFiltro');
    const optPadronizarFonteCopiaAtivo = document.getElementById('optPadronizarFonteCopiaAtivo');
    const optFontePadraoCopia = document.getElementById('optFontePadraoCopia');
    const optTamanhoFontePadraoCopia = document.getElementById('optTamanhoFontePadraoCopia');
    const blocoPadraoFonteCopiaCampos = document.getElementById('blocoPadraoFonteCopiaCampos');
    const textoUrlsTurbo = document.getElementById('textoUrlsTurbo');
    const tituloListaUrlsTurbo = document.getElementById('tituloListaUrlsTurbo');
    const ajudaListaUrlsTurbo = document.getElementById('ajudaListaUrlsTurbo');
    const resumoListaUrlsTurbo = document.getElementById('resumoListaUrlsTurbo');
    const btnOptModoGlobal = document.getElementById('btnOptModoGlobal');
    const btnOptModoUrl = document.getElementById('btnOptModoUrl');
    const btnOptModoDesligado = document.getElementById('btnOptModoDesligado');
    const detalhesListaDominiosMotor = document.getElementById('detalhesListaDominiosMotor');

    let cacheUrlsTurboPermitidas = [];
    let cacheUrlsTurboExcecoes = [...obterPadroesFabricaExcecoes()];
    let modoListaAtualTextarea = 'global';

    /* Sincronizar Lista Urls Com Modo mantendo consistencia do estado */
    function sincronizarListaUrlsComModo(modoDestino, salvarTextareaAntes = false) {
        const modoNorm = (modoDestino === 'url' || modoDestino === 'desligado') ? modoDestino : 'global';
        if (salvarTextareaAntes && textoUrlsTurbo) {
            const linhasAtuais = extrairLinhasLimpas(textoUrlsTurbo.value);
            if (modoListaAtualTextarea === 'global') {
                cacheUrlsTurboExcecoes = linhasAtuais;
            } else {
                cacheUrlsTurboPermitidas = linhasAtuais.length > 0 ? linhasAtuais : [...obterPadroesFabricaTurbo()];
            }
        }
        modoListaAtualTextarea = modoNorm;
        const aplicarEstiloBtnModo = (btn, ativo, perigo = false) => {
            if (!btn) return;
            if (ativo) {
                btn.style.background = perigo ? 'var(--vermelho-fundo)' : 'var(--azul-claro)';
                btn.style.borderColor = perigo ? 'var(--vermelho-perigo)' : 'var(--azul-primario)';
                btn.style.color = perigo ? 'var(--vermelho-texto)' : 'var(--azul-claro-texto)';
            } else {
                btn.style.background = 'var(--fundo-subcartao)';
                btn.style.borderColor = 'var(--borda-padrao)';
                btn.style.color = 'var(--texto-principal)';
            }
        };
        aplicarEstiloBtnModo(btnOptModoGlobal, modoNorm === 'global', false);
        aplicarEstiloBtnModo(btnOptModoUrl, modoNorm === 'url', false);
        aplicarEstiloBtnModo(btnOptModoDesligado, modoNorm === 'desligado', true);
        if (detalhesListaDominiosMotor) {
            if (modoNorm === 'desligado') {
                detalhesListaDominiosMotor.open = false;
                detalhesListaDominiosMotor.style.display = 'none';
            } else {
                if (detalhesListaDominiosMotor.style.display === 'none') detalhesListaDominiosMotor.open = true;
                detalhesListaDominiosMotor.style.display = '';
            }
        }
        if (modoNorm === 'desligado') {
            if (tituloListaUrlsTurbo) tituloListaUrlsTurbo.textContent = 'Modo de Ativação do Motor';
            if (ajudaListaUrlsTurbo) ajudaListaUrlsTurbo.textContent = 'Motor de seleção e cópia desligado. Escolha "Todos os Sites" ou "Lista de Sites" para ativar.';
        } else if (modoNorm === 'global') {
            if (tituloListaUrlsTurbo) tituloListaUrlsTurbo.textContent = 'Modo de Ativação do Motor';
            if (ajudaListaUrlsTurbo) ajudaListaUrlsTurbo.textContent = 'Escolha se a seleção inteligente deve atuar em todos os sites (com exceções abaixo) ou apenas nos domínios listados.';
            if (resumoListaUrlsTurbo) resumoListaUrlsTurbo.textContent = '🚫 Exibir / Editar Lista de Exceções';
            if (textoUrlsTurbo) textoUrlsTurbo.value = cacheUrlsTurboExcecoes.join('\n');
        } else {
            if (tituloListaUrlsTurbo) tituloListaUrlsTurbo.textContent = 'Modo de Ativação do Motor';
            if (ajudaListaUrlsTurbo) ajudaListaUrlsTurbo.textContent = 'Escolha se a seleção inteligente deve atuar em todos os sites ou apenas nos domínios listados abaixo.';
            if (resumoListaUrlsTurbo) resumoListaUrlsTurbo.textContent = '🌐 Exibir / Editar Lista de Domínios';
            if (textoUrlsTurbo) {
                const listaMostrar = cacheUrlsTurboPermitidas.length > 0 ? cacheUrlsTurboPermitidas : obterPadroesFabricaTurbo();
                textoUrlsTurbo.value = listaMostrar.join('\n');
            }
        }
    }

    /* Controles da Secao Avancada Categorizada */
    const selectModoPlaceholdersMinutasHtml = document.getElementById('selectModoPlaceholdersMinutasHtml');
    const optAlternarAbasRecentesCtrlTab = document.getElementById('optAlternarAbasRecentesCtrlTab');
    const optCapturaBotoesMouse4e5 = document.getElementById('optCapturaBotoesMouse4e5');
    const optColarBotaoMeio = document.getElementById('optColarBotaoMeio');
    const lblSwitchColarBotaoMeio = document.getElementById('lblSwitchColarBotaoMeio');
    const optNavegacaoTecladoCampos = document.getElementById('optNavegacaoTecladoCampos');
    const optCaixaEntradaRapida = document.getElementById('optCaixaEntradaRapida');
    const optBloquearNovasJanelas = document.getElementById('optBloquearNovasJanelas');
    const optPreservarJanelasAutenticacao = document.getElementById('optPreservarJanelasAutenticacao');
    const optAbaEmPrimeiroPlano = document.getElementById('optAbaEmPrimeiroPlano');
    const optReutilizarAbasAbertas = document.getElementById('optReutilizarAbasAbertas');
    const containerSubOpcoesReutilizarAbas = document.getElementById('containerSubOpcoesReutilizarAbas');
    const optReutilizarFocoPrimeiroPlano = document.getElementById('optReutilizarFocoPrimeiroPlano');
    const containerSubCriteriosAcoesReutilizar = document.getElementById('containerSubCriteriosAcoesReutilizar');
    const optMonitorarUrlOriginal = document.getElementById('optMonitorarUrlOriginal');
    const optMonitorarUrlAtual = document.getElementById('optMonitorarUrlAtual');
    const optProtegerGuiasModificadas = document.getElementById('optProtegerGuiasModificadas');
    const optReutilizarAcaoManter = document.getElementById('optReutilizarAcaoManter');
    const optReutilizarAcaoRecarregar = document.getElementById('optReutilizarAcaoRecarregar');
    const optReutilizarAcaoRecarregarSeModificada = document.getElementById('optReutilizarAcaoRecarregarSeModificada');
    const optReutilizarAcaoRecarregarSeNaoModificada = document.getElementById('optReutilizarAcaoRecarregarSeNaoModificada');
    const btnFecharDuplicadasAgora = document.getElementById('btnFecharDuplicadasAgora');
    const feedbackFecharDuplicadas = document.getElementById('feedbackFecharDuplicadas');
    const optCriterioOrdenacaoGuias = document.getElementById('optCriterioOrdenacaoGuias');
    const optAgruparGuiasAutomatico = document.getElementById('optAgruparGuiasAutomatico');
    const containerAgruparGuiasAutomatico = document.getElementById('containerAgruparGuiasAutomatico');
    const optSentidoOrdenacaoGuias = document.getElementById('optSentidoOrdenacaoGuias');
    const optSentidoOrdenacaoGuiasSwitch = document.getElementById('optSentidoOrdenacaoGuiasSwitch');
    const lblSentidoOrdenacaoGuias = document.getElementById('lblSentidoOrdenacaoGuias');
    const containerSentidoOrdenacaoGuias = document.getElementById('containerSentidoOrdenacaoGuias');
    const optFecharHierarquiaEmCascata = document.getElementById('optFecharHierarquiaEmCascata');
    const containerFecharHierarquiaCascata = document.getElementById('containerFecharHierarquiaCascata');
    const btnRestaurarOrdemGuiasPadrao = document.getElementById('btnRestaurarOrdemGuiasPadrao');
    const feedbackAcoesGuias = document.getElementById('feedbackAcoesGuias');
    const btnAbrirAparenciaChrome = document.getElementById('btnAbrirAparenciaChrome');
    const btnAbrirLimparDadosChrome = document.getElementById('btnAbrirLimparDadosChrome');
    const btnTestarCaixaEntradaRapida = document.getElementById('btnTestarCaixaEntradaRapida');
    const btnTestarAdicaoManualMapeamento = document.getElementById('btnTestarAdicaoManualMapeamento');
    const optDescarteGuiasInativas = document.getElementById('optDescarteGuiasInativas');
    const containerOpcoesDescarte = document.getElementById('containerOpcoesDescarte');
    const optTempoInatividadeDescarteMinutos = document.getElementById('optTempoInatividadeDescarteMinutos');
    const btnDescartarGuiasInativasAgora = document.getElementById('btnDescartarGuiasInativasAgora');
    const feedbackDescarteGuias = document.getElementById('feedbackDescarteGuias');
    const optValidacaoMatematicaAtiva = document.getElementById('optValidacaoMatematicaAtiva');
    const optTempoConferenciaDocumentos = document.getElementById('optTempoConferenciaDocumentos');
    const lblValorTempoConferencia = document.getElementById('lblValorTempoConferencia');
    const optModoExibicaoValidacao = document.getElementById('optModoExibicaoValidacao');
    const containerModoExibicaoValidacao = document.getElementById('containerModoExibicaoValidacao');
    const optPosicaoAvisosValidacao = document.getElementById('optPosicaoAvisosValidacao');
    const containerPosicaoAvisosValidacao = document.getElementById('containerPosicaoAvisosValidacao');
    const checkOpcaoAmpuletas = document.getElementById('checkOpcaoAmpuletas');
    const optAutomatePjeAtivo = document.getElementById('optAutomatePjeAtivo');
    const btnAbrirStudioAbaAmpliada = document.getElementById('btnAbrirStudioAbaAmpliada');
    /* UX-110 / ADR-176: Parametros de execucao movidos para Configuracoes do Contexto (cada contexto roda em paralelo com parametros proprios) */
    const btnAbrirSidePanelAutomate = document.getElementById('btnAbrirSidePanelAutomate');
    if (btnAbrirSidePanelAutomate && typeof chrome !== 'undefined') {
        let winIdOpcoesCache = null;
        try { if (chrome.windows && chrome.windows.getCurrent) chrome.windows.getCurrent((w) => { if (w && w.id) winIdOpcoesCache = w.id; }); } catch (_) { }
        btnAbrirSidePanelAutomate.addEventListener('click', () => {
            if (chrome.sidePanel && typeof chrome.sidePanel.open === 'function' && winIdOpcoesCache) {
                chrome.sidePanel.open({ windowId: winIdOpcoesCache }).catch(() => {
                    _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_SIDEPANEL', windowId: winIdOpcoesCache }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                });
                return;
            }
            _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_SIDEPANEL', windowId: winIdOpcoesCache }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        });
    }

    const recarregarStudioAutomateEmbed = () => {
        try {
            if (window.__jusGovOptionsAutomate && typeof window.__jusGovOptionsAutomate.inicializar === 'function') {
                window.__jusGovOptionsAutomate.inicializar();
            }
        } catch (_) { }
    };

    /* Monitor em tempo real de automacoes ativas e 'dormindo' (aguardando guia-mae) nas Opcoes */
    const listaAutomacoesAtivasOpcoes = document.getElementById('listaAutomacoesAtivasOpcoes');
    const listaAutomacoesDormindoOpcoes = document.getElementById('listaAutomacoesDormindoOpcoes');
    const qtdAutomacoesAtivasOpcoes = document.getElementById('qtdAutomacoesAtivasOpcoes');
    const qtdAutomacoesDormindoOpcoes = document.getElementById('qtdAutomacoesDormindoOpcoes');
    const btnAtualizarMonitorAutomacoes = document.getElementById('btnAtualizarMonitorAutomacoes');

    const atualizarMonitorAutomacoesOpcoes = () => {
        if (!listaAutomacoesAtivasOpcoes || !listaAutomacoesDormindoOpcoes) return;
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
        _comEnviarRuntime({ acao: 'AUTOMATE_LISTAR_ESTADO_MONITOR' }, (resp) => {
            if (chrome.runtime && chrome.runtime.lastError) return;
            const ativas = (resp && Array.isArray(resp.executando)) ? resp.executando : [];
            const dormindo = (resp && Array.isArray(resp.dormindo)) ? resp.dormindo : [];
            if (qtdAutomacoesAtivasOpcoes) qtdAutomacoesAtivasOpcoes.textContent = String(ativas.length);
            if (qtdAutomacoesDormindoOpcoes) qtdAutomacoesDormindoOpcoes.textContent = String(dormindo.length);
            const txtWdt = document.getElementById('txtSaudeWatchdogOpcoes');
            const txtObs = document.getElementById('txtMetricasObserverOpcoes');
            const saude = resp && resp.saude;
            if (txtWdt && saude && saude.watchdog) {
                const w = saude.watchdog;
                const estW = w.estadoGeral === 'saudavel' ? 'Saudável' : 'Recuperado';
                txtWdt.textContent = `🛡️ Watchdog: ${estW} · ${w.totalAlvosSupervisionados || 0} alvo(s) · ${w.totalRecuperacoes || 0} recuperação(ões)`;
            }
            if (txtObs && saude && saude.observer) {
                const o = saude.observer;
                const stTxt = (o.consumidoresConectados || o.studioConectado) ? 'Interfaces conectadas' : 'Sem interfaces (Zero-CPU)';
                txtObs.textContent = `Observer: ${o.totalPortas || 0} porta(s) (${stTxt}) · Diagnósticos: ${o.totalErrosEmBuffer || 0}`;
            }
            const txtSla = document.getElementById('txtSlaObservabilidadeOpcoes');
            if (txtSla && saude && saude.observabilidade) {
                const m = saude.observabilidade;
                const abertos = Array.isArray(m.circuitosAbertos) ? m.circuitosAbertos.length : 0;
                txtSla.textContent = `📊 Execuções: ${m.totalExecucoes || 0} · SLA: ${m.taxaSucessoPct ?? 100}% · P50: ${m.latenciaP50Ms || 0}ms · P95: ${m.latenciaP95Ms || 0}ms · Auto-Cura: ${m.totalAlertasAutoCura || 0} · Circuitos Abertos: ${abertos}`;
            }

            listaAutomacoesAtivasOpcoes.textContent = '';
            if (ativas.length === 0) {
                const sp = document.createElement('span');
                sp.style.cssText = 'color: var(--texto-secundario); font-style: italic;';
                sp.textContent = 'Nenhuma automação em execução no momento.';
                listaAutomacoesAtivasOpcoes.appendChild(sp);
            } else {
                ativas.forEach((it) => {
                    const card = document.createElement('div');
                    card.style.cssText = 'padding: 6px 8px; border-radius: 5px; border: 1px solid var(--borda-suave, #cbd5e1); background: var(--fundo-subcartao, #f8fafc); display: flex; justify-content: space-between; align-items: center; gap: 6px;';
                    const info = document.createElement('div');
                    const escTxt = it.escopoExecucao === 'guia_mestre' ? `Local #${it.numeroInstancia || 1}` : 'Global';
                    const qtdF = Array.isArray(it.guiasFilhas) ? it.guiasFilhas.length : 0;
                    const tit = document.createElement('div');
                    tit.style.fontWeight = '700';
                    tit.textContent = `${it.estado === 'pausada' ? '⏸' : '●'} ${it.nome} [${escTxt}]`;
                    const sub = document.createElement('div');
                    sub.style.cssText = 'font-size: 11px; color: var(--texto-secundario);';
                    sub.textContent = `Guia #${it.tabOrigemId || '?'} · ${qtdF} filha(s)${it.dataModificacao ? ' · ' + it.dataModificacao : ''}`;
                    info.append(tit, sub);

                    const acoes = document.createElement('div');
                    acoes.style.cssText = 'display: flex; gap: 4px; flex-shrink: 0;';
                    const btnIr = document.createElement('button');
                    btnIr.type = 'button';
                    btnIr.className = 'btn btn-secundario';
                    btnIr.style.cssText = 'padding: 2px 7px; font-size: 11px;';
                    btnIr.textContent = 'Ir';
                    btnIr.title = 'Focar guia-mãe desta automação';
                    btnIr.addEventListener('click', () => {
                        _comEnviarRuntime({ acao: 'AUTOMATE_FOCAR_TAB_E_CONSOLE', tabId: it.tabOrigemId, windowId: it.windowId, abrirConsole: false });
                    });
                    const btnParar = document.createElement('button');
                    btnParar.type = 'button';
                    btnParar.style.cssText = 'border: none; background: #dc2626; color: #fff; border-radius: 4px; padding: 2px 7px; font-size: 11px; cursor: pointer;';
                    btnParar.textContent = '■';
                    btnParar.title = 'Encerrar esta sessão e suas guias filhas';
                    btnParar.addEventListener('click', () => {
                        _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: it.contextoId, tabId: it.tabOrigemId }, () => { if (chrome.runtime) void chrome.runtime.lastError; setTimeout(atualizarMonitorAutomacoesOpcoes, 180); });
                    });
                    acoes.append(btnIr, btnParar);
                    card.append(info, acoes);
                    listaAutomacoesAtivasOpcoes.appendChild(card);
                });
            }

            listaAutomacoesDormindoOpcoes.textContent = '';
            if (dormindo.length === 0) {
                const sp = document.createElement('span');
                sp.style.cssText = 'color: var(--texto-secundario); font-style: italic;';
                sp.textContent = 'Nenhuma automação dormindo no catálogo atual.';
                listaAutomacoesDormindoOpcoes.appendChild(sp);
            } else {
                dormindo.forEach((d) => {
                    const card = document.createElement('div');
                    card.style.cssText = 'padding: 6px 8px; border-radius: 5px; border: 1px dashed var(--borda-suave, #94a3b8); background: var(--fundo-subcartao, #f8fafc);';
                    const tit = document.createElement('div');
                    tit.style.fontWeight = '700';
                    const modoTxt = d.modoPartida === 'auto_url' ? '⚡ Auto Executar' : '✋ Execução Manual';
                    tit.textContent = `💤 ${d.nome} (${modoTxt})`;
                    const sub = document.createElement('div');
                    sub.style.cssText = 'font-size: 11px; color: var(--texto-secundario); margin-top: 2px;';
                    const urlsTxt = Array.isArray(d.urlsBase) && d.urlsBase.length > 0 ? d.urlsBase.slice(0, 2).join(', ') : '(sem URL base)';
                    sub.textContent = `${d.motivo} · ${urlsTxt}${d.dataModificacao ? ' · ' + d.dataModificacao : ''}`;
                    card.append(tit, sub);
                    listaAutomacoesDormindoOpcoes.appendChild(card);
                });
            }
        });
    };

    const btnExportarCsvResultadosAutomate = document.getElementById('btnExportarCsvResultadosAutomate');
    if (btnExportarCsvResultadosAutomate) {
        btnExportarCsvResultadosAutomate.addEventListener('click', () => {
            if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
            _comEnviarRuntime({ acao: 'AUTOMATE_MONITOR_EXPORTAR_CSV' }, (r) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                const csv = (r && r.csv) ? r.csv : 'timestamp;traceId;contextoId;rotina;alvo;sucesso;duracaoMs;codigoErro;autoCuraUsada';
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `JusGovBR-Resultados-Automate-${new Date().toISOString().slice(0, 10)}.csv`;
                (document.documentElement || document.body).appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            });
        });
    }

    if (btnAtualizarMonitorAutomacoes) {
        btnAtualizarMonitorAutomacoes.addEventListener('click', atualizarMonitorAutomacoesOpcoes);
    }
    setTimeout(atualizarMonitorAutomacoesOpcoes, 350);
    try {
        if (typeof window !== 'undefined' && typeof window.JusGovUiSyncCliente === 'function') {
            window.__jusgovSyncOpcoes = new window.JusGovUiSyncCliente({
                perfil: 'opcoes',
                topicos: ['estado', 'watchdog', 'erros', 'saude_completa'],
                onQuadroRender: () => {
                    if (typeof atualizarMonitorAutomacoesOpcoes === 'function') atualizarMonitorAutomacoesOpcoes();
                }
            });
            window.__jusgovSyncOpcoes.conectar();
        } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.connect === 'function') {
            const pOp = chrome.runtime.connect({ name: 'JUSGOV_OBSERVER::opcoes' });
            pOp.onMessage.addListener((m) => {
                if (m && m.__jusgovObserver && (m.topico === 'estado' || m.topico === 'watchdog' || m.topico === 'erros')) {
                    atualizarMonitorAutomacoesOpcoes();
                }
            });
        }
    } catch (_) { }

    if (btnAbrirStudioAbaAmpliada) {
        btnAbrirStudioAbaAmpliada.addEventListener('click', () => {
            const urlStudio = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                ? chrome.runtime.getURL('src/mod-automate/automate-studio.html')
                : '../mod-automate/automate-studio.html';
            if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.create === 'function') {
                chrome.tabs.create({ url: urlStudio, active: true });
            } else {
                window.open(urlStudio, '_blank');
            }
        });
    }

    const optConverterCabecalhoPje = document.getElementById('optConverterCabecalhoPje');
    const optTempoFlashMs = document.getElementById('optTempoFlashMs');
    const optCorFlashBorder = document.getElementById('optCorFlashBorder');
    const optTipoContornoFlashBorder = document.getElementById('optTipoContornoFlashBorder');
    const btnContornoFlashVisual = document.getElementById('btnContornoFlashVisual');
    const popoverContornoFlashVisual = document.getElementById('popoverContornoFlashVisual');
    const previewFlashBorderExemplo = document.getElementById('previewFlashBorderExemplo');
    const lblValorTempoFlash = document.getElementById('lblValorTempoFlash');
    const optMarcadorConteudoColadoAtivo = document.getElementById('optMarcadorConteudoColadoAtivo');
    const painelCustomizacaoMarcadorColado = document.getElementById('painelCustomizacaoMarcadorColado');
    const optPresetMarcadorColado = document.getElementById('optPresetMarcadorColado');
    const btnTemaMarcadorVisual = document.getElementById('btnTemaMarcadorVisual');
    const popoverTemaMarcadorVisual = document.getElementById('popoverTemaMarcadorVisual');
    const optTipoContornoMarcadorColado = document.getElementById('optTipoContornoMarcadorColado');
    const btnContornoMarcadorVisual = document.getElementById('btnContornoMarcadorVisual');
    const popoverContornoMarcadorVisual = document.getElementById('popoverContornoMarcadorVisual');
    const optCorContornoMarcadorColado = document.getElementById('optCorContornoMarcadorColado');
    const optCorFundoMarcadorColado = document.getElementById('optCorFundoMarcadorColado');
    const optEstiloBadgeMarcadorColado = document.getElementById('optEstiloBadgeMarcadorColado');
    const previewMarcadorColadoExemplo = document.getElementById('previewMarcadorColadoExemplo');
    const previewMarcadorColadoBadge = document.getElementById('previewMarcadorColadoBadge');
    const optModoRetirarSelecao = document.getElementById('optModoRetirarSelecao');
    const optMinimoCaracteresInterface = document.getElementById('optMinimoCaracteresInterface');
    const optAcumuladorSeparador = document.getElementById('optAcumuladorSeparador');
    const optAtalhoF1GeminiAtivo = document.getElementById('optAtalhoF1GeminiAtivo');
    const optPromptF1Gemini = document.getElementById('optPromptF1Gemini');
    const btnRestaurarPromptF1Padrao = document.getElementById('btnRestaurarPromptF1Padrao');
    const containerSubOpcaoJanelaUnica = document.getElementById('containerSubOpcaoJanelaUnica');
    const containerSubOpcaoF1Gemini = document.getElementById('containerSubOpcaoF1Gemini');
    const containerSubControlesOrdenacao = document.getElementById('containerSubControlesOrdenacao');
    const lblTotalCopias = document.getElementById('lblTotalCopias');
    const lblTotalAlertas = document.getElementById('lblTotalAlertas');
    const lblDataInicioContadores = document.getElementById('lblDataInicioContadores');
    const btnResetarEstatisticas = document.getElementById('btnResetarEstatisticas');

    /* Privacidade e Produtividade (Secoes 6.141 e 6.142) */
    const optAutoLimpezaCacheCookiesAtiva = document.getElementById('optAutoLimpezaCacheCookiesAtiva');
    const optAutoLimpezaIdade = document.getElementById('optAutoLimpezaIdade');
    const btnExecutarLimpezaCacheAgora = document.getElementById('btnExecutarLimpezaCacheAgora');
    const lblStatusLimpezaCache = document.getElementById('lblStatusLimpezaCache');
    const optTempoTrabalhoCorridoAtivo = document.getElementById('optTempoTrabalhoCorridoAtivo');
    const optTempoTrabalhoCorridoHoras = document.getElementById('optTempoTrabalhoCorridoHoras');
    const optTempoTrabalhoAtivoAtivo = document.getElementById('optTempoTrabalhoAtivoAtivo');
    const optTempoTrabalhoAtivoHoras = document.getElementById('optTempoTrabalhoAtivoHoras');
    const optPomodoroAtivo = document.getElementById('optPomodoroAtivo');
    const optPomodoroProporcao = document.getElementById('optPomodoroProporcao');
    const optPomodoroFocoMinutos = document.getElementById('optPomodoroFocoMinutos');
    const lblPomodoroAlivioCalculado = document.getElementById('lblPomodoroAlivioCalculado');
    const optPomodoroCiclos = document.getElementById('optPomodoroCiclos');
    const lblPomodoroPausaMaiorCalculada = document.getElementById('lblPomodoroPausaMaiorCalculada');
    const optPomodoroEstiloMinipopup = document.getElementById('optPomodoroEstiloMinipopup');
    const optPomodoroBeepConclusaoAtivo = document.getElementById('optPomodoroBeepConclusaoAtivo');
    const painelConfigPomodoro = document.getElementById('painelConfigPomodoro');
    const lblStatusProdutividadeTrabalho = document.getElementById('lblStatusProdutividadeTrabalho');
    const lblStatusPomodoroDetalhado = document.getElementById('lblStatusPomodoroDetalhado');
    const btnResetarContadoresTrabalho = document.getElementById('btnResetarContadoresTrabalho');

    /* Botoes de Persistencia e Backup */
    const btnSalvarConfiguracoes = document.getElementById('btnSalvarConfiguracoes');
    const btnRestaurarPadroes = document.getElementById('btnRestaurarPadroes');
    const btnExportarJson = document.getElementById('btnExportarJson');
    const btnImportarJson = document.getElementById('btnImportarJson');
    const inputImportarArquivo = document.getElementById('inputImportarArquivo');

    /* Perfis de Uso e Modais de Confirmacao / Gerenciamento (FEAT-35) */
    const configuradorPerfis = (typeof JusGovConfiguracoes === 'function') ? new JusGovConfiguracoes() : null;
    const gerenciadorPresencaNuvem = (typeof JusGovLibConfigPresenca === 'function') ? new JusGovLibConfigPresenca() : null;
    const detPresencaNavegadoresNuvem = document.getElementById('detPresencaNavegadoresNuvem');
    const inputApelidoNavegadorNuvem = document.getElementById('inputApelidoNavegadorNuvem');
    const btnSalvarApelidoNavegadorNuvem = document.getElementById('btnSalvarApelidoNavegadorNuvem');
    const btnAtualizarPresencaNuvem = document.getElementById('btnAtualizarPresencaNuvem');
    const listaPresencaNavegadoresNuvem = document.getElementById('listaPresencaNavegadoresNuvem');

    /* Renderizar Presenca Navegadores Opcoes na interface do usuario */
    async function renderizarPresencaNavegadoresOpcoes() {
        if (!listaPresencaNavegadoresNuvem) return;
        try {
            let resP = null;
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                resP = await new Promise((resolve) => {
                    _comEnviarRuntime({ acao: 'PRESENCA_NUVEM_OBTER_ESTADO' }, (r) => resolve((!chrome.runtime.lastError && r) ? r : null));
                });
            }
            if (!resP && gerenciadorPresencaNuvem && typeof chrome !== 'undefined') {
                resP = await gerenciadorPresencaNuvem.obterResumoPresenca(chrome);
            }
            while (listaPresencaNavegadoresNuvem.firstChild) listaPresencaNavegadoresNuvem.removeChild(listaPresencaNavegadoresNuvem.firstChild);
            if (!resP || !resP.ok) {
                listaPresencaNavegadoresNuvem.textContent = 'Registro de presença em nuvem indisponível neste ambiente.';
                return;
            }
            if (inputApelidoNavegadorNuvem && !inputApelidoNavegadorNuvem.matches(':focus')) {
                inputApelidoNavegadorNuvem.value = resP.apelidoLocal || (resP.proprio && resP.proprio.apelido) || '';
            }
            const fmtData = (ts) => (ts && Number(ts) > 0) ? new Date(Number(ts)).toLocaleString('pt-BR') : '-';
            const criarItemNav = (reg, ehProprio) => {
                const bx = document.createElement('div');
                bx.style.cssText = 'padding:6px 8px;border-radius:6px;border:1px solid var(--borda-padrao,rgba(148,163,184,0.28));display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;';
                const esq = document.createElement('div');
                const tit = document.createElement('strong');
                tit.textContent = `${ehProprio ? '💻 Este navegador' : '🌐 Outro navegador'}${reg.apelido ? ' (' + reg.apelido + ')' : ''} · UID: ${reg.uid}`;
                const sub = document.createElement('div');
                sub.style.cssText = 'opacity:0.85;font-size:11px;margin-top:2px;';
                sub.textContent = `Perfil em uso: ${reg.perfilNome || reg.perfilId || 'Padrão'} · Plataforma: ${reg.plataforma || '-'} · Fuso: ${reg.tz || '-'}${reg.versaoAddon ? ' · v' + reg.versaoAddon : ''}`;
                esq.append(tit, sub);
                const dirWrap = document.createElement('div');
                dirWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;white-space:nowrap;';
                const dir = document.createElement('span');
                dir.style.cssText = 'font-size:11px;opacity:0.85;white-space:nowrap;';
                dir.textContent = `Último registro: ${fmtData(reg.atualizadoEmTs)}`;
                dirWrap.appendChild(dir);
                /* UI-07 / FEAT-170: Exibe lixeira apenas nos outros navegadores com contraste acessivel em tema Claro e Escuro */
                if (!ehProprio) {
                    const btnLixeira = document.createElement('button');
                    btnLixeira.type = 'button';
                    btnLixeira.textContent = '🗑️';
                    btnLixeira.title = `Remover "${reg.apelido || reg.uid}" do controle em nuvem`;
                    btnLixeira.style.cssText = 'padding:2px 6px;border-radius:4px;border:1px solid rgba(220,38,38,0.5);background:rgba(220,38,38,0.12);color:inherit;cursor:pointer;font-size:11px;line-height:1.2;';
                    btnLixeira.addEventListener('click', async () => {
                        const rotNav = reg.apelido ? `${reg.apelido} (${reg.uid})` : reg.uid;
                        if (!window.confirm(`Remover o navegador "${rotNav}" do registro em nuvem?`)) return;
                        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                            await new Promise((res) => _comEnviarRuntime({ acao: 'PRESENCA_NUVEM_REMOVER_NAVEGADOR', uid: reg.uid }, () => {
                                if (chrome.runtime) void chrome.runtime.lastError;
                                res();
                            }));
                        } else if (gerenciadorPresencaNuvem && typeof gerenciadorPresencaNuvem.removerNavegador === 'function' && typeof chrome !== 'undefined') {
                            await gerenciadorPresencaNuvem.removerNavegador(reg.uid, chrome);
                        }
                        renderizarPresencaNavegadoresOpcoes();
                        if (typeof exibirToast === 'function') exibirToast('Navegador removido do registro em nuvem.');
                    });
                    dirWrap.appendChild(btnLixeira);
                }
                bx.append(esq, dirWrap);
                return bx;
            };
            if (resP.proprio) listaPresencaNavegadoresNuvem.appendChild(criarItemNav(resP.proprio, true));
            const outros = Array.isArray(resP.outros) ? resP.outros : [];
            if (outros.length === 0) {
                const vz = document.createElement('div');
                vz.style.cssText = 'opacity:0.75;font-style:italic;padding:2px 4px;';
                vz.textContent = 'Nenhum outro navegador sincronizado detectado até o momento.';
                listaPresencaNavegadoresNuvem.appendChild(vz);
            } else {
                outros.forEach((o) => listaPresencaNavegadoresNuvem.appendChild(criarItemNav(o, false)));
            }
        } catch (_) { }
    }
    if (detPresencaNavegadoresNuvem) {
        detPresencaNavegadoresNuvem.addEventListener('toggle', () => { if (detPresencaNavegadoresNuvem.open) renderizarPresencaNavegadoresOpcoes(); });
    }
    if (btnAtualizarPresencaNuvem) {
        btnAtualizarPresencaNuvem.addEventListener('click', () => renderizarPresencaNavegadoresOpcoes());
    }
    if (btnSalvarApelidoNavegadorNuvem) {
        btnSalvarApelidoNavegadorNuvem.addEventListener('click', async () => {
            const ap = inputApelidoNavegadorNuvem ? inputApelidoNavegadorNuvem.value.trim() : '';
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                await new Promise((res) => _comEnviarRuntime({ acao: 'PRESENCA_NUVEM_DEFINIR_APELIDO', apelido: ap }, () => { if (chrome.runtime) void chrome.runtime.lastError; res(); }));
            } else if (gerenciadorPresencaNuvem && typeof chrome !== 'undefined') {
                await gerenciadorPresencaNuvem.definirApelidoLocal(ap, chrome);
            }
            renderizarPresencaNavegadoresOpcoes();
            if (typeof exibirToast === 'function') exibirToast('Apelido deste navegador salvo no registro em nuvem!');
        });
    }
    const selectPerfilAtivo = document.getElementById('selectPerfilAtivo');
    const btnNovoPerfil = document.getElementById('btnNovoPerfil');
    const btnRenomearPerfil = document.getElementById('btnRenomearPerfil');
    const btnExcluirPerfil = document.getElementById('btnExcluirPerfil');
    const modalConfirmarResetPerfis = document.getElementById('modalConfirmarResetPerfis');
    const lblNomePerfilModalReset = document.getElementById('lblNomePerfilModalReset');
    const btnResetPerfilAtual = document.getElementById('btnResetPerfilAtual');
    const btnResetTodosPerfis = document.getElementById('btnResetTodosPerfis');
    const btnResetFabricaTotal = document.getElementById('btnResetFabricaTotal');
    const btnResetCancelar = document.getElementById('btnResetCancelar');
    const btnFecharXModalResetPerfis = document.getElementById('btnFecharXModalResetPerfis');
    const modalGerenciarPerfil = document.getElementById('modalGerenciarPerfil');
    const tituloModalGerenciarPerfil = document.getElementById('tituloModalGerenciarPerfil');
    const inputNomePerfilModal = document.getElementById('inputNomePerfilModal');
    const containerOrigemNovoPerfil = document.getElementById('containerOrigemNovoPerfil');
    const selectOrigemNovoPerfil = document.getElementById('selectOrigemNovoPerfil');
    const btnConfirmarGerenciarPerfil = document.getElementById('btnConfirmarGerenciarPerfil');
    const btnCancelarGerenciarPerfil = document.getElementById('btnCancelarGerenciarPerfil');
    const btnFecharXModalGerenciarPerfil = document.getElementById('btnFecharXModalGerenciarPerfil');
    let cacheListaPerfis = [];
    let cachePerfilAtivoId = 'padrao';
    let cacheCatalogoPerfis = null;
    let salvandoConfigLocalAgora = false;
    let modoModalGerenciarPerfil = 'criar';

    /* Obter Nome Perfil Ativo no escopo do modulo */
    function obterNomePerfilAtivo() {
        const encontrado = cacheListaPerfis.find(p => p && p.id === cachePerfilAtivoId);
        return (encontrado && encontrado.nome) ? encontrado.nome : 'Padrão';
    }

    /* Atualizar Barra Perfis UI mantendo consistencia do estado */
    function atualizarBarraPerfisUI(listaPerfis, perfilAtivoId) {
        if (Array.isArray(listaPerfis) && listaPerfis.length > 0) {
            cacheListaPerfis = listaPerfis;
        }
        cachePerfilAtivoId = String(perfilAtivoId || cachePerfilAtivoId || 'padrao');
        if (selectPerfilAtivo && cacheListaPerfis.length > 0) {
            selectPerfilAtivo.replaceChildren();
            cacheListaPerfis.forEach((perfil) => {
                if (!perfil || !perfil.id) return;
                const opt = document.createElement('option');
                opt.value = perfil.id;
                opt.textContent = perfil.nome || perfil.id;
                selectPerfilAtivo.appendChild(opt);
            });
            selectPerfilAtivo.value = cachePerfilAtivoId;
            if (selectPerfilAtivo.value !== cachePerfilAtivoId && selectPerfilAtivo.options.length > 0) {
                selectPerfilAtivo.selectedIndex = 0;
                cachePerfilAtivoId = selectPerfilAtivo.value;
            }
        }
        const perfilSelecionado = cacheListaPerfis.find(p => p && p.id === cachePerfilAtivoId);
        const ehPredefinido = !perfilSelecionado || perfilSelecionado.predefinido === true;
        if (btnRenomearPerfil) {
            btnRenomearPerfil.disabled = ehPredefinido;
            btnRenomearPerfil.style.display = ehPredefinido ? 'none' : '';
            btnRenomearPerfil.title = ehPredefinido ? '' : 'Renomear perfil atual';
        }
        if (btnExcluirPerfil) {
            btnExcluirPerfil.disabled = ehPredefinido;
            btnExcluirPerfil.style.display = ehPredefinido ? 'none' : '';
            btnExcluirPerfil.title = ehPredefinido ? '' : 'Excluir perfil atual';
        }
    }

    /* Delegacao Modular (SRP/DIP): Mapeamento Manual (options-mapeamento.js) e Laboratorio/Console (options-laboratorio.js) */
    const detalhesMapeamentoXPath = document.getElementById('detalhesMapeamentoXPath');
    const toastNotificacao = document.getElementById('toastNotificacao');
    let timerToast = null;

    const moduloMapeamento = (typeof window !== 'undefined' && typeof window.JusGovOptionsMapeamento === 'function')
        ? new window.JusGovOptionsMapeamento()
        : {
            inicializar: () => { },
            renderizarLista: () => { },
            obterRegrasAtuais: () => [...PADROES_FABRICA_REGRAS_MAPEAMENTO],
            adicionarRegrasESalvar: () => false,
            salvarRegras: () => { }
        };
    const renderizarListaRegrasMapeamento = (regras, somenteLeitura = false) => moduloMapeamento.renderizarLista(regras, somenteLeitura);

    const moduloLaboratorio = (typeof window !== 'undefined' && typeof window.JusGovOptionsLaboratorio === 'function')
        ? new window.JusGovOptionsLaboratorio()
        : {
            instalarInterceptadorConsole: () => { },
            inicializar: () => { },
            atualizarCoresEBotoesClipboard: () => { },
            atualizarVisualAtencaoSwitches: () => { },
            atualizarVisorClipboardPassivo: () => { },
            acionarLeituraClipboardComPrompt: async () => { },
            obterEstadoPermissaoClipboard: async () => 'granted',
            estaLendoManualmente: () => false
        };
    moduloLaboratorio.instalarInterceptadorConsole();
    const atualizarCoresEBotoesClipboard = () => moduloLaboratorio.atualizarCoresEBotoesClipboard();
    const atualizarVisualAtencaoSwitches = () => moduloLaboratorio.atualizarVisualAtencaoSwitches();
    const atualizarVisorClipboardPassivo = () => moduloLaboratorio.atualizarVisorClipboardPassivo();
    const acionarLeituraClipboardComPrompt = (e) => moduloLaboratorio.acionarLeituraClipboardComPrompt(e);
    const obterEstadoPermissaoClipboard = () => moduloLaboratorio.obterEstadoPermissaoClipboard();

    /*
     * FUNCAO: adicionarOuvinteSeguro
     * OBJETIVO DE RECONSTRUCAO: Blindar o registro de eventos contra elementos nulos.
     */
    function adicionarOuvinteSeguro(elemento, evento, callback) {
        /* Passo 1.3: Verificar existencia fisica do no DOM antes de registrar o listener */
        if (elemento && typeof elemento.addEventListener === 'function') {
            elemento.addEventListener(evento, callback);
        }
    }

    /*
     * FUNCAO: exibirToast
     * OBJETIVO DE RECONSTRUCAO: Mostrar confirmacao visual discreta no canto
     * inferior direito da pagina de Opcoes apos salvar, importar ou restaurar.
     * Utiliza .textContent (Diretriz anti-XSS DOM).
     */
    function exibirToast(mensagem, tipo = '') {
        /* Passo 2.1: Atualizar texto puro, aplicar cor semantica e exibir toast por 3 segundos */
        if (!toastNotificacao) return;
        if (timerToast) clearTimeout(timerToast);

        const texto = String(mensagem ?? '');
        let tipoResolvido = String(tipo || '').toLowerCase();
        if (!tipoResolvido) {
            if (/^❌|\b(erro|falha|inválid[oa]|invalido|não foi possível|nao foi possivel)\b/i.test(texto)) {
                tipoResolvido = 'erro';
            } else if (/^⚠️|\b(atenção|atencao|aviso|cancelad[oa])\b/i.test(texto)) {
                tipoResolvido = 'alerta';
            } else if (/^ℹ️/.test(texto)) {
                tipoResolvido = 'info';
            } else {
                tipoResolvido = 'sucesso';
            }
        }
        toastNotificacao.classList.remove('toast-sucesso', 'toast-erro', 'toast-alerta', 'toast-info');
        toastNotificacao.classList.add('toast-' + tipoResolvido);
        toastNotificacao.textContent = texto;
        toastNotificacao.classList.add('visivel');
        timerToast = setTimeout(() => {
            toastNotificacao.classList.remove('visivel');
        }, tipoResolvido === 'erro' ? 4200 : 3000);
    }

    moduloMapeamento.inicializar({ adicionarOuvinteSeguro, exibirToast });
    moduloLaboratorio.inicializar({ adicionarOuvinteSeguro, exibirToast });

    /* Rotina auxiliar: ativar aba por id */
    function ativarAbaPorId(idAlvo) {
        if (!idAlvo) return;
        const btn = Array.from(botoesAbas).find(b => b.getAttribute('data-aba') === idAlvo);
        if (btn) {
            botoesAbas.forEach(b => b.classList.remove('ativa'));
            paineisAbas.forEach(p => p.classList.remove('ativa'));
            btn.classList.add('ativa');
            const painel = document.getElementById(idAlvo);
            if (painel) painel.classList.add('ativa');
            if (idAlvo === 'abaLaboratorio') {
                atualizarVisorClipboardPassivo();
            }
            if (idAlvo === 'abaKernel') {
                ativarPainelKernelUltimaAba();
            } else {
                desativarPainelKernelUltimaAba();
            }
        }
    }

    /*
     * FUNCAO: configurarNavegacaoAbas
     * OBJETIVO DE RECONSTRUCAO: Alternar entre Configuracoes, Central de Ajuda
     * e Laboratorio de Testes sem recarregar a pagina, com suporte ao Casulo SEC-01.
     */
    function obterChaveDataLocalOpcoes(agora = Date.now()) {
        const d = new Date(agora);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    let autoAprendizadoOpcoes = null;
    let nivelDetalheOpcoes = 'detalhado'; // 'detalhado' (padrão expandido) | 'sintese' | 'analitico'

    /* Rotina auxiliar: inicializar cartoes colapsaveis */
    /* ADR-253: Painel do Kernel sempre na ÚLTIMA aba (abaKernel) com vínculo 100% passivo on-demand (sinaliza abertura ao entrar e fechamento ao sair) */
    let _instPainelKernelOpcoes = null;
    function ativarPainelKernelUltimaAba() {
        const hostK = document.getElementById('hostPainelKernelTriadeOpcoes');
        if (!hostK || _instPainelKernelOpcoes || typeof window.JusGovKernelPainelTriadeUi !== 'function') return;
        _instPainelKernelOpcoes = new window.JusGovKernelPainelTriadeUi({ owner: 'options' });
        _instPainelKernelOpcoes.renderizarPainel(hostK, {
            owner: 'options',
            uiId: 'options_aba_kernel_' + Date.now().toString(36),
            nomeUi: 'Opções · Última Aba (Núcleo)',
            badgeCabecalhoEl: document.getElementById('badgeStatusKernelOpcoes'),
            titulo: '🛡️ Módulos do Sistema, Memória & Tríade de Resiliência'
        });
    }
    function desativarPainelKernelUltimaAba() {
        if (_instPainelKernelOpcoes) {
            try { _instPainelKernelOpcoes.destruir(); } catch (_) { }
            _instPainelKernelOpcoes = null;
        }
        const hostK = document.getElementById('hostPainelKernelTriadeOpcoes');
        if (hostK) { while (hostK.firstChild) hostK.removeChild(hostK.firstChild); }
    }
    function inicializarPainelKernelOpcoesELaboratorio() {
        const abaKEl = document.getElementById('abaKernel');
        if (abaKEl && abaKEl.classList.contains('ativa')) ativarPainelKernelUltimaAba();
        const btnFlutOpt = document.getElementById('btnAbrirMinistatusFlutuanteOpcoes');
        if (btnFlutOpt) {
            btnFlutOpt.addEventListener('click', () => {
                if (window.__JUSGOV_MINISTATUS_DESTAQUE__ && typeof window.__JUSGOV_MINISTATUS_DESTAQUE__.abrir === 'function') {
                    window.__JUSGOV_MINISTATUS_DESTAQUE__.abrir({ kernel: true, automate: false });
                    window.__JUSGOV_MINISTATUS_DESTAQUE__.definirPaineis({ kernel: true, automate: false }, true);
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'POPUP_FLUTUANTE_ABRIR_OU_FOCAR', painel: 'kernel', tabId: 0 }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
                }
            });
        }
        window.addEventListener('pagehide', () => desativarPainelKernelUltimaAba(), { once: true });
    }

    function inicializarCartoesColapsaveis() {
        const cartoes = document.querySelectorAll('section.cartao');
        const refsCartoes = [];

        /* ARQ-37: Copia textos de .setting-help para title nos .setting-label para preservar tips no modo Síntese */
        document.querySelectorAll('.setting-item').forEach((itemEl) => {
            const lbl = itemEl.querySelector('.setting-label');
            const hlp = itemEl.querySelector('.setting-help');
            if (lbl && hlp && !lbl.title) {
                lbl.title = String(hlp.textContent || '').replace(/\s+/g, ' ').trim();
            }
        });

        const btnCiclarNivel = document.getElementById('btnCiclarNivelOpcoes');
        const btnExpandirTudo = document.getElementById('btnAlternarExpandirCartoesOpcoes');
        const btnAutoUi = document.getElementById('btnAutoAprendizadoOpcoes');

        const aplicarNivelDetalheOpcoes = (nivel) => {
            nivelDetalheOpcoes = ['sintese', 'analitico', 'detalhado'].includes(nivel) ? nivel : 'detalhado';
            document.body.classList.remove('jg-opcoes-sintese', 'jg-opcoes-analitico', 'jg-opcoes-detalhado');
            document.body.classList.add('jg-opcoes-' + nivelDetalheOpcoes);
            if (btnCiclarNivel) {
                const mapa = {
                    sintese: { txt: '👁 Síntese', tip: 'Visão Síntese (ultra-compacta; passe o mouse nos títulos para ler dicas). Clique: Síntese → Analítico → Detalhado' },
                    analitico: { txt: '📊 Analítico', tip: 'Visão Analítica (compacta com resumos curtos). Clique: Analítico → Detalhado → Síntese' },
                    detalhado: { txt: '🔬 Detalhe', tip: 'Visão Detalhada (descrições completas). Clique para voltar a Síntese' }
                };
                const m = mapa[nivelDetalheOpcoes];
                btnCiclarNivel.textContent = m.txt;
                btnCiclarNivel.title = m.tip;
                btnCiclarNivel.classList.toggle('ativo', nivelDetalheOpcoes !== 'detalhado');
            }
        };

        const obterCartoesAbaAtiva = () => {
            const abaAt = document.querySelector('.painel-aba.ativa');
            return refsCartoes.filter((it) => !abaAt || abaAt.contains(it.cartao));
        };

        const atualizarRotuloBotaoExpandirOpcoes = () => {
            if (!btnExpandirTudo) return;
            const vis = obterCartoesAbaAtiva();
            const todosAbertos = vis.length > 0 && vis.every((it) => !it.cartao.classList.contains('colapsado'));
            btnExpandirTudo.textContent = todosAbertos ? '⊟ Colapsar' : '⊞ Expandir';
            btnExpandirTudo.title = todosAbertos
                ? 'Colapsar todos os blocos desta aba (visão ampla)'
                : 'Expandir rapidamente todos os blocos desta aba (visão completa)';
            btnExpandirTudo.classList.toggle('ativo', todosAbertos);
        };

        const atualizarBotaoAutoUiOpcoes = () => {
            if (!btnAutoUi || !autoAprendizadoOpcoes) return;
            const modo = autoAprendizadoOpcoes.obterModoControle();
            btnAutoUi.textContent = modo === 'fixado' ? '📌 Fixo' : '🧠 Auto';
            btnAutoUi.classList.toggle('fixado', modo === 'fixado');
            btnAutoUi.title = (modo === 'fixado'
                ? 'Layout fixado manualmente - clique para reativar Autoaprendizado entre sessões'
                : 'Autoaprendizado UI ativo (EMA + limiar; aplica somente entre sessões) - clique para Fixar') + '\nBotão Direito (ou Shift+Clique): Limpar todo o aprendizado e restaurar visualização padrão.';
        };
        const aplicarEstadoCartao = (cartao, h2, colapsado) => {
            cartao.classList.toggle('colapsado', Boolean(colapsado));
            h2.setAttribute('aria-expanded', colapsado ? 'false' : 'true');
        };
        const salvarEstadoDiarioCartoes = () => {
            const mapaAtual = {};
            refsCartoes.forEach((item) => {
                mapaAtual[item.chave] = item.cartao.classList.contains('colapsado');
            });
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const pCartDia = chrome.storage.local.set({
                        jusgovOpcoesCartoesColapsadosDia: {
                            data: obterChaveDataLocalOpcoes(),
                            mapa: mapaAtual
                        }
                    });
                    if (pCartDia && typeof pCartDia.catch === 'function') pCartDia.catch(() => { });
                } else if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('jusgovOpcoesCartoesColapsadosDia', JSON.stringify({
                        data: obterChaveDataLocalOpcoes(),
                        mapa: mapaAtual
                    }));
                }
            } catch (_) { }
        };

        cartoes.forEach((cartao, idxCartao) => {
            const h2 = Array.from(cartao.children).find((el) => el && el.tagName === 'H2');
            if (!h2 || h2.dataset.colapsoInicializado === '1') return;
            h2.dataset.colapsoInicializado = '1';
            h2.classList.add('cartao-titulo-colapsavel');
            h2.setAttribute('role', 'button');
            h2.setAttribute('tabindex', '0');
            h2.setAttribute('aria-expanded', 'true');

            const esq = document.createElement('span');
            esq.className = 'cartao-titulo-esquerda';
            const chevron = document.createElement('span');
            chevron.className = 'cartao-icone-colapso';
            chevron.setAttribute('aria-hidden', 'true');
            chevron.textContent = '▾';
            esq.appendChild(chevron);

            const acoes = document.createElement('span');
            acoes.className = 'cartao-titulo-acoes';

            const filhos = Array.from(h2.childNodes);
            filhos.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BUTTON') {
                    node.addEventListener('click', (ev) => ev.stopPropagation());
                    acoes.appendChild(node);
                } else {
                    esq.appendChild(node);
                }
            });

            h2.replaceChildren(esq);
            if (acoes.childNodes.length > 0) {
                h2.appendChild(acoes);
            }

            const paiPainel = cartao.closest('.painel-aba');
            const chaveCartao = cartao.id
                ? `id:${cartao.id}`
                : `${paiPainel && paiPainel.id ? paiPainel.id : 'geral'}:${idxCartao}:${String(esq.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48)}`;
            refsCartoes.push({ chave: chaveCartao, cartao, h2 });

            const alternar = () => {
                const colapsado = cartao.classList.toggle('colapsado');
                h2.setAttribute('aria-expanded', colapsado ? 'false' : 'true');
                if (!colapsado && autoAprendizadoOpcoes) {
                    autoAprendizadoOpcoes.registrarUso('cartao:' + chaveCartao);
                }
                salvarEstadoDiarioCartoes();
                atualizarRotuloBotaoExpandirOpcoes();
            };
            h2.addEventListener('click', (ev) => {
                if (ev.target && typeof ev.target.closest === 'function' && ev.target.closest('button, a, input, select')) {
                    return;
                }
                alternar();
            });
            h2.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    alternar();
                }
            });
        });

        /* ADR-062: Opções iniciam EXPANDIDAS por padrão (não condensadas), respeitando estado salvo apenas se o usuário colapsou manualmente */
        const aplicarMapaSalvo = (registro) => {
            const hoje = obterChaveDataLocalOpcoes();
            if (registro && registro.data === hoje && registro.mapa && typeof registro.mapa === 'object') {
                refsCartoes.forEach((item) => {
                    const colapsar = Object.prototype.hasOwnProperty.call(registro.mapa, item.chave)
                        ? Boolean(registro.mapa[item.chave])
                        : false;
                    aplicarEstadoCartao(item.cartao, item.h2, colapsar);
                });
            } else {
                refsCartoes.forEach((item) => {
                    aplicarEstadoCartao(item.cartao, item.h2, false);
                });
                if (registro && registro.data && registro.data !== hoje) {
                    salvarEstadoDiarioCartoes();
                }
            }
            /* Aplica transparência visual para cartões promovidos entre sessões */
            if (autoAprendizadoOpcoes) {
                refsCartoes.forEach((item) => {
                    const prom = autoAprendizadoOpcoes.itemPromovidoNaSessao('cartao:' + item.chave);
                    item.cartao.classList.toggle('jg-cartao-promovido-auto', prom);
                    if (prom && !item.h2.querySelector('.jg-badge-auto-uso')) {
                        const bd = document.createElement('span');
                        bd.className = 'jg-badge-auto-uso';
                        bd.textContent = '★ Frequente';
                        bd.title = autoAprendizadoOpcoes.obterDicaTransparencia('cartao:' + item.chave);
                        const esqH2 = item.h2.querySelector('.cartao-titulo-esquerda');
                        if (esqH2) esqH2.appendChild(bd);
                    }
                });
            }
            atualizarRotuloBotaoExpandirOpcoes();
        };

        /* Conecta switches cíclicos e JusGovUiAutoAprendizado (escopo: 'opcoes', padrão expandido e detalhado) */
        const padraoOpcoesLayout = { nivelDetalhe: 'detalhado', tudoExpandido: true, orientacao: 'horizontal' };
        const resetarVisualizacaoPadraoOpcoes = (limparAprendizado = true) => {
            const pad = (limparAprendizado && autoAprendizadoOpcoes)
                ? autoAprendizadoOpcoes.resetarParaPadraoFabrica()
                : padraoOpcoesLayout;
            aplicarNivelDetalheOpcoes((pad && pad.nivelDetalhe) || 'detalhado');
            refsCartoes.forEach((it) => {
                aplicarEstadoCartao(it.cartao, it.h2, false);
                if (limparAprendizado) {
                    it.cartao.classList.remove('jg-cartao-promovido-auto');
                    const bd = it.h2 && it.h2.querySelector('.jg-badge-auto-uso');
                    if (bd) bd.remove();
                }
            });
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const pRemCol = chrome.storage.local.remove(['jusgovOpcoesCartoesColapsadosDia']);
                    if (pRemCol && typeof pRemCol.catch === 'function') pRemCol.catch(() => { });
                } else if (typeof localStorage !== 'undefined') {
                    localStorage.removeItem('jusgovOpcoesCartoesColapsadosDia');
                }
            } catch (_) { }
            atualizarRotuloBotaoExpandirOpcoes();
            atualizarBotaoAutoUiOpcoes();
        };

        if (typeof window !== 'undefined' && typeof window.JusGovUiAutoAprendizado === 'function') {
            autoAprendizadoOpcoes = new window.JusGovUiAutoAprendizado({ escopo: 'opcoes', padraoLayout: padraoOpcoesLayout });
            autoAprendizadoOpcoes.carregar().then((prefsUi) => {
                aplicarNivelDetalheOpcoes((prefsUi && prefsUi.nivelDetalhe) || 'detalhado');
                atualizarBotaoAutoUiOpcoes();
            }).catch(() => aplicarNivelDetalheOpcoes('detalhado'));
        } else {
            aplicarNivelDetalheOpcoes('detalhado');
        }

        if (btnCiclarNivel && !btnCiclarNivel.dataset.arq37Bound) {
            btnCiclarNivel.dataset.arq37Bound = '1';
            btnCiclarNivel.addEventListener('click', () => {
                const ordem = ['sintese', 'analitico', 'detalhado'];
                const prox = ordem[(ordem.indexOf(nivelDetalheOpcoes) + 1) % ordem.length];
                aplicarNivelDetalheOpcoes(prox);
                if (autoAprendizadoOpcoes) autoAprendizadoOpcoes.salvarPreferenciaLayout({ nivelDetalhe: prox });
            });
        }
        if (btnExpandirTudo && !btnExpandirTudo.dataset.arq37Bound) {
            btnExpandirTudo.dataset.arq37Bound = '1';
            btnExpandirTudo.addEventListener('click', () => {
                const vis = obterCartoesAbaAtiva();
                const todosAbertos = vis.length > 0 && vis.every((it) => !it.cartao.classList.contains('colapsado'));
                vis.forEach((it) => aplicarEstadoCartao(it.cartao, it.h2, todosAbertos));
                salvarEstadoDiarioCartoes();
                atualizarRotuloBotaoExpandirOpcoes();
            });
        }
        if (btnAutoUi && !btnAutoUi.dataset.arq37Bound) {
            btnAutoUi.dataset.arq37Bound = '1';
            btnAutoUi.addEventListener('click', (ev) => {
                if (!autoAprendizadoOpcoes) return;
                if (ev && ev.shiftKey) {
                    resetarVisualizacaoPadraoOpcoes(true);
                    if (typeof exibirToast === 'function') exibirToast('Aprendizado limpo e visualização padrão restaurada.', 'sucesso');
                    return;
                }
                const novoFixo = autoAprendizadoOpcoes.obterModoControle() !== 'fixado';
                autoAprendizadoOpcoes.definirFixadoManual(novoFixo);
                atualizarBotaoAutoUiOpcoes();
            });
            /* ADR-062: Botão direito limpa todo o aprendizado e restaura a visualização padrão expandida */
            btnAutoUi.addEventListener('contextmenu', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                resetarVisualizacaoPadraoOpcoes(true);
                if (typeof exibirToast === 'function') exibirToast('Todo o aprendizado foi limpo e a visualização voltou ao padrão.', 'sucesso');
            });
        }
        const tituloHomeOpcoes = document.getElementById('tituloHomeOpcoes');
        if (tituloHomeOpcoes && !tituloHomeOpcoes.dataset.adr62Bound) {
            tituloHomeOpcoes.dataset.adr62Bound = '1';
            tituloHomeOpcoes.addEventListener('click', () => {
                const btnAba1 = document.querySelector('.btn-aba[data-aba="abaConfiguracoes"]');
                if (btnAba1) btnAba1.click();
                const emModoFixo = Boolean(autoAprendizadoOpcoes && autoAprendizadoOpcoes.obterModoControle() === 'fixado');
                if (!emModoFixo) {
                    resetarVisualizacaoPadraoOpcoes(true);
                    if (typeof exibirToast === 'function') exibirToast('Visualização restaurada ao padrão (modo Auto).', 'info');
                }
            });
        }
        document.querySelectorAll('.btn-aba').forEach((bAba) => {
            bAba.addEventListener('click', () => setTimeout(atualizarRotuloBotaoExpandirOpcoes, 40));
        });

        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(['jusgovOpcoesCartoesColapsadosDia'], (res) => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    aplicarMapaSalvo(res && res.jusgovOpcoesCartoesColapsadosDia);
                });
            } else if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem('jusgovOpcoesCartoesColapsadosDia');
                aplicarMapaSalvo(raw ? JSON.parse(raw) : null);
            }
        } catch (_) { }
    }

    /* Configurar Navegacao Abas mantendo consistencia do estado */
    function configurarNavegacaoAbas() {
        /* Passo 2.2: Vincular clique em cada botao de aba */
        botoesAbas.forEach(btn => {
            btn.addEventListener('click', () => {
                const idAlvo = btn.getAttribute('data-aba');
                ativarAbaPorId(idAlvo);
            });
        });

        /* Roteamento Casulo SEC-01 / Seção 6.106: Seleciona aba solicitada via query (?config, ?ajuda, ?lab) ou hash */
        try {
            let abaInicial = null;
            if (typeof JusGovBlockAddon !== 'undefined' && typeof JusGovBlockAddon.aplicarCasulo === 'function') {
                abaInicial = JusGovBlockAddon.aplicarCasulo(window);
            }
            if (abaInicial && abaInicial !== 'abaConfiguracoes') {
                ativarAbaPorId(abaInicial);
            }
            const resolverAbaPorHash = () => {
                const h = String(window.location.hash || '').toLowerCase();
                if (!h) return;
                if (typeof JusGovBlockAddon !== 'undefined' && typeof JusGovBlockAddon.obterAbaPorParametro === 'function') {
                    ativarAbaPorId(JusGovBlockAddon.obterAbaPorParametro(h));
                } else if (h.includes('kernel') || h.includes('nucleo')) {
                    ativarAbaPorId('abaKernel');
                }
            };
            window.addEventListener('hashchange', resolverAbaPorHash);
        } catch (_) { }
    }

    /* Atualizar Icone Modo Options mantendo consistencia do estado */
    function atualizarIconeModoOptions(modoAtivo) {
        if (!iconeOptionsBg || !iconeOptionsRaio) return;
        if (modoAtivo === 'url') {
            iconeOptionsBg.setAttribute('fill', '#1a73e8');
            iconeOptionsBg.setAttribute('stroke', '#1557b0');
            iconeOptionsRaio.setAttribute('fill', '#fbbc04');
        } else if (modoAtivo === 'desligado') {
            iconeOptionsBg.setAttribute('fill', '#64748b');
            iconeOptionsBg.setAttribute('stroke', '#475569');
            iconeOptionsRaio.setAttribute('fill', '#cbd5e1');
        } else {
            iconeOptionsBg.setAttribute('fill', '#10b981');
            iconeOptionsBg.setAttribute('stroke', '#059669');
            iconeOptionsRaio.setAttribute('fill', '#fef08a');
        }
    }

    /* Rotina auxiliar: converter ms para indice slider conferencia */
    function converterMsParaIndiceSliderConferencia(msBruto) {
        const valor = Number(msBruto);
        if (!Number.isFinite(valor)) return 6;
        if (valor === -1) return 6;
        if (valor <= 0) return 0;
        const idxExato = ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS.indexOf(valor);
        if (idxExato !== -1) return idxExato;
        let melhorIdx = 6;
        let menorDif = Infinity;
        for (let i = 1; i < ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS.length; i++) {
            if (ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS[i] === -1) continue;
            const dif = Math.abs(ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS[i] - valor);
            if (dif < menorDif) {
                menorDif = dif;
                melhorIdx = i;
            }
        }
        return melhorIdx;
    }

    /* Obter Tempo Conferencia Ms Do Slider no escopo do modulo */
    function obterTempoConferenciaMsDoSlider() {
        if (!optTempoConferenciaDocumentos) {
            return (optValidacaoMatematicaAtiva && !optValidacaoMatematicaAtiva.checked) ? 0 : -1;
        }
        const idx = parseInt(optTempoConferenciaDocumentos.value, 10);
        if (Number.isInteger(idx) && idx >= 0 && idx < ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS.length) {
            return ESCALA_TEMPO_CONFERENCIA_DOCUMENTOS_MS[idx];
        }
        return -1;
    }

    /* Atualizar Rotulo Slider Conferencia mantendo consistencia do estado */
    function atualizarRotuloSliderConferencia() {
        if (!lblValorTempoConferencia || !optTempoConferenciaDocumentos) return;
        const idx = parseInt(optTempoConferenciaDocumentos.value, 10);
        const idxSeguro = (Number.isInteger(idx) && idx >= 0 && idx < ROTULOS_TEMPO_CONFERENCIA_DOCUMENTOS_HTML.length) ? idx : 6;
        lblValorTempoConferencia.textContent = ROTULOS_TEMPO_CONFERENCIA_DOCUMENTOS_HTML[idxSeguro];
    }

    /* Rotina auxiliar: normalizar cor hex fundo marcador */
    function normalizarCorHexFundoMarcador(corBruta) {
        if (typeof corBruta === 'string' && /^#[0-9a-fA-F]{6}$/.test(corBruta.trim())) {
            return corBruta.trim().toLowerCase();
        }
        return COR_PADRAO_FUNDO_MARCADOR;
    }

    /* Rotina auxiliar: normalizar preset marcador colado */
    function normalizarPresetMarcadorColado(val) {
        const v = String(val || '').trim().toLowerCase();
        if (obterPresetsMarcadorConteudoColado()[v]) return v;
        return 'verde_forense';
    }

    /* Rotina auxiliar: normalizar estilo badge marcador colado */
    function normalizarEstiloBadgeMarcadorColado(val) {
        const v = String(val || '').trim().toLowerCase();
        const lista = (typeof JusGovConstantes !== 'undefined' && Array.isArray(JusGovConstantes.ESTILOS_BADGE_MARCADOR_COLADO))
            ? JusGovConstantes.ESTILOS_BADGE_MARCADOR_COLADO
            : ['sobrescrito', 'circular', 'sem_etiqueta', 'translucido', 'sobrescrito_retangular', 'retangular_translucido', 'retangular_compacto', 'apenas_numeral'];
        if (lista.includes(v)) return v;
        return 'sobrescrito';
    }

    /* Rotina auxiliar: normalizar modo aviso pomodoro */
    function normalizarModoAvisoPomodoro(val) {
        const v = String(val || '').trim().toLowerCase();
        const lista = (typeof JusGovConstantes !== 'undefined' && Array.isArray(JusGovConstantes.MODOS_AVISO_POMODORO))
            ? JusGovConstantes.MODOS_AVISO_POMODORO
            : ['modal', 'badge', 'barra_descanso', 'barra_sempre', 'badge_e_barra_descanso', 'completo'];
        if (lista.includes(v)) return v;
        return 'completo';
    }

    /* Rotina auxiliar: normalizar tipo contorno marcador colado */
    function normalizarTipoContornoMarcadorColado(val) {
        const v = String(val || '').trim().toLowerCase();
        if (['solido', 'tracejado', 'sem_borda', 'ondulado', 'taxado'].includes(v)) return v;
        return 'solido';
    }

    /* Atualizar Previews Visuais Marcador EFlash mantendo consistencia do estado */
    function atualizarPreviewsVisuaisMarcadorEFlash() {
        const corFlash = optCorFlashBorder ? normalizarCorHex(optCorFlashBorder.value) : '#0d9488';
        const tipoContornoFlash = optTipoContornoFlashBorder ? normalizarTipoContornoMarcadorColado(optTipoContornoFlashBorder.value) : 'solido';
        if (previewFlashBorderExemplo) {
            const r = parseInt(corFlash.slice(1, 3), 16) || 13;
            const g = parseInt(corFlash.slice(3, 5), 16) || 148;
            const b = parseInt(corFlash.slice(5, 7), 16) || 136;
            previewFlashBorderExemplo.style.background = `rgba(${r}, ${g}, ${b}, 0.14)`;
            previewFlashBorderExemplo.style.textDecoration = tipoContornoFlash === 'taxado' ? `line-through 2px ${corFlash}` : (tipoContornoFlash === 'ondulado' ? `underline wavy ${corFlash}` : 'none');
            if (tipoContornoFlash === 'sem_borda' || tipoContornoFlash === 'ondulado' || tipoContornoFlash === 'taxado') {
                previewFlashBorderExemplo.style.border = '2px solid transparent';
            } else if (tipoContornoFlash === 'tracejado') {
                previewFlashBorderExemplo.style.border = `2px dashed ${corFlash}`;
            } else {
                previewFlashBorderExemplo.style.border = `2px solid ${corFlash}`;
            }
        }
        const corBorda = optCorContornoMarcadorColado ? normalizarCorHex(optCorContornoMarcadorColado.value) : '#0d9488';
        const corFundo = optCorFundoMarcadorColado ? normalizarCorHexFundoMarcador(optCorFundoMarcadorColado.value) : '#ccfbf1';
        const tipoContorno = optTipoContornoMarcadorColado ? normalizarTipoContornoMarcadorColado(optTipoContornoMarcadorColado.value) : 'solido';
        const estiloBadge = optEstiloBadgeMarcadorColado ? normalizarEstiloBadgeMarcadorColado(optEstiloBadgeMarcadorColado.value) : 'sobrescrito';
        if (previewMarcadorColadoExemplo) {
            const rf = parseInt(corFundo.slice(1, 3), 16) || 204;
            const gf = parseInt(corFundo.slice(3, 5), 16) || 251;
            const bf = parseInt(corFundo.slice(5, 7), 16) || 241;
            previewMarcadorColadoExemplo.style.background = `rgba(${rf}, ${gf}, ${bf}, 0.36)`;
            previewMarcadorColadoExemplo.style.textDecoration = tipoContorno === 'taxado' ? `line-through 2px ${corBorda}` : (tipoContorno === 'ondulado' ? `underline wavy ${corBorda}` : 'none');
            if (tipoContorno === 'sem_borda' || tipoContorno === 'ondulado' || tipoContorno === 'taxado') {
                previewMarcadorColadoExemplo.style.border = '1.5px solid transparent';
            } else if (tipoContorno === 'tracejado') {
                previewMarcadorColadoExemplo.style.border = `1.5px dashed ${corBorda}`;
            } else {
                previewMarcadorColadoExemplo.style.border = `1.5px solid ${corBorda}`;
            }
        }
        if (previewMarcadorColadoBadge) {
            if (estiloBadge === 'sem_etiqueta') {
                previewMarcadorColadoBadge.style.display = 'none';
            } else {
                const rb = parseInt(corBorda.slice(1, 3), 16) || 13;
                const gb = parseInt(corBorda.slice(3, 5), 16) || 148;
                const bb = parseInt(corBorda.slice(5, 7), 16) || 136;
                previewMarcadorColadoBadge.style.display = 'inline-flex';
                previewMarcadorColadoBadge.style.borderRadius = '999px';
                previewMarcadorColadoBadge.style.minWidth = '15px';
                previewMarcadorColadoBadge.style.height = '15px';
                previewMarcadorColadoBadge.style.padding = '0 3.5px';
                previewMarcadorColadoBadge.style.fontSize = '9px';
                previewMarcadorColadoBadge.textContent = '1';
                previewMarcadorColadoBadge.style.borderStyle = 'solid';
                previewMarcadorColadoBadge.style.borderWidth = '1px';
                previewMarcadorColadoBadge.style.boxShadow = '0 1px 2px rgba(0,0,0,0.12)';
                const ehRetangular = estiloBadge.startsWith('retangular_') || estiloBadge === 'sobrescrito_retangular';
                previewMarcadorColadoBadge.style.borderRadius = ehRetangular ? '3px' : '999px';
                if (estiloBadge === 'apenas_numeral') {
                    previewMarcadorColadoBadge.style.border = 'none';
                    previewMarcadorColadoBadge.style.borderRadius = '0';
                    previewMarcadorColadoBadge.style.background = 'transparent';
                    previewMarcadorColadoBadge.style.boxShadow = 'none';
                    previewMarcadorColadoBadge.style.minWidth = 'auto';
                    previewMarcadorColadoBadge.style.height = 'auto';
                    previewMarcadorColadoBadge.style.padding = '0 1px';
                    previewMarcadorColadoBadge.style.fontSize = '10px';
                    previewMarcadorColadoBadge.style.color = corBorda;
                    previewMarcadorColadoBadge.style.opacity = '1';
                } else if (estiloBadge === 'circular' || estiloBadge === 'retangular_compacto') {
                    previewMarcadorColadoBadge.style.borderColor = corBorda;
                    previewMarcadorColadoBadge.style.color = '#ffffff';
                    previewMarcadorColadoBadge.style.background = corBorda;
                    previewMarcadorColadoBadge.style.opacity = '1';
                } else if (estiloBadge === 'translucido' || estiloBadge === 'retangular_translucido') {
                    previewMarcadorColadoBadge.style.borderColor = `rgba(${rb}, ${gb}, ${bb}, 0.45)`;
                    previewMarcadorColadoBadge.style.color = corBorda;
                    previewMarcadorColadoBadge.style.background = `rgba(${rb}, ${gb}, ${bb}, 0.16)`;
                    previewMarcadorColadoBadge.style.opacity = '0.82';
                } else {
                    previewMarcadorColadoBadge.style.borderColor = corBorda;
                    previewMarcadorColadoBadge.style.color = corBorda;
                    previewMarcadorColadoBadge.style.background = 'rgba(255,255,255,0.88)';
                    previewMarcadorColadoBadge.style.opacity = '1';
                }
            }
        }
        if (typeof atualizarBotoesSeletoresVisuais === 'function') {
            atualizarBotoesSeletoresVisuais();
        }
    }

    const OPCOES_CONTORNO_VISUAL = [
        { valor: 'solido', rotulo: 'Sólido' },
        { valor: 'tracejado', rotulo: 'Tracejado' },
        { valor: 'ondulado', rotulo: 'Ondulado' },
        { valor: 'taxado', rotulo: 'Taxado' },
        { valor: 'sem_borda', rotulo: 'Sem Borda' }
    ];

    /* Criar Amostra Contorno Dom na interface do usuario */
    function criarAmostraContornoDom(tipo, corHex) {
        const sp = document.createElement('span');
        sp.textContent = 'Abc';
        sp.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:700;min-width:30px;box-sizing:border-box;';
        const r = parseInt(corHex.slice(1, 3), 16) || 13;
        const g = parseInt(corHex.slice(3, 5), 16) || 148;
        const b = parseInt(corHex.slice(5, 7), 16) || 136;
        sp.style.background = `rgba(${r}, ${g}, ${b}, 0.14)`;
        if (tipo === 'tracejado') sp.style.border = `1.5px dashed ${corHex}`;
        else if (tipo === 'ondulado') {
            sp.style.border = '1.5px solid transparent';
            sp.style.textDecoration = `underline wavy ${corHex}`;
        } else if (tipo === 'taxado') {
            sp.style.border = '1.5px solid transparent';
            sp.style.textDecoration = `line-through 2px ${corHex}`;
        } else if (tipo === 'sem_borda') {
            sp.style.border = '1.5px solid transparent';
        } else {
            sp.style.border = `1.5px solid ${corHex}`;
        }
        return sp;
    }

    /* Criar Amostra Tema Dom na interface do usuario */
    function criarAmostraTemaDom(chavePreset) {
        const p = obterPresetsMarcadorConteudoColado()[chavePreset] || obterPresetsMarcadorConteudoColado().verde_forense;
        const sp = document.createElement('span');
        sp.textContent = '1';
        sp.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;font-size:10px;font-weight:800;border:2px solid ${p.corContorno};background:${p.corFundo};color:${p.corContorno};box-sizing:border-box;flex-shrink:0;`;
        return sp;
    }

    /* Atualizar Botoes Seletores Visuais mantendo consistencia do estado */
    function atualizarBotoesSeletoresVisuais() {
        const corFlash = optCorFlashBorder ? normalizarCorHex(optCorFlashBorder.value) : '#0d9488';
        const tipoFlash = optTipoContornoFlashBorder ? normalizarTipoContornoMarcadorColado(optTipoContornoFlashBorder.value) : 'solido';
        if (btnContornoFlashVisual) {
            const caret = document.createElement('span');
            caret.textContent = '▾';
            caret.style.fontSize = '10px';
            btnContornoFlashVisual.replaceChildren(criarAmostraContornoDom(tipoFlash, corFlash), caret);
        }
        const corMarcador = optCorContornoMarcadorColado ? normalizarCorHex(optCorContornoMarcadorColado.value) : '#0d9488';
        const tipoMarcador = optTipoContornoMarcadorColado ? normalizarTipoContornoMarcadorColado(optTipoContornoMarcadorColado.value) : 'solido';
        if (btnContornoMarcadorVisual) {
            const caret = document.createElement('span');
            caret.textContent = '▾';
            caret.style.fontSize = '10px';
            btnContornoMarcadorVisual.replaceChildren(criarAmostraContornoDom(tipoMarcador, corMarcador), caret);
        }
        const presetAtual = optPresetMarcadorColado ? normalizarPresetMarcadorColado(optPresetMarcadorColado.value) : 'verde_forense';
        if (btnTemaMarcadorVisual) {
            const nomesTema = {
                verde_forense: 'Verde Forense',
                marca_texto_classico: 'Marca-Texto',
                azul_indigo: 'Azul Índigo',
                ambar_suave: 'Âmbar Suave',
                alto_contraste: 'Alto Contraste'
            };
            const lbl = document.createElement('span');
            lbl.textContent = nomesTema[presetAtual] || 'Tema';
            const caret = document.createElement('span');
            caret.textContent = '▾';
            caret.style.fontSize = '10px';
            btnTemaMarcadorVisual.replaceChildren(criarAmostraTemaDom(presetAtual), lbl, caret);
        }
    }

    /* Fechar Todos Popovers Visuais na interface do usuario */
    function fecharTodosPopoversVisuais() {
        [popoverContornoFlashVisual, popoverContornoMarcadorVisual, popoverTemaMarcadorVisual].forEach((p) => {
            if (p) p.style.display = 'none';
        });
    }

    /* Vincular Popover Contorno Visual mantendo consistencia do estado */
    function vincularPopoverContornoVisual(btn, popover, selectBacking, obterCorFn) {
        if (!btn || !popover || !selectBacking) return;
        adicionarOuvinteSeguro(btn, 'click', (e) => {
            e.stopPropagation();
            const estavaAberto = popover.style.display === 'flex';
            fecharTodosPopoversVisuais();
            if (estavaAberto) return;
            const cor = obterCorFn();
            const atual = normalizarTipoContornoMarcadorColado(selectBacking.value);
            const itens = OPCOES_CONTORNO_VISUAL.map((op) => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = `item-seletor-visual${op.valor === atual ? ' ativo' : ''}`;
                const txt = document.createElement('span');
                txt.textContent = op.rotulo;
                item.appendChild(criarAmostraContornoDom(op.valor, cor));
                item.appendChild(txt);
                item.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    selectBacking.value = op.valor;
                    selectBacking.dispatchEvent(new Event('change', { bubbles: true }));
                    fecharTodosPopoversVisuais();
                });
                return item;
            });
            popover.replaceChildren(...itens);
            popover.style.display = 'flex';
        });
    }

    vincularPopoverContornoVisual(btnContornoFlashVisual, popoverContornoFlashVisual, optTipoContornoFlashBorder, () => (optCorFlashBorder ? normalizarCorHex(optCorFlashBorder.value) : '#0d9488'));
    vincularPopoverContornoVisual(btnContornoMarcadorVisual, popoverContornoMarcadorVisual, optTipoContornoMarcadorColado, () => (optCorContornoMarcadorColado ? normalizarCorHex(optCorContornoMarcadorColado.value) : '#0d9488'));

    if (btnTemaMarcadorVisual && popoverTemaMarcadorVisual && optPresetMarcadorColado) {
        adicionarOuvinteSeguro(btnTemaMarcadorVisual, 'click', (e) => {
            e.stopPropagation();
            const estavaAberto = popoverTemaMarcadorVisual.style.display === 'flex';
            fecharTodosPopoversVisuais();
            if (estavaAberto) return;
            const atual = normalizarPresetMarcadorColado(optPresetMarcadorColado.value);
            const opcoesTema = [
                { valor: 'verde_forense', rotulo: 'Verde Esmeralda Forense' },
                { valor: 'marca_texto_classico', rotulo: 'Marca-Texto Clássico' },
                { valor: 'azul_indigo', rotulo: 'Azul Índigo' },
                { valor: 'ambar_suave', rotulo: 'Âmbar Suave' },
                { valor: 'alto_contraste', rotulo: 'Alto Contraste' }
            ];
            const itens = opcoesTema.map((op) => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = `item-seletor-visual${op.valor === atual ? ' ativo' : ''}`;
                const txt = document.createElement('span');
                txt.textContent = op.rotulo;
                item.appendChild(criarAmostraTemaDom(op.valor));
                item.appendChild(txt);
                item.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    optPresetMarcadorColado.value = op.valor;
                    optPresetMarcadorColado.dispatchEvent(new Event('change', { bubbles: true }));
                    fecharTodosPopoversVisuais();
                });
                return item;
            });
            popoverTemaMarcadorVisual.replaceChildren(...itens);
            popoverTemaMarcadorVisual.style.display = 'flex';
        });
    }
    adicionarOuvinteSeguro(document, 'click', fecharTodosPopoversVisuais);
    adicionarOuvinteSeguro(optTipoContornoFlashBorder, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });

    /* Atualizar Visibilidade Sub Opcoes Marcador Colado mantendo consistencia do estado */
    function atualizarVisibilidadeSubOpcoesMarcadorColado() {
        const ativo = optMarcadorConteudoColadoAtivo ? optMarcadorConteudoColadoAtivo.checked : true;
        if (optPresetMarcadorColado) optPresetMarcadorColado.disabled = !ativo;
        if (btnTemaMarcadorVisual) btnTemaMarcadorVisual.disabled = !ativo;
        if (optTipoContornoMarcadorColado) optTipoContornoMarcadorColado.disabled = !ativo;
        if (btnContornoMarcadorVisual) btnContornoMarcadorVisual.disabled = !ativo;
        if (optCorContornoMarcadorColado) optCorContornoMarcadorColado.disabled = !ativo;
        if (optCorFundoMarcadorColado) optCorFundoMarcadorColado.disabled = !ativo;
        if (optEstiloBadgeMarcadorColado) optEstiloBadgeMarcadorColado.disabled = !ativo;
        if (painelCustomizacaoMarcadorColado) {
            painelCustomizacaoMarcadorColado.style.opacity = ativo ? '1' : '0.45';
            painelCustomizacaoMarcadorColado.style.pointerEvents = ativo ? 'auto' : 'none';
        }
        atualizarPreviewsVisuaisMarcadorEFlash();
    }

    /* Atualizar Calculo Pomodoro UI mantendo consistencia do estado */
    function atualizarCalculoPomodoroUI() {
        const ativo = optPomodoroAtivo ? optPomodoroAtivo.checked : false;
        const proporcao = optPomodoroProporcao ? (Number(optPomodoroProporcao.value) || 4.5) : 4.5;
        const foco = optPomodoroFocoMinutos ? (Number(optPomodoroFocoMinutos.value) || 45) : 45;
        const ciclos = optPomodoroCiclos ? (Number(optPomodoroCiclos.value) || 4) : 4;
        const alivio = Math.max(1, Math.round(foco / proporcao));
        const pausaMaior = Math.max(1, Math.round(alivio * ciclos));
        if (lblPomodoroAlivioCalculado) lblPomodoroAlivioCalculado.textContent = `${alivio} min`;
        if (lblPomodoroPausaMaiorCalculada) lblPomodoroPausaMaiorCalculada.textContent = `${pausaMaior} min`;
        if (painelConfigPomodoro) {
            painelConfigPomodoro.style.opacity = ativo ? '1' : '0.5';
            painelConfigPomodoro.style.pointerEvents = ativo ? 'auto' : 'none';
        }
        if (optPomodoroBeepConclusaoAtivo) optPomodoroBeepConclusaoAtivo.disabled = !ativo;
    }

    /* Rotina auxiliar: formatar minutos hhmm */
    function formatarMinutosHHMM(totalMin) {
        const mTotal = Math.max(0, Math.floor(Number(totalMin) || 0));
        const hh = String(Math.floor(mTotal / 60)).padStart(2, '0');
        const mm = String(mTotal % 60).padStart(2, '0');
        return `${hh}:${mm}`;
    }

    const instanciaProdutividadeOptions = (typeof window !== 'undefined' && typeof window.JusGovModuloProdutividade === 'function')
        ? new window.JusGovModuloProdutividade()
        : null;

    /* Atualizar Status Produtividade UI mantendo consistencia do estado */
    let _cacheProdOpcoes = null;
    function atualizarStatusProdutividadeUI(somenteLocal = false) {
        if (!lblStatusProdutividadeTrabalho || typeof chrome === 'undefined') return;
        const renderizarEstado = (st, cfgBase = null, nuvemMeta = null, agoraSrv = null) => {
            if (!st) return;
            const cfgPom = {
                ...(cfgBase && typeof cfgBase === 'object' ? cfgBase : {}),
                pomodoroAtivo: optPomodoroAtivo ? Boolean(optPomodoroAtivo.checked) : Boolean(cfgBase && cfgBase.pomodoroAtivo),
                pomodoroFocoMinutos: optPomodoroFocoMinutos ? (Number(optPomodoroFocoMinutos.value) || 45) : ((cfgBase && cfgBase.pomodoroFocoMinutos) || 45),
                pomodoroProporcao: optPomodoroProporcao ? (Number(optPomodoroProporcao.value) || 4.5) : ((cfgBase && cfgBase.pomodoroProporcao) || 4.5),
                pomodoroCiclos: optPomodoroCiclos ? (Number(optPomodoroCiclos.value) || 4) : ((cfgBase && cfgBase.pomodoroCiclos) || 4)
            };
            if (instanciaProdutividadeOptions && typeof instanciaProdutividadeOptions.renderizarResumoProdutividadeDom === 'function') {
                instanciaProdutividadeOptions.renderizarResumoProdutividadeDom(lblStatusProdutividadeTrabalho, st, cfgPom, Number(agoraSrv || Date.now()), {
                    containerPomodoro: lblStatusPomodoroDetalhado,
                    ocultarPomodoroQuandoInativo: true,
                    nuvemMeta
                });
                return;
            }
            const corridoMin = Math.max(0, Math.floor(Number(st.corridoMinutos) || 0)) + Math.max(0, Math.floor(Number(nuvemMeta && nuvemMeta.outrosCorridoMin) || 0));
            lblStatusProdutividadeTrabalho.textContent = corridoMin > 0
                ? `👉 Corrido ${formatarDuracaoMinutosHM(corridoMin)}`
                : '';
        };
        if (somenteLocal) {
            if (_cacheProdOpcoes && _cacheProdOpcoes.estado) {
                const delta = Math.max(0, Date.now() - _cacheProdOpcoes.recebidoEm);
                renderizarEstado(_cacheProdOpcoes.estado, _cacheProdOpcoes.config, _cacheProdOpcoes.nuvemMeta, _cacheProdOpcoes.agoraSrv + delta);
            }
            return;
        }
        if (chrome.runtime && chrome.runtime.sendMessage) {
            _comEnviarRuntime({ acao: 'OBTER_STATUS_TRABALHO' }, (resp) => {
                if (!chrome.runtime.lastError && resp && resp.ok && resp.estado) {
                    _cacheProdOpcoes = { estado: resp.estado, config: resp.config || null, nuvemMeta: resp.nuvemMeta || null, agoraSrv: Number(resp.agoraServidor || Date.now()), recebidoEm: Date.now() };
                    renderizarEstado(resp.estado, resp.config || null, resp.nuvemMeta || null, resp.agoraServidor || null);
                    return;
                }
                if (chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(['jusgovTrabalhoEstado', 'jusgovProdNuvemMeta'], (dados) => {
                        if (!chrome.runtime.lastError && dados && dados.jusgovTrabalhoEstado) {
                            _cacheProdOpcoes = { estado: dados.jusgovTrabalhoEstado, config: null, nuvemMeta: dados.jusgovProdNuvemMeta || null, agoraSrv: Date.now(), recebidoEm: Date.now() };
                            renderizarEstado(dados.jusgovTrabalhoEstado, null, dados.jusgovProdNuvemMeta || null);
                        }
                    });
                }
            });
        }
    }

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && (changes.jusgovTrabalhoEstado || changes.jusgovProdNuvemMeta || changes.jusgovConfigSyncPendente || changes.perfilAtivoId || changes.jusgovPomodoroBarraEstadoGlobal)) {
                if (changes.jusgovPomodoroBarraEstadoGlobal && optPomodoroEstiloMinipopup) {
                    const estBar = changes.jusgovPomodoroBarraEstadoGlobal.newValue;
                    if (estBar && estBar.minimizadoMicro) {
                        optPomodoroEstiloMinipopup.value = 'micro';
                    } else if (estBar && (estBar.nivelDetalhe === 0 || estBar.nivelDetalhe === 1 || estBar.nivelDetalhe === 2)) {
                        optPomodoroEstiloMinipopup.value = (estBar.nivelDetalhe === 1) ? 'normal' : ((estBar.nivelDetalhe === 2) ? 'expandido' : 'compacto');
                    }
                }
                atualizarStatusProdutividadeUI();
            }
            if (area === 'sync' && (
                changes.listaPerfis || changes.pomodoroAtivo || changes.pomodoroProporcao ||
                changes.pomodoroFocoMinutos || changes.pomodoroCiclos || changes.pomodoroModoAviso ||
                changes.pomodoroEstiloMinipopup || changes.tempoTrabalhoCorridoAtivo || changes.tempoTrabalhoAtivoAtivo
            )) {
                if (changes.pomodoroEstiloMinipopup && optPomodoroEstiloMinipopup) {
                    const estMini = String(changes.pomodoroEstiloMinipopup.newValue || 'compacto').toLowerCase();
                    if (['micro', 'compacto', 'normal', 'expandido'].includes(estMini)) {
                        optPomodoroEstiloMinipopup.value = estMini;
                    }
                }
                atualizarStatusProdutividadeUI();
            }
        });
    }
    if (typeof window !== 'undefined' && lblStatusProdutividadeTrabalho) {
        /* NAT-04 / R3-03: Pausa quando oculta e limpa o timer em pagehide */
        const idTimerProdUi = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            atualizarStatusProdutividadeUI(true);
        }, 1000);
        window.addEventListener('pagehide', () => clearInterval(idTimerProdUi), { once: true });
    }

    /* Rotina auxiliar: normalizar tempo flash ms */
    function normalizarTempoFlashMs(valorBruto) {
        const num = Number(valorBruto);
        if (num === -1 || num === 5250) return -1;
        if (!Number.isFinite(num) || num <= 0) return 0;
        const arredondado = Math.round(num / 250) * 250;
        if (arredondado >= 5250) return -1;
        return Math.max(0, Math.min(5000, arredondado));
    }

    /* Rotina auxiliar: normalizar cor hex */
    function normalizarCorHex(corBruta) {
        if (typeof corBruta === 'string' && /^#[0-9a-fA-F]{6}$/.test(corBruta.trim())) {
            return corBruta.trim().toLowerCase();
        }
        return COR_PADRAO_FLASH_BORDER;
    }

    /*
     * FUNCAO: normalizarSeparadorAcumulador
     * OBJETIVO DE RECONSTRUCAO: Garantir separador com tamanho maximo de 5 caracteres,
     * nao vazio, contendo exclusivamente simbolos ou pontuacoes (sem letras ou numeros),
     * restaurando o padrao ';' caso invalido.
     */
    function normalizarSeparadorAcumulador(valorBruto) {
        if (typeof valorBruto !== 'string') return ';';
        const aparado = valorBruto.trim();
        if (aparado.length === 0) return ';';
        if (/[0-9\p{L}]/u.test(valorBruto)) return ';';
        if (!/[!-\/:-@\[-`{-~|\u00A7\u00B0\u00BA\u00AA\p{P}\p{S}]/u.test(valorBruto)) return ';';
        return valorBruto.slice(0, 5);
    }

    function atualizarRotuloSliderFlash() {
        if (!lblValorTempoFlash || !optTempoFlashMs) return;
        const ms = normalizarTempoFlashMs(optTempoFlashMs.value);
        if (ms === -1) {
            lblValorTempoFlash.textContent = 'Até Interação';
        } else if (ms <= 0) {
            lblValorTempoFlash.textContent = '0 (Desabilitado)';
        } else if (ms < 1000) {
            lblValorTempoFlash.textContent = `${ms} ms`;
        } else {
            const segStr = (ms / 1000).toFixed(ms % 1000 === 0 ? 1 : (ms % 500 === 0 ? 1 : 2)).replace('.', ',');
            lblValorTempoFlash.textContent = `${segStr}s (${ms} ms)`;
        }
    }

    function sanitizarContadorOperacional(valorBruto) {
        const num = Number(valorBruto);
        if (!Number.isSafeInteger(num) || num < 0 || num >= LIMITE_MAXIMO_CONTADOR_OPERACIONAL) {
            return { valorSeguro: 0, sofreuResetOverflow: (Number.isFinite(num) && (num < 0 || num >= LIMITE_MAXIMO_CONTADOR_OPERACIONAL)) };
        }
        return { valorSeguro: num, sofreuResetOverflow: false };
    }

    function normalizarModoRetirarSelecao(val, flashAtivo = true) {
        const v = String(val || '').trim().toLowerCase();
        if (v === 'com_flash') return flashAtivo ? 'com_flash' : 'nenhuma';
        if (v === 'total_exceto_arrasto' || v === 'total' || v === 'interface' || v === 'nenhuma') return v;
        return flashAtivo ? 'com_flash' : 'nenhuma';
    }

    function converterNivelFiltroParaIndice(nivel) {
        if (typeof nivel === 'number') {
            if (nivel >= 1 && nivel <= 4) return nivel;
        }
        const s = String(nivel || '').toLowerCase().trim();
        if (s === '2' || s === 'intermediario' || s === 'paragrafo' || s === 'fluxo') return 2;
        if (s === '3' || s === 'avancado' || s === 'documental' || s === 'rtf') return 3;
        if (s === '4' || s === 'estendido' || s === 'extendido' || s === 'sem_filtro' || s === 'office') return 4;
        return 1;
    }

    function converterIndiceParaNivelFiltro(indice) {
        const idx = Number(indice);
        if (idx === 2) return 'intermediario';
        if (idx === 3) return 'avancado';
        if (idx === 4) return 'estendido';
        return 'basico';
    }

    function atualizarRotuloNivelFiltro() {
        if (!optNivelFiltroEstilos || !lblValorNivelFiltro) return;
        const val = Number(optNivelFiltroEstilos.value);
        if (val === 2) {
            lblValorNivelFiltro.textContent = '2 - Intermediário (Parágrafos/Tabelas)';
        } else if (val === 3) {
            lblValorNivelFiltro.textContent = '3 - Avançado (Blocos e Listas)';
        } else if (val === 4) {
            lblValorNivelFiltro.textContent = '4 - Estendido (Estrutura e Seções)';
        } else {
            lblValorNivelFiltro.textContent = '1 - Básico (Inline / Mesclagem)';
        }
    }

    function atualizarEstadoOfuscamentoNivelFiltro() {
        if (!containerNivelFiltroEstilos || !checkOpcaoRemoverFormatacoes) return;
        const somenteTextoAtivo = checkOpcaoRemoverFormatacoes.checked;
        const linhaSlider = document.getElementById('linhaControleSliderNivel');
        const blocoNiveis = document.getElementById('blocoNiveisFormatacao');
        if (somenteTextoAtivo) {
            if (linhaSlider) linhaSlider.style.opacity = '0.5';
            if (blocoNiveis) blocoNiveis.style.opacity = '0.5';
            if (optNivelFiltroEstilos) {
                optNivelFiltroEstilos.disabled = true;
                optNivelFiltroEstilos.style.cursor = 'not-allowed';
            }
        } else {
            if (linhaSlider) linhaSlider.style.opacity = '1';
            if (blocoNiveis) blocoNiveis.style.opacity = '1';
            if (optNivelFiltroEstilos) {
                optNivelFiltroEstilos.disabled = false;
                optNivelFiltroEstilos.style.cursor = 'pointer';
            }
        }
        const fonteAtiva = Boolean(optPadronizarFonteCopiaAtivo && optPadronizarFonteCopiaAtivo.checked);
        if (optPadronizarFonteCopiaAtivo) optPadronizarFonteCopiaAtivo.disabled = false;
        if (optFontePadraoCopia) optFontePadraoCopia.disabled = !fonteAtiva;
        if (optTamanhoFontePadraoCopia) optTamanhoFontePadraoCopia.disabled = !fonteAtiva;
        if (blocoPadraoFonteCopiaCampos) blocoPadraoFonteCopiaCampos.style.opacity = fonteAtiva ? '1' : '0.5';
    }

    function atualizarVisibilidadeSubOpcoesReutilizar() {
        const ativoMestre = optReutilizarAbasAbertas ? optReutilizarAbasAbertas.checked : true;
        if (optReutilizarFocoPrimeiroPlano) optReutilizarFocoPrimeiroPlano.disabled = !ativoMestre;

        const ativoFoco = ativoMestre && (optReutilizarFocoPrimeiroPlano ? optReutilizarFocoPrimeiroPlano.checked : true);

        if (optReutilizarAcaoManter) optReutilizarAcaoManter.disabled = !ativoFoco;
        if (optReutilizarAcaoRecarregar) optReutilizarAcaoRecarregar.disabled = !ativoFoco;
        if (optReutilizarAcaoRecarregarSeModificada) optReutilizarAcaoRecarregarSeModificada.disabled = !ativoFoco;
        if (optReutilizarAcaoRecarregarSeNaoModificada) optReutilizarAcaoRecarregarSeNaoModificada.disabled = !ativoFoco;
        if (optMonitorarUrlOriginal) optMonitorarUrlOriginal.disabled = !ativoFoco;
        if (optMonitorarUrlAtual) optMonitorarUrlAtual.disabled = !ativoFoco;

        const recargaCondicionalAtiva = Boolean(
            (optReutilizarAcaoRecarregarSeModificada && optReutilizarAcaoRecarregarSeModificada.checked) ||
            (optReutilizarAcaoRecarregarSeNaoModificada && optReutilizarAcaoRecarregarSeNaoModificada.checked)
        );

        if (optProtegerGuiasModificadas) {
            optProtegerGuiasModificadas.disabled = !ativoFoco || recargaCondicionalAtiva;
            const labelProteger = optProtegerGuiasModificadas.closest('label');
            if (labelProteger) {
                labelProteger.style.opacity = recargaCondicionalAtiva ? '0.5' : '1';
                labelProteger.title = recargaCondicionalAtiva
                    ? 'Desabilitado automaticamente enquanto uma ação de recarregamento condicional (por estado de modificação) estiver selecionada'
                    : 'Protege o trabalho do operador: se a página existente tiver formulários em edição, minutas sendo digitadas ou navegação interna SPA, não a reutiliza para evitar descarte ou perda de dados';
            }
        }
        if (btnFecharDuplicadasAgora) btnFecharDuplicadasAgora.disabled = false;

        if (containerSubOpcoesReutilizarAbas) {
            containerSubOpcoesReutilizarAbas.style.opacity = ativoMestre ? '1' : '0.45';
            containerSubOpcoesReutilizarAbas.style.pointerEvents = ativoMestre ? 'auto' : 'none';
        }

        if (containerSubCriteriosAcoesReutilizar) {
            containerSubCriteriosAcoesReutilizar.style.opacity = ativoFoco ? '1' : '0.45';
            containerSubCriteriosAcoesReutilizar.style.pointerEvents = ativoFoco ? 'auto' : 'none';
        }
    }

    function atualizarVisibilidadeSubOpcoesJanelaUnica() {
        const ativo = optBloquearNovasJanelas ? optBloquearNovasJanelas.checked : true;
        if (optPreservarJanelasAutenticacao) optPreservarJanelasAutenticacao.disabled = !ativo;
        if (containerSubOpcaoJanelaUnica) {
            containerSubOpcaoJanelaUnica.style.opacity = ativo ? '1' : '0.45';
            containerSubOpcaoJanelaUnica.style.pointerEvents = ativo ? 'auto' : 'none';
        }
    }

    function atualizarVisibilidadeSubOpcoesF1Gemini() {
        const ativo = optAtalhoF1GeminiAtivo ? optAtalhoF1GeminiAtivo.checked : true;
        if (optPromptF1Gemini) optPromptF1Gemini.disabled = !ativo;
        if (btnRestaurarPromptF1Padrao) btnRestaurarPromptF1Padrao.disabled = !ativo;
        if (containerSubOpcaoF1Gemini) {
            containerSubOpcaoF1Gemini.style.opacity = ativo ? '1' : '0.45';
            containerSubOpcaoF1Gemini.style.pointerEvents = ativo ? 'auto' : 'none';
        }
    }

    function atualizarVisibilidadeSubOpcoesValidacao() {
        const msConferencia = obterTempoConferenciaMsDoSlider();
        const ativo = msConferencia !== 0;
        if (optValidacaoMatematicaAtiva) optValidacaoMatematicaAtiva.checked = ativo;
        if (optModoExibicaoValidacao) optModoExibicaoValidacao.disabled = !ativo;
        if (containerModoExibicaoValidacao) {
            containerModoExibicaoValidacao.style.opacity = ativo ? '1' : '0.45';
            containerModoExibicaoValidacao.style.pointerEvents = ativo ? 'auto' : 'none';
        }
        if (optPosicaoAvisosValidacao) optPosicaoAvisosValidacao.disabled = !ativo;
        if (containerPosicaoAvisosValidacao) {
            containerPosicaoAvisosValidacao.style.opacity = ativo ? '1' : '0.45';
            containerPosicaoAvisosValidacao.style.pointerEvents = ativo ? 'auto' : 'none';
        }
    }

    function atualizarVisibilidadeSubOpcoesOrdenacaoGuias() {
        const crit = optCriterioOrdenacaoGuias ? optCriterioOrdenacaoGuias.value : 'hierarquia_arvore';
        const ativo = crit !== 'nenhum';
        const sentidoAtivo = ativo && crit !== 'hierarquia_arvore';
        if (optSentidoOrdenacaoGuiasSwitch) optSentidoOrdenacaoGuiasSwitch.disabled = !sentidoAtivo;
        if (optSentidoOrdenacaoGuias) optSentidoOrdenacaoGuias.disabled = !sentidoAtivo;
        if (containerSentidoOrdenacaoGuias) {
            containerSentidoOrdenacaoGuias.style.opacity = sentidoAtivo ? '1' : '0.45';
            containerSentidoOrdenacaoGuias.style.pointerEvents = sentidoAtivo ? 'auto' : 'none';
        }
        if (containerFecharHierarquiaCascata) {
            containerFecharHierarquiaCascata.style.display = (crit === 'hierarquia_arvore') ? 'inline-flex' : 'none';
        }
        const permiteAgrupar = (crit === 'hierarquia_arvore' || ['dominio_criacao', 'url', 'dominio_titulo', 'dominio_acesso', 'dominio_ativacao'].includes(crit));
        if (optAgruparGuiasAutomatico) optAgruparGuiasAutomatico.disabled = !permiteAgrupar;
        if (containerAgruparGuiasAutomatico) {
            containerAgruparGuiasAutomatico.style.display = permiteAgrupar ? 'inline-flex' : 'none';
        }
        if (containerSubControlesOrdenacao) {
            containerSubControlesOrdenacao.style.opacity = ativo ? '1' : '0.45';
            containerSubControlesOrdenacao.style.pointerEvents = ativo ? 'auto' : 'none';
        }
    }

    let ultimoFlashAtivoEstado = null;

    function sincronizarOpcaoRetirarComFlash(porInteracaoFlash = false) {
        const ms = optTempoFlashMs ? Number(optTempoFlashMs.value) : 5250;
        const flashAtivo = ms > 0;
        if (!optModoRetirarSelecao) {
            ultimoFlashAtivoEstado = flashAtivo;
            return;
        }
        const optComFlash = optModoRetirarSelecao.querySelector('option[value="com_flash"]');
        if (optComFlash) {
            optComFlash.hidden = !flashAtivo;
            optComFlash.disabled = !flashAtivo;
        }
        if (!flashAtivo) {
            if (optModoRetirarSelecao.value === 'com_flash' || (porInteracaoFlash && ultimoFlashAtivoEstado === true)) {
                optModoRetirarSelecao.value = 'nenhuma';
            }
        } else if (porInteracaoFlash && ultimoFlashAtivoEstado === false && optModoRetirarSelecao.value === 'nenhuma') {
            optModoRetirarSelecao.value = 'com_flash';
        }
        ultimoFlashAtivoEstado = flashAtivo;
    }

    function atualizarVisibilidadeSubOpcoesFlash(porInteracaoFlash = false) {
        const ms = optTempoFlashMs ? Number(optTempoFlashMs.value) : 5250;
        const ativo = ms > 0;
        if (optCorFlashBorder) optCorFlashBorder.disabled = !ativo;
        if (optTipoContornoFlashBorder) optTipoContornoFlashBorder.disabled = !ativo;
        if (btnContornoFlashVisual) btnContornoFlashVisual.disabled = !ativo;
        sincronizarOpcaoRetirarComFlash(porInteracaoFlash);
    }

    function atualizarTodasVisibilidadesCascata() {
        atualizarEstadoOfuscamentoNivelFiltro();
        atualizarVisibilidadeSubOpcoesJanelaUnica();
        atualizarVisibilidadeSubOpcoesF1Gemini();
        atualizarVisibilidadeSubOpcoesReutilizar();
        atualizarVisibilidadeSubOpcoesValidacao();
        atualizarVisibilidadeSubOpcoesOrdenacaoGuias();
        atualizarVisibilidadeSubOpcoesFlash();
        atualizarVisibilidadeSubOpcoesMarcadorColado();
    }

    /*
     * FUNCAO: carregarConfiguracoesDoStorage
     * OBJETIVO DE RECONSTRUCAO: Ler os dados atuais de chrome.storage.sync e
     * popular todos os controles basicos e avancados da interface.
     */
    function carregarConfiguracoesDoStorage() {
        /* Passo 3.1: Consultar chaves no storage sincronizado */
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) {
            if (configuradorPerfis) {
                const estrutura = configuradorPerfis.garantirEstruturaPerfis({});
                atualizarBarraPerfisUI(estrutura.listaPerfis, estrutura.perfilAtivoId);
            }
            cacheUrlsTurboPermitidas = [...obterPadroesFabricaTurbo()];
            cacheUrlsTurboExcecoes = [...obterPadroesFabricaExcecoes()];
            sincronizarListaUrlsComModo('global', false);
            renderizarListaRegrasMapeamento(PADROES_FABRICA_REGRAS_MAPEAMENTO);
            atualizarRotuloSliderConferencia();
            atualizarRotuloSliderFlash();
            atualizarRotuloNivelFiltro();
            atualizarTodasVisibilidadesCascata();
            return;
        }

        chrome.storage.sync.get(null, async (cfg) => {
            const dados = { ...(cfg || {}) };
            let pendLocalObj = null;
            let temPendLocal = false;
            try {
                if (chrome.storage.local) {
                    const loc = await chrome.storage.local.get(['jusgovConfigSyncPendente', 'perfilAtivoId']);
                    if (loc && typeof loc.perfilAtivoId === 'string' && loc.perfilAtivoId.trim()) {
                        dados.perfilAtivoId = loc.perfilAtivoId.trim();
                    }
                    if (loc && loc.jusgovConfigSyncPendente && typeof loc.jusgovConfigSyncPendente === 'object' && Object.keys(loc.jusgovConfigSyncPendente).length > 0) {
                        pendLocalObj = loc.jusgovConfigSyncPendente;
                        temPendLocal = true;
                    }
                }
            } catch (_) { }
            if (configuradorPerfis) {
                const cat = await configuradorPerfis.carregarCatalogoPerfis(typeof chrome !== 'undefined' ? chrome : null).catch(() => null);
                if (cat) cacheCatalogoPerfis = cat;
                const estrutura = configuradorPerfis.garantirEstruturaPerfis(dados, cat);
                /* Se outro PC sincronizou chaves top-level de outro perfil, resolve UI pelo perfil local selecionado */
                if (dados.jusgovSyncPerfilBaseTopLevel && dados.jusgovSyncPerfilBaseTopLevel !== estrutura.perfilAtivoId) {
                    const chaveCfg = configuradorPerfis.chaveConfigPerfil(estrutura.perfilAtivoId);
                    const rawPerfil = (dados[chaveCfg] && typeof dados[chaveCfg] === 'object') ? dados[chaveCfg] : {};
                    Object.assign(dados, configuradorPerfis.resolverConfigEfetivaPerfil(estrutura.perfilAtivoId, rawPerfil, cat));
                }
                if (pendLocalObj) {
                    Object.assign(dados, pendLocalObj);
                }
                atualizarBarraPerfisUI(estrutura.listaPerfis, estrutura.perfilAtivoId);
                if (chrome.storage.local && (!dados.perfilAtivoId || dados.perfilAtivoId !== estrutura.perfilAtivoId)) {
                    chrome.storage.local.set({ perfilAtivoId: estrutura.perfilAtivoId }).catch(() => { });
                }
                if (estrutura.alteracoes && Object.keys(estrutura.alteracoes).length > 0 && !temPendLocal) {
                    chrome.storage.sync.set(estrutura.alteracoes).catch(() => { });
                }
            } else if (pendLocalObj) {
                Object.assign(dados, pendLocalObj);
            }
            const modoAtual = dados.modoTurbo || 'global';
            if (selectModoTurbo) selectModoTurbo.value = modoAtual;
            atualizarIconeModoOptions(modoAtual);
            if (dados.nivelFiltroFormatacao !== undefined && optNivelFiltroEstilos) {
                const idx = converterNivelFiltroParaIndice(dados.nivelFiltroFormatacao);
                optNivelFiltroEstilos.value = String(idx);
            }
            if (checkOpcaoRemoverFormatacoes) {
                checkOpcaoRemoverFormatacoes.checked = (dados.manterFormatacaoBasica !== true);
            }
            if (optPadronizarFonteCopiaAtivo) {
                optPadronizarFonteCopiaAtivo.checked = (dados.padronizarFonteCopiaAtivo === true);
            }
            if (optFontePadraoCopia) {
                optFontePadraoCopia.value = (typeof dados.fontePadraoCopia === 'string' && dados.fontePadraoCopia.trim()) ? dados.fontePadraoCopia.trim() : 'Arial';
            }
            if (optTamanhoFontePadraoCopia) {
                optTamanhoFontePadraoCopia.value = (dados.tamanhoFontePadraoCopia !== undefined && String(dados.tamanhoFontePadraoCopia).trim()) ? String(dados.tamanhoFontePadraoCopia).trim() : '12';
            }
            atualizarRotuloNivelFiltro();
            atualizarEstadoOfuscamentoNivelFiltro();
            if (checkOpcaoAmpuletas) checkOpcaoAmpuletas.checked = (dados.ativoAmpuletas !== false);
            if (optAutomatePjeAtivo) optAutomatePjeAtivo.checked = Boolean(dados.automatePjeAtivo);
            if (selectModoPlaceholdersMinutasHtml) {
                if (typeof dados.modoPlaceholdersMinutasHtml === 'string' && ['desabilitado', 'placeholders', 'ctrl_avancado', 'avancado'].includes(dados.modoPlaceholdersMinutasHtml)) {
                    selectModoPlaceholdersMinutasHtml.value = dados.modoPlaceholdersMinutasHtml;
                } else if (dados.placeholdersMinutasHtmlAtivo === false || dados.selecaoEditavelAtiva === false) {
                    selectModoPlaceholdersMinutasHtml.value = 'desabilitado';
                } else {
                    selectModoPlaceholdersMinutasHtml.value = 'placeholders';
                }
            }
            if (optAlternarAbasRecentesCtrlTab) optAlternarAbasRecentesCtrlTab.checked = (dados.alternarAbasRecentesCtrlTabAtiva !== false);
            if (optCapturaBotoesMouse4e5) optCapturaBotoesMouse4e5.checked = (dados.capturaBotoesMouse4e5Ativa !== false);
            if (optColarBotaoMeio) optColarBotaoMeio.checked = (dados.colarBotaoMeioAtivo !== false);
            obterEstadoPermissaoClipboard().then((perm) => {
                atualizarVisualAtencaoSwitches(perm);
            });
            if (optNavegacaoTecladoCampos) optNavegacaoTecladoCampos.checked = (dados.navegacaoTecladoCamposAtiva !== false);
            if (optCaixaEntradaRapida) optCaixaEntradaRapida.checked = (dados.caixaEntradaRapidaAtiva !== false);
            if (optBloquearNovasJanelas) optBloquearNovasJanelas.checked = (dados.bloquearNovasJanelas !== false);
            if (optPreservarJanelasAutenticacao) optPreservarJanelasAutenticacao.checked = (dados.preservarJanelasAutenticacao !== false);
            if (optAbaEmPrimeiroPlano) {
                optAbaEmPrimeiroPlano.checked = (
                    dados.abaEmPrimeiroPlano !== undefined
                        ? Boolean(dados.abaEmPrimeiroPlano)
                        : (dados.abaEmSegundoPlano !== undefined ? (dados.abaEmSegundoPlano === false) : true)
                );
            }
            if (optReutilizarAbasAbertas) optReutilizarAbasAbertas.checked = (dados.reutilizarAbasAbertas !== false);
            if (optReutilizarFocoPrimeiroPlano) optReutilizarFocoPrimeiroPlano.checked = (dados.reutilizarAbasFocoPrimeiroPlano !== false);
            if (optMonitorarUrlOriginal) optMonitorarUrlOriginal.checked = Boolean(dados.monitorarUrlOriginalAbertura);
            if (optMonitorarUrlAtual) optMonitorarUrlAtual.checked = (dados.monitorarUrlAtualPagina !== false);
            if (optProtegerGuiasModificadas) optProtegerGuiasModificadas.checked = (dados.protegerGuiasModificadas !== false);
            const acaoCarregada = dados.reutilizarAbasAcaoConteudo || 'manter';
            if (optReutilizarAcaoRecarregar && acaoCarregada === 'recarregar') {
                optReutilizarAcaoRecarregar.checked = true;
            } else if (optReutilizarAcaoRecarregarSeModificada && acaoCarregada === 'recarregar_se_modificada') {
                optReutilizarAcaoRecarregarSeModificada.checked = true;
            } else if (optReutilizarAcaoRecarregarSeNaoModificada && acaoCarregada === 'recarregar_se_nao_modificada') {
                optReutilizarAcaoRecarregarSeNaoModificada.checked = true;
            } else if (optReutilizarAcaoManter) {
                optReutilizarAcaoManter.checked = true;
            }
            atualizarVisibilidadeSubOpcoesReutilizar();
            if (optCriterioOrdenacaoGuias) {
                const critSalvo = dados.criterioOrdenacaoGuias || 'hierarquia_arvore';
                optCriterioOrdenacaoGuias.value = (critSalvo === 'dominio') ? 'dominio_criacao' : critSalvo;
            }
            if (optAgruparGuiasAutomatico) {
                optAgruparGuiasAutomatico.checked = Boolean(dados.agruparGuiasAutomatico);
            }
            const sentidoEfetivo = dados.sentidoOrdenacaoGuias || 'esq_dir';
            if (optSentidoOrdenacaoGuias) optSentidoOrdenacaoGuias.value = sentidoEfetivo;
            if (optSentidoOrdenacaoGuiasSwitch) optSentidoOrdenacaoGuiasSwitch.checked = (sentidoEfetivo === 'esq_dir');
            aplicarRotuloSentidoOrdenacao(sentidoEfetivo === 'esq_dir');
            if (optFecharHierarquiaEmCascata) optFecharHierarquiaEmCascata.checked = Boolean(dados.fecharHierarquiaEmCascata);
            /* REV-04: Carrega preferencia real do usuario para Descarte de Guias Inativas */
            if (optDescarteGuiasInativas) optDescarteGuiasInativas.checked = Boolean(dados.descarteGuiasInativasAtivo);
            if (optTempoInatividadeDescarteMinutos) {
                optTempoInatividadeDescarteMinutos.value = String(dados.tempoInatividadeDescarteMinutos || '20');
            }
            atualizarEstadoVisualSubopcoesMouse();
            atualizarEstadoVisualOpcoesDescarte();
            if (optTempoConferenciaDocumentos) {
                const tempoConfSalvo = dados.tempoConferenciaDocumentosMs !== undefined
                    ? Number(dados.tempoConferenciaDocumentosMs)
                    : (dados.validacaoMatematicaAtiva === false ? 0 : -1);
                optTempoConferenciaDocumentos.value = String(converterMsParaIndiceSliderConferencia(tempoConfSalvo));
                atualizarRotuloSliderConferencia();
            }
            if (optValidacaoMatematicaAtiva) {
                optValidacaoMatematicaAtiva.checked = (obterTempoConferenciaMsDoSlider() !== 0);
            }
            if (optModoExibicaoValidacao) {
                optModoExibicaoValidacao.value = (dados.modoExibicaoValidacao === 'apenas_erros') ? 'apenas_erros' : 'sempre';
            }
            if (optPosicaoAvisosValidacao) {
                optPosicaoAvisosValidacao.value = (dados.posicaoAvisosValidacao === 'acima') ? 'acima' : 'abaixo';
            }
            atualizarVisibilidadeSubOpcoesValidacao();
            if (optConverterCabecalhoPje) optConverterCabecalhoPje.checked = (dados.converterCabecalhoPjeAtiva !== false && dados.converterCabecalhoPjeAtivo !== false);
            if (optAtalhoF1GeminiAtivo) optAtalhoF1GeminiAtivo.checked = (dados.atalhoF1GeminiAtivo !== false);
            if (optPromptF1Gemini) {
                optPromptF1Gemini.value = (typeof dados.promptF1Gemini === 'string' && dados.promptF1Gemini.trim().length > 0)
                    ? dados.promptF1Gemini
                    : obterPromptF1GeminiPadrao();
                ajustarELimitarLinhasPromptIA();
            }

            if (optTempoFlashMs) {
                const msFlashSalvo = dados.tempoFlashBorderMs !== undefined
                    ? normalizarTempoFlashMs(dados.tempoFlashBorderMs)
                    : (typeof dados.flashBorderAtivo === 'boolean' ? (dados.flashBorderAtivo ? -1 : 0) : -1);
                optTempoFlashMs.value = msFlashSalvo === -1 ? '5250' : String(msFlashSalvo);
                atualizarRotuloSliderFlash();
            }
            if (optCorFlashBorder) {
                optCorFlashBorder.value = normalizarCorHex(dados.corFlashBorder);
            }
            if (optTipoContornoFlashBorder) {
                optTipoContornoFlashBorder.value = normalizarTipoContornoMarcadorColado(dados.tipoContornoFlashBorder);
            }
            if (optMarcadorConteudoColadoAtivo) {
                optMarcadorConteudoColadoAtivo.checked = (dados.marcadorConteudoColadoAtivo !== false);
            }
            if (optPresetMarcadorColado) {
                optPresetMarcadorColado.value = normalizarPresetMarcadorColado(dados.presetMarcadorColado);
            }
            if (optTipoContornoMarcadorColado) {
                optTipoContornoMarcadorColado.value = normalizarTipoContornoMarcadorColado(dados.tipoContornoMarcadorColado);
            }
            const presetAtivo = obterPresetsMarcadorConteudoColado()[optPresetMarcadorColado ? optPresetMarcadorColado.value : 'verde_forense'] || obterPresetsMarcadorConteudoColado().verde_forense;
            if (optCorContornoMarcadorColado) {
                optCorContornoMarcadorColado.value = normalizarCorHex(dados.corContornoMarcadorColado || presetAtivo.corContorno);
            }
            if (optCorFundoMarcadorColado) {
                optCorFundoMarcadorColado.value = normalizarCorHexFundoMarcador(dados.corFundoMarcadorColado || presetAtivo.corFundo);
            }
            if (optEstiloBadgeMarcadorColado) {
                optEstiloBadgeMarcadorColado.value = normalizarEstiloBadgeMarcadorColado(dados.estiloBadgeMarcadorColado);
            }
            atualizarPreviewsVisuaisMarcadorEFlash();
            const flashAtivoCarregado = optTempoFlashMs ? (Number(optTempoFlashMs.value) > 0) : true;
            if (optModoRetirarSelecao) {
                optModoRetirarSelecao.value = normalizarModoRetirarSelecao(dados.modoRetirarSelecao, flashAtivoCarregado);
            }
            sincronizarOpcaoRetirarComFlash(false);
            if (optMinimoCaracteresInterface) {
                const minVal = parseInt(dados.minimoCaracteresInterface !== undefined ? dados.minimoCaracteresInterface : 0, 10);
                optMinimoCaracteresInterface.value = [0, 1, 2, 3, 4, 5, 10].includes(minVal) ? String(minVal) : '0';
            }

            if (optAcumuladorSeparador) {
                optAcumuladorSeparador.value = normalizarSeparadorAcumulador(dados.separadorAcumulador);
            }
            if (optAutoLimpezaCacheCookiesAtiva) {
                optAutoLimpezaCacheCookiesAtiva.checked = dados.autoLimpezaCacheCookiesAtiva !== false;
            }
            if (optAutoLimpezaIdade) {
                optAutoLimpezaIdade.value = ['12h', '1d', '3d', '7d', '15d', '30d'].includes(dados.autoLimpezaIdade) ? dados.autoLimpezaIdade : '7d';
            }
            if (optTempoTrabalhoCorridoAtivo) {
                optTempoTrabalhoCorridoAtivo.checked = Boolean(dados.tempoTrabalhoCorridoAtivo);
            }
            if (optTempoTrabalhoCorridoHoras) {
                const hc = Number(dados.tempoTrabalhoCorridoHoras);
                optTempoTrabalhoCorridoHoras.value = (hc >= 1 && hc <= 12) ? String(hc) : '7';
            }
            if (optTempoTrabalhoAtivoAtivo) {
                optTempoTrabalhoAtivoAtivo.checked = Boolean(dados.tempoTrabalhoAtivoAtivo);
            }
            if (optTempoTrabalhoAtivoHoras) {
                const ha = Number(dados.tempoTrabalhoAtivoHoras);
                optTempoTrabalhoAtivoHoras.value = (ha >= 1 && ha <= 12) ? String(ha) : '6';
            }
            if (optPomodoroAtivo) {
                optPomodoroAtivo.checked = Boolean(dados.pomodoroAtivo);
            }
            if (optPomodoroProporcao) {
                const prop = Number(dados.pomodoroProporcao);
                optPomodoroProporcao.value = [5, 4.5, 4, 3.5, 3].includes(prop) ? String(prop) : '4.5';
            }
            if (optPomodoroFocoMinutos) {
                const foco = Number(dados.pomodoroFocoMinutos);
                optPomodoroFocoMinutos.value = (foco >= 25 && foco <= 90 && foco % 5 === 0) ? String(foco) : '45';
            }
            if (optPomodoroCiclos) {
                const cic = Number(dados.pomodoroCiclos);
                optPomodoroCiclos.value = (Number.isInteger(cic) && cic >= 2 && cic <= 10) ? String(cic) : '4';
            }
            if (optPomodoroEstiloMinipopup) {
                const estMini = String(dados.pomodoroEstiloMinipopup || 'compacto').toLowerCase();
                optPomodoroEstiloMinipopup.value = ['micro', 'compacto', 'normal', 'expandido'].includes(estMini) ? estMini : 'compacto';
            }
            if (optPomodoroEstiloMinipopup && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(['jusgovPomodoroBarraEstadoGlobal'], (resLoc) => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    const estBar = resLoc && resLoc.jusgovPomodoroBarraEstadoGlobal;
                    if (optPomodoroEstiloMinipopup && estBar) {
                        if (estBar.minimizadoMicro) {
                            optPomodoroEstiloMinipopup.value = 'micro';
                        } else if (estBar.nivelDetalhe === 0 || estBar.nivelDetalhe === 1 || estBar.nivelDetalhe === 2) {
                            optPomodoroEstiloMinipopup.value = (estBar.nivelDetalhe === 1) ? 'normal' : ((estBar.nivelDetalhe === 2) ? 'expandido' : 'compacto');
                        }
                    }
                });
            }
            if (optPomodoroBeepConclusaoAtivo) {
                optPomodoroBeepConclusaoAtivo.checked = (dados.pomodoroBeepConclusaoAtivo === false);
            }
            atualizarCalculoPomodoroUI();
            atualizarStatusProdutividadeUI();

            const urlsFiltradas = Array.isArray(dados.urlsTurbo)
                ? dados.urlsTurbo.filter(u => u && u !== '<all_urls>')
                : [];
            cacheUrlsTurboPermitidas = urlsFiltradas.length > 0
                ? [...urlsFiltradas]
                : [...obterPadroesFabricaTurbo()];
            cacheUrlsTurboExcecoes = Array.isArray(dados.urlsTurboExcecoes)
                ? dados.urlsTurboExcecoes.filter(u => typeof u === 'string' && u.trim() !== '')
                : [...obterPadroesFabricaExcecoes()];

            sincronizarListaUrlsComModo(modoAtual, false);
            const regrasCarregadas = Array.isArray(dados.regrasMapeamentoElementos)
                ? dados.regrasMapeamentoElementos
                : [];
            renderizarListaRegrasMapeamento(regrasCarregadas);
            atualizarTodasVisibilidadesCascata();
        });

        /* Carregar contadores operacionais estritamente do chrome.storage.local (sem sincronizar na nuvem) */
        if (chrome.storage.local) {
            chrome.storage.local.get(['totalCopias', 'totalAlertas', 'dataInicioContadores'], (dadosLoc) => {
                const loc = dadosLoc || {};
                const statusCopias = sanitizarContadorOperacional(loc.totalCopias);
                const statusAlertas = sanitizarContadorOperacional(loc.totalAlertas);
                if (lblTotalCopias) lblTotalCopias.textContent = String(statusCopias.valorSeguro);
                if (lblTotalAlertas) lblTotalAlertas.textContent = String(statusAlertas.valorSeguro);

                let dataInicio = loc.dataInicioContadores;
                if (!dataInicio || typeof dataInicio !== 'string') {
                    const agora = new Date();
                    const pad = (n) => String(n).padStart(2, '0');
                    dataInicio = `${pad(agora.getDate())}/${pad(agora.getMonth() + 1)}/${agora.getFullYear()} ${pad(agora.getHours())}:${pad(agora.getMinutes())}:${pad(agora.getSeconds())}`;
                    const pIniCont = chrome.storage.local.set({ dataInicioContadores: dataInicio });
                    if (pIniCont && typeof pIniCont.catch === 'function') pIniCont.catch(() => { });
                }
                if (lblDataInicioContadores) lblDataInicioContadores.textContent = dataInicio;

                if (statusCopias.sofreuResetOverflow || statusAlertas.sofreuResetOverflow) {
                    const pResOv = chrome.storage.local.set({
                        totalCopias: statusCopias.valorSeguro,
                        totalAlertas: statusAlertas.valorSeguro
                    });
                    if (pResOv && typeof pResOv.catch === 'function') pResOv.catch(() => { });
                }
            });
            /* Higienizacao preventiva: remover contadores legados do sync para nao poluir a nuvem */
            if (chrome.storage.sync) {
                chrome.storage.sync.remove(['totalCopias', 'totalAlertas', 'dataInicioContadores']).catch(() => { });
            }
        }
    }

    /*
     * FUNCAO: extrairLinhasLimpas
     * OBJETIVO DE RECONSTRUCAO: Converter o conteudo de um <textarea> em um
     * array de strings sem linhas em branco, sem duplicatas e sem '<all_urls>'.
     */
    function extrairLinhasLimpas(textoBruto) {
        /* Passo 3.2: Dividir por quebra de linha, aparar espacos e filtrar vazios e '<all_urls>' */
        return Array.from(new Set(
            String(textoBruto || '')
                .split(/\r?\n/)
                .map(l => l.trim())
                .filter(l => l.length > 0 && l !== '<all_urls>')
        ));
    }

    let timerDebounceSalvarConfig = null;

    /*
     * FUNCAO: salvarConfiguracoesDebounced (Secao 6.67)
     * OBJETIVO DE RECONSTRUCAO: Aplicar debounce de 250ms na gravacao de sliders
     * e seletores continuos (eventos 'input') para blindar contra o estouro da
     * cota MAX_WRITE_OPERATIONS_PER_MINUTE (120 escritas/min) do chrome.storage.sync.
     */
    function cancelarDebounceSalvarConfig() {
        if (timerDebounceSalvarConfig) {
            clearTimeout(timerDebounceSalvarConfig);
            timerDebounceSalvarConfig = null;
        }
    }

    function salvarConfiguracoesDebounced(delayMs = 250) {
        cancelarDebounceSalvarConfig();
        timerDebounceSalvarConfig = setTimeout(() => {
            timerDebounceSalvarConfig = null;
            salvarConfiguracoes();
        }, delayMs);
    }

    /*
     * FUNCAO: salvarConfiguracoes
     * OBJETIVO DE RECONSTRUCAO: Gravar todas as opcoes basicas, avancadas e listas
     * de URLs no chrome.storage.sync para sincronizacao na nuvem da Conta Google
     * em todos os navegadores e propagacao imediata pelo Service Worker.
     */
    function coletarPayloadConfiguracoesUI() {
        /* Passo 4.1: Coletar valores atuais da UI em formato canônico */
        const linhasTextareaAtual = extrairLinhasLimpas(textoUrlsTurbo ? textoUrlsTurbo.value : '');
        if (modoListaAtualTextarea === 'global') {
            cacheUrlsTurboExcecoes = linhasTextareaAtual;
        } else {
            cacheUrlsTurboPermitidas = linhasTextareaAtual.length > 0 ? linhasTextareaAtual : [...obterPadroesFabricaTurbo()];
        }
        const novasUrlsTurbo = cacheUrlsTurboPermitidas.length > 0 ? [...cacheUrlsTurboPermitidas] : [...obterPadroesFabricaTurbo()];
        const novasUrlsExcecoes = [...cacheUrlsTurboExcecoes];
        const manterBasica = checkOpcaoRemoverFormatacoes ? !checkOpcaoRemoverFormatacoes.checked : false;
        const sepValor = optAcumuladorSeparador
            ? normalizarSeparadorAcumulador(optAcumuladorSeparador.value)
            : ';';
        if (optAcumuladorSeparador && optAcumuladorSeparador.value !== sepValor) {
            optAcumuladorSeparador.value = sepValor;
        }
        const tempoConferenciaMs = obterTempoConferenciaMsDoSlider();
        const validacaoAtivaEfetiva = tempoConferenciaMs !== 0;
        if (optValidacaoMatematicaAtiva) optValidacaoMatematicaAtiva.checked = validacaoAtivaEfetiva;
        const tempoFlashMs = optTempoFlashMs ? normalizarTempoFlashMs(optTempoFlashMs.value) : 0;
        const corFlash = optCorFlashBorder ? normalizarCorHex(optCorFlashBorder.value) : COR_PADRAO_FLASH_BORDER;
        const tipoContornoFlash = optTipoContornoFlashBorder ? normalizarTipoContornoMarcadorColado(optTipoContornoFlashBorder.value) : 'solido';
        const marcadorColadoAtivo = optMarcadorConteudoColadoAtivo ? optMarcadorConteudoColadoAtivo.checked : true;
        const presetMarcador = optPresetMarcadorColado ? normalizarPresetMarcadorColado(optPresetMarcadorColado.value) : 'verde_forense';
        const tipoContornoMarcador = optTipoContornoMarcadorColado ? normalizarTipoContornoMarcadorColado(optTipoContornoMarcadorColado.value) : 'solido';
        const corContornoMarcador = optCorContornoMarcadorColado ? normalizarCorHex(optCorContornoMarcadorColado.value) : COR_PADRAO_FLASH_BORDER;
        const corFundoMarcador = optCorFundoMarcadorColado ? normalizarCorHexFundoMarcador(optCorFundoMarcadorColado.value) : COR_PADRAO_FUNDO_MARCADOR;
        const estiloBadgeMarcador = optEstiloBadgeMarcadorColado ? normalizarEstiloBadgeMarcadorColado(optEstiloBadgeMarcadorColado.value) : 'sobrescrito';

        atualizarRotuloSliderConferencia();
        atualizarRotuloSliderFlash();

        return {
            modoTurbo: selectModoTurbo ? selectModoTurbo.value : 'global',
            manterFormatacaoBasica: manterBasica,
            nivelFiltroFormatacao: optNivelFiltroEstilos ? converterIndiceParaNivelFiltro(optNivelFiltroEstilos.value) : 'basico',
            padronizarFonteCopiaAtivo: optPadronizarFonteCopiaAtivo ? Boolean(optPadronizarFonteCopiaAtivo.checked) : false,
            fontePadraoCopia: (optFontePadraoCopia && (optFontePadraoCopia.value.trim() || (optFontePadraoCopia.dataset && optFontePadraoCopia.dataset.valorAnterior)))
                ? (optFontePadraoCopia.value.trim() || optFontePadraoCopia.dataset.valorAnterior)
                : 'Arial',
            tamanhoFontePadraoCopia: (optTamanhoFontePadraoCopia && (optTamanhoFontePadraoCopia.value.trim() || (optTamanhoFontePadraoCopia.dataset && optTamanhoFontePadraoCopia.dataset.valorAnterior)))
                ? (optTamanhoFontePadraoCopia.value.trim() || optTamanhoFontePadraoCopia.dataset.valorAnterior)
                : '12',
            ativoAmpuletas: checkOpcaoAmpuletas ? checkOpcaoAmpuletas.checked : true,
            automatePjeAtivo: optAutomatePjeAtivo ? optAutomatePjeAtivo.checked : false,
            selecaoEditavelAtiva: selectModoPlaceholdersMinutasHtml ? (selectModoPlaceholdersMinutasHtml.value !== 'desabilitado') : true,
            modoPlaceholdersMinutasHtml: selectModoPlaceholdersMinutasHtml ? selectModoPlaceholdersMinutasHtml.value : 'placeholders',
            placeholdersMinutasHtmlAtivo: selectModoPlaceholdersMinutasHtml ? (selectModoPlaceholdersMinutasHtml.value !== 'desabilitado') : true,
            colagemBotaoDireitoAtiva: false,
            alternarAbasRecentesCtrlTabAtiva: optAlternarAbasRecentesCtrlTab ? optAlternarAbasRecentesCtrlTab.checked : true,
            capturaBotoesMouse4e5Ativa: optCapturaBotoesMouse4e5 ? optCapturaBotoesMouse4e5.checked : true,
            colarBotaoMeioAtivo: optColarBotaoMeio ? optColarBotaoMeio.checked : true,
            navegacaoTecladoCamposAtiva: optNavegacaoTecladoCampos ? optNavegacaoTecladoCampos.checked : true,
            caixaEntradaRapidaAtiva: optCaixaEntradaRapida ? optCaixaEntradaRapida.checked : true,
            bloquearNovasJanelas: optBloquearNovasJanelas ? optBloquearNovasJanelas.checked : true,
            preservarJanelasAutenticacao: optPreservarJanelasAutenticacao ? optPreservarJanelasAutenticacao.checked : true,
            abaEmPrimeiroPlano: optAbaEmPrimeiroPlano ? optAbaEmPrimeiroPlano.checked : false,
            abaEmSegundoPlano: optAbaEmPrimeiroPlano ? !optAbaEmPrimeiroPlano.checked : true,
            reutilizarAbasAbertas: optReutilizarAbasAbertas ? optReutilizarAbasAbertas.checked : true,
            reutilizarAbasFocoPrimeiroPlano: optReutilizarFocoPrimeiroPlano ? optReutilizarFocoPrimeiroPlano.checked : true,
            protegerGuiasModificadas: optProtegerGuiasModificadas ? optProtegerGuiasModificadas.checked : true,
            reutilizarAbasAcaoConteudo: (optReutilizarAcaoRecarregar && optReutilizarAcaoRecarregar.checked)
                ? 'recarregar'
                : ((optReutilizarAcaoRecarregarSeModificada && optReutilizarAcaoRecarregarSeModificada.checked)
                    ? 'recarregar_se_modificada'
                    : ((optReutilizarAcaoRecarregarSeNaoModificada && optReutilizarAcaoRecarregarSeNaoModificada.checked)
                        ? 'recarregar_se_nao_modificada'
                        : 'manter')),
            monitorarUrlOriginalAbertura: optMonitorarUrlOriginal ? optMonitorarUrlOriginal.checked : false,
            monitorarUrlAtualPagina: optMonitorarUrlAtual ? optMonitorarUrlAtual.checked : true,
            criterioOrdenacaoGuias: optCriterioOrdenacaoGuias ? optCriterioOrdenacaoGuias.value : 'hierarquia_arvore',
            agruparGuiasAutomatico: optAgruparGuiasAutomatico ? optAgruparGuiasAutomatico.checked : false,
            sentidoOrdenacaoGuias: optSentidoOrdenacaoGuias ? optSentidoOrdenacaoGuias.value : 'esq_dir',
            ordenarGuiasFixadas: false,
            fecharHierarquiaEmCascata: optFecharHierarquiaEmCascata ? optFecharHierarquiaEmCascata.checked : false,
            /* REV-04: Salva o estado real do switch optDescarteGuiasInativas */
            descarteGuiasInativasAtivo: optDescarteGuiasInativas ? optDescarteGuiasInativas.checked : false,
            tempoInatividadeDescarteMinutos: optTempoInatividadeDescarteMinutos ? Number(optTempoInatividadeDescarteMinutos.value) : 20,
            validacaoMatematicaAtiva: validacaoAtivaEfetiva,
            tempoConferenciaDocumentosMs: tempoConferenciaMs,
            modoExibicaoValidacao: optModoExibicaoValidacao ? optModoExibicaoValidacao.value : 'sempre',
            posicaoAvisosValidacao: optPosicaoAvisosValidacao ? optPosicaoAvisosValidacao.value : 'abaixo',
            converterCabecalhoPjeAtivo: optConverterCabecalhoPje ? optConverterCabecalhoPje.checked : true,
            atalhoF1GeminiAtivo: optAtalhoF1GeminiAtivo ? optAtalhoF1GeminiAtivo.checked : true,
            promptF1Gemini: (optPromptF1Gemini && optPromptF1Gemini.value.trim().length > 0) ? optPromptF1Gemini.value.trim() : obterPromptF1GeminiPadrao(),
            tempoExibicaoAlertaMs: -1,
            tempoFlashBorderMs: tempoFlashMs,
            corFlashBorder: corFlash,
            tipoContornoFlashBorder: tipoContornoFlash,
            marcadorConteudoColadoAtivo: marcadorColadoAtivo,
            presetMarcadorColado: presetMarcador,
            tipoContornoMarcadorColado: tipoContornoMarcador,
            corContornoMarcadorColado: corContornoMarcador,
            corFundoMarcadorColado: corFundoMarcador,
            estiloBadgeMarcadorColado: estiloBadgeMarcador,
            modoRetirarSelecao: optModoRetirarSelecao
                ? normalizarModoRetirarSelecao(optModoRetirarSelecao.value, tempoFlashMs !== 0)
                : (tempoFlashMs !== 0 ? 'com_flash' : 'nenhuma'),
            minimoCaracteresInterface: optMinimoCaracteresInterface ? (parseInt(optMinimoCaracteresInterface.value, 10) || 0) : 0,
            separadorAcumulador: sepValor,
            autoLimpezaCacheCookiesAtiva: optAutoLimpezaCacheCookiesAtiva ? optAutoLimpezaCacheCookiesAtiva.checked : true,
            autoLimpezaIdade: optAutoLimpezaIdade ? optAutoLimpezaIdade.value : '7d',
            tempoTrabalhoCorridoAtivo: optTempoTrabalhoCorridoAtivo ? optTempoTrabalhoCorridoAtivo.checked : false,
            tempoTrabalhoCorridoHoras: optTempoTrabalhoCorridoHoras ? (Number(optTempoTrabalhoCorridoHoras.value) || 7) : 7,
            tempoTrabalhoAtivoAtivo: optTempoTrabalhoAtivoAtivo ? optTempoTrabalhoAtivoAtivo.checked : false,
            tempoTrabalhoAtivoHoras: optTempoTrabalhoAtivoHoras ? (Number(optTempoTrabalhoAtivoHoras.value) || 6) : 6,
            pomodoroAtivo: optPomodoroAtivo ? optPomodoroAtivo.checked : false,
            pomodoroProporcao: optPomodoroProporcao ? (Number(optPomodoroProporcao.value) || 4.5) : 4.5,
            pomodoroFocoMinutos: optPomodoroFocoMinutos ? (Number(optPomodoroFocoMinutos.value) || 45) : 45,
            pomodoroCiclos: optPomodoroCiclos ? (Number(optPomodoroCiclos.value) || 4) : 4,
            pomodoroPausasAutomaticas: true,
            pomodoroBeepConclusaoAtivo: optPomodoroBeepConclusaoAtivo ? !optPomodoroBeepConclusaoAtivo.checked : true,
            pomodoroModoAviso: 'completo',
            pomodoroEstiloMinipopup: optPomodoroEstiloMinipopup
                ? (['micro', 'compacto', 'normal', 'expandido'].includes(optPomodoroEstiloMinipopup.value) ? optPomodoroEstiloMinipopup.value : 'compacto')
                : 'compacto',
            urlsTurbo: novasUrlsTurbo.length > 0 ? novasUrlsTurbo : [...obterPadroesFabricaTurbo()],
            urlsTurboExcecoes: novasUrlsExcecoes,
            regrasMapeamentoElementos: moduloMapeamento.obterRegrasAtuais()
        };
    }

    function salvarConfiguracoes() {
        if (timerDebounceSalvarConfig) {
            clearTimeout(timerDebounceSalvarConfig);
            timerDebounceSalvarConfig = null;
        }
        const payload = coletarPayloadConfiguracoesUI();
        if (configuradorPerfis) {
            const perfilId = cachePerfilAtivoId || 'padrao';
            payload[configuradorPerfis.chaveConfigPerfil(perfilId)] = configuradorPerfis.calcularSobrescritasPerfil(payload, perfilId, cacheCatalogoPerfis);
        }
        atualizarIconeModoOptions(payload.modoTurbo);

        sincronizarListaUrlsComModo(payload.modoTurbo, false);

        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.sync.remove('flashBorderAtivo').catch(() => { });
            salvandoConfigLocalAgora = true;
            if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'AGENDAR_SYNC_NUVEM_DIFERIDO', payload }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    setTimeout(() => { salvandoConfigLocalAgora = false; }, 120);
                    atualizarStatusProdutividadeUI();
                    exibirToast('Configurações salvas!');
                });
            } else {
                chrome.storage.local.set({ jusgovConfigSyncPendente: payload }, () => {
                    setTimeout(() => { salvandoConfigLocalAgora = false; }, 120);
                    atualizarStatusProdutividadeUI();
                    exibirToast('Configurações salvas!');
                });
            }
        } else {
            exibirToast('Configurações aplicadas localmente!');
        }
    }

    /* Passo 4.2: Vincular eventos de salvamento imediato nos controles principais e avancados */
    adicionarOuvinteSeguro(btnSalvarConfiguracoes, 'click', salvarConfiguracoes);
    const vincularBotaoModoLista = (btn, modoAlvo) => {
        adicionarOuvinteSeguro(btn, 'click', (ev) => {
            if (ev) {
                ev.preventDefault();
                ev.stopPropagation();
            }
            if (selectModoTurbo) selectModoTurbo.value = modoAlvo;
            sincronizarListaUrlsComModo(modoAlvo, true);
            salvarConfiguracoes();
        });
    };
    vincularBotaoModoLista(btnOptModoGlobal, 'global');
    vincularBotaoModoLista(btnOptModoUrl, 'url');
    vincularBotaoModoLista(btnOptModoDesligado, 'desligado');

    adicionarOuvinteSeguro(selectModoTurbo, 'change', () => {
        sincronizarListaUrlsComModo(selectModoTurbo ? selectModoTurbo.value : 'global', true);
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(checkOpcaoRemoverFormatacoes, 'change', () => {
        atualizarEstadoOfuscamentoNivelFiltro();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optNivelFiltroEstilos, 'input', () => {
        atualizarRotuloNivelFiltro();
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optNivelFiltroEstilos, 'change', () => {
        atualizarRotuloNivelFiltro();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPadronizarFonteCopiaAtivo, 'change', () => {
        atualizarEstadoOfuscamentoNivelFiltro();
        salvarConfiguracoes();
    });
    function vincularComboboxPesquisavelDatalist(elInput, valorPadrao) {
        if (!elInput) return;
        adicionarOuvinteSeguro(elInput, 'focus', () => {
            const atual = elInput.value.trim();
            if (atual) {
                elInput.dataset.valorAnterior = atual;
                elInput.placeholder = atual;
                elInput.value = '';
            }
        });
        adicionarOuvinteSeguro(elInput, 'blur', () => {
            if (!elInput.value.trim()) {
                elInput.value = elInput.dataset.valorAnterior || valorPadrao;
            }
        });
        adicionarOuvinteSeguro(elInput, 'input', () => {
            if (elInput.value.trim()) {
                elInput.dataset.valorAnterior = elInput.value.trim();
                salvarConfiguracoesDebounced(300);
            }
        });
        adicionarOuvinteSeguro(elInput, 'change', () => {
            if (!elInput.value.trim()) {
                elInput.value = elInput.dataset.valorAnterior || valorPadrao;
            } else {
                elInput.dataset.valorAnterior = elInput.value.trim();
            }
            salvarConfiguracoes();
        });
    }
    vincularComboboxPesquisavelDatalist(optFontePadraoCopia, 'Arial');
    vincularComboboxPesquisavelDatalist(optTamanhoFontePadraoCopia, '12');
    adicionarOuvinteSeguro(textoUrlsTurbo, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(checkOpcaoAmpuletas, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optAutomatePjeAtivo, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optConverterCabecalhoPje, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(selectModoPlaceholdersMinutasHtml, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optAlternarAbasRecentesCtrlTab, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optCapturaBotoesMouse4e5, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optColarBotaoMeio, 'change', () => {
        atualizarEstadoVisualSubopcoesMouse();
        alternarColarBotaoMeio();
    });
    adicionarOuvinteSeguro(optNavegacaoTecladoCampos, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optCaixaEntradaRapida, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optBloquearNovasJanelas, 'change', () => {
        atualizarVisibilidadeSubOpcoesJanelaUnica();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPreservarJanelasAutenticacao, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optAbaEmPrimeiroPlano, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optReutilizarAbasAbertas, 'change', () => {
        atualizarVisibilidadeSubOpcoesReutilizar();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optReutilizarFocoPrimeiroPlano, 'change', () => {
        atualizarVisibilidadeSubOpcoesReutilizar();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optProtegerGuiasModificadas, 'change', salvarConfiguracoes);
    const aoAlterarAcaoConteudoReutilizar = () => {
        atualizarVisibilidadeSubOpcoesReutilizar();
        salvarConfiguracoes();
    };
    adicionarOuvinteSeguro(optReutilizarAcaoManter, 'change', aoAlterarAcaoConteudoReutilizar);
    adicionarOuvinteSeguro(optReutilizarAcaoRecarregar, 'change', aoAlterarAcaoConteudoReutilizar);
    adicionarOuvinteSeguro(optReutilizarAcaoRecarregarSeModificada, 'change', aoAlterarAcaoConteudoReutilizar);
    adicionarOuvinteSeguro(optReutilizarAcaoRecarregarSeNaoModificada, 'change', aoAlterarAcaoConteudoReutilizar);

    /* Garantir que ao menos uma opção de monitoramento permaneça ativa (não permitir ambas desmarcadas) */
    adicionarOuvinteSeguro(optMonitorarUrlOriginal, 'change', () => {
        if (!optMonitorarUrlOriginal.checked && (!optMonitorarUrlAtual || !optMonitorarUrlAtual.checked)) {
            if (optMonitorarUrlAtual) optMonitorarUrlAtual.checked = true;
        }
        salvarConfiguracoes();
    });

    adicionarOuvinteSeguro(optMonitorarUrlAtual, 'change', () => {
        if (!optMonitorarUrlAtual.checked && (!optMonitorarUrlOriginal || !optMonitorarUrlOriginal.checked)) {
            if (optMonitorarUrlOriginal) optMonitorarUrlOriginal.checked = true;
        }
        salvarConfiguracoes();
    });

    /* Ordenação Imediata ao alterar "Ordenar por:" */
    adicionarOuvinteSeguro(optAgruparGuiasAutomatico, 'change', () => {
        salvarConfiguracoes();
        const crit = optCriterioOrdenacaoGuias ? optCriterioOrdenacaoGuias.value : 'nenhum';
        const sent = optSentidoOrdenacaoGuias ? optSentidoOrdenacaoGuias.value : 'esq_dir';
        try {
            if (optAgruparGuiasAutomatico && !optAgruparGuiasAutomatico.checked) {
                _comEnviarRuntime({ acao: 'desagruparGuiasAgora' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } else if (crit && crit !== 'nenhum') {
                _comEnviarRuntime({ acao: 'ordenarGuiasAgora', criterio: crit, sentido: sent, ordenarFixadas: false }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }
        } catch (_) { }
    });
    adicionarOuvinteSeguro(optCriterioOrdenacaoGuias, 'change', () => {
        atualizarVisibilidadeSubOpcoesOrdenacaoGuias();
        salvarConfiguracoes();
        const crit = optCriterioOrdenacaoGuias ? optCriterioOrdenacaoGuias.value : 'nenhum';
        if (crit === 'nenhum') {
            try {
                _comEnviarRuntime({ acao: 'restaurarOrdemGuiasPadrao' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
            return;
        }
        if (crit && crit !== 'nenhum') {
            const sent = optSentidoOrdenacaoGuias ? optSentidoOrdenacaoGuias.value : 'esq_dir';
            try {
                _comEnviarRuntime({
                    acao: 'ordenarGuiasAgora',
                    criterio: crit,
                    sentido: sent,
                    ordenarFixadas: false
                }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    if (feedbackAcoesGuias) {
                        feedbackAcoesGuias.textContent = 'Guias ordenadas imediatamente!';
                        feedbackAcoesGuias.style.display = 'inline';
                        setTimeout(() => { if (feedbackAcoesGuias) feedbackAcoesGuias.style.display = 'none'; }, 3000);
                    }
                });
            } catch (_) { }
        }
    });

    function aplicarRotuloSentidoOrdenacao(isEsqDir) {
        if (lblSentidoOrdenacaoGuias) {
            lblSentidoOrdenacaoGuias.textContent = isEsqDir
                ? 'Da Esquerda para a Direita (A-Z ou Novo-Antigo)'
                : 'Da Direita para a Esquerda (Z-A ou Antigo-Novo)';
        }
    }

    /* Controle do Switch de Sentido de Ordenação */
    function atualizarSentidoOrdenacao(isEsqDir, reordenarSeAtivo = true) {
        if (optSentidoOrdenacaoGuiasSwitch) optSentidoOrdenacaoGuiasSwitch.checked = isEsqDir;
        if (optSentidoOrdenacaoGuias) optSentidoOrdenacaoGuias.value = isEsqDir ? 'esq_dir' : 'dir_esq';
        aplicarRotuloSentidoOrdenacao(isEsqDir);
        salvarConfiguracoes();
        if (reordenarSeAtivo && optCriterioOrdenacaoGuias && optCriterioOrdenacaoGuias.value !== 'nenhum' && optCriterioOrdenacaoGuias.value !== 'hierarquia_arvore') {
            const crit = optCriterioOrdenacaoGuias.value;
            const sent = optSentidoOrdenacaoGuias ? optSentidoOrdenacaoGuias.value : 'esq_dir';
            try {
                _comEnviarRuntime({
                    acao: 'ordenarGuiasAgora',
                    criterio: crit,
                    sentido: sent,
                    ordenarFixadas: false
                }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    if (feedbackAcoesGuias) {
                        feedbackAcoesGuias.textContent = 'Sentido atualizado e guias reordenadas!';
                        feedbackAcoesGuias.style.display = 'inline';
                        setTimeout(() => { if (feedbackAcoesGuias) feedbackAcoesGuias.style.display = 'none'; }, 3000);
                    }
                });
            } catch (_) { }
        }
    }

    adicionarOuvinteSeguro(optSentidoOrdenacaoGuiasSwitch, 'change', () => {
        if (optSentidoOrdenacaoGuiasSwitch && optSentidoOrdenacaoGuiasSwitch.disabled) return;
        atualizarSentidoOrdenacao(optSentidoOrdenacaoGuiasSwitch.checked, true);
    });

    adicionarOuvinteSeguro(lblSentidoOrdenacaoGuias, 'click', () => {
        if (optSentidoOrdenacaoGuiasSwitch && !optSentidoOrdenacaoGuiasSwitch.disabled) {
            optSentidoOrdenacaoGuiasSwitch.checked = !optSentidoOrdenacaoGuiasSwitch.checked;
            atualizarSentidoOrdenacao(optSentidoOrdenacaoGuiasSwitch.checked, true);
        }
    });

    adicionarOuvinteSeguro(optSentidoOrdenacaoGuias, 'change', () => {
        if (optSentidoOrdenacaoGuias && optSentidoOrdenacaoGuias.disabled) return;
        atualizarSentidoOrdenacao(optSentidoOrdenacaoGuias.value === 'esq_dir', true);
    });

    adicionarOuvinteSeguro(optFecharHierarquiaEmCascata, 'change', salvarConfiguracoes);

    adicionarOuvinteSeguro(btnAbrirAparenciaChrome, 'click', (ev) => {
        if (ev) ev.stopPropagation();
        try {
            _comEnviarRuntime({ acao: 'abrirPaginaAparenciaChrome' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        } catch (_) { }
    });

    adicionarOuvinteSeguro(btnAbrirLimparDadosChrome, 'click', (ev) => {
        if (ev) ev.stopPropagation();
        try {
            _comEnviarRuntime({ acao: 'abrirPaginaLimparDadosChrome' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        } catch (_) { }
    });

    if (btnTestarCaixaEntradaRapida) {
        adicionarOuvinteSeguro(btnTestarCaixaEntradaRapida, 'click', () => {
            try {
                if (typeof window.JusGovCaixaEntradaRapida === 'function') {
                    if (!window.__jusgovCaixaTesteOptions) {
                        window.__jusgovCaixaTesteOptions = new window.JusGovCaixaEntradaRapida({ ativo: true });
                    }
                    window.__jusgovCaixaTesteOptions.abrirCaixa();
                } else {
                    exibirToast('Módulo da Caixa de Entrada Rápida não carregado.');
                }
            } catch (_) { }
        });
    }

    if (btnTestarAdicaoManualMapeamento) {
        adicionarOuvinteSeguro(btnTestarAdicaoManualMapeamento, 'click', () => {
            try {
                if (typeof window.JusGovDialogoMapeamentoRegra === 'function') {
                    const dlg = new window.JusGovDialogoMapeamentoRegra();
                    dlg.abrirModal(
                        document.body,
                        { cssSimples: '', xpathRel: '', xpathAbs: '', seletorCss: '', seletorCss2: '' },
                        {
                            modoManualVazio: true,
                            aoSalvarRegras: (regrasNovas) => {
                                if (moduloMapeamento.adicionarRegrasESalvar(regrasNovas)) {
                                    exibirToast('Regra manual adicionada e salva!');
                                }
                            }
                        }
                    );
                } else {
                    exibirToast('Módulo de diálogo de mapeamento não carregado.');
                }
            } catch (_) { }
        });
    }

    adicionarOuvinteSeguro(optDescarteGuiasInativas, 'change', () => {
        atualizarEstadoVisualOpcoesDescarte();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optTempoInatividadeDescarteMinutos, 'change', salvarConfiguracoes);

    /* Acoes rapidas da Categoria 5 (Gerenciamento de Guias e Janelas) */
    adicionarOuvinteSeguro(btnFecharDuplicadasAgora, 'click', () => {
        try {
            _comEnviarRuntime({ acao: 'fecharGuiasDuplicadasAgora' }, (res) => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                const total = res ? res.totalFechadas || 0 : 0;
                if (feedbackFecharDuplicadas) {
                    feedbackFecharDuplicadas.textContent = (total > 0)
                        ? `${total} ${total === 1 ? 'guia duplicada fechada' : 'guias duplicadas fechadas'} com sucesso!`
                        : 'Nenhuma guia duplicada encontrada na janela ativa.';
                    feedbackFecharDuplicadas.style.display = 'inline';
                    setTimeout(() => { if (feedbackFecharDuplicadas) feedbackFecharDuplicadas.style.display = 'none'; }, 4000);
                }
            });
        } catch (_) { }
    });

    adicionarOuvinteSeguro(btnRestaurarOrdemGuiasPadrao, 'click', () => {
        try {
            if (optCriterioOrdenacaoGuias) optCriterioOrdenacaoGuias.value = 'nenhum';
            if (optSentidoOrdenacaoGuias) optSentidoOrdenacaoGuias.value = 'esq_dir';
            if (optSentidoOrdenacaoGuiasSwitch) optSentidoOrdenacaoGuiasSwitch.checked = true;
            aplicarRotuloSentidoOrdenacao(true);
            if (optFecharHierarquiaEmCascata) optFecharHierarquiaEmCascata.checked = false;
            atualizarVisibilidadeSubOpcoesOrdenacaoGuias();
            salvarConfiguracoes();
            _comEnviarRuntime({ acao: 'restaurarOrdemGuiasPadrao' }, () => {
                if (chrome.runtime) void chrome.runtime.lastError;
                if (feedbackAcoesGuias) {
                    feedbackAcoesGuias.textContent = 'Ordenação desativada e guias desagrupadas!';
                    feedbackAcoesGuias.style.display = 'inline';
                    setTimeout(() => { if (feedbackAcoesGuias) feedbackAcoesGuias.style.display = 'none'; }, 3000);
                }
            });
        } catch (_) { }
    });

    adicionarOuvinteSeguro(btnDescartarGuiasInativasAgora, 'click', () => {
        try {
            _comEnviarRuntime({ acao: 'descartarGuiasInativasAgora' }, (res) => {
                if (chrome.runtime) void chrome.runtime.lastError;
                const total = res ? res.totalDescartadas || 0 : 0;
                if (feedbackDescarteGuias) {
                    feedbackDescarteGuias.textContent = (total > 0)
                        ? `Memoria liberada! ${total} ${total === 1 ? 'guia inativa descartada' : 'guias inativas descartadas'} da RAM.`
                        : 'Nenhuma guia elegivel para descarte em segundo plano.';
                    feedbackDescarteGuias.style.display = 'inline';
                    setTimeout(() => { if (feedbackDescarteGuias) feedbackDescarteGuias.style.display = 'none'; }, 4000);
                }
            });
        } catch (_) { }
    });
    adicionarOuvinteSeguro(optValidacaoMatematicaAtiva, 'change', () => {
        if (optTempoConferenciaDocumentos) {
            optTempoConferenciaDocumentos.value = optValidacaoMatematicaAtiva.checked ? '6' : '0';
            atualizarRotuloSliderConferencia();
        }
        atualizarVisibilidadeSubOpcoesValidacao();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optTempoConferenciaDocumentos, 'input', () => {
        atualizarRotuloSliderConferencia();
        atualizarVisibilidadeSubOpcoesValidacao();
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optTempoConferenciaDocumentos, 'change', () => {
        atualizarRotuloSliderConferencia();
        atualizarVisibilidadeSubOpcoesValidacao();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optModoExibicaoValidacao, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optPosicaoAvisosValidacao, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optTempoFlashMs, 'input', () => {
        atualizarRotuloSliderFlash();
        atualizarVisibilidadeSubOpcoesFlash(true);
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optTempoFlashMs, 'change', () => {
        atualizarVisibilidadeSubOpcoesFlash(true);
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optCorFlashBorder, 'input', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optCorFlashBorder, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optMarcadorConteudoColadoAtivo, 'change', () => {
        atualizarVisibilidadeSubOpcoesMarcadorColado();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPresetMarcadorColado, 'change', () => {
        const presetChave = optPresetMarcadorColado ? normalizarPresetMarcadorColado(optPresetMarcadorColado.value) : 'verde_forense';
        const presetCores = obterPresetsMarcadorConteudoColado()[presetChave] || obterPresetsMarcadorConteudoColado().verde_forense;
        if (optCorContornoMarcadorColado) optCorContornoMarcadorColado.value = presetCores.corContorno;
        if (optCorFundoMarcadorColado) optCorFundoMarcadorColado.value = presetCores.corFundo;
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optTipoContornoMarcadorColado, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optCorContornoMarcadorColado, 'input', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optCorContornoMarcadorColado, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optCorFundoMarcadorColado, 'input', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoesDebounced(250);
    });
    adicionarOuvinteSeguro(optCorFundoMarcadorColado, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optEstiloBadgeMarcadorColado, 'change', () => {
        atualizarPreviewsVisuaisMarcadorEFlash();
        salvarConfiguracoes();
    });
    document.querySelectorAll('.paleta-cores-basicas .btn-swatch-cor').forEach((btn) => {
        btn.addEventListener('click', () => {
            const paleta = btn.closest('.paleta-cores-basicas');
            const targetId = paleta ? paleta.getAttribute('data-target-color') : '';
            const cor = btn.getAttribute('data-cor');
            const inputAlvo = targetId ? document.getElementById(targetId) : null;
            if (inputAlvo && cor) {
                inputAlvo.value = cor;
                atualizarPreviewsVisuaisMarcadorEFlash();
                salvarConfiguracoes();
            }
        });
    });
    adicionarOuvinteSeguro(optModoRetirarSelecao, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optMinimoCaracteresInterface, 'change', salvarConfiguracoes);

    /* Privacidade e Produtividade (Secoes 6.141 e 6.142) */
    adicionarOuvinteSeguro(optAutoLimpezaCacheCookiesAtiva, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optAutoLimpezaIdade, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(btnExecutarLimpezaCacheAgora, 'click', () => {
        if (lblStatusLimpezaCache) lblStatusLimpezaCache.textContent = 'Executando limpeza de cache e cookies...';
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            _comEnviarRuntime({ acao: 'EXECUTAR_AUTO_LIMPEZA_AGORA' }, (resp) => {
                if (chrome.runtime.lastError || !resp || !resp.ok) {
                    if (lblStatusLimpezaCache) lblStatusLimpezaCache.textContent = 'Não foi possível executar a limpeza agora.';
                } else {
                    const hora = new Date(resp.timestamp || Date.now()).toLocaleTimeString();
                    if (lblStatusLimpezaCache) lblStatusLimpezaCache.textContent = `Limpeza concluída às ${hora}.`;
                }
            });
        }
    });
    adicionarOuvinteSeguro(optTempoTrabalhoCorridoAtivo, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optTempoTrabalhoCorridoHoras, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optTempoTrabalhoAtivoAtivo, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optTempoTrabalhoAtivoHoras, 'change', salvarConfiguracoes);
    adicionarOuvinteSeguro(optPomodoroAtivo, 'change', () => {
        atualizarCalculoPomodoroUI();
        atualizarStatusProdutividadeUI();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPomodoroProporcao, 'change', () => {
        atualizarCalculoPomodoroUI();
        atualizarStatusProdutividadeUI();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPomodoroFocoMinutos, 'change', () => {
        atualizarCalculoPomodoroUI();
        atualizarStatusProdutividadeUI();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPomodoroCiclos, 'change', () => {
        atualizarCalculoPomodoroUI();
        atualizarStatusProdutividadeUI();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPomodoroEstiloMinipopup, 'change', () => {
        const estVal = optPomodoroEstiloMinipopup ? optPomodoroEstiloMinipopup.value : 'compacto';
        const ehMicro = (estVal === 'micro');
        const nivel = (estVal === 'normal') ? 1 : ((estVal === 'expandido') ? 2 : 0);
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            _comEnviarRuntime({
                acao: 'ATUALIZAR_ESTADO_BARRA_POMODORO',
                minimizadoMicro: ehMicro,
                ...(ehMicro ? {} : { minimizadoDescansoAdiadoTs: 0 }),
                nivelDetalhe: nivel
            }).catch(() => { });
        }
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPomodoroBeepConclusaoAtivo, 'change', () => {
        atualizarCalculoPomodoroUI();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(btnResetarContadoresTrabalho, 'click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            _comEnviarRuntime({ acao: 'RESETAR_CONTADORES_TRABALHO' }, (resp) => {
                if (!chrome.runtime.lastError && resp && resp.ok) {
                    atualizarStatusProdutividadeUI();
                }
            });
        }
    });

    /* Validacao e selecao imediata do Separador do Modo Acumulador */
    if (optAcumuladorSeparador) {
        adicionarOuvinteSeguro(optAcumuladorSeparador, 'input', () => {
            const limpo = optAcumuladorSeparador.value.replace(/[0-9\p{L}]/gu, '').slice(0, 5);
            if (optAcumuladorSeparador.value !== limpo) {
                optAcumuladorSeparador.value = limpo;
            }
            salvarConfiguracoesDebounced(250);
        });
        adicionarOuvinteSeguro(optAcumuladorSeparador, 'blur', () => {
            const norm = normalizarSeparadorAcumulador(optAcumuladorSeparador.value);
            if (optAcumuladorSeparador.value !== norm) {
                optAcumuladorSeparador.value = norm;
                salvarConfiguracoes();
            }
        });
        adicionarOuvinteSeguro(optAcumuladorSeparador, 'focus', () => {
            if (optAcumuladorSeparador.value === ';') {
                try { optAcumuladorSeparador.select(); } catch (_) { }
            }
        });
        adicionarOuvinteSeguro(optAcumuladorSeparador, 'change', salvarConfiguracoes);
    }
    /* Auto-ajuste de altura (ate 10 linhas max visíveis) e limite estrito de 15 linhas totais no campo de comando IA */
    function ajustarELimitarLinhasPromptIA() {
        if (!optPromptF1Gemini) return;
        const linhas = optPromptF1Gemini.value.split('\n');
        if (linhas.length > 15) {
            optPromptF1Gemini.value = linhas.slice(0, 15).join('\n');
        }
        optPromptF1Gemini.style.height = 'auto';
        optPromptF1Gemini.style.height = `${optPromptF1Gemini.scrollHeight}px`;
    }

    adicionarOuvinteSeguro(optAtalhoF1GeminiAtivo, 'change', () => {
        atualizarVisibilidadeSubOpcoesF1Gemini();
        salvarConfiguracoes();
    });
    adicionarOuvinteSeguro(optPromptF1Gemini, 'change', () => {
        ajustarELimitarLinhasPromptIA();
        salvarConfiguracoes();
    });

    if (optPromptF1Gemini) {
        adicionarOuvinteSeguro(optPromptF1Gemini, 'keydown', (e) => {
            if (e.key === 'Enter') {
                const totalLinhas = optPromptF1Gemini.value.split('\n').length;
                if (totalLinhas >= 15) {
                    e.preventDefault();
                }
            }
        });
        adicionarOuvinteSeguro(optPromptF1Gemini, 'input', () => {
            ajustarELimitarLinhasPromptIA();
            salvarConfiguracoesDebounced(250);
        });
        adicionarOuvinteSeguro(optPromptF1Gemini, 'paste', () => {
            setTimeout(ajustarELimitarLinhasPromptIA, 0);
        });
    }

    /* Passo 4.2.0: Botao para restaurar individualmente o modelo de prompt F1 ao padrao original */
    if (btnRestaurarPromptF1Padrao && optPromptF1Gemini) {
        adicionarOuvinteSeguro(btnRestaurarPromptF1Padrao, 'click', () => {
            optPromptF1Gemini.value = obterPromptF1GeminiPadrao();
            ajustarELimitarLinhasPromptIA();
            salvarConfiguracoes();
            exibirToast('Modelo de comando restaurado para o padrão original!');
            optPromptF1Gemini.focus();
            optPromptF1Gemini.style.borderColor = '#10b981';
            setTimeout(() => {
                if (optPromptF1Gemini) optPromptF1Gemini.style.borderColor = '';
            }, 800);
        });
    }

    /* Passo 4.2.1: Botao para zerar estatisticas de copias e alertas localmente */
    adicionarOuvinteSeguro(btnResetarEstatisticas, 'click', () => {
        const agora = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const strData = `${pad(agora.getDate())}/${pad(agora.getMonth() + 1)}/${agora.getFullYear()} ${pad(agora.getHours())}:${pad(agora.getMinutes())}:${pad(agora.getSeconds())}`;
        if (lblTotalCopias) lblTotalCopias.textContent = '0';
        if (lblTotalAlertas) lblTotalAlertas.textContent = '0';
        if (lblDataInicioContadores) lblDataInicioContadores.textContent = strData;
        if (typeof chrome !== 'undefined' && chrome.storage) {
            if (chrome.storage.local) {
                chrome.storage.local.set({ totalCopias: 0, totalAlertas: 0, dataInicioContadores: strData }, () => {
                    exibirToast('Contadores zerados localmente!');
                });
            }
            if (chrome.storage.sync) {
                chrome.storage.sync.remove(['totalCopias', 'totalAlertas', 'dataInicioContadores']).catch(() => { });
            }
        }
    });

    /* Passo 4.3: Restaurar Padroes de Fabrica, zerando contadores locais e dados extras */
    /* Passo 4.2.5: Gerenciamento de Perfis (Selecionar, Criar, Renomear, Excluir) */
    function fecharModalGerenciarPerfil() {
        if (modalGerenciarPerfil) modalGerenciarPerfil.classList.remove('aberto');
    }

    function fecharModalResetPerfis() {
        if (modalConfirmarResetPerfis) modalConfirmarResetPerfis.classList.remove('aberto');
    }

    /* UI-17: Permite fechar os modais de Perfil e Reset com a tecla Escape */
    document.addEventListener('keydown', (ev) => {
        if (!ev || ev.key !== 'Escape') return;
        if (modalGerenciarPerfil && modalGerenciarPerfil.classList.contains('aberto')) {
            ev.preventDefault();
            fecharModalGerenciarPerfil();
        } else if (modalConfirmarResetPerfis && modalConfirmarResetPerfis.classList.contains('aberto')) {
            ev.preventDefault();
            fecharModalResetPerfis();
        }
    });

    function abrirModalGerenciarPerfil(modo) {
        if (!modalGerenciarPerfil || !inputNomePerfilModal) return;
        modoModalGerenciarPerfil = modo === 'renomear' ? 'renomear' : 'criar';
        if (tituloModalGerenciarPerfil) {
            tituloModalGerenciarPerfil.textContent = (modoModalGerenciarPerfil === 'renomear')
                ? 'Renomear Perfil'
                : 'Novo Perfil de Uso';
        }
        if (containerOrigemNovoPerfil) {
            containerOrigemNovoPerfil.style.display = (modoModalGerenciarPerfil === 'renomear') ? 'none' : 'block';
        }
        inputNomePerfilModal.value = (modoModalGerenciarPerfil === 'renomear') ? obterNomePerfilAtivo() : '';
        modalGerenciarPerfil.classList.add('aberto');
        inputNomePerfilModal.focus();
        inputNomePerfilModal.select();
    }

    adicionarOuvinteSeguro(selectPerfilAtivo, 'change', async () => {
        if (!configuradorPerfis || !selectPerfilAtivo) return;
        const novoId = selectPerfilAtivo.value;
        if (!novoId || novoId === cachePerfilAtivoId) return;
        selectPerfilAtivo.disabled = true;
        try {
            const res = await configuradorPerfis.alternarPerfil(novoId, typeof chrome !== 'undefined' ? chrome : null);
            if (res && res.ok) {
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }).catch(() => { });
                }
                const nomeAtivado = (res.perfil && res.perfil.nome) || novoId;
                if (window.top && window.top.__JUSGOV_MOTOR_SELECAO_API__ && typeof window.top.__JUSGOV_MOTOR_SELECAO_API__.projetarMiniTipGlobalNoTop === 'function') {
                    window.top.__JUSGOV_MOTOR_SELECAO_API__.projetarMiniTipGlobalNoTop(`Perfil de Uso:\n${nomeAtivado}`, '#2563eb');
                } else {
                    exibirToast(`Perfil "${nomeAtivado}" ativado!`);
                }
            }
        } finally {
            selectPerfilAtivo.disabled = false;
        }
    });

    adicionarOuvinteSeguro(btnNovoPerfil, 'click', () => abrirModalGerenciarPerfil('criar'));
    adicionarOuvinteSeguro(btnRenomearPerfil, 'click', () => {
        const atual = cacheListaPerfis.find(p => p && p.id === cachePerfilAtivoId);
        if (!atual || atual.predefinido) return;
        abrirModalGerenciarPerfil('renomear');
    });

    adicionarOuvinteSeguro(btnExcluirPerfil, 'click', async () => {
        if (!configuradorPerfis) return;
        const atual = cacheListaPerfis.find(p => p && p.id === cachePerfilAtivoId);
        if (!atual || atual.predefinido) return;
        if (!window.confirm(`Deseja excluir o perfil "${atual.nome}"? Suas preferências serão removidas.`)) return;
        const res = await configuradorPerfis.excluirPerfil(atual.id, typeof chrome !== 'undefined' ? chrome : null);
        if (res && res.ok) {
            carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }).catch(() => { });
            }
            exibirToast(`Perfil "${atual.nome}" excluído.`);
        } else {
            exibirToast('Não foi possível excluir este perfil.');
        }
    });

    adicionarOuvinteSeguro(btnCancelarGerenciarPerfil, 'click', fecharModalGerenciarPerfil);
    adicionarOuvinteSeguro(btnFecharXModalGerenciarPerfil, 'click', fecharModalGerenciarPerfil);
    adicionarOuvinteSeguro(modalGerenciarPerfil, 'click', (e) => {
        if (e.target === modalGerenciarPerfil) fecharModalGerenciarPerfil();
    });

    adicionarOuvinteSeguro(btnConfirmarGerenciarPerfil, 'click', async () => {
        if (!configuradorPerfis || !inputNomePerfilModal) return;
        const nome = String(inputNomePerfilModal.value || '').trim();
        if (!nome) {
            exibirToast('Informe um nome válido para o perfil.');
            inputNomePerfilModal.focus();
            return;
        }
        if (modoModalGerenciarPerfil === 'renomear') {
            const res = await configuradorPerfis.renomearPerfil(cachePerfilAtivoId, nome, typeof chrome !== 'undefined' ? chrome : null);
            if (res && res.ok) {
                fecharModalGerenciarPerfil();
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                exibirToast(`Perfil renomeado para "${nome}".`);
            } else {
                exibirToast('Não foi possível renomear o perfil.');
            }
        } else {
            const origem = selectOrigemNovoPerfil ? selectOrigemNovoPerfil.value : 'padrao';
            const res = await configuradorPerfis.criarPerfil(nome, { origem, ativar: true }, typeof chrome !== 'undefined' ? chrome : null);
            if (res && res.ok) {
                fecharModalGerenciarPerfil();
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }).catch(() => { });
                }
                exibirToast(`Perfil "${res.perfil.nome}" criado e ativado!`);
            } else {
                exibirToast('Já existe um perfil com este nome ou nome inválido.');
            }
        }
    });

    /* Passo 4.3: Restaurar Configuracoes com opcoes: "Apenas este Perfil (Nome)" (padrao), "Todos" ou "Cancelar" */
    adicionarOuvinteSeguro(btnRestaurarPadroes, 'click', () => {
        if (lblNomePerfilModalReset) {
            lblNomePerfilModalReset.textContent = obterNomePerfilAtivo();
        }
        if (modalConfirmarResetPerfis) {
            modalConfirmarResetPerfis.classList.add('aberto');
            if (btnResetPerfilAtual) btnResetPerfilAtual.focus();
        }
    });

    adicionarOuvinteSeguro(btnResetCancelar, 'click', fecharModalResetPerfis);
    adicionarOuvinteSeguro(btnFecharXModalResetPerfis, 'click', fecharModalResetPerfis);
    adicionarOuvinteSeguro(modalConfirmarResetPerfis, 'click', (e) => {
        if (e.target === modalConfirmarResetPerfis) fecharModalResetPerfis();
    });

    adicionarOuvinteSeguro(btnResetPerfilAtual, 'click', async () => {
        fecharModalResetPerfis();
        cancelarDebounceSalvarConfig();
        const nomeAtual = obterNomePerfilAtivo();
        if (configuradorPerfis && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            const res = await configuradorPerfis.resetarPerfis('atual', chrome);
            if (res && res.ok) {
                atualizarBarraPerfisUI(res.listaPerfis, res.perfilAtivoId);
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }, () => { if (chrome.runtime) void chrome.runtime.lastError;
                        atualizarStatusProdutividadeUI();
                    });
                }
                exibirToast(`Perfil "${nomeAtual}" restaurado para as configurações iniciais (estatísticas preservadas)!`);
                return;
            }
        }
        exibirToast(`Perfil "${nomeAtual}" restaurado!`);
    });

    adicionarOuvinteSeguro(btnResetTodosPerfis, 'click', async () => {
        fecharModalResetPerfis();
        cancelarDebounceSalvarConfig();
        /* Salvar antes o perfil atual apenas se for um dos padronizados (Padrão, Trabalho, Casa, Estudo);
         * se for um perfil criado pelo usuário, ele é apagado no reset completo e volta à 1ª escolha ("Padrão"). */
        const perfilAtualAntes = cacheListaPerfis.find(p => p && p.id === cachePerfilAtivoId);
        const ehPadronizadoAntes = Boolean(
            (perfilAtualAntes && perfilAtualAntes.predefinido === true) ||
            ['padrao', 'trabalho', 'casa', 'estudo', 'leitura', 'reuniao'].includes(cachePerfilAtivoId)
        );
        const opcoesReset = ehPadronizadoAntes ? { perfilPreferidoId: cachePerfilAtivoId } : {};

        if (configuradorPerfis && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            const res = await configuradorPerfis.resetarPerfis('todos', chrome, opcoesReset);
            if (res && res.ok) {
                atualizarBarraPerfisUI(res.listaPerfis, res.perfilAtivoId);
                if (typeof moduloMapeamento !== 'undefined' && moduloMapeamento && typeof moduloMapeamento.marcarAlteracoesPendentes === 'function') moduloMapeamento.marcarAlteracoesPendentes(false);
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }, () => { if (chrome.runtime) void chrome.runtime.lastError;
                        atualizarStatusProdutividadeUI();
                    });
                }
                exibirToast('Todos os perfis foram restaurados para o padrão de fábrica (avançadas e estatísticas preservadas)!');
                return;
            }
        }
        exibirToast('Todos os perfis restaurados!');
    });

    adicionarOuvinteSeguro(btnResetFabricaTotal, 'click', async () => {
        const msgConfirm = [
            'ATENÇÃO!',
            '',
            'Todas as configurações, inclusive as avançadas serão limpas.',
            '',
            'Isso apagará e restaurará aos padrões de fábrica:',
            '- Todos os perfis (padrão e personalizados) e opções gerais',
            '- Pomodoro, metas e estatísticas acumuladas',
            '- Regras XPath/CSS de interface, Estilos e Temas Personalizados',
            '- Contextos do Automate, Tela Cheia e demais dados locais',
            '',
            'Deseja realmente continuar com a limpeza total?'
        ].join('\n');
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(msgConfirm)) {
            return;
        }
        fecharModalResetPerfis();
        cancelarDebounceSalvarConfig();
        /* ADR-074: Executa o mesmo Stop-All + Clean-All de sessão do reload em modo Beta antes de zerar tudo na Lixeira */
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            await new Promise((resClean) => {
                _comEnviarRuntime({ acao: 'JUSGOV_STOP_E_CLEAN_TOTAL_SESSAO', motivo: 'lixeira_fabrica', limparCacheConfig: true }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    resClean();
                });
            });
        }
        if (configuradorPerfis && typeof configuradorPerfis.limparTodasConfiguracoesFabrica === 'function' && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            const res = await configuradorPerfis.limparTodasConfiguracoesFabrica(chrome);
            if (res && res.ok) {
                atualizarBarraPerfisUI(res.listaPerfis, res.perfilAtivoId);
                if (typeof moduloMapeamento !== 'undefined' && moduloMapeamento && typeof moduloMapeamento.marcarAlteracoesPendentes === 'function') moduloMapeamento.marcarAlteracoesPendentes(false);
                carregarConfiguracoesDoStorage();
                recarregarStudioAutomateEmbed();
                if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'estilosTemasAtualizados' }).catch(() => { });
                    _comEnviarRuntime({ acao: 'regrasMapeamentoAtualizadas', regrasMapeamentoElementos: res.regrasMapeamentoElementos || [] }).catch(() => { });
                    _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }, () => { if (chrome.runtime) void chrome.runtime.lastError;
                        atualizarStatusProdutividadeUI();
                    });
                }
                exibirToast('Todas as configurações do addon (inclusive avançadas e Pomodoro) foram limpas para o padrão de fábrica!');
                return;
            }
        }
        exibirToast('Limpeza total concluída!');
    });

    /* Passo 4.4: Exportar apenas configuracoes modificadas com cabecalho de comentario e hash de integridade */
    adicionarOuvinteSeguro(btnExportarJson, 'click', async () => {
        const overridesAtuais = coletarPayloadConfiguracoesUI();
        let syncData = {};
        let barraEstado = null;
        let regrasPadraoUsuario = [];
        if (typeof chrome !== 'undefined' && chrome.storage) {
            try {
                if (chrome.storage.sync) syncData = await chrome.storage.sync.get(null);
            } catch (_) { }
            try {
                if (chrome.storage.local) {
                    const loc = await chrome.storage.local.get(['jusgovPomodoroBarraEstadoGlobal']);
                    barraEstado = (loc && loc.jusgovPomodoroBarraEstadoGlobal) || null;
                }
            } catch (_) { }
        }
        try {
            if (typeof fetch === 'function' && chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
                const respInt = await fetch(chrome.runtime.getURL('src/cfg/interface.json'));
                if (respInt && respInt.ok) {
                    const txtInt = await respInt.text();
                    const dadosInt = (typeof JusGovCfgDefaults !== 'undefined' && JusGovCfgDefaults && typeof JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                        ? JusGovCfgDefaults.parsearJsonComComentarios(txtInt)
                        : JSON.parse(String(txtInt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim());
                    if (Array.isArray(dadosInt)) {
                        regrasPadraoUsuario = dadosInt.filter(r => r && r.origem === 'usuario').map(({ origem, ...resto }) => ({ ...resto }));
                    }
                }
            }
        } catch (_) { }

        const manifestInfo = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function')
            ? chrome.runtime.getManifest()
            : null;
        const nomeAddon = (manifestInfo && manifestInfo.name) ? manifestInfo.name : 'JusGovBR - Seleção/Cópia Inteligente';
        const versaoAddon = (manifestInfo && manifestInfo.version) ? manifestInfo.version : '0.0.0';

        let conteudoFinal = '';
        let nomeArquivoDownload = '';
        let totalMods = 0;
        if (configuradorPerfis && typeof configuradorPerfis.gerarArquivoExportacaoDiferencial === 'function') {
            const expRes = configuradorPerfis.gerarArquivoExportacaoDiferencial(
                { ...(syncData || {}), perfilAtivoId: cachePerfilAtivoId },
                overridesAtuais,
                null,
                {
                    nomeAddon,
                    versaoAddon,
                    regrasPadraoUsuario,
                    barraPomodoroAtual: barraEstado,
                    automateBetaAtual: (window.__jusGovOptionsAutomate && typeof window.__jusGovOptionsAutomate.obterDadosParaBackupGlobal === 'function')
                        ? window.__jusGovOptionsAutomate.obterDadosParaBackupGlobal()
                        : null
                }
            );
            conteudoFinal = expRes.conteudoArquivo;
            nomeArquivoDownload = expRes.nomeArquivo || '';
            totalMods = expRes.totalChavesModificadas || 0;
        } else {
            conteudoFinal = JSON.stringify({ projeto: 'JusGovBR', ...overridesAtuais }, null, 2);
        }

        if (!nomeArquivoDownload) {
            if (configuradorPerfis && typeof configuradorPerfis.gerarNomeArquivoExportacao === 'function') {
                nomeArquivoDownload = configuradorPerfis.gerarNomeArquivoExportacao();
            } else {
                const ag = new Date();
                const p2 = (n) => String(n).padStart(2, '0');
                nomeArquivoDownload = `JusGovBR-${String(ag.getFullYear()).slice(-2)}${p2(ag.getMonth() + 1)}${p2(ag.getDate())}_${p2(ag.getHours())}${p2(ag.getMinutes())}.json`;
            }
        }

        const nomeBaseSemExt = String(nomeArquivoDownload || 'JusGovBR-Config').replace(/\.(json|md)$/i, '');
        const conteudoMdCfg = `# JusGovBR - Backup de Configurações (${versaoAddon})\n\n\`\`\`json\n${conteudoFinal}\n\`\`\`\n`;
        let extExportada = 'json';
        if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: `${nomeBaseSemExt}.json`,
                    types: [
                        { description: 'Configurações JSON (.json)', accept: { 'application/json': ['.json'] } },
                        { description: 'Markdown com JSON (.md)', accept: { 'text/markdown': ['.md'] } }
                    ]
                });
                const nomeEsc = String((handle && handle.name) || '').toLowerCase();
                const usarMd = nomeEsc.endsWith('.md');
                extExportada = usarMd ? 'md' : 'json';
                const writable = await handle.createWritable();
                await writable.write(usarMd ? conteudoMdCfg : conteudoFinal);
                await writable.close();
            } catch (errSal) {
                if (errSal && errSal.name === 'AbortError') return;
                const blobFb = new Blob([conteudoFinal], { type: 'application/json;charset=utf-8' });
                const urlFb = URL.createObjectURL(blobFb);
                const aFb = document.createElement('a');
                aFb.href = urlFb; aFb.download = `${nomeBaseSemExt}.json`;
                /* CYC-03: Monta na raiz HTML e adia revokeObjectURL (1000ms) para nao truncar o download */
                (document.documentElement || document.body).appendChild(aFb); aFb.click(); aFb.remove();
                setTimeout(() => URL.revokeObjectURL(urlFb), 1000);
            }
        } else {
            const blob = new Blob([conteudoFinal], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = `${nomeBaseSemExt}.json`;
            (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        exibirToast(totalMods > 0
            ? `Configurações exportadas em .${extExportada} (${totalMods} ajustes)!`
            : `Arquivo base de configurações exportado em .${extExportada}.`);
    });

    /* Passo 4.5: Importar configuracoes com validacao de metadados/hash e descarte de chaves obsoletas */
    if (btnImportarJson && inputImportarArquivo) {
        adicionarOuvinteSeguro(btnImportarJson, 'click', () => {
            inputImportarArquivo.click();
        });

        adicionarOuvinteSeguro(inputImportarArquivo, 'change', (e) => {
            const arquivo = e.target.files && e.target.files[0];
            if (!arquivo) return;

            const leitor = new FileReader();
            leitor.onload = async (ev) => {
                try {
                    const textoBruto = String(ev.target.result || '');
                    const nomeArq = String(arquivo.name || '').toLowerCase();
                    const ehMd = nomeArq.endsWith('.md') || (!nomeArq.endsWith('.json') && textoBruto.trim().startsWith('#'));
                    if (ehMd) {
                        const blocoJsonMd = textoBruto.match(/```json\s*([\s\S]*?)```/i);
                        if (blocoJsonMd && blocoJsonMd[1] && configuradorPerfis && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                            const resMdJson = await configuradorPerfis.importarBackupTotal(blocoJsonMd[1].trim(), chrome);
                            if (resMdJson && resMdJson.ok) {
                                carregarConfiguracoesDoStorage();
                                recarregarStudioAutomateEmbed();
                                exibirToast('Configurações extraídas do arquivo .md e importadas!');
                                return;
                            }
                        }
                        if (window.__jusGovOptionsAutomate && typeof window.__jusGovOptionsAutomate.importarPacoteMarkdown === 'function') {
                            const okAuto = await window.__jusGovOptionsAutomate.importarPacoteMarkdown(textoBruto);
                            if (okAuto) { exibirToast('Automações (.md) importadas com sucesso!'); return; }
                        }
                        if (typeof window.JusGovAutomateParserMd === 'function' && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            const ast = new window.JusGovAutomateParserMd().compilarMarkdownParaDados(textoBruto);
                            if (ast && Array.isArray(ast.contextos) && ast.contextos.length > 0) {
                                await chrome.storage.local.set({ jusgovAutomateContextosUsuario: ast.contextos });
                                recarregarStudioAutomateEmbed();
                                exibirToast('Automações (.md) importadas com sucesso!');
                                return;
                            }
                        }
                    }
                    if (configuradorPerfis && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                        const resImp = await configuradorPerfis.importarBackupTotal(textoBruto, chrome);
                        if (resImp && resImp.ok) {
                            carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                            if (chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                                _comEnviarRuntime({ acao: 'forcarSincronizacaoNuvem' }).catch(() => { });
                            }
                            const descartadas = Number(resImp.totalChavesDescartadas || 0);
                            const msgBase = resImp.backupTotal
                                ? 'Configurações importadas e sincronizadas!'
                                : 'Backup JSON importado para o perfil ativo!';
                            exibirToast(descartadas > 0
                                ? `${msgBase} (${descartadas} chave(s) inexistente(s)/ultrapassada(s) descartada(s))`
                                : msgBase);
                            return;
                        }
                        if (resImp && resImp.mensagem) {
                            exibirToast(`Erro na importação: ${resImp.mensagem}`);
                            return;
                        }
                    }
                    exibirToast('Erro: Não foi possível importar o arquivo.');
                } catch (_) {
                    exibirToast('Erro: Arquivo de configurações inválido.');
                }
            };
            leitor.readAsText(arquivo);
            inputImportarArquivo.value = '';
        });
    }

    /* Passo 4.5.1: Sincronizacao de perfil pelo Popup */
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((msg) => {
            if (msg && msg.acao === 'PERFIL_ALTERADO') {
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
            }
        });
    }

    /* Passo 4.6: Controles de estado visual de Mouse, Descarte e Permissoes */
    function atualizarEstadoVisualSubopcoesMouse() {
        atualizarVisualAtencaoSwitches();
        atualizarCoresEBotoesClipboard();
        atualizarVisorClipboardPassivo();
    }

    /* Atualizar Estado Visual Opcoes Descarte mantendo consistencia do estado */
    function atualizarEstadoVisualOpcoesDescarte() {
        const ativo = optDescarteGuiasInativas ? optDescarteGuiasInativas.checked : false;
        if (containerOpcoesDescarte) {
            containerOpcoesDescarte.style.opacity = ativo ? '1' : '0.45';
            containerOpcoesDescarte.style.pointerEvents = ativo ? 'auto' : 'none';
        }
        if (optTempoInatividadeDescarteMinutos) optTempoInatividadeDescarteMinutos.disabled = !ativo;
    }

    /* Alternar Colar Botao Meio na interface do usuario */
    async function alternarColarBotaoMeio() {
        if (!optColarBotaoMeio) return;
        salvarConfiguracoes();
        atualizarVisualAtencaoSwitches();
    }

    /* Rotina auxiliar: inicializar monitor permissao clipboard */
    async function inicializarMonitorPermissaoClipboard() {
        atualizarCoresEBotoesClipboard();
        atualizarVisualAtencaoSwitches();
        atualizarVisorClipboardPassivo();
    }

    /* Passo 4.8: Escutar alteracoes vindas do atalho Esc+Esc, do Popup ou de contadores */
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && changes.perfilAtivoId) {
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                return;
            }
            if (area === 'local' && (changes.jusgovPomodoroBarraEstadoGlobal || (changes.jusgovConfigSyncPendente && !salvandoConfigLocalAgora))) {
                carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
            }
            if (area === 'sync') {
                if (changes.listaPerfis) {
                    carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
                    return;
                }
                if (changes.modoTurbo) {
                    if (selectModoTurbo) selectModoTurbo.value = changes.modoTurbo.newValue;
                    atualizarIconeModoOptions(changes.modoTurbo.newValue);
                    sincronizarListaUrlsComModo(changes.modoTurbo.newValue, false);
                }
                if (changes.manterFormatacaoBasica !== undefined && checkOpcaoRemoverFormatacoes) {
                    checkOpcaoRemoverFormatacoes.checked = !Boolean(changes.manterFormatacaoBasica.newValue);
                    atualizarEstadoOfuscamentoNivelFiltro();
                }
                if (changes.nivelFiltroFormatacao !== undefined && optNivelFiltroEstilos) {
                    optNivelFiltroEstilos.value = String(converterNivelFiltroParaIndice(changes.nivelFiltroFormatacao.newValue));
                    atualizarRotuloNivelFiltro();
                }
                if (changes.padronizarFonteCopiaAtivo !== undefined && optPadronizarFonteCopiaAtivo) {
                    optPadronizarFonteCopiaAtivo.checked = (changes.padronizarFonteCopiaAtivo.newValue === true);
                    atualizarEstadoOfuscamentoNivelFiltro();
                }
                if (changes.fontePadraoCopia !== undefined && optFontePadraoCopia) {
                    optFontePadraoCopia.value = String(changes.fontePadraoCopia.newValue || 'Arial');
                }
                if (changes.tamanhoFontePadraoCopia !== undefined && optTamanhoFontePadraoCopia) {
                    optTamanhoFontePadraoCopia.value = String(changes.tamanhoFontePadraoCopia.newValue || '12');
                }
                if (changes.ativoAmpuletas !== undefined && checkOpcaoAmpuletas) {
                    checkOpcaoAmpuletas.checked = (changes.ativoAmpuletas.newValue !== false);
                }
                if (changes.automatePjeAtivo !== undefined && optAutomatePjeAtivo) {
                    optAutomatePjeAtivo.checked = Boolean(changes.automatePjeAtivo.newValue);
                }
                if (changes.modoPlaceholdersMinutasHtml !== undefined && selectModoPlaceholdersMinutasHtml) {
                    selectModoPlaceholdersMinutasHtml.value = changes.modoPlaceholdersMinutasHtml.newValue || 'placeholders';
                } else if (changes.placeholdersMinutasHtmlAtivo !== undefined && selectModoPlaceholdersMinutasHtml) {
                    selectModoPlaceholdersMinutasHtml.value = (changes.placeholdersMinutasHtmlAtivo.newValue !== false) ? 'placeholders' : 'desabilitado';
                } else if (changes.selecaoEditavelAtiva !== undefined && selectModoPlaceholdersMinutasHtml) {
                    selectModoPlaceholdersMinutasHtml.value = (changes.selecaoEditavelAtiva.newValue !== false) ? 'placeholders' : 'desabilitado';
                }
                if (changes.regrasMapeamentoElementos && Array.isArray(changes.regrasMapeamentoElementos.newValue)) {
                    renderizarListaRegrasMapeamento(changes.regrasMapeamentoElementos.newValue);
                }
                if (changes.alternarAbasRecentesCtrlTabAtiva !== undefined && optAlternarAbasRecentesCtrlTab) {
                    optAlternarAbasRecentesCtrlTab.checked = (changes.alternarAbasRecentesCtrlTabAtiva.newValue !== false);
                }
                if (changes.capturaBotoesMouse4e5Ativa !== undefined && optCapturaBotoesMouse4e5) {
                    optCapturaBotoesMouse4e5.checked = (changes.capturaBotoesMouse4e5Ativa.newValue !== false);
                }
                if (changes.colarBotaoMeioAtivo !== undefined && optColarBotaoMeio) {
                    optColarBotaoMeio.checked = (changes.colarBotaoMeioAtivo.newValue !== false);
                    atualizarEstadoVisualSubopcoesMouse();
                }
                if (changes.colagemBotaoDireitoAtiva !== undefined || changes.colarBotaoMeioAtivo !== undefined) {
                    obterEstadoPermissaoClipboard().then((perm) => {
                        atualizarVisualAtencaoSwitches(perm);
                        atualizarCoresEBotoesClipboard(perm);
                        atualizarVisorClipboardPassivo();
                    });
                }
                if (changes.navegacaoTecladoCamposAtiva !== undefined && optNavegacaoTecladoCampos) {
                    optNavegacaoTecladoCampos.checked = (changes.navegacaoTecladoCamposAtiva.newValue !== false);
                }
                if (changes.caixaEntradaRapidaAtiva !== undefined && optCaixaEntradaRapida) {
                    optCaixaEntradaRapida.checked = (changes.caixaEntradaRapidaAtiva.newValue !== false);
                }
                if (changes.bloquearNovasJanelas !== undefined && optBloquearNovasJanelas) {
                    optBloquearNovasJanelas.checked = (changes.bloquearNovasJanelas.newValue !== false);
                }
                if (changes.preservarJanelasAutenticacao !== undefined && optPreservarJanelasAutenticacao) {
                    optPreservarJanelasAutenticacao.checked = (changes.preservarJanelasAutenticacao.newValue !== false);
                }
                if (changes.abaEmPrimeiroPlano !== undefined && optAbaEmPrimeiroPlano) {
                    optAbaEmPrimeiroPlano.checked = Boolean(changes.abaEmPrimeiroPlano.newValue);
                } else if (changes.abaEmSegundoPlano !== undefined && optAbaEmPrimeiroPlano) {
                    optAbaEmPrimeiroPlano.checked = (changes.abaEmSegundoPlano.newValue === false);
                }
                if (changes.reutilizarAbasAbertas !== undefined && optReutilizarAbasAbertas) {
                    optReutilizarAbasAbertas.checked = Boolean(changes.reutilizarAbasAbertas.newValue);
                    atualizarVisibilidadeSubOpcoesReutilizar();
                }
                if (changes.reutilizarAbasFocoPrimeiroPlano !== undefined && optReutilizarFocoPrimeiroPlano) {
                    optReutilizarFocoPrimeiroPlano.checked = Boolean(changes.reutilizarAbasFocoPrimeiroPlano.newValue);
                    atualizarVisibilidadeSubOpcoesReutilizar();
                }
                if (changes.protegerGuiasModificadas !== undefined && optProtegerGuiasModificadas) {
                    optProtegerGuiasModificadas.checked = Boolean(changes.protegerGuiasModificadas.newValue);
                }
                if (changes.reutilizarAbasAcaoConteudo !== undefined) {
                    const novaAcao = changes.reutilizarAbasAcaoConteudo.newValue || 'manter';
                    if (optReutilizarAcaoRecarregar && novaAcao === 'recarregar') {
                        optReutilizarAcaoRecarregar.checked = true;
                    } else if (optReutilizarAcaoRecarregarSeModificada && novaAcao === 'recarregar_se_modificada') {
                        optReutilizarAcaoRecarregarSeModificada.checked = true;
                    } else if (optReutilizarAcaoRecarregarSeNaoModificada && novaAcao === 'recarregar_se_nao_modificada') {
                        optReutilizarAcaoRecarregarSeNaoModificada.checked = true;
                    } else if (optReutilizarAcaoManter) {
                        optReutilizarAcaoManter.checked = true;
                    }
                }
                if (changes.monitorarUrlOriginalAbertura !== undefined && optMonitorarUrlOriginal) {
                    optMonitorarUrlOriginal.checked = Boolean(changes.monitorarUrlOriginalAbertura.newValue);
                }
                if (changes.monitorarUrlAtualPagina !== undefined && optMonitorarUrlAtual) {
                    optMonitorarUrlAtual.checked = (changes.monitorarUrlAtualPagina.newValue !== false);
                }
                if (changes.criterioOrdenacaoGuias !== undefined && optCriterioOrdenacaoGuias) {
                    const novoCrit = changes.criterioOrdenacaoGuias.newValue || 'nenhum';
                    optCriterioOrdenacaoGuias.value = (novoCrit === 'dominio') ? 'dominio_criacao' : novoCrit;
                    atualizarVisibilidadeSubOpcoesOrdenacaoGuias();
                }
                if (changes.sentidoOrdenacaoGuias !== undefined && optSentidoOrdenacaoGuias) {
                    const novoSentido = changes.sentidoOrdenacaoGuias.newValue || 'esq_dir';
                    optSentidoOrdenacaoGuias.value = novoSentido;
                    if (optSentidoOrdenacaoGuiasSwitch) optSentidoOrdenacaoGuiasSwitch.checked = (novoSentido === 'esq_dir');
                    aplicarRotuloSentidoOrdenacao(novoSentido === 'esq_dir');
                }
                if (changes.descarteGuiasInativasAtivo !== undefined && optDescarteGuiasInativas) {
                    optDescarteGuiasInativas.checked = Boolean(changes.descarteGuiasInativasAtivo.newValue);
                    atualizarEstadoVisualOpcoesDescarte();
                }
                if (changes.tempoInatividadeDescarteMinutos !== undefined && optTempoInatividadeDescarteMinutos) {
                    optTempoInatividadeDescarteMinutos.value = String(changes.tempoInatividadeDescarteMinutos.newValue || '20');
                    atualizarEstadoVisualOpcoesDescarte();
                }
                if (changes.tempoConferenciaDocumentosMs !== undefined && optTempoConferenciaDocumentos) {
                    const novoTempoConf = changes.tempoConferenciaDocumentosMs.newValue !== undefined ? Number(changes.tempoConferenciaDocumentosMs.newValue) : -1;
                    optTempoConferenciaDocumentos.value = String(converterMsParaIndiceSliderConferencia(novoTempoConf));
                    atualizarRotuloSliderConferencia();
                    atualizarVisibilidadeSubOpcoesValidacao();
                } else if (changes.validacaoMatematicaAtiva !== undefined && optValidacaoMatematicaAtiva) {
                    const valAtiva = (changes.validacaoMatematicaAtiva.newValue !== false);
                    optValidacaoMatematicaAtiva.checked = valAtiva;
                    if (optTempoConferenciaDocumentos && changes.tempoConferenciaDocumentosMs === undefined) {
                        optTempoConferenciaDocumentos.value = valAtiva ? '6' : '0';
                        atualizarRotuloSliderConferencia();
                    }
                    atualizarVisibilidadeSubOpcoesValidacao();
                }
                if (changes.modoExibicaoValidacao !== undefined && optModoExibicaoValidacao) {
                    optModoExibicaoValidacao.value = (changes.modoExibicaoValidacao.newValue === 'apenas_erros') ? 'apenas_erros' : 'sempre';
                }
                if (changes.posicaoAvisosValidacao !== undefined && optPosicaoAvisosValidacao) {
                    optPosicaoAvisosValidacao.value = (changes.posicaoAvisosValidacao.newValue === 'acima') ? 'acima' : 'abaixo';
                }
                if (changes.tempoFlashBorderMs !== undefined && optTempoFlashMs) {
                    const normFlash = normalizarTempoFlashMs(changes.tempoFlashBorderMs.newValue);
                    optTempoFlashMs.value = normFlash === -1 ? '5250' : String(normFlash);
                    atualizarRotuloSliderFlash();
                    atualizarVisibilidadeSubOpcoesFlash(false);
                }
                if (changes.corFlashBorder !== undefined && optCorFlashBorder) {
                    optCorFlashBorder.value = normalizarCorHex(changes.corFlashBorder.newValue);
                }
                if (changes.tipoContornoFlashBorder !== undefined && optTipoContornoFlashBorder) {
                    optTipoContornoFlashBorder.value = normalizarTipoContornoMarcadorColado(changes.tipoContornoFlashBorder.newValue);
                }
                if (changes.marcadorConteudoColadoAtivo !== undefined && optMarcadorConteudoColadoAtivo) {
                    optMarcadorConteudoColadoAtivo.checked = (changes.marcadorConteudoColadoAtivo.newValue !== false);
                    atualizarVisibilidadeSubOpcoesMarcadorColado();
                }
                if (changes.presetMarcadorColado !== undefined && optPresetMarcadorColado) {
                    optPresetMarcadorColado.value = normalizarPresetMarcadorColado(changes.presetMarcadorColado.newValue);
                }
                if (changes.tipoContornoMarcadorColado !== undefined && optTipoContornoMarcadorColado) {
                    optTipoContornoMarcadorColado.value = normalizarTipoContornoMarcadorColado(changes.tipoContornoMarcadorColado.newValue);
                }
                if (changes.corContornoMarcadorColado !== undefined && optCorContornoMarcadorColado) {
                    optCorContornoMarcadorColado.value = normalizarCorHex(changes.corContornoMarcadorColado.newValue);
                }
                if (changes.corFundoMarcadorColado !== undefined && optCorFundoMarcadorColado) {
                    optCorFundoMarcadorColado.value = normalizarCorHexFundoMarcador(changes.corFundoMarcadorColado.newValue);
                }
                if (changes.estiloBadgeMarcadorColado !== undefined && optEstiloBadgeMarcadorColado) {
                    optEstiloBadgeMarcadorColado.value = normalizarEstiloBadgeMarcadorColado(changes.estiloBadgeMarcadorColado.newValue);
                }
                if (changes.modoRetirarSelecao !== undefined && optModoRetirarSelecao) {
                    const flashChg = optTempoFlashMs ? (Number(optTempoFlashMs.value) > 0) : true;
                    optModoRetirarSelecao.value = normalizarModoRetirarSelecao(changes.modoRetirarSelecao.newValue, flashChg);
                    sincronizarOpcaoRetirarComFlash(false);
                }
                if (changes.minimoCaracteresInterface !== undefined && optMinimoCaracteresInterface) {
                    const minChg = parseInt(changes.minimoCaracteresInterface.newValue, 10);
                    optMinimoCaracteresInterface.value = [0, 1, 2, 3, 4, 5, 10].includes(minChg) ? String(minChg) : '0';
                }
                if (changes.converterCabecalhoPjeAtivo !== undefined && optConverterCabecalhoPje) {
                    optConverterCabecalhoPje.checked = (changes.converterCabecalhoPjeAtivo.newValue !== false);
                }
                if (changes.atalhoF1GeminiAtivo !== undefined && optAtalhoF1GeminiAtivo) {
                    optAtalhoF1GeminiAtivo.checked = (changes.atalhoF1GeminiAtivo.newValue !== false);
                }
                if (changes.promptF1Gemini !== undefined && optPromptF1Gemini) {
                    optPromptF1Gemini.value = (typeof changes.promptF1Gemini.newValue === 'string')
                        ? changes.promptF1Gemini.newValue
                        : obterPromptF1GeminiPadrao();
                }
                if (changes.urlsTurbo !== undefined && Array.isArray(changes.urlsTurbo.newValue)) {
                    const listaLimpa = changes.urlsTurbo.newValue.filter(u => u && u !== '<all_urls>');
                    cacheUrlsTurboPermitidas = listaLimpa.length > 0 ? [...listaLimpa] : [...obterPadroesFabricaTurbo()];
                    if (modoListaAtualTextarea !== 'global' && textoUrlsTurbo) {
                        textoUrlsTurbo.value = cacheUrlsTurboPermitidas.join('\n');
                    }
                }
                if (changes.urlsTurboExcecoes !== undefined && Array.isArray(changes.urlsTurboExcecoes.newValue)) {
                    cacheUrlsTurboExcecoes = changes.urlsTurboExcecoes.newValue.filter(u => typeof u === 'string' && u.trim() !== '');
                    if (modoListaAtualTextarea === 'global' && textoUrlsTurbo) {
                        textoUrlsTurbo.value = cacheUrlsTurboExcecoes.join('\n');
                    }
                }
                if (changes.separadorAcumulador !== undefined && optAcumuladorSeparador) {
                    optAcumuladorSeparador.value = normalizarSeparadorAcumulador(changes.separadorAcumulador.newValue);
                }
                if (changes.regrasMapeamentoElementos !== undefined && Array.isArray(changes.regrasMapeamentoElementos.newValue)) {
                    renderizarListaRegrasMapeamento(changes.regrasMapeamentoElementos.newValue);
                }
                atualizarTodasVisibilidadesCascata();
            }
            if (area === 'local' || area === 'sync') {
                if (changes.ultimoClipboardInterno !== undefined) {
                    if (changes.ultimoClipboardInterno.newValue) {
                        window.__JUSGOV_ULTIMO_CLIPBOARD__ = changes.ultimoClipboardInterno.newValue;
                    }
                    if (!document.hidden && !moduloLaboratorio.estaLendoManualmente()) {
                        atualizarVisorClipboardPassivo();
                    }
                }
                if (changes.ultimoClipboardAnteriorInterno !== undefined) {
                    if (changes.ultimoClipboardAnteriorInterno.newValue) {
                        window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__ = changes.ultimoClipboardAnteriorInterno.newValue;
                    }
                    if (!document.hidden && !moduloLaboratorio.estaLendoManualmente()) {
                        atualizarVisorClipboardPassivo();
                    }
                }
                if (changes.historicoClipboardInterno !== undefined && Array.isArray(changes.historicoClipboardInterno.newValue)) {
                    window.__JUSGOV_HISTORICO_CLIPBOARD__ = changes.historicoClipboardInterno.newValue;
                }
                if (changes.totalCopias !== undefined && lblTotalCopias) {
                    const stCopias = sanitizarContadorOperacional(changes.totalCopias.newValue);
                    lblTotalCopias.textContent = String(stCopias.valorSeguro);
                }
                if (changes.totalAlertas !== undefined && lblTotalAlertas) {
                    const stAlertas = sanitizarContadorOperacional(changes.totalAlertas.newValue);
                    lblTotalAlertas.textContent = String(stAlertas.valorSeguro);
                }
                if (changes.dataInicioContadores !== undefined && lblDataInicioContadores) {
                    lblDataInicioContadores.textContent = String(changes.dataInicioContadores.newValue || '');
                }
            }
        });
    }

    (async () => {
        if (window.JusGovCfgDefaults) {
            const apiChrome = typeof chrome !== 'undefined' ? chrome : null;
            await Promise.all([
                typeof window.JusGovCfgDefaults.carregarCatalogoPerfisJson === 'function'
                    ? window.JusGovCfgDefaults.carregarCatalogoPerfisJson(apiChrome)
                    : Promise.resolve(),
                typeof window.JusGovCfgDefaults.carregarDadosForensesJson === 'function'
                    ? window.JusGovCfgDefaults.carregarDadosForensesJson(apiChrome)
                    : Promise.resolve(),
                typeof window.JusGovCfgDefaults.carregarRegrasSistemaJson === 'function'
                    ? window.JusGovCfgDefaults.carregarRegrasSistemaJson(apiChrome)
                    : Promise.resolve()
            ]);
        }
        configurarNavegacaoAbas();
        inicializarCartoesColapsaveis();
        inicializarPainelKernelOpcoesELaboratorio();
        carregarConfiguracoesDoStorage();
                            recarregarStudioAutomateEmbed();
        inicializarMonitorPermissaoClipboard();
    })();

    try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(['ultimoClipboardInterno', 'ultimoClipboardAnteriorInterno', 'historicoClipboardInterno'], (res) => {
                if (res) {
                    if (res.ultimoClipboardInterno) {
                        window.__JUSGOV_ULTIMO_CLIPBOARD__ = res.ultimoClipboardInterno;
                    }
                    if (res.ultimoClipboardAnteriorInterno) {
                        window.__JUSGOV_ULTIMO_CLIPBOARD_ANTERIOR__ = res.ultimoClipboardAnteriorInterno;
                    }
                    if (Array.isArray(res.historicoClipboardInterno)) {
                        window.__JUSGOV_HISTORICO_CLIPBOARD__ = res.historicoClipboardInterno;
                    }
                    if (!moduloLaboratorio.estaLendoManualmente()) {
                        atualizarVisorClipboardPassivo();
                    }
                }
            });
        }
    } catch (_) { }

    /* ADR-037: Na versão Beta (-beta em version_name), garante botão direito com no mínimo "Copiar Texto" em toda a UI de Opções */
    (function instalarMenuBotaoDireitoBetaOpcoes() {
        /* ADR-039: Funcionalidade exclusiva do Modo Desenvolvimento (definida unicamente no manifest.json; dormente em Produção e Pré-Release) */
        const ehDevAtivo = () => {
            try {
                if (window.JusGovConfigHelpers && typeof window.JusGovConfigHelpers.ehModoDesenvolvimento === 'function') {
                    return window.JusGovConfigHelpers.ehModoDesenvolvimento();
                }
                const m = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {};
                const vn = String(m.version_name || '');
                if (/(?:^|[-._\s])(rc\d*|pre[-._]?release|prerelease|preview|candidate|entrega)(?:$|[-._\s\d])/i.test(vn)) return false;
                return /(?:^|[-._\s])(dev|alpha|alfa|beta|canary|nightly|debug|local|wip|snapshot|exp|lab)(?:$|[-._\s\d])/i.test(vn);
            } catch (_) { return false; }
        };
        if (!ehDevAtivo()) return;

        const fecharMenuBeta = () => {
            const ex = document.getElementById('jusgov-opt-beta-ctxmenu');
            if (ex) ex.remove();
        };
        document.addEventListener('click', fecharMenuBeta);
        document.addEventListener('keydown', (e) => { if (e && e.key === 'Escape') fecharMenuBeta(); });
        document.addEventListener('contextmenu', (ev) => {
            fecharMenuBeta();
            const tg = ev && ev.target;
            if (!tg || !(tg instanceof Element)) return;
            /* Delega para o menu próprio do Studio quando dentro do container do Studio */
            if (tg.closest('#containerAutomateComandosObjetos, #jusgov-studio-contextmenu, #jusgov-studio-context-menu')) return;
            const selTxt = (window.getSelection && String(window.getSelection().toString() || '').trim()) || '';
            const ehCampo = Boolean(tg.closest('input, textarea, select, [contenteditable="true"]'));
            let txtUi = '';
            if (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA') {
                txtUi = String(tg.value || tg.placeholder || '').trim();
            } else if (tg.tagName === 'SELECT') {
                txtUi = String((tg.options && tg.selectedIndex >= 0 && tg.options[tg.selectedIndex] && tg.options[tg.selectedIndex].textContent) || tg.value || '').trim();
            } else {
                const blocoAlvo = tg.closest('button, a, label, th, td, h1, h2, h3, h4, .setting-label, .setting-help, .setting-item, .cartao, li, span, p, div') || tg;
                txtUi = String(blocoAlvo.textContent || '').replace(/\s+/g, ' ').trim();
            }
            const textoCopiar = selTxt || txtUi;
            if (!textoCopiar && ehCampo) return;
            ev.preventDefault();

            const menu = document.createElement('div');
            menu.id = 'jusgov-opt-beta-ctxmenu';
            menu.setAttribute('data-jusgov-ignore', 'true');
            menu.style.cssText = 'position:fixed;z-index:2147483647;min-width:210px;max-width:340px;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;border-radius:7px;padding:4px;box-shadow:0 12px 28px rgba(0,0,0,0.62);font-family:Inter,system-ui,sans-serif;font-size:11.5px;display:flex;flex-direction:column;gap:2px;';

            /* ENG-00.2 / NAT-09: Delega copia de texto a BaseModulo.copiarTextoNativo (Async Clipboard API nativa) */
            const copiarAgora = async (valor, rot) => {
                if (typeof JusGovBaseModulo !== 'undefined' && typeof JusGovBaseModulo.copiarTextoNativo === 'function') {
                    await JusGovBaseModulo.copiarTextoNativo(valor);
                } else {
                    try { await navigator.clipboard.writeText(valor); } catch (_) { }
                }
                if (typeof exibirToast === 'function') exibirToast(rot || 'Texto copiado!');
            };

            const addBtn = (rotulo, fn, cor = '#e2e8f0') => {
                const b = document.createElement('button');
                b.type = 'button'; b.textContent = rotulo;
                b.style.cssText = `text-align:left;background:transparent;color:${cor};border:none;border-radius:5px;padding:5px 8px;cursor:pointer;font-size:11.5px;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
                b.addEventListener('mouseenter', () => { b.style.background = '#1e293b'; });
                b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; });
                b.addEventListener('click', (eC) => { eC.stopPropagation(); fecharMenuBeta(); fn(); });
                menu.appendChild(b);
            };

            const prevTxt = (textoCopiar || '').slice(0, 38) + ((textoCopiar || '').length > 38 ? '…' : '');
            if (selTxt) {
                addBtn(`📋 Copiar Seleção ("${selTxt.slice(0, 32)}${selTxt.length > 32 ? '…' : ''}")`, () => copiarAgora(selTxt, 'Seleção copiada!'), '#6ee7b7');
            }
            if (txtUi && txtUi !== selTxt) {
                addBtn(`📋 Copiar Texto ("${prevTxt}")`, () => copiarAgora(txtUi, 'Texto da interface copiado!'), '#7dd3fc');
            } else if (!selTxt) {
                addBtn(`📋 Copiar Texto${prevTxt ? ` ("${prevTxt}")` : ''}`, () => copiarAgora(textoCopiar || document.title || 'JusGovBR', 'Texto copiado!'), '#7dd3fc');
            }
            if (tg.id) {
                addBtn(`🏷️ Copiar ID (#${tg.id})`, () => copiarAgora('#' + tg.id, `ID #${tg.id} copiado!`), '#c4b5fd');
            }

            /* UI-17: Montagem do menu de contexto Beta na raiz HTML (documentElement) */
            (document.documentElement || document.body).appendChild(menu);
            const rc = menu.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(ev.clientX, (window.innerWidth || 1280) - rc.width - 8)) + 'px';
            menu.style.top = Math.max(8, Math.min(ev.clientY, (window.innerHeight || 720) - rc.height - 8)) + 'px';
        });
    })();

    window.JusGovOptions = Object.freeze({
        atualizarCoresEBotoesClipboard,
        obterEstadoPermissaoClipboard,
        acionarLeituraClipboardComPrompt,
        atualizarVisibilidadeSubOpcoesReutilizar
    });
});

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "options";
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
            origem: "src/cfg/options.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
/* FEAT-168: Painel completo de Calendario & Feriados em Opcoes (Fontes .ics, Listagem de Feriados por Categoria e Pessoais) */
(function () {
    'use strict';
    async function inicializarPainelCalendarioFeriados() {
        const det = document.getElementById('detCalendarioFeriados');
        const cal = (typeof window !== 'undefined' && window.JusGovInstanciaCalendarioFeriados) || null;
        if (!det || !cal || typeof cal.inicializar !== 'function') return;
        await cal.inicializar();

        const wrapCats = document.getElementById('calCategoriasWrap');
        const inpData = document.getElementById('calInputData');
        const inpDesc = document.getElementById('calInputDesc');
        const btnAdd = document.getElementById('calBtnAdicionar');
        const listaEl = document.getElementById('calListaPessoais');
        const inpTeste = document.getElementById('calInputTesteData');
        const resTeste = document.getElementById('calResultadoTeste');
        const btnExp = document.getElementById('calBtnExportarJson');
        const btnImpJ = document.getElementById('calBtnImportarJson');
        const btnImpIcs = document.getElementById('calBtnImportarIcs');
        const fileInp = document.getElementById('calFileInput');

        const UFS_BR = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
        const fmtDataBr = (s) => {
            const v = String(s || '').trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}`;
            if (/^\d{2}-\d{2}$/.test(v)) return `${v.slice(3, 5)}/${v.slice(0, 2)}`;
            return v || '-';
        };

        if (typeof cal.verificarAtualizacaoMensalAutomatica === 'function') {
            cal.verificarAtualizacaoMensalAutomatica().catch(() => { });
        }

        const renderizar = () => {
            const resumo = typeof cal.obterResumoCategorias === 'function'
                ? cal.obterResumoCategorias()
                : { optInIcsOnline: false, atualizacaoMensal: true, ufEstadual: 'PI', ufMunicipal: 'PI', cidadeMunicipal: 'Parnaíba', categorias: [] };

            if (wrapCats) {
                wrapCats.textContent = '';
                wrapCats.style.flexDirection = 'column';
                wrapCats.style.width = '100%';



                /* Cards expansiveis por categoria em ordem de prioridade (menor numero = maior prioridade) */
                resumo.categorias.forEach((cat) => {
                    const ufEstAtiva = String(resumo.ufEstadual || 'PI').toUpperCase();
                    const ufMunAtiva = String(resumo.ufMunicipal || 'PI').toUpperCase();
                    const cidMunAtiva = String(resumo.cidadeMunicipal || 'Parnaíba').trim();

                    const fixasFiltradas = (cat.datasFixasRecorrentes || []).filter((d) => {
                        if (cat.id === 'estadual' && d.uf) return String(d.uf).toUpperCase() === ufEstAtiva;
                        if (cat.id === 'municipal') {
                            if (d.uf && String(d.uf).toUpperCase() !== ufMunAtiva) return false;
                            if (d.cidade && cidMunAtiva && String(d.cidade).trim().toLowerCase() !== cidMunAtiva.toLowerCase()) return false;
                        }
                        return true;
                    });
                    const totalItens = fixasFiltradas.length + cat.datasMoveisPascoa.length + cat.intervalosRecorrentes.length + cat.datasIcs.length + cat.feriadosPessoais.length;

                    const card = document.createElement('details');
                    card.style.cssText = 'border:1px solid rgba(148,163,184,0.28);border-radius:6px;padding:6px 8px;margin-bottom:4px;';

                    const sum = document.createElement('summary');
                    sum.style.cssText = 'cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;list-style:none;';
                    const esqS = document.createElement('span');
                    esqS.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
                    const cbCat = document.createElement('input');
                    cbCat.type = 'checkbox'; cbCat.checked = cat.habilitada;
                    cbCat.addEventListener('click', (ev) => ev.stopPropagation());
                    cbCat.addEventListener('change', async () => {
                        await cal.alternarCategoria(cat.id, cbCat.checked);
                        atualizarTeste();
                    });
                    const sufixoLoc = cat.id === 'estadual' ? ` [${ufEstAtiva}]` : (cat.id === 'municipal' ? ` [${cidMunAtiva}/${ufMunAtiva}]` : '');
                    esqS.append(cbCat, document.createTextNode(`▸ ${cat.nome}${sufixoLoc} (${totalItens} feriado(s))`));
                    const dirS = document.createElement('span');
                    dirS.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:10.5px;';
                    if (cat.id === 'nacional' || cat.id === 'forense') {
                        const stCab = document.createElement('span');
                        stCab.style.cssText = 'opacity:0.75;';
                        stCab.textContent = cat.datasIcs.length > 0 ? `(.ics: +${cat.datasIcs.length})` : '';
                        const btnSyncCab = document.createElement('button');
                        btnSyncCab.type = 'button'; btnSyncCab.className = 'btn btn-secundario';
                        btnSyncCab.style.cssText = 'padding:1px 6px;font-size:10.5px;';
                        btnSyncCab.textContent = '🔄 Atualizar';
                        btnSyncCab.title = 'Atualizar feriados online a partir da fonte padrão';
                        btnSyncCab.addEventListener('click', async (ev) => {
                            ev.stopPropagation(); ev.preventDefault();
                            const url = String(cat.fonteIcs || '').trim();
                            if (!url) return;
                            if (!resumo.optInIcsOnline) await cal.definirOptInIcsOnline(true, resumo.atualizacaoMensal);
                            btnSyncCab.textContent = '⏳...';
                            await cal.atualizarFonteIcsOnline(cat.id, url);
                            renderizar(); atualizarTeste();
                        });
                        const btnResetCab = document.createElement('button');
                        btnResetCab.type = 'button'; btnResetCab.className = 'btn btn-secundario';
                        btnResetCab.style.cssText = 'padding:1px 6px;font-size:10.5px;';
                        btnResetCab.textContent = '↩ Padrão';
                        btnResetCab.title = 'Limpar dados importados e restaurar apenas o padrão fixo';
                        btnResetCab.addEventListener('click', async (ev) => {
                            ev.stopPropagation(); ev.preventDefault();
                            if (typeof cal.resetarCategoriaParaPadrao === 'function') await cal.resetarCategoriaParaPadrao(cat.id);
                            renderizar(); atualizarTeste();
                        });
                        dirS.append(stCab, btnSyncCab, btnResetCab);
                    } else if (cat.id === 'pessoal') {
                        const btnSyncP = document.createElement('button');
                        btnSyncP.type = 'button'; btnSyncP.className = 'btn btn-secundario';
                        btnSyncP.style.cssText = 'padding:1px 6px;font-size:10.5px;';
                        btnSyncP.textContent = '🔄 Atualizar';
                        btnSyncP.title = 'Atualizar online todos os calendários .ics particulares';
                        btnSyncP.addEventListener('click', async (ev) => {
                            ev.stopPropagation(); ev.preventDefault();
                            btnSyncP.textContent = '⏳...';
                            if (typeof cal.atualizarFontesIcsPessoais === 'function') await cal.atualizarFontesIcsPessoais();
                            renderizar(); atualizarTeste();
                        });
                        const btnClrP = document.createElement('button');
                        btnClrP.type = 'button'; btnClrP.className = 'btn btn-secundario';
                        btnClrP.style.cssText = 'padding:1px 6px;font-size:10.5px;';
                        btnClrP.textContent = '🗑️ Limpar tudo';
                        btnClrP.title = 'Apagar todos os feriados e calendários .ics particulares';
                        btnClrP.addEventListener('click', async (ev) => {
                            ev.stopPropagation(); ev.preventDefault();
                            if (typeof cal.limparTudoPessoal === 'function') await cal.limparTudoPessoal();
                            renderizar(); atualizarTeste();
                        });
                        dirS.append(btnSyncP, btnClrP);
                    }
                    sum.append(esqS, dirS);
                    card.appendChild(sum);

                    /* Atualizacao mensal automatica dentro de Nacional (padrao: ON) e Forense (padrao: OFF) */
                    if (cat.id === 'nacional' || cat.id === 'forense') {
                        const linMensal = document.createElement('div');
                        linMensal.style.cssText = 'display:flex;align-items:center;gap:6px;margin:6px 0;font-size:11.5px;';
                        const lbM = document.createElement('label');
                        lbM.style.cssText = 'display:inline-flex;align-items:center;gap:5px;cursor:pointer;';
                        const cbM = document.createElement('input');
                        cbM.type = 'checkbox'; cbM.checked = Boolean(cat.atualizacaoMensal);
                        cbM.addEventListener('change', async () => {
                            if (typeof cal.definirAtualizacaoMensalCategoria === 'function') await cal.definirAtualizacaoMensalCategoria(cat.id, cbM.checked);
                        });
                        lbM.append(cbM, document.createTextNode('🔄 Atualização mensal automática (1ª data do mês)'));
                        linMensal.appendChild(lbM);
                        card.appendChild(linMensal);
                    }

                    /* Controles de Localidade: UF no Estadual, Cidade + UF no Municipal */
                    if (cat.id === 'estadual') {
                        const linUf = document.createElement('div');
                        linUf.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0;font-size:11.5px;';
                        const lbUf = document.createElement('label'); lbUf.textContent = 'UF (Estado):';
                        const selUf = document.createElement('select');
                        selUf.style.cssText = 'padding:2px 6px;font-size:11.5px;';
                        UFS_BR.forEach((u) => {
                            const op = document.createElement('option'); op.value = u; op.textContent = u;
                            if (u === ufEstAtiva) op.selected = true;
                            selUf.appendChild(op);
                        });
                        selUf.addEventListener('change', async () => {
                            if (typeof cal.definirLocalidadeEstadual === 'function') await cal.definirLocalidadeEstadual(selUf.value);
                            renderizar(); atualizarTeste();
                        });
                        linUf.append(lbUf, selUf);
                        card.appendChild(linUf);
                    } else if (cat.id === 'municipal') {
                        const cidadesDoEstado = [];
                        (cat.datasFixasRecorrentes || []).forEach((it) => {
                            if (it && String(it.uf || '').toUpperCase() === ufEstAtiva && it.cidade && !cidadesDoEstado.includes(it.cidade)) {
                                cidadesDoEstado.push(it.cidade);
                            }
                        });
                        const linMun = document.createElement('div');
                        linMun.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap;font-size:11.5px;';
                        const lbCid = document.createElement('label'); lbCid.textContent = `Cidade (${ufEstAtiva}):`;
                        const selCid = document.createElement('select');
                        selCid.style.cssText = 'padding:2px 6px;font-size:11.5px;min-width:190px;';
                        cidadesDoEstado.forEach((cid) => {
                            const op = document.createElement('option'); op.value = cid; op.textContent = cid;
                            if (cid.toLowerCase() === cidMunAtiva.toLowerCase()) op.selected = true;
                            selCid.appendChild(op);
                        });
                        selCid.addEventListener('change', async () => {
                            if (typeof cal.definirLocalidadeMunicipal === 'function') await cal.definirLocalidadeMunicipal(selCid.value, ufEstAtiva);
                            renderizar(); atualizarTeste();
                        });
                        linMun.append(lbCid, selCid);
                        card.appendChild(linMun);
                    }

                    /* Multiplos calendarios .ics particulares dentro de Outros / Pessoal */
                    if (cat.id === 'pessoal') {
                        const linIcs = document.createElement('div');
                        linIcs.style.cssText = 'display:flex;gap:5px;align-items:center;margin:6px 0;flex-wrap:wrap;';
                        const inpUrl = document.createElement('input');
                        inpUrl.type = 'url';
                        inpUrl.placeholder = 'Adicionar URL https://... .ics particular';
                        inpUrl.style.cssText = 'flex:1;min-width:210px;padding:3px 6px;font-size:11px;font-family:Consolas,monospace;';
                        const btnAddIcs = document.createElement('button');
                        btnAddIcs.type = 'button'; btnAddIcs.className = 'btn btn-secundario';
                        btnAddIcs.style.cssText = 'padding:3px 8px;font-size:11px;';
                        btnAddIcs.textContent = '+ Adicionar .ics';
                        const stSync = document.createElement('span');
                        stSync.style.cssText = 'font-size:10.5px;opacity:0.8;';
                        btnAddIcs.addEventListener('click', async () => {
                            const url = String(inpUrl.value || '').trim();
                            if (!url) { stSync.textContent = 'Informe uma URL https:// .ics'; return; }
                            stSync.textContent = 'Adicionando...';
                            const r = typeof cal.adicionarFonteIcsPessoal === 'function' ? await cal.adicionarFonteIcsPessoal(url) : null;
                            stSync.textContent = (r && r.ok) ? `OK (${r.totalEventos || 0} eventos)` : `Erro: ${(r && r.motivo) || 'falha'}`;
                            renderizar(); atualizarTeste();
                        });
                        linIcs.append(inpUrl, btnAddIcs, stSync);
                        card.appendChild(linIcs);

                        const fontesP = Array.isArray(cat.fontesIcsPessoais) ? cat.fontesIcsPessoais : [];
                        if (fontesP.length > 0) {
                            const listaF = document.createElement('div');
                            listaF.style.cssText = 'display:flex;flex-direction:column;gap:3px;margin:4px 0 6px 0;font-size:10.5px;';
                            fontesP.forEach((fp) => {
                                const rowF = document.createElement('div');
                                rowF.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 6px;border-radius:4px;background:rgba(148,163,184,0.08);';
                                const spF = document.createElement('span');
                                spF.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:Consolas,monospace;';
                                spF.textContent = `📅 ${fp.url} (${fp.totalEventos || 0} ev.)`;
                                spF.title = fp.url;
                                const bDelF = document.createElement('button');
                                bDelF.type = 'button'; bDelF.className = 'btn btn-secundario';
                                bDelF.style.cssText = 'padding:0 5px;font-size:10px;flex-shrink:0;'; bDelF.textContent = '✕';
                                bDelF.title = 'Remover este calendário .ics';
                                bDelF.addEventListener('click', async () => {
                                    if (typeof cal.removerFonteIcsPessoal === 'function') await cal.removerFonteIcsPessoal(fp.id);
                                    renderizar(); atualizarTeste();
                                });
                                rowF.append(spF, bDelF);
                                listaF.appendChild(rowF);
                            });
                            card.appendChild(listaF);
                        }
                    }

                    /* Tabela alinhada e organizada de feriados da categoria */
                    const ul = document.createElement('div');
                    ul.style.cssText = 'max-height:220px;overflow-y:auto;border:1px solid rgba(148,163,184,0.22);border-radius:5px;';
                    if (totalItens === 0) {
                        const vz = document.createElement('div');
                        vz.style.cssText = 'padding:8px;font-size:11px;opacity:0.65;';
                        vz.textContent = 'Nenhuma data cadastrada nesta categoria/localidade. Cole uma URL .ics acima ou importe um arquivo .ics.';
                        ul.appendChild(vz);
                    } else {
                        const tbl = document.createElement('table');
                        tbl.style.cssText = 'width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed;';
                        const thead = document.createElement('thead');
                        thead.innerHTML = '<tr style="background:rgba(148,163,184,0.14);text-align:left;position:sticky;top:0;">'
                            + '<th style="width:42px;padding:4px 6px;text-align:center;">Ativo</th>'
                            + '<th style="width:125px;padding:4px 6px;">Data / Regra</th>'
                            + '<th style="width:74px;padding:4px 6px;">Origem</th>'
                            + '<th style="padding:4px 6px;">Descrição</th>'
                            + '</tr>';
                        tbl.appendChild(thead);
                        const tbody = document.createElement('tbody');

                        const addLinha = (idItem, dataRegra, origem, descricao, habilitadoPadrao, ehPessoal) => {
                            const desab = Boolean(cat.datasDesabilitadas && cat.datasDesabilitadas[idItem]);
                            const ativo = ehPessoal ? true : (habilitadoPadrao !== false && !desab);
                            const tr = document.createElement('tr');
                            tr.style.cssText = 'border-top:1px solid rgba(148,163,184,0.14);';

                            const tdAt = document.createElement('td');
                            tdAt.style.cssText = 'padding:3px 6px;text-align:center;';
                            const cb = document.createElement('input');
                            cb.type = 'checkbox'; cb.checked = !desab && (habilitadoPadrao !== false);
                            cb.addEventListener('change', async () => {
                                await cal.alternarDataDesabilitada(cat.id, idItem, !cb.checked);
                                atualizarTeste();
                            });
                            tdAt.appendChild(cb);

                            const tdDt = document.createElement('td');
                            tdDt.style.cssText = 'padding:3px 6px;font-family:Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                            tdDt.textContent = dataRegra;
                            tdDt.title = dataRegra;

                            const tdOr = document.createElement('td');
                            tdOr.style.cssText = 'padding:3px 6px;opacity:0.8;white-space:nowrap;';
                            tdOr.textContent = origem;

                            const tdDs = document.createElement('td');
                            tdDs.style.cssText = 'padding:3px 6px;display:flex;align-items:center;justify-content:space-between;gap:6px;';
                            const spDs = document.createElement('span');
                            spDs.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                            spDs.textContent = descricao || 'Feriado';
                            spDs.title = descricao || 'Feriado';
                            tdDs.appendChild(spDs);
                            if (ehPessoal || cat.id === 'pessoal') {
                                const bRm = document.createElement('button');
                                bRm.type = 'button'; bRm.className = 'btn btn-secundario';
                                bRm.style.cssText = 'padding:0 5px;font-size:10px;flex-shrink:0;'; bRm.textContent = '✕';
                                bRm.title = 'Deletar feriado';
                                bRm.addEventListener('click', async () => {
                                    if (ehPessoal) await cal.removerFeriadoPessoal(idItem);
                                    else if (typeof cal.removerDataIcsPessoal === 'function') await cal.removerDataIcsPessoal(idItem);
                                    renderizar(); atualizarTeste();
                                });
                                tdDs.appendChild(bRm);
                            }

                            tr.append(tdAt, tdDt, tdOr, tdDs);
                            tbody.appendChild(tr);
                        };

                        fixasFiltradas.forEach((d) => addLinha(d.id, `${fmtDataBr(d.mmdd)} (anual)`, 'Tabela', d.descricao, d.habilitada, false));
                        cat.datasMoveisPascoa.forEach((d) => addLinha(d.id, `Páscoa ${d.offsetDias >= 0 ? '+' : ''}${d.offsetDias}d`, 'Páscoa', d.descricao, d.habilitada, false));
                        cat.intervalosRecorrentes.forEach((d) => addLinha(d.id, `${fmtDataBr(d.inicio)} a ${fmtDataBr(d.fim)}`, 'Recesso', d.descricao, d.habilitada, false));
                        cat.datasIcs.forEach((d, idx) => {
                            const dtIcs = d.recorrente ? `${fmtDataBr(d.mmdd)} (anual)` : fmtDataBr(d.data || d.mmdd);
                            addLinha(d.id || `ics_${idx}`, dtIcs, '.ics', d.descricao || 'Feriado', true, false);
                        });
                        cat.feriadosPessoais.forEach((f) => addLinha(f.id, f.recorrente ? `${fmtDataBr(f.mmdd)} (anual)` : fmtDataBr(f.data || f.mmdd), 'Pessoal', f.descricao || 'Feriado', true, true));

                        tbl.appendChild(tbody);
                        ul.appendChild(tbl);
                    }
                    card.appendChild(ul);
                    wrapCats.appendChild(card);
                });
            }

            if (listaEl) listaEl.textContent = '';
        };

        const atualizarTeste = () => {
            if (!inpTeste || !resTeste) return;
            const v = String(inpTeste.value || '').trim();
            if (!v) { resTeste.textContent = ''; return; }
            const info = cal.consultarFeriado(v);
            if (info && info.ehFeriado) {
                resTeste.style.color = '#a855f7';
                resTeste.textContent = `Feriado (${info.categoriaNome || 'Calendário'}): ${info.descricao || ''}`;
            } else if (cal.ehFimDeSemana(v)) {
                resTeste.style.color = '#0284c7';
                resTeste.textContent = 'Final de Semana';
            } else {
                resTeste.style.color = '#16a34a';
                resTeste.textContent = 'Dia Útil';
            }
        };

        if (btnAdd) {
            btnAdd.addEventListener('click', async () => {
                const d = String((inpData && inpData.value) || '').trim();
                const desc = String((inpDesc && inpDesc.value) || '').trim();
                if (!d || !desc) return;
                const item = /^\d{2}-\d{2}$/.test(d) ? { mesDia: d, descricao: desc } : { data: d, descricao: desc };
                await cal.adicionarFeriadoPessoal(item);
                if (inpData) inpData.value = '';
                if (inpDesc) inpDesc.value = '';
                renderizar();
                atualizarTeste();
            });
        }
        if (inpTeste) inpTeste.addEventListener('change', atualizarTeste);
        if (btnExp) {
            btnExp.addEventListener('click', () => {
                const blob = new Blob([cal.exportarConfiguracaoJson()], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url; a.download = 'jusgovbr-calendario-feriados.json'; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            });
        }
        let modoImp = 'json';
        if (btnImpJ && fileInp) btnImpJ.addEventListener('click', () => { modoImp = 'json'; fileInp.value = ''; fileInp.click(); });
        if (btnImpIcs && fileInp) btnImpIcs.addEventListener('click', () => { modoImp = 'ics'; fileInp.value = ''; fileInp.click(); });
        if (fileInp) {
            fileInp.addEventListener('change', async () => {
                const f = fileInp.files && fileInp.files[0];
                if (!f) return;
                const texto = await f.text();
                if (modoImp === 'ics' || /\.ics$/i.test(f.name)) {
                    const evs = cal.parsearIcsLocal(texto);
                    for (let i = 0; i < evs.length; i++) {
                        await cal.adicionarFeriadoPessoal({ data: evs[i].data, descricao: evs[i].descricao || 'Feriado .ics' });
                    }
                } else {
                    await cal.importarConfiguracaoJson(texto);
                }
                renderizar();
                atualizarTeste();
            });
        }

        renderizar();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicializarPainelCalendarioFeriados);
    else inicializarPainelCalendarioFeriados();
})();