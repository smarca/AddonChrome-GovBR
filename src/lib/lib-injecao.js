/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-injecao.js
- Hash: dbb8112f32bc159eec8dfc3f0cb4f659
- Sign: b1bf8074fa22f4e8823cf7409ee5dcede0f29ef50cc1f1479fd20c6e6de90483
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Biblioteca de Gerenciamento, Registro e Injeção de Scripts/CSS
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-injecao.js
 * - Classe Exportada: JusGovInjecaoScripts (self.JusGovInjecaoScripts / window.JusGovInjecaoScripts)
 * - Métodos Públicos: filtrarArquivosExistentes, enfileirarRegistro, injetarRetroativamenteNasAbasAbertas, agendarInjecaoSeguraNaAba,
 *   obterArquivosNucleoCopia, obterArquivosModuloInput, obterArquivosConteudoIntegrado, obterArquivosCssPje, limparDebounceAba, limparUisOrfasEmAbasAbertas
 * - Padrão Arquitetural: UMD (Universal Module Definition) para compatibilidade cruzada
 *   com Service Worker (Background MV3), Content Scripts, Popups/Options e ambiente Node/Jest.
 * - Regras / Seções: Diretrizes 1/4/11/16, Seção 3 (BP-06 / ARQ-01)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Gerenciar a serialização assíncrona (Promise Queue) de desregistro e registro dinâmico
 *    de Content Scripts e folhas de estilo CSS (`chrome.scripting.registerContentScripts`),
 *    além da injeção retroativa sem reload (F5) em abas abertas e debounce seguro de 350ms
 *    para subframes e iframes dinâmicos.
 * 2) PREVENÇÃO DE CONCORRÊNCIA E RACE CONDITIONS:
 *    Mantém fila sequencial determinística de promessas para prevenir erros de "Duplicate script ID"
 *    no motor Chromium durante múltiplos eventos simultâneos de storage e ciclo de vida.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovInjecaoScripts = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* Grupo 2: CÓPIA INTELIGENTE + Bibliotecas UI (Tela/Ancorado) + Módulos Globais (mod-XPath e mod-colar) */
    const ARQUIVOS_NUCLEO_MODULO_COPIA = Object.freeze([
        'src/cfg/cfg-defaults.js',
        'src/lib/lib-concorrencia-assincrona.js',
        'src/lib/lib-base-modulo.js',
        'src/lib/lib-comunicador.js',
        'src/lib/lib-infra-nativa.js',
        'src/lib/lib-interface-usuario.js',
        'src/lib/lib-registro-modulos.js',
        'src/lib-constantes/lib-constantes-catalogo.js',
        'src/lib-constantes/lib-constantes.js',
        'src/lib-verificadores/lib-verificadores-docs.js',
        'src/lib-verificadores/lib-verificadores-boletos.js',
        'src/lib-verificadores/lib-verificadores.js',
        'src/lib/lib-calendario-feriados.js',
        'src/lib/lib-valor-extenso.js',
        'src/lib/lib-escopo-url.js',
        'src/lib/lib-ui-tela.js',
        'src/lib/lib-ui-tema.js',
        'src/lib/lib-ui-componentes.js',
        'src/lib/lib-ui-ancorado.js',
        'src/lib-seletor/lib-seletor-extratores.js',
        'src/lib-seletor/lib-seletor-dialogo.js',
        'src/mod-XPath/xpath-inspetor-ui.js',
        'src/mod-XPath/xpath-regras-inspetor.js',
        'src/mod-XPath/mod-xpath.js',
        'src/mod-colar/colar-formatacao.js',
        'src/mod-colar/mod-colar.js',
        'src/mod-input/input-orquestrador-mouse.js',
        'src/mod-copia/copia-synccfg.js',
        'src/mod-copia/copia-dom.js',
        'src/mod-copia/copia-teclado.js',
        'src/mod-copia/copia-politica-selecao.js',
        'src/mod-copia/lib-copia-padroes.js',
        'src/mod-copia/lib-copia-filtros-texto.js',
        'src/mod-copia/copia-aviso-auditoria.js',
        'src/mod-copia/copia-aviso-render.js',
        'src/mod-copia/copia-aviso-flutuante.js',
        'src/mod-copia/copia-clipboard.js',
        'src/mod-copia/copia-acumulador-tabela.js',
        'src/mod-copia/copia-acumulador.js',
        'src/mod-copia/copia-geometria.js',
        'src/mod-copia/copia-filtros-html-basico.js',
        'src/mod-copia/copia-filtros-html-niveis.js',
        'src/mod-copia/copia-filtros-html.js',
        'src/mod-copia/copia-filtros.js',
        'src/mod-copia/copia-validadores.js',
        'src/mod-copia/copia-minutas.js',
        'src/mod-copia/copia-visual-marcadores.js',
        'src/mod-copia/copia-visual-flash.js',
        'src/mod-copia/copia-visual.js',
        'src/mod-copia/copia-estagio1.js',
        'src/mod-copia/copia-estagio2.js',
        'src/mod-copia/copia-estagio3.js',
        'src/mod-copia/copia-estagio4.js',
        'src/mod-copia/copia-estagio5.js',
        'src/mod-copia/copia-estagio6.js',
        'src/mod-copia/copia-comportamento-links.js',
        'src/mod-copia/copia-comportamento-dom.js',
        'src/mod-copia/copia-progressao.js',
        'src/mod-copia/copia-copiar-nativo.js',
        'src/mod-copia/copia-copiar.js',
        'src/mod-copia/copia-monitor-dom.js',
        'src/mod-copia/mod-copia.js'
    ]);

    /* Grupo 3: TECLADO/MOUSE - Submódulos POO de navegação por teclado, botões laterais 4/5, botão do meio, F1 e caixa rápida */
    const ARQUIVOS_MODULO_INPUT = Object.freeze([
        'src/mod-input/input-botoes-laterais.js',
        'src/mod-input/input-botao-meio.js',
        'src/mod-input/input-teclado-campos.js',
        'src/mod-input/input-atalho-f1.js',
        'src/mod-input/input-caixa-rapida.js',
        'src/mod-input/mod-input.js'
    ]);

    /* Grupo Automação (ARQ-142 / Parte 2.1 - Agente 7 scripts allFrames: true + lib-ui-componentes no standalone + UI exclusiva do frame topo) */
    const ARQUIVOS_CORE_AUTOMATE_BASE = Object.freeze([
        'src/lib/lib-base-modulo.js',
        'src/lib/lib-comunicador.js',
        'src/lib/lib-infra-nativa.js',
        'src/lib/lib-ui-componentes.js',
        'src/lib/lib-calendario-feriados.js',
        'src/lib/lib-valor-extenso.js'
    ]);

    const ARQUIVOS_AUTOMATE_AGENTE_FRAME = Object.freeze([
        'src/lib-seletor/lib-seletor-composto.js',
        'src/lib-seletor/lib-seletor.js',
        'src/mod-automate/runtime/browser-hal-driver.js',
        'src/mod-automate/runtime/browser-hal-acoes.js',
        'src/mod-automate/runtime/ui-injector.js',
        'src/mod-automate/runtime/observador-objetos-reativo.js',
        'src/mod-automate/mod-automate.js'
    ]);

    const ARQUIVOS_AUTOMATE_TOPO = Object.freeze([
        'src/mod-automate/automate-dialogos.js',
        'src/mod-automate/automate-barra-status.js'
    ]);

    const ARQUIVOS_MODULO_AUTOMATE = ARQUIVOS_AUTOMATE_AGENTE_FRAME;

    const ARQUIVOS_CONTEUDO_INTEGRADO = Object.freeze([
        'src/lib/lib-base-modulo.js',
        'src/lib/lib-comunicador.js',
        'src/lib/lib-infra-nativa.js',
        'src/mod/mod-estilos-temas.js',
        'src/mod-anti-ampulheta/mod-anti-ampulheta.js',
        ...ARQUIVOS_NUCLEO_MODULO_COPIA.filter((arq) => arq !== 'src/lib/lib-base-modulo.js' && arq !== 'src/lib/lib-comunicador.js' && arq !== 'src/lib/lib-infra-nativa.js'),
        ...ARQUIVOS_MODULO_INPUT,
        ...ARQUIVOS_AUTOMATE_AGENTE_FRAME,
        'src/mod-fullscreen/mod-fullscreen.js',
        'src/mod-copia/copia-selecionar.js'
    ]);

    const ARQUIVOS_PROTECAO_MAIN = Object.freeze([
        'src/mod-copia/copia-protecao-main.js'
    ]);

    const ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN = Object.freeze([
        'src/mod-automate/runtime/observador-rede-rota-main.js'
    ]);
    const ARQUIVOS_MODULO_CSS_PJE = Object.freeze([
        'src/mod-anti-ampulheta/pje-anti-ampulheta.css',
        'src/mod-anti-ampulheta/eproc-anti-ampulheta.css',
        'src/mod-anti-ampulheta/seeu-projudi-anti-ampulheta.css',
        'src/mod-anti-ampulheta/saj-anti-ampulheta.css',
        'src/mod-anti-ampulheta/pdpj-stf-stj-anti-ampulheta.css',
        'src/mod-anti-ampulheta/creta-anti-ampulheta.css',
        'src/mod-anti-ampulheta/generico-anti-ampulheta.css'
    ]);

    class JusGovInjecaoScripts {
        static obterArquivosAutomateAgenteFrame() { return ARQUIVOS_AUTOMATE_AGENTE_FRAME; }
        static obterArquivosAutomateTopo() { return ARQUIVOS_AUTOMATE_TOPO; }
        static obterArquivosProtecaoMain() { return ARQUIVOS_PROTECAO_MAIN; }
        static obterArquivosObservadorAutomateMain() { return ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN; }
        constructor(dependencias = {}) {
            this.urls = dependencias.urls || null;
            this.promiseFila = Promise.resolve();
            this.mapaDebounceInjecaoTab = new Map();
            this.mapaExistenciaArquivos = new Map();
        }

        /**
         * Filtra apenas os caminhos de script/CSS que existem fisicamente no pacote da extensão.
         * Garante que a remoção de um diretório inteiro de módulo (src/mod-*) não quebre a injeção
         * nem impeça o funcionamento dos demais módulos (Diretriz Root 5.30).
         */
        async filtrarArquivosExistentes(listaCaminhos, chromeApi = null) {
            if (!Array.isArray(listaCaminhos) || listaCaminhos.length === 0) return [];
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.runtime || typeof apiChrome.runtime.getURL !== 'function' || typeof fetch !== 'function') {
                return [...listaCaminhos];
            }
            let desabilitados = {};
            if (apiChrome.storage && apiChrome.storage.sync && typeof apiChrome.storage.sync.get === 'function') {
                try {
                    desabilitados = await new Promise((resolve) => {
                        apiChrome.storage.sync.get(['modulosDesabilitados'], (r) => {
                            resolve((r && r.modulosDesabilitados && typeof r.modulosDesabilitados === 'object') ? r.modulosDesabilitados : {});
                        });
                    });
                } catch (_) { desabilitados = {}; }
            }
            const verif = await Promise.all(listaCaminhos.map(async (caminho) => {
                if (!caminho) return null;
                const mMod = String(caminho).match(/^src\/(mod-[^/]+)\//);
                if (mMod && desabilitados[mMod[1]] === true) return null;
                if (this.mapaExistenciaArquivos.has(caminho)) {
                    return this.mapaExistenciaArquivos.get(caminho) ? caminho : null;
                }
                try {
                    const urlExt = apiChrome.runtime.getURL(caminho);
                    const resp = await fetch(urlExt);
                    const existe = Boolean(resp && (resp.ok || resp.status === 200));
                    this.mapaExistenciaArquivos.set(caminho, existe);
                    return existe ? caminho : null;
                } catch (_) {
                    this.mapaExistenciaArquivos.set(caminho, false);
                    return null;
                }
            }));
            return verif.filter(Boolean);
        }

        obterArquivosNucleoCopia() {
            return ARQUIVOS_NUCLEO_MODULO_COPIA;
        }

        obterArquivosNucleoModuloCopia() {
            return ARQUIVOS_NUCLEO_MODULO_COPIA;
        }

        obterArquivosModuloInput() {
            return ARQUIVOS_MODULO_INPUT;
        }

        obterArquivosModuloAutomate() {
            return ARQUIVOS_MODULO_AUTOMATE;
        }

        obterArquivosConteudoIntegrado() {
            return ARQUIVOS_CONTEUDO_INTEGRADO;
        }

        obterArquivosCssPje() {
            return ARQUIVOS_MODULO_CSS_PJE;
        }

        obterArquivosProtecaoMain() {
            return ARQUIVOS_PROTECAO_MAIN;
        }

        /* ENG-00.1 / ROOT-34: Injecao e remocao nativa de CSS de usuario via chrome.scripting (origin: 'USER') */
        async injetarCssUsuarioNativo(tabId, cssTextoOuArquivos, opcoes = {}, chromeApi = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.scripting || typeof apiChrome.scripting.insertCSS !== 'function') return false;
            const idNum = Number(tabId || 0);
            if (!Number.isFinite(idNum) || idNum <= 0) return false;
            const fIds = Array.isArray(opcoes.frameIds) && opcoes.frameIds.length > 0 ? opcoes.frameIds : null;
            const alvo = fIds ? { tabId: idNum, frameIds: fIds } : { tabId: idNum, allFrames: opcoes.allFrames !== false };
            const spec = { target: alvo, origin: 'USER' };
            if (Array.isArray(cssTextoOuArquivos)) spec.files = cssTextoOuArquivos;
            else if (typeof cssTextoOuArquivos === 'string' && cssTextoOuArquivos.trim()) spec.css = cssTextoOuArquivos;
            else return false;
            try {
                await apiChrome.scripting.insertCSS(spec);
                return true;
            } catch (_) {
                return false;
            }
        }

        async removerCssUsuarioNativo(tabId, cssTextoOuArquivos, opcoes = {}, chromeApi = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.scripting || typeof apiChrome.scripting.removeCSS !== 'function') return false;
            const idNum = Number(tabId || 0);
            if (!Number.isFinite(idNum) || idNum <= 0) return false;
            const fIds = Array.isArray(opcoes.frameIds) && opcoes.frameIds.length > 0 ? opcoes.frameIds : null;
            const alvo = fIds ? { tabId: idNum, frameIds: fIds } : { tabId: idNum, allFrames: opcoes.allFrames !== false };
            const spec = { target: alvo, origin: 'USER' };
            if (Array.isArray(cssTextoOuArquivos)) spec.files = cssTextoOuArquivos;
            else if (typeof cssTextoOuArquivos === 'string' && cssTextoOuArquivos.trim()) spec.css = cssTextoOuArquivos;
            else return false;
            try {
                await apiChrome.scripting.removeCSS(spec);
                return true;
            } catch (_) {
                return false;
            }
        }

        /*
         * FUNCAO / MÉTODO: enfileirarRegistro
         * OBJETIVO DE RECONSTRUCAO: Desregistrar scripts antigos e registrar o conjunto
         * atualizado de Content Scripts na fila sequencial promiseFila, evitando Race
         * Conditions na API chrome.scripting.
         */
        enfileirarRegistro(urlsTurbo, urlsAmpuletas, modoTurbo, estadoAmpuletas, chromeApi = null, utilUrlsOpcional = null, opcoesAutomate = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.scripting) return Promise.resolve();

            const urlsUtil = utilUrlsOpcional || this.urls || (typeof self !== 'undefined' && self.JusGovUrls ? new self.JusGovUrls() : null);

            /* Passo 3.1 / CYC-01: Reconciliacao diferencial atomica via updateContentScripts (sem janela vazia de unregister global) */
            this.promiseFila = this.promiseFila.then(async () => {
                try {
                    const scriptsDesejados = [];

                    /* Passo 3.2: Montar definicao do Modulo Anti-Ampulhetas (CSS em document_start) */
                    if (estadoAmpuletas !== false && Array.isArray(urlsAmpuletas) && urlsAmpuletas.length > 0) {
                        const matchesPje = urlsUtil && typeof urlsUtil.sanitizarParaMatches === 'function'
                            ? urlsUtil.sanitizarParaMatches(urlsAmpuletas)
                            : [];
                        if (matchesPje.length > 0) {
                            const cssExistentes = await this.filtrarArquivosExistentes(ARQUIVOS_MODULO_CSS_PJE, apiChrome);
                            if (cssExistentes.length > 0) {
                                scriptsDesejados.push({
                                    id: 'modulo-anti-ampulheta',
                                    matches: matchesPje,
                                    css: cssExistentes,
                                    runAt: 'document_start',
                                    allFrames: true
                                });
                            }
                        }
                    }

                    /* Passo 3.3: Montar definicoes dos Content Scripts JS (ISOLATED + MAIN + Topo + Agente) */
                    const automateAtivo = Boolean(opcoesAutomate && opcoesAutomate.automatePjeAtivo);
                    const matchesAutomate = (opcoesAutomate && Array.isArray(opcoesAutomate.urlsAutomate) && opcoesAutomate.urlsAutomate.length > 0 && urlsUtil && typeof urlsUtil.sanitizarParaMatches === 'function')
                        ? (urlsUtil.sanitizarParaMatches(opcoesAutomate.urlsAutomate).length > 0 ? urlsUtil.sanitizarParaMatches(opcoesAutomate.urlsAutomate) : ['<all_urls>'])
                        : ['<all_urls>'];
                    if (modoTurbo !== 'desligado') {
                        const matchesTurbo = ['<all_urls>'];
                        const listaJsConteudo = (estadoAmpuletas === false)
                            ? ARQUIVOS_CONTEUDO_INTEGRADO.filter((arq) => arq !== 'src/mod-anti-ampulheta/mod-anti-ampulheta.js')
                            : ARQUIVOS_CONTEUDO_INTEGRADO;
                        const [topoExistentes, jsExistentes, mainExistentes, obsMainExistentes] = await Promise.all([
                            this.filtrarArquivosExistentes(ARQUIVOS_AUTOMATE_TOPO, apiChrome),
                            this.filtrarArquivosExistentes(listaJsConteudo, apiChrome),
                            this.filtrarArquivosExistentes(ARQUIVOS_PROTECAO_MAIN, apiChrome),
                            automateAtivo ? this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome) : Promise.resolve([])
                        ]);
                        /* Estabilizacao Base (Onda 1): conteudo-integrado (BaseModulo/Comunicador/mod-automate) precede automate-topo (late-binding seguro) */
                        if (jsExistentes.length > 0) {
                            scriptsDesejados.push({ id: 'jusgovbr-conteudo-integrado', matches: matchesTurbo, js: jsExistentes, runAt: 'document_start', allFrames: true, matchAboutBlank: true });
                        }
                        if (topoExistentes.length > 0) {
                            scriptsDesejados.push({ id: 'jusgovbr-automate-topo', matches: matchesTurbo, js: topoExistentes, runAt: 'document_start', allFrames: false, matchAboutBlank: true });
                        }
                        if (mainExistentes.length > 0) {
                            scriptsDesejados.push({ id: 'jusgovbr-protecao-copia-main', matches: matchesTurbo, js: mainExistentes, runAt: 'document_start', allFrames: true, matchAboutBlank: true, world: 'MAIN' });
                        }
                        if (obsMainExistentes.length > 0) {
                            scriptsDesejados.push({ id: 'jusgovbr-automate-obs-main', matches: matchesAutomate, js: obsMainExistentes, runAt: 'document_start', allFrames: true, matchAboutBlank: true, world: 'MAIN' });
                        }
                    } else if (automateAtivo) {
                        const [topoSt, agenteSt, obsMainSt] = await Promise.all([
                            this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_TOPO], apiChrome),
                            this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_AGENTE_FRAME], apiChrome),
                            this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome)
                        ]);
                        if (agenteSt.length > 0) scriptsDesejados.push({ id: 'jusgovbr-automate-agente', matches: matchesAutomate, js: agenteSt, runAt: 'document_start', allFrames: true, matchAboutBlank: true });
                        if (topoSt.length > 0) scriptsDesejados.push({ id: 'jusgovbr-automate-topo', matches: matchesAutomate, js: topoSt, runAt: 'document_start', allFrames: false, matchAboutBlank: true });
                        if (obsMainSt.length > 0) scriptsDesejados.push({ id: 'jusgovbr-automate-obs-main', matches: matchesAutomate, js: obsMainSt, runAt: 'document_start', allFrames: true, matchAboutBlank: true, world: 'MAIN' });
                    }

                    /* Passo 3.4 / CYC-01: Aplica diff minimo (updateContentScripts nos existentes, register nos novos, unregister apenas nos obsoletos) */
                    const temApiDiff = typeof apiChrome.scripting.getRegisteredContentScripts === 'function'
                        && typeof apiChrome.scripting.updateContentScripts === 'function';
                    if (temApiDiff) {
                        const existentes = await apiChrome.scripting.getRegisteredContentScripts().catch(() => []);
                        const idsExistentes = new Set((existentes || []).map((s) => s && s.id).filter(Boolean));
                        const idsDesejados = new Set(scriptsDesejados.map((s) => s.id));
                        const idsParaRemover = Array.from(idsExistentes).filter((id) => !idsDesejados.has(id));
                        const paraAtualizar = scriptsDesejados.filter((s) => idsExistentes.has(s.id));
                        const paraCriar = scriptsDesejados.filter((s) => !idsExistentes.has(s.id));

                        if (idsParaRemover.length > 0 && typeof apiChrome.scripting.unregisterContentScripts === 'function') {
                            try { await apiChrome.scripting.unregisterContentScripts({ ids: idsParaRemover }); } catch (_) { }
                        }
                        if (paraAtualizar.length > 0) {
                            try {
                                await apiChrome.scripting.updateContentScripts(paraAtualizar);
                            } catch (errUpd) {
                                /* Fallback cirurgico apenas para os IDs que falharam no update */
                                try {
                                    await apiChrome.scripting.unregisterContentScripts({ ids: paraAtualizar.map((s) => s.id) });
                                    await apiChrome.scripting.registerContentScripts(paraAtualizar);
                                } catch (_) {
                                    console.warn('[JusGovBR] Aviso ao atualizar scripts nativos:', errUpd);
                                }
                            }
                        }
                        if (paraCriar.length > 0) {
                            try {
                                await apiChrome.scripting.registerContentScripts(paraCriar);
                            } catch (errReg) {
                                console.warn('[JusGovBR] Aviso ao registrar novos scripts nativos:', errReg);
                            }
                        }
                    } else {
                        /* Fallback para ambientes sem getRegisteredContentScripts/updateContentScripts */
                        if (typeof apiChrome.scripting.unregisterContentScripts === 'function') {
                            await apiChrome.scripting.unregisterContentScripts();
                        }
                        if (scriptsDesejados.length > 0) {
                            await apiChrome.scripting.registerContentScripts(scriptsDesejados);
                        }
                    }
                } catch (err) {
                    console.warn('[JusGovBR] Aviso ao atualizar registro de scripts:', err);
                }
            }).catch(err => console.warn('[JusGovBR] Erro na fila de registro:', err));

            return this.promiseFila;
        }

        /*
         * FUNCAO / MÉTODO: injetarRetroativamenteNasAbasAbertas
         * OBJETIVO DE RECONSTRUCAO: Garantir que abas ja abertas antes da instalacao ou
         * alteracao de configuracoes recebam imediatamente os modulos JS e CSS e a
         * atualizacao de estado, sem exigir que o usuario pressione F5.
         */
        async injetarRetroativamenteNasAbasAbertas(config, chromeApi = null, utilUrlsOpcional = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.tabs || !apiChrome.scripting) return;

            const urlsUtil = utilUrlsOpcional || this.urls || (typeof self !== 'undefined' && self.JusGovUrls ? new self.JusGovUrls() : null);

            /* Passo 3.6: Consultar todas as abas abertas no navegador */
            try {
                const tabs = await apiChrome.tabs.query({});
                for (let i = 0; i < tabs.length; i++) {
                    const tab = tabs[i];
                    if (!tab || !tab.id || !tab.url) continue;

                    /* Ignorar abas descartadas da memoria ou com esquemas restritos (permitindo about:blank) */
                    if (tab.discarded || /^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(tab.url) || (/^about:/i.test(tab.url) && tab.url !== 'about:blank')) {
                        continue;
                    }

                    /* Passo 3.7: Notificar instancia ja presente na aba sobre o novo estado e opcoes avancadas */
                    apiChrome.tabs.sendMessage(tab.id, {
                        acao: 'atualizarEstadoModulo',
                        modoTurbo: config.modoTurbo,
                        urlsTurbo: config.urlsTurbo,
                        urlsTurboExcecoes: config.urlsTurboExcecoes,
                        ativoAmpuletas: config.ativoAmpuletas !== false,
                        automatePjeAtivo: Boolean(config.automatePjeAtivo),
                        manterFormatacaoBasica: Boolean(config.manterFormatacaoBasica),
                        nivelFiltroFormatacao: config.nivelFiltroFormatacao || 'basico',
                        modoRetirarSelecao: config.modoRetirarSelecao || ((config.tempoFlashBorderMs === 0) ? 'nenhuma' : 'com_flash'),
                        selecaoEditavelAtiva: config.modoPlaceholdersMinutasHtml ? (config.modoPlaceholdersMinutasHtml !== 'desabilitado') : (config.selecaoEditavelAtiva !== false),
                        modoPlaceholdersMinutasHtml: config.modoPlaceholdersMinutasHtml || ((config.placeholdersMinutasHtmlAtivo === false || config.selecaoEditavelAtiva === false) ? 'desabilitado' : 'placeholders'),
                        placeholdersMinutasHtmlAtivo: config.modoPlaceholdersMinutasHtml ? (config.modoPlaceholdersMinutasHtml !== 'desabilitado') : (config.placeholdersMinutasHtmlAtivo !== false),
                        colagemBotaoDireitoAtiva: Boolean(config.colagemBotaoDireitoAtiva),
                        capturaBotoesMouse4e5Ativa: config.capturaBotoesMouse4e5Ativa !== false,
                        colarBotaoMeioAtivo: config.colarBotaoMeioAtivo !== false,
                        navegacaoTecladoCamposAtiva: config.navegacaoTecladoCamposAtiva !== false,
                        validacaoMatematicaAtiva: config.validacaoMatematicaAtiva !== false,
                        modoExibicaoValidacao: config.modoExibicaoValidacao || 'sempre',
                        tempoFlashBorderMs: typeof config.tempoFlashBorderMs === 'number' ? config.tempoFlashBorderMs : 500,
                        corFlashBorder: typeof config.corFlashBorder === 'string' ? config.corFlashBorder : '#0d9488',
                        minimoCaracteresInterface: typeof config.minimoCaracteresInterface === 'number' ? config.minimoCaracteresInterface : 0,
                        converterCabecalhoPjeAtivo: config.converterCabecalhoPjeAtivo !== false,
                        atalhoF1GeminiAtivo: config.atalhoF1GeminiAtivo !== false,
                        modoShiftCnj: typeof config.modoShiftCnj === 'string' ? config.modoShiftCnj : '20digitos',
                        incluirSeparadorFinalAcumulador: config.incluirSeparadorFinalAcumulador !== false,
                        separadorTabelas: typeof config.separadorTabelas === 'string' ? config.separadorTabelas : ';',
                        promptF1Gemini: typeof config.promptF1Gemini === 'string' ? config.promptF1Gemini : '',
                        tempoExibicaoAlertaMs: typeof config.tempoExibicaoAlertaMs === 'number' ? config.tempoExibicaoAlertaMs : 3500,
                        separadorAcumulador: typeof config.separadorAcumulador === 'string' && config.separadorAcumulador.length > 0
                            ? config.separadorAcumulador
                            : ';'
                    }).catch(() => { });

                    /* Passo 3.8: Se o modulo de copia e navegacao estiver ativo, garantir injecao dos scripts na aba */
                    if (config.modoTurbo !== 'desligado') {
                        const listaJsAba = (config.ativoAmpuletas === false)
                            ? ARQUIVOS_CONTEUDO_INTEGRADO.filter((arq) => arq !== 'src/mod-anti-ampulheta/mod-anti-ampulheta.js')
                            : ARQUIVOS_CONTEUDO_INTEGRADO;
                        /* Estabilizacao Base (Onda 1): injecao retroativa tambem garante automate-topo (dialogos/barra no frame 0) e observador MAIN */
                        const [jsExistentes, topoExistentes, mainExistentes, obsMainExistentes] = await Promise.all([
                            this.filtrarArquivosExistentes(listaJsAba, apiChrome),
                            this.filtrarArquivosExistentes(ARQUIVOS_AUTOMATE_TOPO, apiChrome),
                            this.filtrarArquivosExistentes(ARQUIVOS_PROTECAO_MAIN, apiChrome),
                            config.automatePjeAtivo ? this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome) : Promise.resolve([])
                        ]);
                        if (mainExistentes.length > 0) {
                            apiChrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: mainExistentes, world: 'MAIN' }).catch(() => { });
                        }
                        if (obsMainExistentes.length > 0) {
                            apiChrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: obsMainExistentes, world: 'MAIN' }).catch(() => { });
                        }
                        if (jsExistentes.length > 0) {
                            apiChrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: jsExistentes }).then(() => {
                                if (topoExistentes.length > 0) {
                                    apiChrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: topoExistentes }).catch(() => { });
                                }
                            }).catch(() => { });
                        } else if (topoExistentes.length > 0) {
                            apiChrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: topoExistentes }).catch(() => { });
                        }
                    } else if (config.automatePjeAtivo) {
                        const [topoExistentes, autoExistentes, obsMainExistentes] = await Promise.all([
                            this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_TOPO], apiChrome),
                            this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_AGENTE_FRAME], apiChrome),
                            this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome)
                        ]);
                        if (obsMainExistentes.length > 0) apiChrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: obsMainExistentes, world: 'MAIN' }).catch(() => { });
                        if (autoExistentes.length > 0) apiChrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: autoExistentes }).then(() => { if (topoExistentes.length > 0) apiChrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: topoExistentes }).catch(() => { }); }).catch(() => { });
                        else if (topoExistentes.length > 0) apiChrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: topoExistentes }).catch(() => { });
                    }

                    /* Passo 3.9: Se o PJe Anti-Ampulhetas estiver ativo para esta URL, garantir que o CSS esteja injetado; caso desativado, remover dinamicamente sem reload */
                    const correspondePje = urlsUtil && typeof urlsUtil.urlCorrespondeAosPadroes === 'function'
                        ? urlsUtil.urlCorrespondeAosPadroes(tab.url, config.urlsAmpuletas || [])
                        : false;

                    if (correspondePje) {
                        const cssExistentes = await this.filtrarArquivosExistentes(ARQUIVOS_MODULO_CSS_PJE, apiChrome);
                        if (cssExistentes.length > 0) {
                            if (config.ativoAmpuletas !== false) {
                                apiChrome.scripting.insertCSS({
                                    target: { tabId: tab.id, allFrames: true },
                                    files: cssExistentes
                                }).catch(() => { });
                            } else if (config.ativoAmpuletas === false) {
                                apiChrome.scripting.removeCSS({
                                    target: { tabId: tab.id, allFrames: true },
                                    files: cssExistentes
                                }).catch(() => { });
                            }
                        }
                    }
                }
            } catch (_) { }
        }

        /*
         * FUNCAO / MÉTODO: agendarInjecaoSeguraNaAba
         * OBJETIVO DE RECONSTRUCAO: Injetar e sincronizar automaticamente ao concluir o
         * carregamento de abas e frames com debounce de 350ms para evitar sobrecarga.
         */
        agendarInjecaoSeguraNaAba(tabId, frameIdsOpcional = null, chromeApi = null, faseOpcional = 'padrao') {
            if (!tabId) return;
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.scripting) return;

            const agora = Date.now();
            const chaveBase = frameIdsOpcional ? `${tabId}_${frameIdsOpcional.join(',')}` : `${tabId}_all`;
            const chave = chaveBase;
            const ultimo = this.mapaDebounceInjecaoTab.get(chave) || 0;
            if ((agora - ultimo) < 450) return;
            this.mapaDebounceInjecaoTab.set(chave, agora);
            if (this.mapaDebounceInjecaoTab.size > 200) {
                for (const [kExp, tsExp] of this.mapaDebounceInjecaoTab.entries()) {
                    if ((agora - tsExp) > 60000) this.mapaDebounceInjecaoTab.delete(kExp);
                }
            }

            const target = (Array.isArray(frameIdsOpcional) && frameIdsOpcional.length > 0)
                ? { tabId, frameIds: frameIdsOpcional }
                : { tabId, allFrames: true };

            (async () => {
                /* Estabilizacao Base (Onda 1): injeta jsExistentes ANTES de topoExistentes e inclui observador MAIN */
                const [topoExistentes, jsExistentes, mainExistentes, obsMainExistentes] = await Promise.all([
                    (!frameIdsOpcional || frameIdsOpcional.includes(0)) ? this.filtrarArquivosExistentes(ARQUIVOS_AUTOMATE_TOPO, apiChrome) : Promise.resolve([]),
                    this.filtrarArquivosExistentes(ARQUIVOS_CONTEUDO_INTEGRADO, apiChrome),
                    this.filtrarArquivosExistentes(ARQUIVOS_PROTECAO_MAIN, apiChrome),
                    this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome)
                ]);
                if (mainExistentes.length > 0) {
                    await apiChrome.scripting.executeScript({ target, files: mainExistentes, injectImmediately: true, world: 'MAIN' }).catch(() => { });
                }
                if (obsMainExistentes.length > 0) {
                    await apiChrome.scripting.executeScript({ target, files: obsMainExistentes, injectImmediately: true, world: 'MAIN' }).catch(() => { });
                }
                if (jsExistentes.length > 0) {
                    await apiChrome.scripting.executeScript({ target, files: jsExistentes, injectImmediately: true });
                }
                if (topoExistentes.length > 0) {
                    await apiChrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: topoExistentes, injectImmediately: true }).catch(() => { });
                }
            })().catch(() => { });
        }

        limparDebounceAba(tabId) {
            if (!tabId) return;
            this.mapaDebounceInjecaoTab.delete(tabId);
            const prefixo = `${tabId}_`;
            for (const k of Array.from(this.mapaDebounceInjecaoTab.keys())) {
                if (typeof k === 'string' && k.startsWith(prefixo)) {
                    this.mapaDebounceInjecaoTab.delete(k);
                }
            }
        }

        /**
         * Injeta sob demanda o modulo isolado Automacao de Tarefas (`src/mod-automate/`) no frame principal
         * de uma aba especifica (inclusive quando `modoTurbo` estiver em `url` ou `desligado`).
         * @param {number} tabId
         * @param {Object} [chromeApi]
         * @returns {Promise<boolean>}
         */
        async garantirModuloAutomateNaAba(tabId, chromeApi = null, frameIds = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!tabId || !apiChrome || !apiChrome.scripting || typeof apiChrome.scripting.executeScript !== 'function') return false;
            try {
                const fIds = Array.isArray(frameIds) && frameIds.length > 0 ? frameIds : null;
                const [topoExistentes, autoExistentes, obsMainExistentes] = await Promise.all([
                    (!fIds || fIds.includes(0)) ? this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_TOPO], apiChrome) : Promise.resolve([]),
                    this.filtrarArquivosExistentes([...ARQUIVOS_CORE_AUTOMATE_BASE, ...ARQUIVOS_AUTOMATE_AGENTE_FRAME], apiChrome),
                    this.filtrarArquivosExistentes(ARQUIVOS_OBSERVADOR_AUTOMATE_MAIN, apiChrome)
                ]);
                if (autoExistentes.length === 0) return false;
                await apiChrome.scripting.executeScript({ target: fIds ? { tabId, frameIds: fIds } : { tabId, allFrames: true }, files: autoExistentes, injectImmediately: true });
                if (topoExistentes.length > 0) await apiChrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: topoExistentes, injectImmediately: true }).catch(() => { });
                if (obsMainExistentes.length > 0) await apiChrome.scripting.executeScript({ target: fIds ? { tabId, frameIds: fIds } : { tabId, allFrames: true }, files: obsMainExistentes, injectImmediately: true, world: 'MAIN' }).catch(() => { });
                return true;
            } catch (_) { return false; }
        }

        /**
         * Injeta folhas CSS anti-ampulhetas sob demanda no carregamento de uma aba compativel.
         */
        async injetarCssAmpuletasNaAba(tabId, url, config, chromeApi = null, urlsUtilOpcional = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            const urlsUtil = urlsUtilOpcional || this.urls;
            if (!tabId || !url || !config || config.ativoAmpuletas === false) return false;
            if (!apiChrome || !apiChrome.scripting || typeof apiChrome.scripting.insertCSS !== 'function') return false;
            const corresponde = urlsUtil && typeof urlsUtil.urlCorrespondeAosPadroes === 'function'
                ? urlsUtil.urlCorrespondeAosPadroes(url, config.urlsAmpuletas || [])
                : false;
            if (!corresponde) return false;
            try {
                const cssExistentes = await this.filtrarArquivosExistentes(ARQUIVOS_MODULO_CSS_PJE, apiChrome);
                if (cssExistentes.length === 0) return false;
                await apiChrome.scripting.insertCSS({
                    target: { tabId, allFrames: true },
                    files: cssExistentes
                });
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * Remove interfaces orfas (minipopups, barras, modais e inspetores) deixadas por
         * versoes/contextos invalidados da extensao nas abas abertas antes da reinjecao limpa (FEAT-88).
         */
        async limparUisOrfasEmAbasAbertas(chromeApi = null) {
            const apiChrome = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!apiChrome || !apiChrome.tabs || !apiChrome.scripting) return 0;

            const fnLimparOrfaos = () => {
                let tinhaAutomateOrfao = false;
                try {
                    document.querySelectorAll(
                        '#jusgov-inspetor-tempo-real, [data-jusgov-inspetor="true"], #jusgov-modal-mapeamento-regra, #jusgov-hospedeiro-top-layer, .jusgov-dialog-input-rapido, #jusgov-automate-dialog-overlay, #jusgov-flash-contour-container, .jusgov-flash-box, [data-jusgov-flash="true"], #jusgov-validacao-flutuante, #jusgov-pasted-markers-container, [data-jusgov-pasted-container="true"], #jusgov-pomodoro-backdrop-global, #jusgov-modal-produtividade-trabalho'
                    ).forEach((el) => {
                        try { el.remove(); } catch (_) { }
                    });
                    document.querySelectorAll('#jusgov-pomodoro-barra-global, [data-jusgov-pomodoro-bar="true"]').forEach((el) => {
                        if (typeof el.__jusgovAplicarSnapshotExterno !== 'function') {
                            try { el.remove(); } catch (_) { }
                        }
                    });
                    const barraAuto = document.getElementById('jusgov-automate-pje-barra');
                    if (barraAuto && !barraAuto.__jusgovAutomateOwner) {
                        tinhaAutomateOrfao = true;
                        try { barraAuto.remove(); } catch (_) { }
                    }
                    if (typeof CSS !== 'undefined' && CSS.highlights && typeof CSS.highlights.delete === 'function') {
                        CSS.highlights.delete('jusgov-flash-copy');
                    }
                } catch (_) { }
                return { tinhaAutomateOrfao };
            };

            try {
                const tabs = await apiChrome.tabs.query({});
                const tarefas = [];
                for (let i = 0; i < tabs.length; i++) {
                    const tab = tabs[i];
                    if (!tab || !tab.id || !tab.url) continue;
                    if (tab.discarded || /^(?:chrome|edge|devtools|view-source|chrome-extension):/i.test(tab.url) || (/^about:/i.test(tab.url) && tab.url !== 'about:blank')) {
                        continue;
                    }
                    tarefas.push(
                        apiChrome.scripting.executeScript({
                            target: { tabId: tab.id },
                            func: fnLimparOrfaos
                        }).then((res) => {
                            const primeiro = Array.isArray(res) ? res[0] : null;
                            if (primeiro && primeiro.result && primeiro.result.tinhaAutomateOrfao) {
                                return this.garantirModuloAutomateNaAba(tab.id, apiChrome).catch(() => false);
                            }
                            return true;
                        }).catch(() => null)
                    );
                }
                if (tarefas.length > 0) {
                    await Promise.allSettled(tarefas);
                }
                return tarefas.length;
            } catch (_) {
                return 0;
            }
        }
    }

    Object.freeze(JusGovInjecaoScripts.prototype);
    return Object.freeze(JusGovInjecaoScripts);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_injecao";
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
            origem: "src/lib/lib-injecao.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
