/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/popup.js
- Hash: 4abee876fc7723a73da95cbd18acf3b9
- Sign: e9eee8f4efd56e4b5793f5a807e1e5be38b6902fd9a70aa5bafb894a5a20cd17
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/popup.js
 * - Natureza: Controlador do Popup de Ação Rápida da Extensão (popup.html)
 * - Guarda de Idempotência: window.__JUSGOV_POPUP_CARREGADO__
 * - Sincronização: Lê/grava modoTurbo, urlsTurbo, manterFormatacaoBasica, nivelFiltroFormatacao e ativoAmpuletas em chrome.storage.sync + escuta storage.onChanged
 * - Regras / Seções: Seção 6.26 (slider condicional de nível de filtro), Seção 6.64 (idempotência e cabeçalho @MAPA-IA)
 *
 * DIRETIVAS DE GERACAO E MANUTENCAO IA [DEV - ENGENHARIA DE CODIGO]:
 * 1) DELIBERACAO PREVIA OBRIGATORIA: Jamais gerar codigo sem comando expresso;
 *    sugerir preliminarmente e na ordem exata: (a) Eventuais Correcoes,
 *    (b) Mudancas de Boas Praticas e (c) Novas Features.
 * 2) PRESERVACAO DOCUMENTAL ABSOLUTA: E terminantemente proibido apagar,
 *    resumir, ocultar ou encurtar comentarios no codigo-fonte. Todo comentario
 *    deve explicar exaustivamente o *porque* (regras de negocio, isolamento CSP,
 *    sincronismo em tempo real com o Service Worker e manipulacao da aba ativa)
 *    e nao apenas o *o que*.
 * 3) INTRA-COMENTARIOS DE RECONSTRUCAO (PSEUDOCODIGO INTERCALADO / BLUEPRINT):
 *    O fluxo de dados ("Passos") deve estar obrigatoriamente INTERCALADO
 *    dentro do corpo de cada metodo, permitindo recriar 100% do controlador do
 *    Popup do zero caso o codigo-fonte deixasse de existir.
 * 4) CODIFICACAO UTF-8 NATIVA DIRETA (ACENTOS E CEDILHAS REAIS): O codigo-fonte
 *    e os arquivos de interface utilizam a codificacao padrao UTF-8 com suporte
 *    nativo a acentos e cedilhas (ç, ã, é, etc.) diretamente no texto. E
 *    terminantemente PROIBIDO o uso de entidades HTML (como ç, õ, é)
 *    no codigo ou em templates visuais; entidades HTML devem ser extirpadas,
 *    sendo admitidas exclusivamente dentro de mascaras regex ou parsers de HTML bruto.
 * 5) INTEGRIDADE FUNCIONAL E COPIA SILENCIOSA: Proibido simplificar a base de 6
 *    estagios, remover suporte a Ctrl/Alt/Shift, exibir popups de "Copiado!" em
 *    copias simples ou inserir anotacoes de versao (ChronoSemVer) nos cabecalhos.
 * 6) SINCRONIZACAO OBRIGATORIA DE BLUE PRINT E SANDBOX: Toda alteracao de regra
 *    de negocio, mascara ou validacao deve manter obrigatoriamente atualizados e
 *    sincronizados o Blue Print (especificacao documental interna nos cabecalhos
 *    e na Central de Ajuda) e o SandBox (area de Testes interativos em
 *    options.html e bateria automatizada em debug.js), garantindo paridade entre
 *    exemplos validos e invalidos para homologacao imediata.
 *
 * [ESPECIFICACAO FUNCIONAL E REGRAS DE NEGOCIO -- HELP BLUEPRINT PERPETUO]
 * (Espelho integral da Central de Ajuda / Options para reconstrucao mutua)
 *
 * 1. SINCRONIZACAO BIDIRECIONAL COM O STORAGE E ABAS ABERTAS:
 * - Ao abrir o Popup, o script le o estado atual de "chrome.storage.sync"
 *   ("modoTurbo", "urlsTurbo", "ativoAmpuletas", "manterFormatacaoBasica") e
 *   atualiza a interface instantaneamente.
 * - Tambem escuta o evento "chrome.storage.onChanged" para que, se o usuario
 *   pressionar "Esc + Esc" ou alterar algo na aba de Opcoes, o Popup reflita
 *   a mudanca na mesma hora.
 *
 * 2. LOGICA INVERTIDA DO CHECKBOX "REMOVER FORMATACOES (TEXTO PURO)":
 * - Conforme diretriz de usabilidade, a opcao padrao de fabrica vem MARCADA
 *   como "Remover Formatacoes (Texto Puro)" (o que equivale internamente a
 *   "manterFormatacaoBasica = false").
 * - Quando o usuario DESMARCA a caixa "Remover Formatacoes", o sistema ativa
 *   "manterFormatacaoBasica = true" (preservando exclusivamente Negrito,
 *   Italico e Sublinhado nas copias subsequentes).
 *
 * 3. INCLUSAO / REMOCAO RAPIDA DO DOMINIO DA ABA ATIVA:
 * - Consulta "chrome.tabs.query({ active: true, currentWindow: true })" para
 *   identificar o hostname da aba atual (ex: "pje1g.trf1.jus.br") e permite
 *   incluir ou remover a mascara "*://pje1g.trf1.jus.br/*" na lista "urlsTurbo"
 *   com 1 clique.
 *
 * 4. OCULTACAO INTELIGENTE DA OPCAO "PJE TURBO":
 * - Estilos e Temas Personalizados sao exibidos apenas quando ha tema/regra compativel com a aba ativa.
 *   permanece oculto (display: none) a menos que a URL atual contenha "pje"
 *   ou ".jus.br", simplificando a interface em outros sites.
 *
 * 5. ICONE VETORIAL DINAMICO NO HTML (INTERATIVO):
 * - O icone no topo do Popup altera suas cores (fundo, borda e raio) de acordo
 *   com o modo escolhido para dar feedback claro de ativacao (Azul, Ambar ou Cinza).
 */

'use strict';

(typeof window.JusGovAguardarMontagemUI === 'function' ? window.JusGovAguardarMontagemUI : (fn) => document.addEventListener('DOMContentLoaded', fn))(() => {
    const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('popup');
    if (typeof window !== 'undefined' && window.__JUSGOV_POPUP_CARREGADO__) {
        return;
    }
    if (typeof window !== 'undefined') {
        window.__JUSGOV_POPUP_CARREGADO__ = true;
    }

    /* Passo 1.1: Mapear elementos de controle da interface do Popup com suporte a multiplas variantes de ID */
    const badgeStatusGeral = document.getElementById('badgeStatusGeral') || document.getElementById('statusBadge');
    const labelModoAtual = document.getElementById('labelModoAtual');
    const btnModoGlobal = document.getElementById('btnModoGlobal') || document.getElementById('btnGlobal');
    const btnModoUrl = document.getElementById('btnModoUrl') || document.getElementById('btnUrl');
    const btnModoDesligado = document.getElementById('btnModoDesligado') || document.getElementById('btnOff');
    const infoDominioAba = document.getElementById('infoDominioAba') || document.getElementById('currentDomain');
    const barraDominioAtual = document.getElementById('barraDominioAtual') || document.querySelector('.barra-dominio-atual');
    const btnAlternarDominioAba = document.getElementById('btnAlternarDominioAba') || document.getElementById('btnToggleDomain');
    const checkAmpuletas = document.getElementById('checkAmpuletas') || document.getElementById('chkAmpuletas');
    const containerAmpuletas = document.getElementById('containerAmpuletas');
    const tituloAmpuletas = document.getElementById('tituloAmpuletas');
    const resumoTemasCabecalhoPopup = document.getElementById('resumoTemasCabecalhoPopup');
    const listaTemasPopup = document.getElementById('listaTemasPopup');
    const motorEstilosPopup = (typeof JusGovModEstilosTemas === 'function') ? new JusGovModEstilosTemas({ ativo: true }) : null;
    let estadoEstilosPopup = null;
    let seqAtualizacaoEstilosPopup = 0;
    const containerAutomatePje = document.getElementById('containerAutomatePje');
    const subtituloAutomatePopup = document.getElementById('subtituloAutomatePopup');
    const checkAutomatePje = document.getElementById('checkAutomatePje');
    const barraAcoesAutomatePopup = document.getElementById('barraAcoesAutomatePopup');
    const listaContextosAutomatePopup = document.getElementById('listaContextosAutomatePopup');
    const btnRestaurarBarraAutomatePopup = null;
    const btnAbrirStudioAutomatePopup = document.getElementById('btnAbrirStudioAutomatePopup');
    /* Botao unico de Debug no cabecalho do Minipopup (substitui o antigo '+' e os botoes repetidos por contexto) */
    const btnAbrirDebugAutomatePopup = document.getElementById('btnAbrirDebugAutomatePopup');
    const grupoInativosPopup = document.getElementById('grupoInativosPopup');
    const btnIconeAutomateDesativado = document.getElementById('btnIconeAutomateDesativado');
    const iconeStatusMotorCopia = document.getElementById('iconeStatusMotorCopia');
    const iconeStatusAmpuletas = document.getElementById('iconeStatusAmpuletas');
    const iconeStatusAutomate = document.getElementById('iconeStatusAutomate');
    const btnAbrirOpcoes = document.getElementById('btnAbrirOpcoes') || document.getElementById('btnOptions');
    const btnBugsOnline = document.getElementById('btnBugsOnline');
    const rodapeProdutividadeOnline = document.getElementById('rodapeProdutividadeOnline');
    const selectPerfilPopup = document.getElementById('selectPerfilPopup');
    const avisoMiniTipPopup = document.getElementById('avisoMiniTipPopup');

    /* Mapear elementos do icone SVG para alterar cor dinamicamente */
    const iconeBg = document.getElementById('iconeBg');
    const iconeRaio = document.getElementById('iconeRaio');

    let urlAbaAtual = '';
    function fecharSePopupNativo() {
        const ms = typeof window !== 'undefined' ? window.__JUSGOV_POPUP_MINISTATUS__ : null;
        const ehFlut = Boolean((ms && typeof ms.estaFlutuante === 'function' && ms.estaFlutuante()) || (typeof location !== 'undefined' && String(location.search || '').includes('flutuante=1')));
        if (!ehFlut && typeof window !== 'undefined' && typeof window.close === 'function') {
            try { window.close(); } catch (_) { }
        }
    }
    /* ADR-259: Em modo flutuante (?flutuante=1), resolve sempre a aba real na janela normal (nunca a própria popup.html) */
    function consultarAbaRealPopup(callback) {
        if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') { callback([]); return; }
        const ms = typeof window !== 'undefined' ? window.__JUSGOV_POPUP_MINISTATUS__ : null;
        const ehFlut = (ms && typeof ms.estaFlutuante === 'function' && ms.estaFlutuante()) || (typeof location !== 'undefined' && location.search.includes('flutuante=1'));
        if (ehFlut) {
            const tabAlvo = (ms && typeof ms.obterTabIdAlvo === 'function' && ms.obterTabIdAlvo()) || Number(new URLSearchParams(location.search).get('tabId') || 0);
            if (tabAlvo > 0 && typeof chrome.tabs.get === 'function') {
                chrome.tabs.get(tabAlvo, (t) => {
                    if (!chrome.runtime.lastError && t && t.id && !String(t.url || '').includes('src/cfg/popup.html')) { callback([t]); return; }
                    chrome.tabs.query({ active: true, windowType: 'normal' }, (ts) => { if (chrome.runtime) void chrome.runtime.lastError; callback(ts || []); });
                });
                return;
            }
            chrome.tabs.query({ active: true, windowType: 'normal' }, (ts) => { if (chrome.runtime) void chrome.runtime.lastError; callback(ts || []); });
            return;
        }
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (!chrome.runtime.lastError && Array.isArray(tabs) && tabs[0] && (tabs[0].url || tabs[0].pendingUrl)) { callback(tabs); return; }
            chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tsFb) => { if (chrome.runtime) void chrome.runtime.lastError; callback(tsFb || []); });
        });
    }
    let tabIdAbaAtual = null;
    let windowIdAbaAtual = null;

    /* ADR-066: Abre o Chrome Side Panel nativo de forma síncrona dentro do gesto do usuário do Popup (100% compatível com MV3) */
    function abrirPainelLateralNativoPopup(modoInicial = 'dividir', contextoId = '', autoStartDebug = false) {
        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const pSpPop = chrome.storage.local.set({
                    jusgovSidePanelModo: modoInicial,
                    jusgovSidePanelDebugAlvo: { contextoId: contextoId || '', tabId: tabIdAbaAtual || 0, autoStart: Boolean(autoStartDebug), ts: Date.now() }
                });
                if (pSpPop && typeof pSpPop.catch === 'function') pSpPop.catch(() => { });
            }
        } catch (_) { }
        /* ADR-071 / ADR-075: Habilita o Side Panel em TODA a família (guia Pai + TODAS as Filhas + Studio) e abre mirando na guia Pai */
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            _comEnviarRuntime({
                acao: 'AUTOMATE_ATIVAR_FAMILIA_SIDEPANEL',
                tabId: tabIdAbaAtual,
                contextoId: contextoId || '',
                modoInicial,
                autoStart: Boolean(autoStartDebug)
            }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
        }
        if (typeof chrome !== 'undefined' && chrome.sidePanel && typeof chrome.sidePanel.setOptions === 'function' && tabIdAbaAtual) {
            chrome.sidePanel.setOptions({ tabId: tabIdAbaAtual, path: 'src/cfg/sidepanel.html', enabled: true }).catch(() => { });
        }
        /* BUG-235: Prefere tabId (casando com setOptions({ tabId })) para nao abrir e fechar no 1o clique */
        const alvoSp = tabIdAbaAtual ? { tabId: tabIdAbaAtual } : (windowIdAbaAtual ? { windowId: windowIdAbaAtual } : null);
        if (typeof chrome !== 'undefined' && chrome.sidePanel && typeof chrome.sidePanel.open === 'function' && alvoSp) {
            chrome.sidePanel.open(alvoSp)
                .then(() => { setTimeout(fecharSePopupNativo, 80); })
                .catch(() => {
                    if (windowIdAbaAtual && alvoSp.tabId) {
                        chrome.sidePanel.open({ windowId: windowIdAbaAtual })
                            .then(() => { setTimeout(fecharSePopupNativo, 60); })
                            .catch(() => {
                                _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_SIDEPANEL', tabId: tabIdAbaAtual, windowId: windowIdAbaAtual, modoInicial, contextoId, autoStart: autoStartDebug }, () => { if (chrome.runtime) void chrome.runtime.lastError; fecharSePopupNativo(); });
                            });
                    } else {
                        _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_SIDEPANEL', tabId: tabIdAbaAtual, windowId: windowIdAbaAtual, modoInicial, contextoId, autoStart: autoStartDebug }, () => { if (chrome.runtime) void chrome.runtime.lastError; fecharSePopupNativo(); });
                    }
                });
            return;
        }
        if (typeof chrome !== 'undefined' && chrome.runtime) {
            _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_SIDEPANEL', tabId: tabIdAbaAtual, windowId: windowIdAbaAtual, modoInicial, contextoId, autoStart: autoStartDebug }, () => { if (chrome.runtime) void chrome.runtime.lastError; fecharSePopupNativo(); });
        }
    }
    let idAbaAtual = 0;
    let hostnameAbaAtual = '';
    let mascaraDominioAbaAtual = '';
    let cacheSubOrigensAba = [];
    let subOrigensConsultadasTabId = 0;
    let capturaRedeOrigensAtiva = false;
    let cacheUrlsTurbo = [];
    let cacheUrlsTurboExcecoes = (typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES)) ? [...JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES] : [];
    let modoOperacionalAtual = 'global';

    /*
     * FUNCAO: adicionarOuvinteSeguro
     * OBJETIVO DE RECONSTRUCAO: Impedir excecoes fatais "TypeError: Cannot read
     * properties of null (reading 'addEventListener')" verificando a existencia
     * fisica da referencia DOM antes de acoplar o listener.
     */
    function adicionarOuvinteSeguro(elemento, evento, callback) {
        /* Passo 1.2: Validar se a referencia do elemento nao e nula nem indefinida */
        if (elemento && typeof elemento.addEventListener === 'function') {
            elemento.addEventListener(evento, callback);
        }
    }

    const _popUi = (typeof window !== 'undefined' && window.JusGovPopupUiHelpers) || {};
    const aplicarIndicadorDiscreto = (el, op, txt, al = false) => _popUi.aplicarIndicadorDiscreto && _popUi.aplicarIndicadorDiscreto(el, op, txt, al);
    const inicializarGruposColapsaveisPopup = () => _popUi.inicializarGruposColapsaveisPopup && _popUi.inicializarGruposColapsaveisPopup();
    const atualizarIconeBotaoBarraAutomatePopup = (vis = true) => _popUi.atualizarIconeBotaoBarraAutomatePopup && _popUi.atualizarIconeBotaoBarraAutomatePopup(btnRestaurarBarraAutomatePopup, vis);
    const renderizarSeletorPerfisPopup = (lista, ativo) => _popUi.renderizarSeletorPerfisPopup && _popUi.renderizarSeletorPerfisPopup(selectPerfilPopup, lista, ativo);

    let cacheSchemaAutomatePopup = null;

    /* Abrir Studio Automate Nova Aba na interface do usuario */
    function abrirStudioAutomateNovaAba(opcoes = {}) {
        const qs = new URLSearchParams();
        if (urlAbaAtual) qs.set('url', urlAbaAtual);
        if (hostnameAbaAtual) qs.set('host', hostnameAbaAtual);
        if (opcoes.contextoId) qs.set('ctx', opcoes.contextoId);
        if (opcoes.novoContexto) qs.set('novoContexto', '1');
        const sufixo = qs.toString() ? ('?' + qs.toString()) : '';
        const urlAlvo = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
            ? chrome.runtime.getURL('src/mod-automate/automate-studio.html' + sufixo)
            : ('../mod-automate/automate-studio.html' + sufixo);
        if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.create === 'function') {
            chrome.tabs.create({ url: urlAlvo, active: true });
        } else {
            window.open(urlAlvo, '_blank');
        }
        fecharSePopupNativo();
    }

    /* Resolver Contextos Fallback Storage Popup no escopo do modulo */
    async function resolverContextosFallbackStoragePopup(urlAlvo) {
        if (!urlAlvo || /^(?:chrome|edge|about|devtools|chrome-extension):/i.test(urlAlvo)) return [];
        try {
            if (!cacheSchemaAutomatePopup) {
                try {
                    const extrairContextosLeveMd = (textoMd) => {
                        const saida = [];
                        const linhas = String(textoMd || '').replace(/\r\n?/g, '\n').split('\n');
                        let atual = null;
                        let emCabecalho = false;
                        let emSubAutomacoes = false;
                        for (let i = 0; i < linhas.length; i++) {
                            const ln = linhas[i].trim();
                            if (/^#\s*(?:Contexto|Classe):/i.test(ln)) {
                                emSubAutomacoes = false;
                                const restoC = ln.replace(/^#\s*(?:Contexto|Classe):/i, '').trim();
                                const pHif = restoC.indexOf(' - ');
                                const idCtxLeve = (pHif >= 0 ? restoC.slice(0, pHif) : restoC).trim();
                                const nomeCtxLeve = (pHif >= 0 ? restoC.slice(pHif + 3) : idCtxLeve).trim();
                                atual = { id: idCtxLeve, nome: nomeCtxLeve, habilitado: true, urlsBase: [], dominiosAutoAtivacao: [], escopoExecucao: 'global_browser', modoPartida: 'manual_guia', permitirExecucoesParalelas: false, temTelaConfiguracao: false, _qtdRotinasLeve: 0, subAutomacoes: [] };
                                emCabecalho = true;
                                saida.push(atual);
                                continue;
                            }
                            if (!atual) continue;
                            if (/^###\s+Tela:/i.test(ln)) { atual.temTelaConfiguracao = true; continue; }
                            if (/^##\s+(?:Metodo|Método|Comando|Rotina)/i.test(ln)) { atual._qtdRotinasLeve = (atual._qtdRotinasLeve || 0) + 1; emCabecalho = false; continue; }
                            if (/^##\s+/.test(ln)) {
                                emCabecalho = false;
                                emSubAutomacoes = /^##\s+(?:sub-automa[cç][oõ]es|layers)/i.test(ln);
                                if (/parametros\s+de\s+inicializa|parâmetros\s+de\s+inicializa/i.test(ln)) atual.temTelaConfiguracao = true;
                                continue;
                            }
                            if (emSubAutomacoes && ln.startsWith('|')) {
                                const cels = ln.split('|').slice(1, -1).map((x) => x.trim());
                                if (cels.length >= 2 && !/^:?---/.test(cels[0]) && cels[0].toLowerCase() !== 'id') {
                                    const eh13 = cels.length >= 13;
                                    const vAtv = (eh13 ? cels[12] : (cels[8] || 'true')).toLowerCase();
                                    atual.subAutomacoes.push({
                                        id: cels[0], nome: cels[1] || cels[0],
                                        grupo: (cels[2] && cels[2] !== '-') ? cels[2] : '',
                                        main: (cels[3] && cels[3] !== '-') ? cels[3] : '',
                                        dialogoInicialId: (cels[4] && cels[4] !== '-') ? cels[4] : '',
                                        modoPartida: eh13 && cels[5] !== '-' ? cels[5] : atual.modoPartida,
                                        escopoExecucao: eh13 && cels[6] !== '-' ? cels[6] : atual.escopoExecucao,
                                        cicloMain: eh13 && cels[7] !== '-' ? cels[7] : atual.cicloMain,
                                        permitirConcorrencia: eh13 ? (cels[8].toLowerCase() === 'true') : false,
                                        ativo: vAtv !== 'false'
                                    });
                                }
                                continue;
                            }
                            const mProp = ln.match(/^-\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
                            if (!mProp) continue;
                            const k = mProp[1].trim();
                            const v = mProp[2].trim();
                            if (k === 'dialogoInicialId' && v && v !== '-') { atual.temTelaConfiguracao = true; continue; }
                            if (k === 'modoPadrao' && v) { atual.modoPadrao = v; continue; }
                            if (!emCabecalho) continue;
                            if (k === 'habilitado') atual.habilitado = v.toLowerCase() !== 'false';
                            else if (k === 'herda') atual.herda = v.trim();
                            else if (k === 'somenteBase') atual.somenteBase = v.toLowerCase() === 'true';
                            else if (k === 'urlsBase') atual.urlsBase = v.split('|').map((s) => s.trim()).filter(Boolean);
                            else if (k === 'dominiosAutoAtivacao') atual.dominiosAutoAtivacao = v.split('|').map((s) => s.trim()).filter(Boolean);
                            else if (k === 'escopoExecucao') atual.escopoExecucao = v;
                            else if (k === 'cicloMain') atual.cicloMain = v;
                            else if (k === 'modoPartida') atual.modoPartida = v;
                            else if (k === 'permitirExecucoesParalelas') atual.permitirExecucoesParalelas = v.toLowerCase() === 'true';
                            else if (k === 'sempreAtivo') atual.sempreAtivo = v.toLowerCase() === 'true';
                        }
                        /* Mantem subAutomacoes no contexto base para expandir APOS mesclar edicoes do usuario */
                        return saida;
                    };
                    const rPacs = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function')
                        ? await new Promise((res) => _comEnviarRuntime({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (x) => res(chrome.runtime.lastError ? null : x)))
                        : null;
                    const ctxsPac = [];
                    const vistos = new Set();
                    const addCtx = (cOrig) => {
                        if (!cOrig || !cOrig.id) return;
                        let c = cOrig;
                        let idFinal = String(c.id);
                        if (vistos.has(idFinal)) {
                            let nDup = 2;
                            while (vistos.has(idFinal + '_' + nDup)) nDup++;
                            idFinal = idFinal + '_' + nDup;
                            c = Object.assign({}, c, { id: idFinal, nome: String(c.nome || c.id).trim() + ' (' + nDup + ')' });
                        }
                        vistos.add(idFinal);
                        ctxsPac.push(c);
                    };
                    if (rPacs && rPacs.ok && Array.isArray(rPacs.itens)) {
                        rPacs.itens.forEach((it) => {
                            if (it && it.tipo === 'md' && it.texto) extrairContextosLeveMd(it.texto).forEach(addCtx);
                            else if (it && it.tipo === 'json' && !it.erroCarga && it.dados && Array.isArray(it.dados.contextos)) it.dados.contextos.forEach(addCtx);
                        });
                    }
                    cacheSchemaAutomatePopup = { contextos: ctxsPac };
                } catch (_) {
                    cacheSchemaAutomatePopup = { contextos: [] };
                }
            }
            const loc = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local)
                ? await chrome.storage.local.get(['jusgovAutomateContextosUsuario', 'jusgovAutomateContextosExcluidos', 'jusgovAutomateContextosOcultos'])
                : {};
            const excluidos = new Set([].concat(loc && loc.jusgovAutomateContextosExcluidos || [], loc && loc.jusgovAutomateContextosOcultos || []));
            const mapaBruto = new Map();
            const base = (Array.isArray(cacheSchemaAutomatePopup && cacheSchemaAutomatePopup.contextos) ? cacheSchemaAutomatePopup.contextos : []).filter((c) => c && !excluidos.has(c.id));
            const usr = (Array.isArray(loc && loc.jusgovAutomateContextosUsuario) ? loc.jusgovAutomateContextosUsuario : []).filter((c) => c && !excluidos.has(c.id));
            base.forEach((c) => { if (c && c.id) mapaBruto.set(c.id, Object.assign({}, c)); });
            usr.forEach((cu) => { if (cu && cu.id) mapaBruto.set(cu.id, Object.assign({}, mapaBruto.get(cu.id) || {}, cu)); });
            /* Expande Layers (Sub-Automacoes) ativas APOS mesclar overrides salvos no Studio */
            const mapa = new Map();
            mapaBruto.forEach((c) => {
                if (!c || !c.id) return;
                if (Array.isArray(c.subAutomacoes) && c.subAutomacoes.length > 0) {
                    c.subAutomacoes.forEach((sub) => {
                        if (!sub || !sub.id || sub.ativo === false) return;
                        const idLayer = c.id + '::' + sub.id;
                        mapa.set(idLayer, Object.assign({}, c, {
                            id: idLayer,
                            nome: (c.nome || c.id) + ' ▸ ' + (sub.nome || sub.id),
                            nomeCurto: sub.nome || sub.id,
                            _contextoPaiId: c.id,
                            _subAutomacaoId: sub.id,
                            modoPartida: sub.modoPartida || c.modoPartida || 'manual_guia',
                            escopoExecucao: sub.escopoExecucao || c.escopoExecucao || 'guia_mestre',
                            cicloMain: sub.cicloMain || c.cicloMain || 'loop_reativo',
                            permitirConcorrencia: Boolean(sub.permitirConcorrencia === true),
                            permitirExecucoesParalelas: Boolean(sub.permitirConcorrencia === true),
                            temTelaConfiguracao: sub.dialogoInicialId ? (sub.dialogoInicialId !== '-') : c.temTelaConfiguracao,
                            subAutomacoes: []
                        }));
                    });
                } else {
                    mapa.set(c.id, c);
                }
            });

            /* Resolve heranca simples de urlsBase, dominiosAutoAtivacao e temTelaConfiguracao antes de filtrar */
            mapa.forEach((ctx) => {
                let paiId = ctx && ctx.herda;
                const visit = new Set([ctx && ctx.id]);
                while (paiId && !visit.has(paiId) && mapa.has(paiId)) {
                    visit.add(paiId);
                    const pai = mapa.get(paiId);
                    if ((!ctx.urlsBase || ctx.urlsBase.length === 0) && Array.isArray(pai.urlsBase)) ctx.urlsBase = pai.urlsBase.slice();
                    if ((!ctx.dominiosAutoAtivacao || ctx.dominiosAutoAtivacao.length === 0) && Array.isArray(pai.dominiosAutoAtivacao)) ctx.dominiosAutoAtivacao = pai.dominiosAutoAtivacao.slice();
                    if (!ctx.temTelaConfiguracao && pai.temTelaConfiguracao) ctx.temTelaConfiguracao = true;
                    paiId = pai.herda;
                }
            });
            const urlL = urlAlvo.toLowerCase();
            const encontrados = [];
            mapa.forEach((ctx) => {
                if (!ctx || ctx.id === 'navegador_geral' || ctx.habilitado === false || ctx.somenteBase === true || ctx._quebradoCritico === true) return;
                const temRotValida = (Array.isArray(ctx.comandosInternos) && ctx.comandosInternos.length > 0) || Number(ctx._qtdRotinasLeve || 0) > 0;
                if (!temRotValida) return;
                const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                const doms = Array.isArray(ctx.dominiosAutoAtivacao) ? ctx.dominiosAutoAtivacao : [];
                const batePadrao = (pad) => {
                    const p = String(pad || '').trim().toLowerCase().replace(/\/+$/, '');
                    if (!p) return false;
                    const rx = new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i');
                    return rx.test(urlL) || urlL.includes(p.replace(/^\*:\/\//, '').replace(/\*/g, ''));
                };
                const bateBase = bases.some(batePadrao);
                const bateDom = doms.some(batePadrao);
                if (bateBase || bateDom) {
                    const nomeCurto = String(ctx.nomeCurto || ctx.nome || ctx.id).trim().slice(0, 32);
                    const telasC = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
                    const pInitC = (ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {};
                    const temCfgC = Boolean(
                        ctx.temTelaConfiguracao ||
                        Object.keys(telasC).length > 0 ||
                        Boolean(pInitC.dialogoInicialId) ||
                        (pInitC.variaveisIniciais && Object.keys(pInitC.variaveisIniciais).length > 0)
                    );
                    encontrados.push({
                        id: ctx.id,
                        nome: ctx.nome || ctx.id,
                        nomeCurto,
                        escopoExecucao: ctx.escopoExecucao || 'global_browser',
                        modoPartida: ctx.modoPartida || 'manual_guia',
                        temTelaConfiguracao: temCfgC,
                        modoPadrao: String(ctx.modoPadrao || 'Perguntar'),
                        ativo: false,
                        pausado: false,
                        ciclos: 0,
                        inicioTs: 0,
                        guiasFilhasQtd: 0,
                        guiasFilhasResumos: []
                    });
                }
            });
            return encontrados;
        } catch (_) {
            return [];
        }
    }

    /* Rotina auxiliar: formatar duracao curta popup */
    function formatarDuracaoCurtaPopup(inicioTs) {
        if (!inicioTs || inicioTs <= 0) return '00:00';
        const seg = Math.max(0, Math.floor((Date.now() - Number(inicioTs)) / 1000));
        const m = String(Math.floor(seg / 60)).padStart(2, '0');
        const s = String(seg % 60).padStart(2, '0');
        return `${m}:${s}`;
    }

    /* ADR-081 / UX-72: Minipopup enxuto - SOMENTE BOTÕES sincronizados 100% com o Depurador/Side Panel!
     * Todas as informações de debug, ciclos, guias filhas, outras guias mãe e dormindo vivem no Painel Lateral. */
    let ultimoTemContextosAutomatePopup = false;
    let painelAutomateConsultadoPopup = false;
    let roboExpandiuManualPopup = false;

    /* ADR-092 / BUG-169: Regra estrita de visibilidade do Minipopup:
     * - Quando houver match em >= 1 contexto da página (`temCtx === true`):
     *     robô SEMPRE oculto; grupo Automação SEMPRE visível e EXPANDIDO (pronto para Play).
     * - Quando NÃO houver match (`temCtx === false`):
     *     robô visível (para abrir manualmente); grupo oculto até clicar no robô. */
    function aplicarVisibilidadeRoboVsGrupoAutomate(temCtx) {
        painelAutomateConsultadoPopup = true;
        ultimoTemContextosAutomatePopup = Boolean(temCtx);
        const mostrarGrupo = Boolean(temCtx || roboExpandiuManualPopup);

        if (temCtx && checkAutomatePje && !checkAutomatePje.checked) {
            checkAutomatePje.checked = true;
        }
        if (containerAutomatePje) {
            containerAutomatePje.style.display = mostrarGrupo ? 'flex' : 'none';
            if (temCtx) {
                containerAutomatePje.dataset.forcarExpandidoMatch = '1';
                delete containerAutomatePje.dataset.usuarioFechou;
                containerAutomatePje.classList.remove('colapsado');
                containerAutomatePje.dataset.fixado = '1';
                const cabAuto = containerAutomatePje.querySelector('.grupo-cabecalho');
                if (cabAuto) cabAuto.setAttribute('aria-expanded', 'true');
            } else {
                delete containerAutomatePje.dataset.forcarExpandidoMatch;
                if (mostrarGrupo) {
                    containerAutomatePje.classList.remove('colapsado');
                    containerAutomatePje.dataset.fixado = '1';
                    const cabAuto = containerAutomatePje.querySelector('.grupo-cabecalho');
                    if (cabAuto) cabAuto.setAttribute('aria-expanded', 'true');
                } else {
                    containerAutomatePje.classList.add('colapsado');
                    containerAutomatePje.dataset.fixado = '0';
                    const cabAuto = containerAutomatePje.querySelector('.grupo-cabecalho');
                    if (cabAuto) cabAuto.setAttribute('aria-expanded', 'false');
                }
            }
        }
        if (barraAcoesAutomatePopup) barraAcoesAutomatePopup.style.display = mostrarGrupo ? 'flex' : 'none';
        if (btnIconeAutomateDesativado) {
            btnIconeAutomateDesativado.style.display = mostrarGrupo ? 'none' : 'inline-flex';
            btnIconeAutomateDesativado.title = 'Sem automação para esta página - clique para exibir controles de Automação';
        }
        if (grupoInativosPopup) grupoInativosPopup.style.display = mostrarGrupo ? 'none' : 'inline-flex';
        const opAtual = Boolean(temCtx || (checkAutomatePje && checkAutomatePje.checked) || roboExpandiuManualPopup);
        aplicarIndicadorDiscreto(
            iconeStatusAutomate,
            opAtual,
            temCtx
                ? 'Automação disponível nesta página'
                : 'Sem automações nesta página - clique aqui para desabilitar o grupo e voltar ao ícone do robô'
        );
    }

    /* Renderizar Painel Contextos Automate Popup na interface do usuario */
    function renderizarPainelContextosAutomatePopup(painel) {
        if (!listaContextosAutomatePopup) return;
        while (listaContextosAutomatePopup.firstChild) {
            listaContextosAutomatePopup.removeChild(listaContextosAutomatePopup.firstChild);
        }
        const ehUrlJanelaFilhaPopup = /listAutosDigitais\.seam|ConsultaProcesso\/Detalhe\//i.test(String(urlAbaAtual || ''));
        const ehGuiaFilhaPopup = Boolean(ehUrlJanelaFilhaPopup || (painel && (painel.ehAbaFilha === true || painel.papelGuia === 'filha' || (Number(painel.tabMestreId || 0) > 0 && Number(painel.tabMestreId || 0) !== Number(tabIdAbaAtual || 0)))));
        const contextosBrutos = (painel && Array.isArray(painel.contextos)) ? painel.contextos : [];
        /* Nas guias filhas nao exibir nenhuma automacao alem da atual que esta rodando */
        const rodandoLista = contextosBrutos.filter((c) => Boolean(c && (c.ativo || c.debugAtivo)));
        /* Se a guia filha estiver em refresh transitorio sem estado ativo reportado, preserva contextosBrutos para nao ocultar o painel e virar robo */
        const contextos = ehGuiaFilhaPopup
            ? (rodandoLista.length > 0 ? rodandoLista : contextosBrutos)
            : (rodandoLista.length > 0
                ? contextosBrutos.filter((c) => {
                    if (!c) return false;
                    if (c.ativo || c.debugAtivo) return true;
                    return rodandoLista.every((r) => Boolean(r.permitirConcorrencia)) && Boolean(c.permitirConcorrencia);
                })
                : contextosBrutos);
        const temCtx = contextos.length > 0;
        listaContextosAutomatePopup.style.display = 'flex';
        aplicarVisibilidadeRoboVsGrupoAutomate(temCtx);

        /* UX-104: Botão de olho removido; bolinha gerenciada automaticamente no Play e nas filhas */

        /* ROOT-26: Subtítulo redundante ('1 contexto') removido - controles integrados ao cabeçalho expandido */

        if (!temCtx) {
            const boxVazio = document.createElement('div');
            boxVazio.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;padding:3px 5px;border-radius:5px;background:var(--fundo-subcartao);border:1px solid var(--borda-padrao);';
            const btnDbgLivre = document.createElement('button');
            btnDbgLivre.type = 'button';
            btnDbgLivre.className = 'btn-modo';
            btnDbgLivre.style.cssText = 'padding:2px 6px;font-size:10px;background:#895503;border-color:#b87304;color:#fef3c7;flex:1;';
            btnDbgLivre.textContent = '🐞 Abrir Depurador';
            btnDbgLivre.title = 'Abrir Painel Lateral (Debug Livre nesta guia)';
            btnDbgLivre.addEventListener('click', () => abrirPainelLateralNativoPopup('debug', '', false));
            boxVazio.appendChild(btnDbgLivre);
            if (hostnameAbaAtual) {
                const btnCriar = document.createElement('button');
                btnCriar.type = 'button';
                btnCriar.className = 'btn-modo modo-url ativo';
                btnCriar.style.cssText = 'padding:2px 6px;font-size:10px;white-space:nowrap;flex:0 0 auto;';
                btnCriar.textContent = '+ Contexto';
                btnCriar.title = `Criar novo contexto para ${urlAbaAtual || hostnameAbaAtual}`;
                btnCriar.addEventListener('click', () => abrirStudioAutomateNovaAba({ novoContexto: true }));
                boxVazio.appendChild(btnCriar);
            }
            listaContextosAutomatePopup.appendChild(boxVazio);
            return;
        }

        contextos.forEach((ctx) => {
            const rodando = Boolean(ctx.ativo || ctx.debugAtivo);
            const pausado = Boolean(ctx.pausado || ctx.debugPausado);
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 6px;border-radius:5px;background:' + (rodando ? 'var(--verde-fundo)' : 'var(--fundo-subcartao)') + ';border:1px solid ' + (rodando ? 'var(--verde-ativo)' : 'var(--borda-padrao)') + ';';

            const lblNome = document.createElement('span');
            lblNome.style.cssText = 'font-size:10.5px;font-weight:600;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.2px;color:var(--texto-principal);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;';
            lblNome.textContent = (rodando ? (pausado ? '⏸ ' : '● ') : '🏛️ ') + (ctx.nomeCurto || ctx.nome || ctx.id);
            lblNome.title = ctx.nome || ctx.id;
            row.appendChild(lblNome);

            const grpBtns = document.createElement('div');
            grpBtns.style.cssText = 'display:inline-flex;align-items:center;gap:3px;flex-shrink:0;';


            if (!ctx.ehSubtelaFilhaPassiva && !ehGuiaFilhaPopup) {
                /* Botão inteligente Play <-> Parar 100% sincronizado com Monitor e Debug! */
                const escopoCtx = ctx.escopoExecucao === 'apenas_principal' ? 'apenas_principal' : (ctx.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser');
                const btnPlayStop = document.createElement('button');
                btnPlayStop.type = 'button';
                btnPlayStop.className = rodando ? 'btn-modo perigo ativo' : 'btn-modo ativo';
                btnPlayStop.style.cssText = 'padding:2px 6px;font-size:10px;min-width:24px;line-height:1.1;';
                btnPlayStop.textContent = rodando ? '■' : '▶';
                btnPlayStop.title = rodando
                    ? `Parar automação e depuração de "${ctx.nome}"`
                    : `Iniciar "${ctx.nome}" imediatamente`;
                btnPlayStop.addEventListener('click', (evPlay) => {
                    if (evPlay) { evPlay.preventDefault(); evPlay.stopPropagation(); }
                    if (btnPlayStop.disabled) return;
                    btnPlayStop.disabled = true;
                    const obterTabIdAlvoPopup = (cbTab) => {
                        if (Number(tabIdAbaAtual) > 0) { cbTab(Number(tabIdAbaAtual)); return; }
                        consultarAbaRealPopup((tabs) => {
                            const tId = (tabs && tabs[0] && tabs[0].id) ? Number(tabs[0].id) : 0;
                            if (tId > 0) tabIdAbaAtual = tId;
                            cbTab(tId);
                        });
                        return;
                    };
                    if (rodando) {
                        btnPlayStop.textContent = '⏳';
                        obterTabIdAlvoPopup((tId) => {
                            if (tId > 0) {
                                _comEnviarRuntime({ acao: 'AUTOMATE_PARAR_CONTEXTO', tabId: tId, tabAlvoId: tId, contextoId: ctx.id }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                            }
                            _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: ctx.id, tabId: tId }, () => {
                                if (chrome.runtime) void chrome.runtime.lastError;
                                btnPlayStop.disabled = false;
                                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 140);
                            });
                        });
                    } else {
                        /* Roteia Play direto ao Coordenador Offscreen (fonte unica Dual-Plane) */
                        const deveAbrirTelaInicial = Boolean(ctx.temTelaConfiguracao && (String(ctx.modoPadrao || 'Perguntar').toLowerCase() === 'perguntar' || !ctx.configuradoNaSessao));
                        btnPlayStop.textContent = '⏳';
                        obterTabIdAlvoPopup((tId) => {
                            let timerFechar = 0;
                            let respondeu = false;
                            if (deveAbrirTelaInicial) timerFechar = setTimeout(() => { if (!respondeu) fecharSePopupNativo(); }, 180);
                            _comEnviarRuntime({
                                acao: 'AUTOMATE_PLAY_CONTEXTO',
                                tabId: tId,
                                tabAlvoId: tId,
                                url: urlAbaAtual || '',
                                contextoId: ctx.id,
                                escopoExecucao: escopoCtx,
                                pularDialogo: !deveAbrirTelaInicial
                            }, (respPlay) => {
                                respondeu = true;
                                const errRt = chrome.runtime && chrome.runtime.lastError;
                                btnPlayStop.disabled = false;
                                if (errRt || !respPlay || respPlay.ok === false || respPlay.semRotina) {
                                    if (timerFechar) clearTimeout(timerFechar);
                                    const msgErr = (respPlay && respPlay.erro) || (respPlay && respPlay.semRotina ? 'Nenhuma rotina ativa neste contexto.' : (errRt ? errRt.message : 'Falha ao iniciar automação.'));
                                    btnPlayStop.textContent = (respPlay && respPlay.semRotina) ? '⚠ Sem rotina' : '⚠ Erro';
                                    btnPlayStop.title = msgErr;
                                    setTimeout(() => { btnPlayStop.textContent = '▶'; consultarEstadoBarraAutomateAbaAtiva(); }, 1800);
                                    return;
                                }
                                if (deveAbrirTelaInicial) {
                                    if (!respPlay.cancelado) setTimeout(fecharSePopupNativo, 60);
                                    else consultarEstadoBarraAutomateAbaAtiva();
                                    return;
                                }
                                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 140);
                            });
                        });
                    }
                });
                grpBtns.appendChild(btnPlayStop);
            }

            /* Mantem apenas ⚙ nos contextos que possuem tela de configuracao (debug e studio ficam unicos no cabecalho) */
            const abreTelaNoPlay = String(ctx.modoPadrao || 'Perguntar').trim().toLowerCase() === 'perguntar';
            const exibirBotaoCfg = Boolean(!ctx.ehSubtelaFilhaPassiva && !ehGuiaFilhaPopup && ctx.temTelaConfiguracao && (rodando || !abreTelaNoPlay));
            if (exibirBotaoCfg) {
                const btnCfgCtx = document.createElement('button');
                btnCfgCtx.type = 'button';
                btnCfgCtx.className = 'btn-modo modo-url ativo';
                btnCfgCtx.style.cssText = 'padding:2px 5px;font-size:9.5px;';
                btnCfgCtx.textContent = '⚙';
                btnCfgCtx.title = `Parâmetros de "${ctx.nome}"`;
                btnCfgCtx.addEventListener('click', () => {
                    _comEnviarRuntime({ acao: 'AUTOMATE_ABRIR_DIALOGO_CFG', tabId: tabIdAbaAtual, tabAlvoId: tabIdAbaAtual, url: urlAbaAtual || '', contextoId: ctx.id }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    setTimeout(fecharSePopupNativo, 80);
                });
                grpBtns.appendChild(btnCfgCtx);
            }

            row.appendChild(grpBtns);
            if (!rodando) {
                listaContextosAutomatePopup.appendChild(row);
            } else {
                const wrapCtxExec = document.createElement('div');
                wrapCtxExec.style.cssText = 'display:flex;flex-direction:column;gap:2px;width:100%;';
                wrapCtxExec.appendChild(row);

                /* Nova linha condensada com escopo padronizado da guia (Mestre ## / Filha ##.$$) */
                const numMestreExib = Number((painel && painel.numeroMestre) || 1);
                const numFilhaExib = Number((painel && painel.numeroFilha) || 1);
                const lnEscopo = document.createElement('div');
                lnEscopo.style.cssText = 'font-size:9px;font-weight:400;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;padding:0 6px;color:var(--texto-secundario);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                lnEscopo.textContent = ehGuiaFilhaPopup
                    ? `Escopo: Filha ${numMestreExib}.${numFilhaExib}`
                    : `Escopo: Guia-Mestre Local ${numMestreExib}`;
                wrapCtxExec.appendChild(lnEscopo);

                /* UX-104 / FEAT-169: Linha minima condensada (sem negrito/italico/sublinhado) + bolinha controlada por JusGovInterfaceUsuario */
                const linInfo = document.createElement('div');
                linInfo.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;padding:1px 6px 2px 6px;';
                const txtMin = document.createElement('span');
                txtMin.style.cssText = 'font-size:9px;font-weight:400;font-style:normal;text-decoration:none;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.15px;color:var(--texto-secundario);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;';
                const partesMin = [];
                if (ctx.debugAtivo) partesMin.push(pausado ? 'Debug pausado' : 'Debug');
                else if (pausado) partesMin.push('Pausado');
                else if (ctx.modo) partesMin.push(String(ctx.modo));
                if (ctx.inicioTs) partesMin.push(formatarDuracaoCurtaPopup(ctx.inicioTs));
                const alvoCurto = String(ctx.ultimoAlvo || ctx.ultimoSubstatus || '').trim();
                if (alvoCurto) partesMin.push(alvoCurto.slice(0, 38));
                if (Number(ctx.guiasFilhasQtd || 0) > 0) partesMin.push(`${ctx.guiasFilhasQtd}f`);
                txtMin.textContent = partesMin.join(' · ') || 'Executando';

                const statusChaveCtx = pausado
                    ? 'pausado'
                    : (ctx.debugAtivo ? 'debug' : (String(ctx.modo || '').toLowerCase() === 'silente' ? 'silente' : 'executando'));
                const uiCtlPop = (typeof window !== 'undefined' && window.JusGovInterfaceUsuario) ? window.JusGovInterfaceUsuario : null;
                let dotMin = null;
                const emIdleCtx = Boolean(pausado || !ctx.trabalhandoAtivo);
                if (uiCtlPop && typeof uiCtlPop.criarIndicadorStatus === 'function') {
                    dotMin = uiCtlPop.criarIndicadorStatus({
                        id: `popup_ctx_${ctx.id}`,
                        status: statusChaveCtx,
                        emIdle: emIdleCtx,
                        tamanhoPx: 8,
                        origem: 'popup',
                        title: emIdleCtx ? 'Online em idle (aguardando evento · clique para atualizar)' : 'Trabalhando ativamente (clique para atualizar)',
                        onRefresh: () => consultarEstadoBarraAutomateAbaAtiva()
                    });
                } else {
                    dotMin = document.createElement('span');
                    dotMin.style.cssText = 'display:inline-block;width:7px;height:7px;border-radius:999px;background:#14b8a6;flex-shrink:0;cursor:pointer;';
                    dotMin.addEventListener('click', () => consultarEstadoBarraAutomateAbaAtiva());
                }
                linInfo.append(txtMin, dotMin);
                wrapCtxExec.appendChild(linInfo);

                /* Rotinas Externas compativeis com a janela atual (executam em paralelo com o contexto rodando) */
                const rotsExt = Array.isArray(ctx.rotinasExternas) ? ctx.rotinasExternas : [];
                if (rotsExt.length > 0) {
                    const boxExt = document.createElement('div');
                    boxExt.style.cssText = 'display:flex;flex-direction:column;gap:2px;margin:2px 2px 1px 8px;padding:2px 0 2px 6px;border-left:2px solid #38bdf8;';
                    rotsExt.forEach((rot) => {
                        const rowExt = document.createElement('div');
                        rowExt.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:4px;padding:2px 5px;border-radius:4px;background:var(--fundo-subcartao);border:1px solid var(--borda-padrao);';
                        const lblExt = document.createElement('span');
                        lblExt.style.cssText = 'font-size:9.5px;font-weight:500;font-family:"Consolas","Segoe UI",sans-serif;color:var(--texto-principal);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;';
                        lblExt.textContent = (rot.primaria ? '⚡ ' : '🔧 ') + (rot.id || rot.nome) + '()';
                        lblExt.title = `Executar "${rot.nome || rot.id}" em paralelo com "${ctx.nome || ctx.id}"`;
                        const btnExtPlay = document.createElement('button');
                        btnExtPlay.type = 'button';
                        btnExtPlay.className = 'btn-modo ativo';
                        btnExtPlay.style.cssText = 'padding:1px 6px;font-size:9.5px;min-width:22px;line-height:1.1;flex-shrink:0;';
                        btnExtPlay.textContent = rot.executando ? '⏳' : '▶';
                        btnExtPlay.disabled = Boolean(rot.executando);
                        btnExtPlay.addEventListener('click', (evExt) => {
                            if (evExt) { evExt.preventDefault(); evExt.stopPropagation(); }
                            if (btnExtPlay.disabled) return;
                            btnExtPlay.disabled = true;
                            btnExtPlay.textContent = '⏳';
                            _comEnviarRuntime({
                                acao: 'AUTOMATE_EXECUTAR_ROTINA_EXTERNA',
                                tabId: tabIdAbaAtual,
                                tabAlvoId: tabIdAbaAtual,
                                url: urlAbaAtual || '',
                                contextoId: ctx.id,
                                rotinaId: rot.id
                            }, (respExt) => {
                                const errRt = chrome.runtime && chrome.runtime.lastError;
                                if (errRt || !respExt || respExt.ok === false) {
                                    btnExtPlay.textContent = '⚠ Erro';
                                    btnExtPlay.title = (respExt && respExt.erro) || (errRt ? errRt.message : 'Falha ao executar rotina externa.');
                                    setTimeout(() => { btnExtPlay.disabled = false; btnExtPlay.textContent = '▶'; }, 1500);
                                    return;
                                }
                                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 160);
                            });
                        });
                        rowExt.append(lblExt, btnExtPlay);
                        boxExt.appendChild(rowExt);
                    });
                    wrapCtxExec.appendChild(boxExt);
                }

                listaContextosAutomatePopup.appendChild(wrapCtxExec);
            }
        });
    }

    /* Executa rotina operacional: enviar mensagem automate direta popup */
    function enviarMensagemAutomateDiretaPopup(payloadMsg, cb = null) {
        const executarComTab = (tabId) => {
            if (!tabId) {
                if (typeof cb === 'function') cb({ ok: false, erro: 'aba_nao_encontrada' });
                return;
            }
            const msgLimpa = Object.assign({}, payloadMsg);
            const fecharApos = Boolean(msgLimpa.fecharPopupAposEntrega);
            delete msgLimpa.fecharPopupAposEntrega;

            let jaNotificouFechar = false;
            const notificarEntregaModal = () => {
                if (fecharApos && !jaNotificouFechar) {
                    jaNotificouFechar = true;
                    if (typeof cb === 'function') cb({ ok: true, entregue: true });
                }
            };

            const enviarComInjecaoGarantida = () => {
                if (fecharApos) {
                    setTimeout(notificarEntregaModal, 180);
                }
                _comEnviarAba(tabId, msgLimpa, (resp) => {
                    const errAba = chrome.runtime && chrome.runtime.lastError;
                    if (!errAba && resp) {
                        if (!jaNotificouFechar && typeof cb === 'function') cb(resp);
                        return;
                    }
                    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        _comEnviarRuntime({
                            acao: 'AUTOMATE_GARANTIR_INJECAO_ABA',
                            tabId,
                            ativo: true,
                            restaurarBarra: msgLimpa.acao === 'AUTOMATE_PLAY_CONTEXTO',
                            expandirBarra: false
                        }, () => {
                            if (chrome.runtime) void chrome.runtime.lastError;
                            setTimeout(() => {
                                if (fecharApos) setTimeout(notificarEntregaModal, 180);
                                _comEnviarAba(tabId, msgLimpa, (r2) => {
                                    if (chrome.runtime) void chrome.runtime.lastError;
                                    if (!jaNotificouFechar && typeof cb === 'function') cb(r2 || { ok: false });
                                });
                            }, 160);
                        });
                        return;
                    }
                    if (!jaNotificouFechar && typeof cb === 'function') cb({ ok: false });
                });
            };

            enviarComInjecaoGarantida();
        };

        if (Number(tabIdAbaAtual) > 0) {
            executarComTab(Number(tabIdAbaAtual));
            return;
        }
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) {
            if (typeof cb === 'function') cb({ ok: false });
            return;
        }
        consultarAbaRealPopup((tabs) => {
            const tabId = tabs && tabs[0] && tabs[0].id ? Number(tabs[0].id) : 0;
            if (tabId > 0) tabIdAbaAtual = tabId;
            executarComTab(tabId);
        });
    }

    /* ADR-013: Minipopup assina seletivamente SOMENTE o topico 'estado' do Monitoramento Global (zero compilador/debugger) */
    let _portaObserverPopup = null;
    /* Rotina auxiliar: conectar observer estado popup */
    function conectarObserverEstadoPopup() {
        if (_portaObserverPopup) return;
        if (typeof window !== 'undefined' && typeof window.JusGovUiSyncCliente === 'function') {
            _portaObserverPopup = new window.JusGovUiSyncCliente({
                perfil: 'popup',
                topicos: ['estado', 'saude_completa', 'watchdog'],
                onQuadroRender: (flags) => {
                    if ((flags.includes('estado') || flags.includes('saude_completa') || flags.includes('visibilidade')) && typeof consultarEstadoBarraAutomateAbaAtiva === 'function') {
                        consultarEstadoBarraAutomateAbaAtiva();
                    }
                }
            });
            _portaObserverPopup.conectar();
            return;
        }
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return;
        try {
            const p = chrome.runtime.connect({ name: 'JUSGOV_OBSERVER::popup' });
            _portaObserverPopup = p;
            p.onMessage.addListener((msg) => {
                if (!msg || !msg.__jusgovObserver || msg.topico !== 'estado') return;
                if (typeof consultarEstadoBarraAutomateAbaAtiva === 'function') consultarEstadoBarraAutomateAbaAtiva();
            });
            p.onDisconnect.addListener(() => { _portaObserverPopup = null; });
        } catch (_) { }
    }
    conectarObserverEstadoPopup();
    if (typeof window !== 'undefined' && window.JusGovInterfaceUsuario && typeof window.JusGovInterfaceUsuario.registrarOuvinteRefresh === 'function') {
        window.JusGovInterfaceUsuario.registrarOuvinteRefresh('popup_automate', () => consultarEstadoBarraAutomateAbaAtiva());
    }

        /* Consultar Estado Barra Automate Aba Ativa no escopo do modulo */
        let seqConsultaAutomatePopup = 0;
        function consultarEstadoBarraAutomateAbaAtiva() {
            const minhaSeqConsulta = ++seqConsultaAutomatePopup;
        consultarAbaRealPopup((tabs) => {
            const aba = tabs && tabs[0];
            const tabId = aba && aba.id;
            if (tabId) tabIdAbaAtual = tabId;
            if (aba && aba.windowId) windowIdAbaAtual = aba.windowId;
            const urlAba = (aba && (aba.url || aba.pendingUrl)) || urlAbaAtual;
            if (!tabId) {
                renderizarPainelContextosAutomatePopup({ contextos: [], barraVisivel: false });
                return;
            }
            const buscarGlobais = () => new Promise((resG) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) { resG([]); return; }
                _comEnviarRuntime({ acao: 'AUTOMATE_TAREFA_GLOBAL_LISTAR' }, (rg) => {
                    resG((!chrome.runtime.lastError && rg && Array.isArray(rg.tarefas)) ? rg.tarefas : []);
                });
            });
            const buscarDormindo = () => new Promise((resD) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) { resD([]); return; }
                _comEnviarRuntime({ acao: 'AUTOMATE_LISTAR_ESTADO_MONITOR' }, (rm) => {
                    resD((!chrome.runtime.lastError && rm && Array.isArray(rm.dormindo)) ? rm.dormindo : []);
                });
            });
            const buscarEspelhoFilha = () => new Promise((resE) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) { resE(null); return; }
                _comEnviarRuntime({ acao: 'AUTOMATE_SOLICITAR_ESPELHO_PAI', tabId }, (re) => {
                    resE((!chrome.runtime.lastError && re) ? re : null);
                });
            });
            _comEnviarRuntime({ acao: 'AUTOMATE_OBTER_PAINEL_PAGINA', tabId, tabAlvoId: tabId, url: urlAba }, async (resp) => {
                const [todasGlobais, espelhoFilha] = await Promise.all([buscarGlobais(), buscarEspelhoFilha()]);
                const contentRespondeuOk = Boolean(!(chrome.runtime && chrome.runtime.lastError) && resp && resp.ok);
                let painelFinal = contentRespondeuOk
                    ? resp
                    : { contextos: await resolverContextosFallbackStoragePopup(urlAba), barraVisivel: false, executandoAlgum: false };
                if (contentRespondeuOk && (!Array.isArray(painelFinal.contextos) || painelFinal.contextos.length === 0) && /^https?:\/\//i.test(String(urlAba || ''))) {
                    const fbCtxs = await resolverContextosFallbackStoragePopup(urlAba);
                    if (fbCtxs.length > 0) painelFinal = Object.assign({}, painelFinal, { contextos: fbCtxs });
                }
                if (Array.isArray(painelFinal.contextos)) {
                    painelFinal = Object.assign({}, painelFinal, {
                        contextos: painelFinal.contextos.filter((c) => c && c._quebradoCritico !== true)
                    });
                }
                /* Sincronizacao autoritativa de Guia Mestre / Guia Filha a partir do SW */
                if (espelhoFilha && espelhoFilha.numeroMestre) {
                    painelFinal.numeroMestre = Number(espelhoFilha.numeroMestre);
                }
                /* Reconstrutor de estadoPai a partir de todasGlobais se o espelho vier sem payload durante refresh transitorio */
                const estadoPaiEfetivo = (espelhoFilha && espelhoFilha.ehFilha)
                    ? (espelhoFilha.estadoPai || todasGlobais.find((tg) => tg && Number(tg.tabOrigemId) === Number(espelhoFilha.tabPaiId || 0)) || null)
                    : null;
                if (espelhoFilha && espelhoFilha.ehFilha && estadoPaiEfetivo) {
                    const ep = estadoPaiEfetivo;
                    painelFinal.ehAbaFilha = true;
                    painelFinal.papelGuia = 'filha';
                    painelFinal.tabMestreId = Number(espelhoFilha.tabPaiId || ep.tabPaiId || 0);
                    painelFinal.numeroMestre = Number(espelhoFilha.numeroMestre || ep.numeroMestre || 1);
                    painelFinal.numeroFilha = Number(espelhoFilha.numeroFilha || ep.numeroFilha || 1);
                    painelFinal.executandoAlgum = true;
                    const ctxIdAlvo = String(ep.contextoId || espelhoFilha.contextoId || '');
                    let listaC = Array.isArray(painelFinal.contextos) ? painelFinal.contextos.slice() : [];
                    let achouC = false;
                    listaC = listaC.map((c) => {
                        if (c && ctxIdAlvo && c.id === ctxIdAlvo) {
                            achouC = true;
                            return Object.assign({}, c, { ativo: true, pausado: Boolean(ep.pausado), modo: ep.modo || c.modo || 'Silente', inicioTs: ep.inicioTs || c.inicioTs || 0, ultimoSubstatus: ep.substatus || ep.status || '', rotinasExternas: (Array.isArray(c.rotinasExternas) && c.rotinasExternas.length > 0) ? c.rotinasExternas : (Array.isArray(ep.rotinasExternas) ? ep.rotinasExternas : []) });
                        }
                        return c;
                    });
                    if (!achouC && ctxIdAlvo) {
                        listaC.push({ id: ctxIdAlvo, nome: ep.contextoNome || ctxIdAlvo, ativo: true, pausado: Boolean(ep.pausado), modo: ep.modo || 'Silente', inicioTs: ep.inicioTs || 0, ultimoSubstatus: ep.substatus || ep.status || '', rotinasExternas: Array.isArray(ep.rotinasExternas) ? ep.rotinasExternas : [] });
                    }
                    painelFinal.contextos = listaC;
                }

                /* Coleta todos os tabIds que sao guias filhas da automacao atual para jamais exibi-las como 'Outras Guias Mae' */
                const idsFilhasDaAbaAtual = new Set();
                (Array.isArray(painelFinal.contextos) ? painelFinal.contextos : []).forEach((cP) => {
                    if (cP && Array.isArray(cP.arvoreFilhas)) {
                        cP.arvoreFilhas.forEach((f) => { if (f && f.tabId) idsFilhasDaAbaAtual.add(Number(f.tabId)); });
                    }
                });
                todasGlobais.forEach((tg) => {
                    if (tg && Number(tg.tabOrigemId) === Number(tabId) && Array.isArray(tg.guiasFilhas)) {
                        tg.guiasFilhas.forEach((f) => { if (f && f.tabId) idsFilhasDaAbaAtual.add(Number(f.tabId)); });
                    }
                });
                const outrasGlobais = todasGlobais.filter((t) => {
                    if (!t) return false;
                    const tOrig = Number(t.tabOrigemId || 0);
                    if (tOrig === Number(tabId)) return false;
                    if (idsFilhasDaAbaAtual.has(tOrig)) return false;
                    if (t.papelGuia === 'filha' || t.ehAbaFilha === true) return false;
                    return true;
                });
                painelFinal.tarefasGlobaisOutras = outrasGlobais;
                const listaDorm = await buscarDormindo();
                const idsNaPagina = new Set((Array.isArray(painelFinal.contextos) ? painelFinal.contextos : []).map((c) => c && c.id));
                painelFinal.automacoesDormindo = listaDorm.filter((d) => d && d.modoPartida === 'auto_url' && !idsNaPagina.has(d.contextoId));
                const algumRodandoGlobal = Boolean(painelFinal.executandoAlgum) || todasGlobais.length > 0;
                if (algumRodandoGlobal && containerAutomatePje && containerAutomatePje.dataset.usuarioFechou !== '1') {
                    containerAutomatePje.classList.remove('colapsado');
                    containerAutomatePje.dataset.fixado = '1';
                    const cabA = containerAutomatePje.querySelector('.grupo-cabecalho');
                    if (cabA) cabA.setAttribute('aria-expanded', 'true');
                }
                if (minhaSeqConsulta !== seqConsultaAutomatePopup) return;
                if (Array.isArray(painelFinal.contextos) && !painelFinal.contextos.some((c) => c && (c.ativo || c.debugAtivo))) {
                    const ativaLocal = todasGlobais.find((tg) => tg && Number(tg.tabOrigemId) === Number(tabId) && tg.contextoId);
                    if (ativaLocal) {
                        painelFinal.executandoAlgum = true;
                        painelFinal.contextos = painelFinal.contextos.map((c) => (c && c.id === ativaLocal.contextoId)
                            ? Object.assign({}, c, { ativo: true, pausado: Boolean(ativaLocal.pausado), modo: ativaLocal.modo || c.modo || 'Silente', inicioTs: ativaLocal.inicioTs || c.inicioTs || 0 })
                            : c);
                    }
                }
                renderizarPainelContextosAutomatePopup(painelFinal);
            });
        });
    }

    /* Atualizar Visibilidade Automate Popup mantendo consistencia do estado */
    function atualizarVisibilidadeAutomatePopup(ativo, expandirAgora = false) {
        const ehOperacional = Boolean(ativo);
        if (checkAutomatePje) checkAutomatePje.checked = Boolean(ehOperacional || ultimoTemContextosAutomatePopup);
        if (!ehOperacional && !ultimoTemContextosAutomatePopup) {
            roboExpandiuManualPopup = false;
        } else if (expandirAgora) {
            roboExpandiuManualPopup = true;
            if (containerAutomatePje) delete containerAutomatePje.dataset.usuarioFechou;
        }
        /* Consulta sempre os contextos da guia atual (mesmo se automatePjeAtivo estava false em outra página!) */
        consultarEstadoBarraAutomateAbaAtiva();

        /* Enquanto a 1ª checagem de match ainda não retornou e usuário não clicou no robô, aguarda sem piscar o robô */
        if (!painelAutomateConsultadoPopup && !expandirAgora && !ultimoTemContextosAutomatePopup) {
            return;
        }
        aplicarVisibilidadeRoboVsGrupoAutomate(ultimoTemContextosAutomatePopup);
    }

    /*
     * FUNCAO: atualizarInterfaceModo
     * OBJETIVO DE RECONSTRUCAO: Destacar o botao correspondente ao modo ativo,
     * atualizar o badge com <br> e ajustar as cores do icone SVG inline com
     * verificacoes defensivas em cada no DOM.
     */
    function atualizarInterfaceModo(modoAtivo) {
        modoOperacionalAtual = modoAtivo;

        /* Passo 2.1: Limpar classes ativas dos 3 botoes com checagem de nulidade */
        if (btnModoGlobal) btnModoGlobal.classList.remove('ativo');
        if (btnModoUrl) btnModoUrl.classList.remove('ativo');
        if (btnModoDesligado) btnModoDesligado.classList.remove('ativo');

        /* Exibir barra de site em Lista de Sites (Permitidos) e Todos os Sites (Excecoes); ocultar apenas em Desligado */
        if (barraDominioAtual) {
            barraDominioAtual.style.display = (modoAtivo === 'url' || modoAtivo === 'global') ? 'flex' : 'none';
        }

        /* Passo 2.2: Aplicar destaque visual, rotulo descritivo e cores do SVG via DOM seguro */
        const preencherBadgeDuasLinhas = (linha1, linha2) => {
            badgeStatusGeral.textContent = '';
            badgeStatusGeral.appendChild(document.createTextNode(linha1));
            badgeStatusGeral.appendChild(document.createElement('br'));
            badgeStatusGeral.appendChild(document.createTextNode(linha2));
        };

        if (modoAtivo === 'global') {
            if (btnModoGlobal) btnModoGlobal.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Todos os Sites';
            if (badgeStatusGeral) {
                preencherBadgeDuasLinhas('Ativo', '(Global)');
                badgeStatusGeral.classList.remove('inativo', 'lista');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#10b981');
                iconeBg.setAttribute('stroke', '#059669');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#fef08a');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, true, 'Operacional (Todos os Sites)');
        } else if (modoAtivo === 'url') {
            if (btnModoUrl) btnModoUrl.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Lista de Sites';
            if (badgeStatusGeral) {
                preencherBadgeDuasLinhas('Ativo', '(Lista)');
                badgeStatusGeral.classList.remove('inativo');
                badgeStatusGeral.classList.add('lista');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#1a73e8');
                iconeBg.setAttribute('stroke', '#1557b0');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#fbbc04');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, true, 'Operacional (Lista de Sites)');
        } else {
            if (btnModoDesligado) btnModoDesligado.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Desligado';
            if (badgeStatusGeral) {
                badgeStatusGeral.textContent = 'Pausado';
                badgeStatusGeral.classList.remove('lista');
                badgeStatusGeral.classList.add('inativo');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#64748b');
                iconeBg.setAttribute('stroke', '#475569');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#cbd5e1');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, false, 'Inoperacional (Desligado)', true);
        }
    }

    /*
     * FUNCAO: atualizarBotaoDominioAba
     * OBJETIVO DE RECONSTRUCAO: Indicar se o dominio da aba atual ja consta na
     * lista urlsTurbo e permitir adiciona-lo ou remove-lo rapidamente. Exibe a
     * opcao PJe Turbo apenas se o site pertencer a rede Jus/PJe.
     */
    function atualizarBotaoDominioAba() {
        /* Passo 2.4: Verificar se o hostname da aba atual e valido e se consta em cacheUrlsTurbo */
        if (!hostnameAbaAtual) {
            if (infoDominioAba) {
                infoDominioAba.textContent = 'Site: ';
                const forteIndisp = document.createElement('strong');
                forteIndisp.textContent = 'Indisponível';
                infoDominioAba.appendChild(forteIndisp);
            }
            if (btnAlternarDominioAba) btnAlternarDominioAba.disabled = true;
            if (containerAmpuletas) containerAmpuletas.style.display = 'none';
            atualizarVisibilidadeAutomatePopup(Boolean(checkAutomatePje && checkAutomatePje.checked), false);
            return;
        }

        if (btnAlternarDominioAba) btnAlternarDominioAba.disabled = false;
        if (infoDominioAba) {
            infoDominioAba.textContent = 'Site: ';
            const forte = document.createElement('strong');
            forte.textContent = hostnameAbaAtual;
            infoDominioAba.appendChild(forte);
        }
        if (barraDominioAtual) {
            barraDominioAtual.style.display = (modoOperacionalAtual === 'url' || modoOperacionalAtual === 'global') ? 'flex' : 'none';
        }

        /* Passo 2.5: Exibicao e controle individual de Estilos e Temas Personalizados compativeis com a aba */
        atualizarCartaoEstilosTemasPopup(urlAbaAtual);
    atualizarRelatorioTemasSelecionavelPopup();
        atualizarVisibilidadeAutomatePopup(Boolean(checkAutomatePje && checkAutomatePje.checked), false);

        const listaAtiva = (modoOperacionalAtual === 'global') ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        const jaEstaNaLista = listaAtiva.some(u => {
            if (!u || u === '<all_urls>') return false;
            return u.toLowerCase().includes(hostnameAbaAtual.toLowerCase());
        });

        if (btnAlternarDominioAba) {
            if (modoOperacionalAtual === 'global') {
                btnAlternarDominioAba.textContent = jaEstaNaLista ? '- Remover Exceção' : '+ Adicionar Exceção';
            } else {
                btnAlternarDominioAba.textContent = jaEstaNaLista ? '- Remover da Lista' : '+ Incluir na Lista';
            }
        }
        renderizarSubOrigensPopup();
    }

    /* Renderizar Sub Origens Popup na interface do usuario */
    function renderizarSubOrigensPopup() {
        const box = document.getElementById('barraSubOrigensAba');
        if (!box) return;
        const mostrar = Boolean(hostnameAbaAtual && (modoOperacionalAtual === 'url' || modoOperacionalAtual === 'global') && Array.isArray(cacheSubOrigensAba) && cacheSubOrigensAba.length > 0);
        if (!mostrar) {
            box.style.display = 'none';
            box.replaceChildren();
            return;
        }
        const ehModoGlobal = (modoOperacionalAtual === 'global');
        const listaAtiva = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        box.replaceChildren();
        const rot = document.createElement('span');
        rot.className = 'barra-suborigens-rotulo';
        rot.textContent = 'Outros endereços:';
        box.appendChild(rot);
        cacheSubOrigensAba.slice(0, 8).forEach((item) => {
            const host = String(item && item.hostname || '').trim();
            if (!host) return;
            const hostLow = host.toLowerCase();
            const naLista = listaAtiva.some((u) => u && u !== '<all_urls>' && u.toLowerCase().includes(hostLow));
            const ehFrame = Array.isArray(item.fontes) && item.fontes.includes('sub_frame');
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'chip-suborigem-popup' + (naLista ? ' na-lista' : '');
            const prefRedir = item.redirecionado ? '↪ ' : '';
            chip.textContent = (naLista ? '✓ ' : '+ ') + prefRedir + host;
            chip.title = (ehFrame ? 'Quadro incorporado nesta página' : (item.redirecionado ? 'Redirecionamento detectado nesta página' : 'Endereço acessado por esta página'))
                + ' (' + (item.count || 1) + ')'
                + (item.ip ? ('\nIP: ' + item.ip) : '')
                + '\n'
                + (ehModoGlobal
                    ? (naLista ? 'Clique para remover das exceções' : 'Clique para adicionar como exceção')
                    : (naLista ? 'Clique para remover da lista de sites' : 'Clique para incluir na lista de sites'));
            chip.addEventListener('click', () => {
                const alvoLista = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
                const idx = alvoLista.findIndex((u) => u && u !== '<all_urls>' && u.toLowerCase().includes(hostLow));
                if (idx !== -1) alvoLista.splice(idx, 1);
                else alvoLista.push(`*://${host}/*`);
                const patch = ehModoGlobal ? { urlsTurboExcecoes: cacheUrlsTurboExcecoes } : { urlsTurbo: cacheUrlsTurbo };
                salvarPreferenciaPopupDiferida(patch, () => { atualizarBotaoDominioAba(); });
            });
            box.appendChild(chip);
        });
        if (!capturaRedeOrigensAtiva && typeof chrome !== 'undefined' && chrome.permissions && typeof chrome.permissions.request === 'function') {
            const btnIp = document.createElement('button');
            btnIp.type = 'button';
            btnIp.className = 'chip-suborigem-popup';
            btnIp.textContent = '+ IP';
            btnIp.title = 'Ativar captura opcional de IP e redirecionamentos (solicita permissão adicional do navegador)';
            btnIp.addEventListener('click', () => {
                chrome.permissions.request({ permissions: ['webRequest'] }, (ok) => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    if (ok) {
                        capturaRedeOrigensAtiva = true;
                        subOrigensConsultadasTabId = 0;
                        consultarSubOrigensAbaSobDemanda(idAbaAtual);
                    }
                });
            });
            box.appendChild(btnIp);
        }
        box.style.display = 'flex';
    }

    /* Consultar Sub Origens Aba Sob Demanda no escopo do modulo */
    function consultarSubOrigensAbaSobDemanda(tabId) {
        const idNum = Number(tabId || 0);
        if (!idNum || idNum === subOrigensConsultadasTabId) return;
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
        subOrigensConsultadasTabId = idNum;
        _comEnviarRuntime({ acao: 'OBTER_ORIGENS_ABA', tabId: idNum }, (resp) => {
            if (chrome.runtime && chrome.runtime.lastError) return;
            if (!resp || !resp.ok || !Array.isArray(resp.origens)) return;
            capturaRedeOrigensAtiva = Boolean(resp.capturaRedeAtiva);
            const hostMainLow = String(hostnameAbaAtual || '').toLowerCase();
            cacheSubOrigensAba = resp.origens
                .filter((o) => o && o.hostname && String(o.hostname).toLowerCase() !== hostMainLow)
                .sort((a, b) => {
                    const fa = (Array.isArray(a.fontes) && a.fontes.includes('sub_frame')) ? 1 : 0;
                    const fb = (Array.isArray(b.fontes) && b.fontes.includes('sub_frame')) ? 1 : 0;
                    return (fb - fa) || ((b.count || 0) - (a.count || 0));
                });
            renderizarSubOrigensPopup();
        });
    }


    /*
     * FUNCAO: carregarEstadoInicial
     * OBJETIVO DE RECONSTRUCAO: Ler configuracoes do chrome.storage.sync e
     * identificar a URL da aba ativa na janela atual.
     */
    /* Atualiza o mini-relatorio selecionavel/copiavel de Classes Modificadoras e Objetos Afetados na aba ativa */
async function atualizarRelatorioTemasSelecionavelPopup() {
    const boxRel = document.getElementById('relatorioTemasPopup');
    const elClasses = document.getElementById('listaClassesModificadorasPopup');
    const elObjetos = document.getElementById('listaObjetosAfetadosPopup');
    const btnCopiar = document.getElementById('btnCopiarRelatorioTemaPopup');
    const btnCiclar = document.getElementById('btnCiclarObjetosTemaPopup');
    if (!boxRel || !elClasses || !elObjetos || typeof abaAtivaId === 'undefined' || !abaAtivaId) return;
    try {
        const resp = await new Promise((resolve) => {
            _comEnviarAba(abaAtivaId, { acao: 'JUSGOV_RELATORIO_TEMAS_PAGINA' }, (r) => {
                if (chrome.runtime.lastError) return resolve(null);
                resolve(r || null);
            });
        });
        const classes = (resp && Array.isArray(resp.classesModificadoras)) ? resp.classesModificadoras : [];
        const objetos = (resp && Array.isArray(resp.objetosAfetados)) ? resp.objetosAfetados : [];
        if (classes.length === 0 && objetos.length === 0) { boxRel.style.display = 'none'; return; }
        boxRel.style.display = 'flex';
        elClasses.textContent = classes.map((c) => `[${c.temaNome}] ${c.seletor}`).join('\n') || '(nenhuma classe ativa)';
        elObjetos.textContent = objetos.map((o) => `${o.elemento}  <--  ${o.seletorAplicado} (${o.temaNome})`).join('\n') || '(nenhum objeto afetado no momento)';
        if (btnCopiar && !btnCopiar.dataset.jusgovBind) {
            btnCopiar.dataset.jusgovBind = '1';
            btnCopiar.addEventListener('click', async () => {
                const txt = `=== CLASSES MODIFICADORAS ===\n${elClasses.textContent}\n\n=== OBJETOS AFETADOS ===\n${elObjetos.textContent}`;
                try { await navigator.clipboard.writeText(txt); btnCopiar.textContent = 'Copiado!'; setTimeout(() => { btnCopiar.textContent = 'Copiar'; }, 1400); } catch (_) { }
            });
        }
        if (btnCiclar && !btnCiclar.dataset.jusgovBind) {
            btnCiclar.dataset.jusgovBind = '1';
            btnCiclar.addEventListener('click', () => {
                _comEnviarAba(abaAtivaId, { acao: 'JUSGOV_INSPETOR_CICLAR_TEMAS', classes, objetos }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            });
        }
    } catch (_) { }
}

async function atualizarCartaoEstilosTemasPopup(urlAlvo, forcarRecarga = false) {
        if (!containerAmpuletas) return;
        if (!motorEstilosPopup || !urlAlvo) {
            containerAmpuletas.style.display = 'none';
            return;
        }
        const seq = ++seqAtualizacaoEstilosPopup;
        try {
            if (forcarRecarga || !estadoEstilosPopup) {
                estadoEstilosPopup = await motorEstilosPopup.carregarEstadoCompleto();
            }
            if (seq !== seqAtualizacaoEstilosPopup) return;
            const info = motorEstilosPopup.obterTemasAplicaveisParaUrl(urlAlvo);
            const compativeis = Array.isArray(info && info.compativeis) ? info.compativeis : [];
            const aplicaveis = Array.isArray(info && info.aplicaveis) ? info.aplicaveis : [];
            const regrasAvulsas = Number((info && info.regrasAvulsasCount) || 0);

            if (compativeis.length === 0 && regrasAvulsas === 0) {
                containerAmpuletas.style.display = 'none';
                if (listaTemasPopup) listaTemasPopup.replaceChildren();
                return;
            }

            if (tituloAmpuletas) tituloAmpuletas.textContent = 'Estilos e Temas Personalizados';
            if (resumoTemasCabecalhoPopup) {
                if (compativeis.length === 1) {
                    resumoTemasCabecalhoPopup.textContent = compativeis[0].nome || compativeis[0].id;
                    resumoTemasCabecalhoPopup.title = compativeis[0].nome || compativeis[0].id;
                } else if (compativeis.length > 1) {
                    const primeiroAtivo = aplicaveis[0] || compativeis[0];
                    resumoTemasCabecalhoPopup.textContent = (aplicaveis.length === 1 && primeiroAtivo)
                        ? (primeiroAtivo.nome || '1 tema ativo')
                        : `${aplicaveis.length}/${compativeis.length} temas`;
                    resumoTemasCabecalhoPopup.title = compativeis.map((t) => `${t.ativo !== false ? '✅' : '⏸️'} ${t.nome}`).join('\n');
                } else {
                    resumoTemasCabecalhoPopup.textContent = `${regrasAvulsas} regra(s)`;
                    resumoTemasCabecalhoPopup.title = '';
                }
            }
            /* UI-22: Removido bloco morto subtituloAmpuletas (substituido por resumoTemasCabecalhoPopup acima) */
            if (resumoTemasCabecalhoPopup && compativeis.length === 1 && compativeis[0].descricao) {
                resumoTemasCabecalhoPopup.title = compativeis[0].descricao;
            }

            const globalAtivo = Boolean(!checkAmpuletas || checkAmpuletas.checked);
            const operacional = globalAtivo && (aplicaveis.length > 0 || regrasAvulsas > 0);
            aplicarIndicadorDiscreto(iconeStatusAmpuletas, operacional, operacional ? 'Operacional' : 'Inoperacional');

            if (listaTemasPopup) {
                listaTemasPopup.replaceChildren();
                if (compativeis.length > 0) {
                    listaTemasPopup.style.display = 'flex';
                    compativeis.forEach((tema) => {
                        const linha = document.createElement('div');
                        linha.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;opacity:' + (globalAtivo ? '1' : '0.6') + ';';

                        const infoTema = document.createElement('div');
                        infoTema.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;';

                        const nomeTema = document.createElement('span');
                        nomeTema.style.cssText = 'font-size:11px;font-weight:400;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.25px;color:var(--texto-forte);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                        nomeTema.textContent = tema.nome || tema.id;
                        nomeTema.title = tema.descricao || tema.nome || '';

                        infoTema.appendChild(nomeTema);

                        const lblSw = document.createElement('label');
                        lblSw.className = 'switch';
                        lblSw.title = `${tema.ativo !== false ? 'Desativar' : 'Ativar'} tema "${tema.nome || tema.id}"`;

                        const chkTema = document.createElement('input');
                        chkTema.type = 'checkbox';
                        chkTema.checked = tema.ativo !== false;
                        chkTema.addEventListener('change', async () => {
                            if (_popUi && typeof _popUi.marcarGrupoUsadoNaSessao === 'function') {
                                _popUi.marcarGrupoUsadoNaSessao(containerAmpuletas, true);
                            }
                            if (!estadoEstilosPopup || !Array.isArray(estadoEstilosPopup.temas)) return;
                            const alvo = estadoEstilosPopup.temas.find((t) => t && t.id === tema.id);
                            if (alvo) alvo.ativo = chkTema.checked;
                            await motorEstilosPopup.salvarEstadoUsuario(estadoEstilosPopup);
                            await atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                        });

                        const sld = document.createElement('span');
                        sld.className = 'slider';
                        lblSw.append(chkTema, sld);

                        const btnInspTema = document.createElement('button');
                        btnInspTema.type = 'button';
                        btnInspTema.className = 'btn-modo';
                        btnInspTema.style.cssText = 'padding:1px 5px;font-size:10px;line-height:1.2;height:16px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
                        btnInspTema.textContent = '🔍';
                        btnInspTema.title = `Exibir / destacar objetos afetados por este tema na aba atual (clique novamente para re-destacar sem fechar o grupo)`;

                        const boxDetTema = document.createElement('div');
                        boxDetTema.style.cssText = 'display:none;position:relative;margin-top:3px;padding:4px 18px 4px 6px;border-radius:4px;background:var(--fundo-pagina,#f8fafc);border:1px solid var(--borda-padrao,#cbd5e1);font-size:10px;color:var(--texto-medio,#334155);white-space:pre-wrap;line-height:1.3;user-select:text;-webkit-user-select:text;';

                        const txtDetTema = document.createElement('div');
                        const btnFecharDet = document.createElement('button');
                        btnFecharDet.type = 'button';
                        btnFecharDet.className = 'btn-fechar-detalhe-tema';
                        btnFecharDet.textContent = '×';
                        btnFecharDet.title = 'Ocultar lista de objetos';
                        btnFecharDet.style.cssText = 'position:absolute;top:2px;right:3px;border:none;background:transparent;color:var(--texto-suave);font-size:11px;font-weight:700;cursor:pointer;line-height:1;padding:0 2px;';
                        btnFecharDet.addEventListener('click', (evF) => {
                            evF.stopPropagation();
                            boxDetTema.style.display = 'none';
                        });
                        boxDetTema.append(txtDetTema, btnFecharDet);

                        /* ADR-074: A lupa NUNCA condensa o grupo nem oculta o detalhe - sempre exibe/re-expõe os objetos na página! */
                        btnInspTema.addEventListener('click', async (evInsp) => {
                            evInsp.stopPropagation();
                            if (_popUi && typeof _popUi.marcarGrupoUsadoNaSessao === 'function') {
                                _popUi.marcarGrupoUsadoNaSessao(containerAmpuletas, true);
                            }
                            boxDetTema.style.display = 'block';
                            txtDetTema.textContent = 'Destacando objetos na aba ativa...';
                            try {
                                const regras = Array.isArray(tema.regras) ? tema.regras : [];
                                const seletoresInfo = regras.map((r) => {
                                    const sel = (r && (r.seletor || r.expressao || r.css)) ? String(r.seletor || r.expressao || r.css).trim() : '';
                                    const nomeR = (r && (r.nome || r.descricao || r.rotulo || sel)) ? String(r.nome || r.descricao || r.rotulo || sel) : 'Regra';
                                    return { nome: nomeR, seletor: sel };
                                }).filter((x) => x.seletor);
                                if (seletoresInfo.length === 0) {
                                    txtDetTema.textContent = `${regras.length} regra(s) configurada(s) neste tema.`;
                                    return;
                                }
                                const abasAt = await new Promise((res) => consultarAbaRealPopup((ts) => res(ts || [])));
                                const tabId = abasAt[0] && abasAt[0].id;
                                if (!tabId || !chrome.scripting || typeof chrome.scripting.executeScript !== 'function') {
                                    txtDetTema.textContent = `${seletoresInfo.length} regra(s) configurada(s) neste tema.`;
                                    return;
                                }
                                const execRes = await chrome.scripting.executeScript({
                                    target: { tabId, allFrames: true },
                                    func: (lista) => {
                                        const selsValidos = [];
                                        const nomeEl = (el) => {
                                            if (!el) return '';
                                            if (el.id) return '#' + el.id;
                                            const nm = el.getAttribute && el.getAttribute('name');
                                            if (nm) return nm;
                                            const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean)[0] : '';
                                            if (cls) return '.' + cls;
                                            return String(el.tagName || 'el').toLowerCase();
                                        };
                                        const resLista = lista.map((it) => {
                                            let els = [];
                                            try {
                                                els = Array.from(document.querySelectorAll(it.seletor));
                                                if (els.length > 0) selsValidos.push(it.seletor);
                                            } catch (_) { els = []; }
                                            const nomes = Array.from(new Set(els.map(nomeEl).filter(Boolean))).slice(0, 8);
                                            return { nome: it.nome, seletor: it.seletor, qtd: els.length, nomes };
                                        });
                                        if (selsValidos.length > 0) {
                                            const idTmp = 'jusgov-lupa-expor-temp';
                                            if (window.__jusgovLupaTimer) { clearTimeout(window.__jusgovLupaTimer); window.__jusgovLupaTimer = 0; }
                                            const ant = document.getElementById(idTmp);
                                            if (ant) ant.remove();
                                            const st = document.createElement('style');
                                            st.id = idTmp;
                                            st.textContent = selsValidos.join(', ') + ' { display: revert !important; visibility: visible !important; opacity: 1 !important; pointer-events: auto !important; outline: 2px solid #f59e0b !important; outline-offset: 1px !important; }';
                                            (document.head || document.documentElement).appendChild(st);
                                            window.__jusgovLupaTimer = setTimeout(() => {
                                                window.__jusgovLupaTimer = 0;
                                                try { const cur = document.getElementById(idTmp); if (cur) cur.remove(); } catch (_) { }
                                            }, 4000);
                                        }
                                        return resLista;
                                    },
                                    args: [seletoresInfo]
                                });
                                const totais = new Map();
                                (execRes || []).forEach((fr) => {
                                    (Array.isArray(fr && fr.result) ? fr.result : []).forEach((item) => {
                                        if (!item || !(Number(item.qtd) > 0)) return;
                                        const k = item.seletor;
                                        const ant = totais.get(k) || { seletor: item.seletor, qtd: 0, nomes: new Set() };
                                        ant.qtd += Number(item.qtd || 0);
                                        (Array.isArray(item.nomes) ? item.nomes : []).forEach((nm) => ant.nomes.add(nm));
                                        totais.set(k, ant);
                                    });
                                });
                                let somaTotal = 0;
                                const linhasResumo = [];
                                totais.forEach((v) => {
                                    somaTotal += v.qtd;
                                    const listaNomes = Array.from(v.nomes).slice(0, 6).join(', ');
                                    const selCurto = v.seletor.length > 52 ? (v.seletor.slice(0, 49) + '...') : v.seletor;
                                    linhasResumo.push(`${selCurto} > ${listaNomes || (v.qtd + ' obj')}`);
                                });
                                if (linhasResumo.length === 0) {
                                    txtDetTema.textContent = '0 classes modificadas, 0 objetos afetados nesta página.';
                                } else {
                                    txtDetTema.textContent = `${linhasResumo.length} classes modificadas, ${somaTotal} objetos afetados:\n` + linhasResumo.join('\n');
                                }
                            } catch (_) {
                                txtDetTema.textContent = 'Não foi possível inspecionar esta aba.';
                            }
                        });

                        const wrapTema = document.createElement('div');
                        wrapTema.style.cssText = 'display:flex;flex-direction:column;';
                        linha.append(infoTema, btnInspTema, lblSw);
                        wrapTema.append(linha, boxDetTema);
                        listaTemasPopup.appendChild(wrapTema);
                    });
                } else {
                    listaTemasPopup.style.display = 'none';
                }
            }

            containerAmpuletas.style.display = 'flex';
        } catch (_) {
            containerAmpuletas.style.display = 'none';
        }
    }

    /* Rotina auxiliar: carregar estado inicial */
    function carregarEstadoInicial() {
        if (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.carregarCatalogoPerfisJson === 'function') {
            JusGovCfgDefaults.carregarCatalogoPerfisJson(typeof chrome !== 'undefined' ? chrome : null).catch(() => { });
        }
        /* Passo 3.1: Ler chaves salvas na nuvem com sobreposicao local pendente (anti-cota) */
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.get([
                'modoTurbo',
                'urlsTurbo',
                'urlsTurboExcecoes',
                'ativoAmpuletas',
                'automatePjeAtivo',
                'manterFormatacaoBasica',
                'nivelFiltroFormatacao',
                'listaPerfis',
                'perfilAtivoId'
            ], async (config) => {
                const cfg = { ...(config || {}) };
                try {
                    if (chrome.storage.session) {
                        const ses = await chrome.storage.session.get(['cacheConfigJusGov']);
                        if (ses && ses.cacheConfigJusGov && typeof ses.cacheConfigJusGov === 'object') {
                            Object.assign(cfg, ses.cacheConfigJusGov);
                        }
                    }
                } catch (_) { }
                try {
                    if (chrome.storage.local) {
                        const loc = await chrome.storage.local.get(['jusgovConfigSyncPendente', 'perfilAtivoId']);
                        if (loc && typeof loc.perfilAtivoId === 'string' && loc.perfilAtivoId.trim()) {
                            cfg.perfilAtivoId = loc.perfilAtivoId.trim();
                        }
                        if (loc && loc.jusgovConfigSyncPendente && typeof loc.jusgovConfigSyncPendente === 'object') {
                            Object.assign(cfg, loc.jusgovConfigSyncPendente);
                        }
                    }
                } catch (_) { }
                const modo = cfg.modoTurbo || 'global';
                cacheUrlsTurbo = Array.isArray(cfg.urlsTurbo) ? cfg.urlsTurbo : [];
                cacheUrlsTurboExcecoes = Array.isArray(cfg.urlsTurboExcecoes)
                    ? cfg.urlsTurboExcecoes
                    : ((typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES)) ? [...JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES] : []);

                if (Array.isArray(cfg.listaPerfis) && cfg.listaPerfis.length > 0) {
                    renderizarSeletorPerfisPopup(cfg.listaPerfis, cfg.perfilAtivoId || 'padrao');
                } else if (chrome.runtime && chrome.runtime.sendMessage) {
                    _comEnviarRuntime({ acao: 'OBTER_PERFIS' }, (resp) => {
                        if (chrome.runtime.lastError) return;
                        if (resp && resp.ok && Array.isArray(resp.listaPerfis)) {
                            renderizarSeletorPerfisPopup(resp.listaPerfis, resp.perfilAtivoId);
                        }
                    });
                }

                atualizarInterfaceModo(modo);
                const ampuletasAtivo = (cfg.ativoAmpuletas !== false);
                if (checkAmpuletas) checkAmpuletas.checked = ampuletasAtivo;
                aplicarIndicadorDiscreto(iconeStatusAmpuletas, ampuletasAtivo, ampuletasAtivo ? 'Operacional' : 'Inoperacional');
                atualizarVisibilidadeAutomatePopup(Boolean(cfg.automatePjeAtivo), false);
                atualizarBotaoDominioAba();
            });
        }

        /* Passo 3.2: Consultar a aba ativa para extrair URL completa e hostname (com fallback lastFocusedWindow) */
        const aplicarAbaAtiva = (tabs) => {
            const aba = Array.isArray(tabs) && tabs[0] ? tabs[0] : null;
            const urlBruta = aba ? (aba.url || aba.pendingUrl || '') : '';
            if (urlBruta) {
                try {
                    const urlObj = new URL(urlBruta);
                    if (urlObj.protocol === 'http:' || urlObj.protocol === 'https:') {
                        idAbaAtual = Number((aba && aba.id) || 0);
                        urlAbaAtual = urlBruta;
                        hostnameAbaAtual = urlObj.hostname;
                        mascaraDominioAbaAtual = `*://${hostnameAbaAtual}/*`;
                    }
                } catch (_) {}
            }
            atualizarBotaoDominioAba();
            consultarEstadoBarraAutomateAbaAtiva();
            if (idAbaAtual > 0) consultarSubOrigensAbaSobDemanda(idAbaAtual);
        };
        consultarAbaRealPopup((tabs) => aplicarAbaAtiva(tabs));
    }

    /* Salvar Preferencia Popup Diferida mantendo consistencia do estado */
    function salvarPreferenciaPopupDiferida(patch, callback) {
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            _comEnviarRuntime({ acao: 'AGENDAR_SYNC_NUVEM_DIFERIDO', payload: patch }, () => {
                if (chrome.runtime) void chrome.runtime.lastError;
                if (typeof callback === 'function') callback();
            });
            return;
        }
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.set(patch, callback);
        }
    }

    /* Passo 4.1: Eventos dos botoes de Modo de Execucao com blindagem defensiva */
    adicionarOuvinteSeguro(btnModoGlobal, 'click', () => {
        atualizarInterfaceModo('global');
        atualizarBotaoDominioAba();
        salvarPreferenciaPopupDiferida({ modoTurbo: 'global' });
    });

    adicionarOuvinteSeguro(btnModoUrl, 'click', () => {
        atualizarInterfaceModo('url');
        atualizarBotaoDominioAba();
        salvarPreferenciaPopupDiferida({ modoTurbo: 'url' });
    });

    adicionarOuvinteSeguro(btnModoDesligado, 'click', () => {
        atualizarInterfaceModo('desligado');
        salvarPreferenciaPopupDiferida({ modoTurbo: 'desligado' });
    });

    /* Passo 4.2: Evento do botao de incluir/remover dominio da aba atual (Permitidos ou Exceções conforme o modo) */
    adicionarOuvinteSeguro(btnAlternarDominioAba, 'click', () => {
        if (!hostnameAbaAtual || !mascaraDominioAbaAtual) return;

        const ehModoGlobal = (modoOperacionalAtual === 'global');
        const listaAlvo = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        const idxExistente = listaAlvo.findIndex(u =>
            u && u !== '<all_urls>' && u.toLowerCase().includes(hostnameAbaAtual.toLowerCase())
        );

        if (idxExistente !== -1) {
            listaAlvo.splice(idxExistente, 1);
        } else {
            listaAlvo.push(mascaraDominioAbaAtual);
        }

        const patch = ehModoGlobal
            ? { urlsTurboExcecoes: cacheUrlsTurboExcecoes }
            : { urlsTurbo: cacheUrlsTurbo };
        salvarPreferenciaPopupDiferida(patch, () => {
            atualizarBotaoDominioAba();
        });
    });

    /* Passo 4.4: Evento do switch mestre "Estilos e Temas Personalizados" */
    adicionarOuvinteSeguro(checkAmpuletas, 'change', (e) => {
        const ativoAmp = Boolean(e.target.checked);
        aplicarIndicadorDiscreto(iconeStatusAmpuletas, ativoAmp, ativoAmp ? 'Operacional' : 'Inoperacional');
        salvarPreferenciaPopupDiferida({ ativoAmpuletas: ativoAmp }, () => {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'estilosTemasAtualizados' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }
            atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
        });
    });

    /* Passo 4.4.1: Eventos do switch e botoes "Automação de Tarefas" com sincronizacao online na aba ativa */
    function sincronizarEstadoAutomateOnlineAbaAtiva(ativo, restaurarBarra = true) {
        consultarAbaRealPopup((tabs) => {
            const tabId = tabs && tabs[0] && tabs[0].id;
            if (!tabId) return;
            _comEnviarAba(tabId, {
                acao: 'atualizarEstadoModulo',
                automatePjeAtivo: ativo,
                restaurarBarra,
                expandirBarra: Boolean(ativo && restaurarBarra)
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({
                        acao: 'AUTOMATE_GARANTIR_INJECAO_ABA',
                        tabId,
                        ativo,
                        restaurarBarra,
                        expandirBarra: Boolean(ativo && restaurarBarra)
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            });
        });
    }

    adicionarOuvinteSeguro(checkAutomatePje, 'change', (e) => {
        const ativo = Boolean(e.target.checked);
        if (!ativo) {
            atualizarIconeBotaoBarraAutomatePopup(false);
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }
            if (typeof consultarEstadoBarraAutomateAbaAtiva === 'function') {
                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 150);
            }
        }
        atualizarVisibilidadeAutomatePopup(ativo, false);
        salvarPreferenciaPopupDiferida({ automatePjeAtivo: ativo });
        sincronizarEstadoAutomateOnlineAbaAtiva(ativo, false);
    });

    adicionarOuvinteSeguro(btnIconeAutomateDesativado, 'click', (ev) => {
        if (ev && (ev.ctrlKey || ev.metaKey)) {
            abrirStudioAutomateNovaAba({});
            return;
        }
        roboExpandiuManualPopup = true;
        atualizarVisibilidadeAutomatePopup(true, true);
        salvarPreferenciaPopupDiferida({ automatePjeAtivo: true });
        sincronizarEstadoAutomateOnlineAbaAtiva(true, false);
        if (Number(tabIdAbaAtual) > 0) {
            _comEnviarRuntime({ acao: 'AUTOMATE_GARANTIR_INJECAO_ABA', tabId: Number(tabIdAbaAtual), ativo: true, restaurarBarra: true, expandirBarra: false }, () => {
                if (chrome.runtime) void chrome.runtime.lastError;
                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 200);
            });
        }
    });

    /* ADR-088 / ADR-092: Clique no ícone verde quando NÃO houver automações oculta o grupo e restaura o botão do robô */
    adicionarOuvinteSeguro(iconeStatusAutomate, 'click', (ev) => {
        if (ev) ev.stopPropagation();
        if (!ultimoTemContextosAutomatePopup) {
            roboExpandiuManualPopup = false;
            if (checkAutomatePje) checkAutomatePje.checked = false;
            aplicarVisibilidadeRoboVsGrupoAutomate(false);
            salvarPreferenciaPopupDiferida({ automatePjeAtivo: false });
            sincronizarEstadoAutomateOnlineAbaAtiva(false, false);
        }
    });

    const enviarComandoAutomateParaAbaAtiva = (a, f = false, cb = null) => _popUi.enviarComandoAutomateParaAbaAtiva && _popUi.enviarComandoAutomateParaAbaAtiva(atualizarIconeBotaoBarraAutomatePopup, a, f, cb);

    adicionarOuvinteSeguro(btnAbrirStudioAutomatePopup, 'click', () => {
        abrirStudioAutomateNovaAba({});
    });

    /* Abre o Depurador / Painel Lateral unico no cabecalho (pre-seleciona contexto ativo se unico) */
    adicionarOuvinteSeguro(btnAbrirDebugAutomatePopup, 'click', () => {
        abrirPainelLateralNativoPopup('dividir', '', false);
    });

    /* UX-104: Botão de olho removido */

    /* Passo 4.5: Evento de abertura da pagina completa de Opcoes e Central de Ajuda */
    adicionarOuvinteSeguro(btnAbrirOpcoes, 'click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime) {
            const urlOpcoes = chrome.runtime.getURL ? chrome.runtime.getURL('src/cfg/options.html') : 'options.html';
            if (chrome.tabs && typeof chrome.tabs.query === 'function') {
                chrome.tabs.query({ url: urlOpcoes + '*' }, (abasOpt) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    const ab = Array.isArray(abasOpt) && abasOpt[0];
                    if (ab && ab.id) {
                        chrome.tabs.update(ab.id, { active: true }).catch(() => { });
                        if (ab.windowId && chrome.windows && typeof chrome.windows.update === 'function') chrome.windows.update(ab.windowId, { focused: true }).catch(() => { });
                    } else if (chrome.tabs.create) {
                        chrome.tabs.create({ url: urlOpcoes, active: true });
                    }
                    fecharSePopupNativo();
                });
                return;
            }
            if (chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url: urlOpcoes, active: true });
            else window.open(urlOpcoes);
        }
        fecharSePopupNativo();
    });

    /* Passo 4.5.1: Botao Repositorio e Suporte - exibido APENAS em Modo Desenvolvimento (mesma deteccao oficial do auto-reset ao carregar) */
    const ehVersaoDesenvolvimentoPopup = () => {
        try {
            if (typeof window !== 'undefined' && window.JusGovConfigHelpers && typeof window.JusGovConfigHelpers.ehModoDesenvolvimento === 'function') {
                return Boolean(window.JusGovConfigHelpers.ehModoDesenvolvimento());
            }
            const man = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? (chrome.runtime.getManifest() || {}) : {};
            const verName = String(man.version_name || '').trim();
            const canalDecl = String(man.canal || man.channel || '').trim().toLowerCase();
            const rxPreRelease = /(?:^|[-._\s])(rc\d*|pre[-._]?release|prerelease|preview|candidate|entrega)(?:$|[-._\s\d])/i;
            const rxDev = /(?:^|[-._\s])(dev|alpha|alfa|beta|canary|nightly|debug|local|wip|snapshot|exp|lab)(?:$|[-._\s\d])/i;
            if (rxPreRelease.test(canalDecl) || rxPreRelease.test(verName)) return false;
            return rxDev.test(canalDecl) || rxDev.test(verName);
        } catch (_) {
            return false;
        }
    };
    if (btnBugsOnline) {
        btnBugsOnline.style.display = ehVersaoDesenvolvimentoPopup() ? 'inline-flex' : 'none';
    }
    adicionarOuvinteSeguro(btnBugsOnline, 'click', () => {
        const urlRepo = 'https://github.com/smarca/AddonChrome-GovBR';
        if (typeof chrome !== 'undefined' && chrome.windows && typeof chrome.windows.create === 'function') {
            chrome.windows.create({ url: urlRepo, focused: true }).catch(() => {
                window.open(urlRepo, '_blank', 'noopener,noreferrer');
            });
        } else {
            window.open(urlRepo, '_blank', 'noopener,noreferrer');
        }
        fecharSePopupNativo();
    });

    const instanciaProdutividadePopup = (typeof window !== 'undefined' && typeof window.JusGovModuloProdutividade === 'function')
        ? new window.JusGovModuloProdutividade()
        : null;

    const atualizarContadoresProdutividadePopup = (somenteLocal = false) => _popUi.atualizarContadoresProdutividadePopup && _popUi.atualizarContadoresProdutividadePopup(rodapeProdutividadeOnline, instanciaProdutividadePopup, { somenteLocal: Boolean(somenteLocal) });

    /* Passo 4.6: Escutar alteracoes externas no storage (ex: Duplo Esc na pagina) */
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync') {
                if (changes.listaPerfis) {
                    carregarEstadoInicial();
                    atualizarContadoresProdutividadePopup();
                    return;
                }
                if (changes.modoTurbo) atualizarInterfaceModo(changes.modoTurbo.newValue);
                if (changes.ativoAmpuletas !== undefined) {
                    const ativoAmp = (changes.ativoAmpuletas.newValue !== false);
                    if (checkAmpuletas) checkAmpuletas.checked = ativoAmp;
                    atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                }
                if (changes.regrasMapeamentoElementos !== undefined) {
                    atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                }
                if (changes.automatePjeAtivo !== undefined) {
                    atualizarVisibilidadeAutomatePopup(Boolean(changes.automatePjeAtivo.newValue), false);
                }
                if (changes.urlsTurbo) {
                    cacheUrlsTurbo = Array.isArray(changes.urlsTurbo.newValue) ? changes.urlsTurbo.newValue : [];
                    atualizarBotaoDominioAba();
                }
                if (
                    changes.pomodoroAtivo || changes.pomodoroProporcao || changes.pomodoroFocoMinutos ||
                    changes.pomodoroCiclos || changes.pomodoroModoAviso || changes.pomodoroEstiloMinipopup ||
                    changes.tempoTrabalhoCorridoAtivo || changes.tempoTrabalhoAtivoAtivo
                ) {
                    atualizarContadoresProdutividadePopup();
                }
            } else if (area === 'local' && changes.estilosTemasPersonalizados) {
                atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
            } else if (area === 'local' && (changes.jusgovTrabalhoEstado || changes.jusgovProdNuvemMeta || changes.jusgovPomodoroBarraEstadoGlobal)) {
                atualizarContadoresProdutividadePopup();
            } else if (area === 'local' && (changes.jusgovConfigSyncPendente || changes.perfilAtivoId)) {
                carregarEstadoInicial();
                atualizarContadoresProdutividadePopup();
            }
        });
    }

    if (selectPerfilPopup) {
        selectPerfilPopup.addEventListener('change', () => {
            const novoPerfilId = selectPerfilPopup.value;
            if (!novoPerfilId || typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
            selectPerfilPopup.disabled = true;
            _comEnviarRuntime({ acao: 'ALTERNAR_PERFIL', perfilId: novoPerfilId }, (resp) => {
                selectPerfilPopup.disabled = false;
                if (chrome.runtime.lastError) return;
                if (resp && resp.ok) {
                    carregarEstadoInicial();
                    if (!resp.miniTipExibidoNaAba && avisoMiniTipPopup) {
                        const nomeSel = (resp.perfil && resp.perfil.nome) ? resp.perfil.nome : novoPerfilId;
                        avisoMiniTipPopup.textContent = `Perfil de Uso:\n${nomeSel}`;
                        avisoMiniTipPopup.style.display = 'block';
                        avisoMiniTipPopup.style.cursor = 'pointer';
                        avisoMiniTipPopup.onclick = () => { avisoMiniTipPopup.style.display = 'none'; };
                        if (window._jgTimerBannerPopup) clearTimeout(window._jgTimerBannerPopup);
                        window._jgTimerBannerPopup = setTimeout(() => { avisoMiniTipPopup.style.display = 'none'; }, 3500);
                    } else if (avisoMiniTipPopup) {
                        avisoMiniTipPopup.style.display = 'none';
                    }
                }
            });
        });
    }

    inicializarGruposColapsaveisPopup();
    /* ADR-258 / ADR-260: Instancia Ministatus antes de carregar estado e vincula troca de aba em modo flutuante */
    if (typeof window.JusGovPopupMinistatus === 'function') {
        const msPop = new window.JusGovPopupMinistatus({
            aoMudarAbaReal: () => { try { carregarEstadoInicial(); } catch (_) { } }
        });
        window.__JUSGOV_POPUP_MINISTATUS__ = msPop;
        msPop.inicializar();
    }
    carregarEstadoInicial();
    atualizarContadoresProdutividadePopup();
    /* NAT-04 (BUG CRITICO CORRIGIDO): Registra ouvinte de pausa online 1 UNICA VEZ fora do setInterval (antes multiplicava listeners a cada segundo!) */
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        let _timerSyncPausaPopup = 0;
        chrome.runtime.onMessage.addListener((msg) => {
            if (msg && msg.acao === 'AUTOMATE_ESTADO_PAUSA_ONLINE') {
                if (_timerSyncPausaPopup) clearTimeout(_timerSyncPausaPopup);
                _timerSyncPausaPopup = setTimeout(() => {
                    _timerSyncPausaPopup = 0;
                    consultarEstadoBarraAutomateAbaAtiva();
                }, 120);
            }
        });
    }
    if (rodapeProdutividadeOnline) {
        /* ADR-261: Tick local puramente em RAM (somenteLocal=true -> 0 IPC ao SW, 0 push cascade, 0 flicker!) */
        const idTimerProdPop = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            atualizarContadoresProdutividadePopup(true);
        }, 1000);
        window.addEventListener('pagehide', () => clearInterval(idTimerProdPop), { once: true });
    }
    /* JusGovPopupMinistatus já inicializado acima antes de carregarEstadoInicial() (ADR-260) */
});

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "popup";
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
            origem: "src/cfg/popup.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
