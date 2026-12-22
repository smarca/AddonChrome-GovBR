/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/navegador-anti-duplicacao.js
- Hash: 95dcb696585ef18ace89898140dc849a
- Sign: cf6bbbc098b19802b08a5bd6950a7af35bd4034fe98a5cb9f85f2f5a75c09320
- ============================================================================ */

/*
 * MÓDULO: Grupo 4 - NAVEGADOR: Gerenciamento de Guias e Janelas
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-navegador/navegador-anti-duplicacao.js
 * - Classe Exportada: GerenciadorAntiDuplicacao (self.JusGovGerenciadorAntiDuplicacao)
 * - Métodos Públicos: normalizarUrl, normalizarUrlParaComparacao, fecharGuiasDuplicadas,
 *   processarNovaAba, processarAbaAtualizada, processarAbaRemovida, marcarPaginaModificada,
 *   carregarMapaAbasSession, salvarMapaAbasSessionDebounced, inicializarMapaAbas, obterMapaAbasUrls,
 *   getters/setters de preferências
 * - APIs Chrome Usadas: chrome.tabs.query, chrome.tabs.remove, chrome.tabs.update, chrome.tabs.reload, chrome.tabs.goBack, chrome.storage.session
 * - Regras / Seções: Diretrizes 11/14/16, Seção 6.47, Seção 6.64 (blindagem POO)
 *
 * ESPECIFICAÇÃO DE ENGENHARIA E DIRETRIZES DE MANUTENÇÃO (BLUEPRINT):
 * 1) FINALIDADE:
 *    Implementa a política anti-duplicação de guias: reutiliza guias já abertas na mesma janela
 *    em vez de abrir novas abas duplicadas, monitorando a URL original e atual.
 * 2) SALVAGUARDA DE FORMULÁRIOS E SPAS:
 *    Protege o trabalho do operador: se a página existente possuir formulários em edição
 *    ou navegação SPA ativa, não a reutiliza para evitar descarte acidental de dados.
 * 3) FECHAMENTO EM LOTE:
 *    Fornece o método fecharGuiasDuplicadas() para limpeza manual de abas repetidas sob demanda.
 *
 * DOCUMENTAÇÃO COMPLEMENTAR:
 * - docs/01_DIRETRIZES_E_REGRAS_ROOT.md (Diretrizes 11, 14 e 16)
 * - docs/02_ARQUITETURA_E_AS_BUILT.md (Módulo mod-navegador)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovGerenciadorAntiDuplicacao = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class GerenciadorAntiDuplicacao {
        _p_reutilizarAbasAbertas = true;
        _p_focoPrimeiroPlano = true;
        _p_monitorarUrlOriginal = false;
        _p_monitorarUrlAtual = true;
        _p_protegerGuiasModificadas = true;
        _p_acaoConteudo = 'manter'; // 'manter', 'recarregar', 'recarregar_se_nao_modificada'
        _p_mapaAbasUrls = new Map();
        _p_timerSalvarSessionAbas = null;
        _p_abasFechando = new Set();

        /**
         * @param {Object} [opcoes={}]
         */
        constructor(opcoes = {}) {
            if (typeof opcoes.reutilizarAbasAbertas === 'boolean') {
                this._p_reutilizarAbasAbertas = opcoes.reutilizarAbasAbertas;
            }
            if (typeof opcoes.focoPrimeiroPlano === 'boolean') {
                this._p_focoPrimeiroPlano = opcoes.focoPrimeiroPlano;
            }
            if (typeof opcoes.monitorarUrlOriginal === 'boolean') {
                this._p_monitorarUrlOriginal = opcoes.monitorarUrlOriginal;
            }
            if (typeof opcoes.monitorarUrlAtual === 'boolean') {
                this._p_monitorarUrlAtual = opcoes.monitorarUrlAtual;
            }
            if (typeof opcoes.protegerGuiasModificadas === 'boolean') {
                this._p_protegerGuiasModificadas = opcoes.protegerGuiasModificadas;
            }
            if (typeof opcoes.acaoConteudo === 'string') {
                this._p_acaoConteudo = opcoes.acaoConteudo;
            }
        }

        get reutilizarAbasAbertas() { return this._p_reutilizarAbasAbertas; }
        set reutilizarAbasAbertas(v) { this._p_reutilizarAbasAbertas = Boolean(v); }

        get focoPrimeiroPlano() { return this._p_focoPrimeiroPlano; }
        set focoPrimeiroPlano(v) { this._p_focoPrimeiroPlano = Boolean(v); }

        get monitorarUrlOriginal() { return this._p_monitorarUrlOriginal; }
        set monitorarUrlOriginal(v) { this._p_monitorarUrlOriginal = Boolean(v); }

        get monitorarUrlAtual() { return this._p_monitorarUrlAtual; }
        set monitorarUrlAtual(v) { this._p_monitorarUrlAtual = Boolean(v); }

        get protegerGuiasModificadas() { return this._p_protegerGuiasModificadas; }
        set protegerGuiasModificadas(v) { this._p_protegerGuiasModificadas = Boolean(v); }

        get acaoConteudo() { return this._p_acaoConteudo; }
        set acaoConteudo(v) { this._p_acaoConteudo = String(v); }

        _p_obterProtegerModificadasEfetivo(config = {}) {
            const acao = (typeof config.reutilizarAbasAcaoConteudo === 'string' && config.reutilizarAbasAcaoConteudo)
                ? config.reutilizarAbasAcaoConteudo
                : this._p_acaoConteudo;
            if (acao === 'recarregar_se_modificada' || acao === 'recarregar_se_nao_modificada') {
                return false;
            }
            return (config.protegerGuiasModificadas !== undefined)
                ? (config.protegerGuiasModificadas !== false)
                : this._p_protegerGuiasModificadas;
        }

        get mapaAbasUrls() { return this._p_mapaAbasUrls; }

        obterMapaAbasUrls() {
            return this._p_mapaAbasUrls;
        }

        /**
         * Persistência e restauração do mapa de abas via chrome.storage.session
         * @param {Object} [chromeApi]
         */
        async carregarMapaAbasSession(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            try {
                if (chromeApi && chromeApi.storage && chromeApi.storage.session) {
                    const res = await chromeApi.storage.session.get('mapaAbasUrlsSession');
                    if (res && res.mapaAbasUrlsSession && typeof res.mapaAbasUrlsSession === 'object') {
                        for (const [idStr, val] of Object.entries(res.mapaAbasUrlsSession)) {
                            this._p_mapaAbasUrls.set(Number(idStr), val);
                        }
                    }
                }
            } catch (_) { }
        }

        /**
         * Salva o mapa de abas em storage.session com debouncing
         * @param {Object} [chromeApi]
         */
        salvarMapaAbasSessionDebounced(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            if (this._p_timerSalvarSessionAbas) clearTimeout(this._p_timerSalvarSessionAbas);
            this._p_timerSalvarSessionAbas = setTimeout(async () => {
                this._p_timerSalvarSessionAbas = null;
                try {
                    if (chromeApi && chromeApi.storage && chromeApi.storage.session) {
                        const obj = {};
                        for (const [id, val] of this._p_mapaAbasUrls.entries()) {
                            obj[id] = val;
                        }
                        await chromeApi.storage.session.set({ mapaAbasUrlsSession: obj });
                    }
                } catch (_) { }
            }, 150);
        }

        /**
         * Inicialização do mapa de abas no boot do Service Worker
         * @param {Object} [chromeApi]
         */
        async inicializarMapaAbas(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            await this.carregarMapaAbasSession(chromeApi);
            if (chromeApi && chromeApi.tabs && typeof chromeApi.tabs.query === 'function') {
                try {
                    const abas = await chromeApi.tabs.query({});
                    if (Array.isArray(abas)) {
                        const agora = Date.now();
                        /* NAV-01: Poda IDs de abas encerradas que sobraram na sessao antes de sincronizar as vivas */
                        const idsVivosInit = new Set(abas.map((t) => t && t.id).filter((id) => typeof id === 'number'));
                        for (const idSalvo of [...this._p_mapaAbasUrls.keys()]) {
                            if (!idsVivosInit.has(idSalvo)) this._p_mapaAbasUrls.delete(idSalvo);
                        }
                        abas.forEach((t) => {
                            const u = this.normalizarUrlParaComparacao(t.url || t.pendingUrl || '');
                            if (u && u !== 'about:blank' && !u.startsWith('chrome://')) {
                                const existente = this._p_mapaAbasUrls.get(t.id);
                                if (!existente) {
                                    this._p_mapaAbasUrls.set(t.id, {
                                        urlOriginal: u,
                                        urlAtual: u,
                                        criadaEm: agora,
                                        ultimoAcessoNavegacao: agora,
                                        duplicacaoManualPermitida: false
                                    });
                                } else {
                                    existente.urlAtual = u;
                                    if (!existente.urlOriginal) existente.urlOriginal = u;
                                    this._p_mapaAbasUrls.set(t.id, existente);
                                }
                            }
                        });
                        this.salvarMapaAbasSessionDebounced(chromeApi);
                    }
                } catch (_) { }
            }
        }

        /**
         * Processa a criação de uma nova aba (chrome.tabs.onCreated)
         * @param {Object} tab
         * @param {Object} chromeApi
         * @param {Object} [config]
         */
        /**
         * Verifica se a aba ja sofreu navegacao interna ou transicao SPA em relacao a URL inicial/estabilizada.
         * Garante que guias ja navegadas pelo usuario no mesmo dominio nunca sejam fechadas ou capturadas indevidamente.
         */
        _p_ehAbaJaNavegada(reg, uAtual) {
            if (!reg || !uAtual) return false;
            const uOrig = reg.urlOriginal || '';
            const uEstab = reg.urlEstabilizada || '';
            const navegouDaOriginal = Boolean(uOrig && uOrig !== 'about:blank' && uOrig !== uAtual);
            const navegouDaEstabilizada = Boolean(uEstab && uEstab !== 'about:blank' && uEstab !== uAtual);
            return Boolean(reg.paginaModificada || navegouDaOriginal || navegouDaEstabilizada);
        }

        /**
         * Ordena abas candidatas pela antiguidade absoluta (menor timestamp de criacao; desempate por menor tab.id),
         * garantindo que a guia mais antiga seja sempre preservada e reutilizada, jamais fechada.
         */
        _p_ordenarPorMaisAntiga(listaAbas) {
            return [...(Array.isArray(listaAbas) ? listaAbas : [])].sort((a, b) => {
                const regA = this._p_mapaAbasUrls.get(a.id);
                const regB = this._p_mapaAbasUrls.get(b.id);
                const tsA = (regA && typeof regA.criadaEm === 'number') ? regA.criadaEm : (a.id || 0);
                const tsB = (regB && typeof regB.criadaEm === 'number') ? regB.criadaEm : (b.id || 0);
                if (tsA !== tsB) return tsA - tsB;
                return (a.id || 0) - (b.id || 0);
            });
        }

        /**
         * Seleciona a guia existente mais antiga compativel com a URL alvo sem jamais capturar guias ja navegadas/modificadas.
         * Corrige o falso positivo que comparava uOrig !== uAtual mesmo com monitorarUrlOriginalAbertura desativado.
         */
        _p_buscarAbaExistenteMaisAntiga(abasJanela, tabIdAtual, urlAlvo, regAtual, monAtual, monOrig, protegerModificadas) {
            if (!urlAlvo) return null;
            const ordenadas = this._p_ordenarPorMaisAntiga(abasJanela);
            for (const t of ordenadas) {
                if (!t || t.id === tabIdAtual || this._p_abasFechando.has(t.id)) continue;
                const regOutra = this._p_mapaAbasUrls.get(t.id);
                const uOutra = this.normalizarUrlParaComparacao(t.url || t.pendingUrl || '');
                const uOrigOutra = (regOutra && regOutra.urlOriginal) ? regOutra.urlOriginal : uOutra;
                const uEstabOutra = (regOutra && regOutra.urlEstabilizada) ? regOutra.urlEstabilizada : '';
                const outraNavegadaOuMod = this._p_ehAbaJaNavegada(regOutra, uOutra);

                if (protegerModificadas && outraNavegadaOuMod && urlAlvo !== uOutra) continue;
                if (protegerModificadas && regOutra && regOutra.paginaModificada && regAtual && regAtual.paginaModificada) continue;

                if (monAtual && (urlAlvo === uOutra || (uEstabOutra && urlAlvo === uEstabOutra && uOutra === uEstabOutra))) {
                    return t;
                }
                if (monOrig && urlAlvo === uOrigOutra && !(protegerModificadas && outraNavegadaOuMod)) {
                    return t;
                }
            }
            return null;
        }

        /**
         * Verifica se a aba A e estritamente mais antiga que a aba B.
         */
        _p_ehAbaMaisAntigaQue(tabA, tabB) {
            if (!tabA || !tabB) return false;
            const regA = this._p_mapaAbasUrls.get(tabA.id);
            const regB = this._p_mapaAbasUrls.get(tabB.id);
            const tsA = (regA && typeof regA.criadaEm === 'number') ? regA.criadaEm : (tabA.id || 0);
            const tsB = (regB && typeof regB.criadaEm === 'number') ? regB.criadaEm : (tabB.id || 0);
            if (tsA !== tsB) return tsA < tsB;
            return (tabA.id || 0) < (tabB.id || 0);
        }

        async processarNovaAba(tab, chromeApi = (typeof chrome !== 'undefined' ? chrome : null), config = {}) {
            if (!tab || !chromeApi || !chromeApi.tabs) return { duplicada: false };
            let duplicacaoManualPermitida = false;
            try {
                const urlInicial = this.normalizarUrlParaComparacao(tab.url || tab.pendingUrl || '');
                const agora = Date.now();

                const ehNovaGuiaEmBranco = (u) => {
                    if (!u) return true;
                    return (
                        u === 'about:blank' ||
                        u === 'chrome://newtab' ||
                        u === 'edge://newtab' ||
                        u.startsWith('chrome://newtab/') ||
                        u.startsWith('edge://newtab/')
                    );
                };
                const ehNovaGuiaNavegador = ehNovaGuiaEmBranco(urlInicial);

                /* Detectar duplicação manual ("Duplicar") ou abertura de Nova Guia em branco (Ctrl+T / +) */
                duplicacaoManualPermitida = false;
                if (tab.openerTabId) {
                    try {
                        const abaOrigem = await chromeApi.tabs.get(tab.openerTabId);
                        if (abaOrigem) {
                            const urlOrigem = this.normalizarUrlParaComparacao(abaOrigem.url || abaOrigem.pendingUrl || '');
                            if (tab.index === abaOrigem.index + 1 && urlInicial && urlInicial === urlOrigem) {
                                duplicacaoManualPermitida = true;
                            }
                        }
                    } catch (_) { }
                }
                const ehNovaGuiaUsuario = ehNovaGuiaNavegador && (urlInicial !== 'about:blank' || !tab.openerTabId);
                const isentarContraAnteriores = Boolean(duplicacaoManualPermitida || ehNovaGuiaUsuario);

                this._p_mapaAbasUrls.set(tab.id, {
                    urlOriginal: urlInicial || '',
                    urlAtual: urlInicial || '',
                    criadaEm: agora,
                    ultimoAcessoNavegacao: agora,
                    duplicacaoManualPermitida,
                    isentarContraAnteriores
                });
                this.salvarMapaAbasSessionDebounced(chromeApi);

                const reutilizarAtivo = (typeof config.reutilizarAbasAbertas === 'boolean') ? config.reutilizarAbasAbertas : this._p_reutilizarAbasAbertas;
                if (!isentarContraAnteriores && reutilizarAtivo !== false && urlInicial && !ehNovaGuiaNavegador && !urlInicial.startsWith('chrome://')) {
                    const abasJanela = await chromeApi.tabs.query({});
                    const monOrig = (config.monitorarUrlOriginalAbertura !== undefined) ? Boolean(config.monitorarUrlOriginalAbertura) : this._p_monitorarUrlOriginal;
                    const monAtual = (config.monitorarUrlAtualPagina !== undefined) ? (config.monitorarUrlAtualPagina !== false) : this._p_monitorarUrlAtual;
                    const protegerModificadas = this._p_obterProtegerModificadasEfetivo(config);

                    const regNova = this._p_mapaAbasUrls.get(tab.id);
                    /* Busca sempre a guia existente mais antiga sem violar guias ja navegadas ou modificadas */
                    const abaDuplicada = this._p_buscarAbaExistenteMaisAntiga(
                        abasJanela, tab.id, urlInicial, regNova, monAtual, monOrig, protegerModificadas
                    );

                    if (abaDuplicada) {
                        const regDuplicada = this._p_mapaAbasUrls.get(abaDuplicada.id);

                        /* Regra global de preservacao: nunca fechar a guia mais antiga */
                        if (protegerModificadas && regNova && regNova.paginaModificada && !this._p_ehAbaMaisAntigaQue(tab, abaDuplicada)) {
                            return { duplicada: false };
                        }

                        const focarPrimeiroPlano = (config.reutilizarAbasFocoPrimeiroPlano !== undefined)
                            ? (config.reutilizarAbasFocoPrimeiroPlano !== false)
                            : this._p_focoPrimeiroPlano;

                        if (focarPrimeiroPlano) {
                            await chromeApi.tabs.update(abaDuplicada.id, { active: true });
                            if (abaDuplicada.windowId && chromeApi.windows) {
                                try { await chromeApi.windows.update(abaDuplicada.windowId, { focused: true }); } catch (_) { }
                            }
                        }

                        const acao = config.reutilizarAbasAcaoConteudo || this._p_acaoConteudo;
                        if (acao === 'recarregar') {
                            try { await chromeApi.tabs.reload(abaDuplicada.id); } catch (_) { }
                        } else if (acao === 'recarregar_se_modificada') {
                            if (regDuplicada && regDuplicada.paginaModificada) {
                                try { await chromeApi.tabs.reload(abaDuplicada.id); } catch (_) { }
                            }
                        } else if (acao === 'recarregar_se_nao_modificada') {
                            if (!regDuplicada || !regDuplicada.paginaModificada) {
                                try { await chromeApi.tabs.reload(abaDuplicada.id); } catch (_) { }
                            }
                        }

                        await chromeApi.tabs.remove(tab.id);
                        return { duplicada: true, abaExistente: abaDuplicada };
                    }
                }
                return { duplicada: false, duplicacaoManualPermitida };
            } catch (_) {
                return { duplicada: false, duplicacaoManualPermitida };
            }
        }

        /**
         * Processa a atualização de uma aba (chrome.tabs.onUpdated)
         * @param {number} tabId
         * @param {Object} changeInfo
         * @param {Object} tab
         * @param {Object} chromeApi
         * @param {Object} [config]
         */
        async processarAbaAtualizada(tabId, changeInfo, tab, chromeApi = (typeof chrome !== 'undefined' ? chrome : null), config = {}) {
            if (!tabId || !chromeApi || !chromeApi.tabs) return { duplicada: false, duplicacaoManualPermitida: false };
            let duplicacaoManualPermitida = false;
            try {
                const regInicial = this._p_mapaAbasUrls.get(tabId);
                if (regInicial && (regInicial.duplicacaoManualPermitida || regInicial.isentarContraAnteriores)) {
                    duplicacaoManualPermitida = true;
                }
                if (changeInfo.url) {
                    const uNova = this.normalizarUrlParaComparacao(changeInfo.url);
                    let reg = this._p_mapaAbasUrls.get(tabId);
                    const urlAnteriorStr = reg && reg.urlAtual ? reg.urlAtual : '';
                    const ehOrigemEmBranco = Boolean(
                        !urlAnteriorStr ||
                        urlAnteriorStr === 'about:blank' ||
                        urlAnteriorStr === 'chrome://newtab' ||
                        urlAnteriorStr === 'edge://newtab' ||
                        urlAnteriorStr.startsWith('chrome://newtab/') ||
                        urlAnteriorStr.startsWith('edge://newtab/')
                    );
                    const urlAnteriorValida = (!ehOrigemEmBranco && urlAnteriorStr !== uNova)
                        ? urlAnteriorStr
                        : '';
                    const ehAbaPreExistente = Boolean(urlAnteriorValida || (reg && reg.carregamentoConcluido));

                    if (!reg) {
                        reg = {
                            urlOriginal: uNova,
                            urlAtual: uNova,
                            criadaEm: Date.now(),
                            ultimoAcessoNavegacao: Date.now(),
                            duplicacaoManualPermitida: false,
                            isentarContraAnteriores: false,
                            carregamentoConcluido: false
                        };
                    } else {
                        /* Preservar estritamente a URL original de abertura: nunca sobrescrever uma vez registrada */
                        if (!reg.urlOriginal || reg.urlOriginal === 'about:blank' || reg.urlOriginal.startsWith('chrome://newtab') || reg.urlOriginal.startsWith('edge://newtab') || reg.urlOriginal.startsWith('chrome://')) {
                            reg.urlOriginal = uNova;
                        }
                        if (urlAnteriorValida) {
                            reg.urlAnterior = urlAnteriorValida;
                        }
                        reg.urlAtual = uNova;
                        reg.ultimoAcessoNavegacao = Date.now();
                    }
                    const isentaNestaNavegacao = Boolean(reg.isentarContraAnteriores || reg.duplicacaoManualPermitida);
                    this._p_mapaAbasUrls.set(tabId, reg);
                    this.salvarMapaAbasSessionDebounced(chromeApi);

                    const reutilizarAtivo = (typeof config.reutilizarAbasAbertas === 'boolean') ? config.reutilizarAbasAbertas : this._p_reutilizarAbasAbertas;
                    if (!isentaNestaNavegacao && reutilizarAtivo !== false && uNova && uNova !== 'about:blank' && !uNova.startsWith('chrome://')) {
                        const abasJanela = await chromeApi.tabs.query({});
                        const monOrig = (config.monitorarUrlOriginalAbertura !== undefined) ? Boolean(config.monitorarUrlOriginalAbertura) : this._p_monitorarUrlOriginal;
                        const monAtual = (config.monitorarUrlAtualPagina !== undefined) ? (config.monitorarUrlAtualPagina !== false) : this._p_monitorarUrlAtual;
                        const protegerModificadas = this._p_obterProtegerModificadasEfetivo(config);

                        /* Busca sempre a guia existente mais antiga sem capturar guias ja navegadas/SPA ou modificadas */
                        const abaExistente = this._p_buscarAbaExistenteMaisAntiga(
                            abasJanela, tabId, uNova, reg, monAtual, monOrig, protegerModificadas
                        );

                        if (abaExistente) {
                            const regExistente = this._p_mapaAbasUrls.get(abaExistente.id);

                            /* Regra global de preservacao: nunca fechar a guia mais antiga nem abas modificadas */
                            if (this._p_ehAbaMaisAntigaQue(tab, abaExistente) || (protegerModificadas && reg && reg.paginaModificada)) {
                                return { duplicada: false };
                            }

                            const focarPrimeiroPlano = (config.reutilizarAbasFocoPrimeiroPlano !== undefined)
                                ? (config.reutilizarAbasFocoPrimeiroPlano !== false)
                                : this._p_focoPrimeiroPlano;

                            if (focarPrimeiroPlano) {
                                await chromeApi.tabs.update(abaExistente.id, { active: true });
                                if (abaExistente.windowId && chromeApi.windows) {
                                    try { await chromeApi.windows.update(abaExistente.windowId, { focused: true }); } catch (_) { }
                                }
                            }

                            const acao = config.reutilizarAbasAcaoConteudo || this._p_acaoConteudo;
                            if (acao === 'recarregar') {
                                try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                            } else if (acao === 'recarregar_se_modificada') {
                                if (regExistente && regExistente.paginaModificada) {
                                    try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                                }
                            } else if (acao === 'recarregar_se_nao_modificada') {
                                if (!regExistente || !regExistente.paginaModificada) {
                                    try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                                }
                            }

                            /* REGRA CRÍTICA DE ANTI-DUPLICAÇÃO (DIRETRIZ USUÁRIO):
                             * Se a URL duplicada estava tentando abrir na GUIA ATUAL (guia pré-existente onde o usuário
                             * já estava trabalhando), JAMAIS FECHAR ESTA GUIA! Manter a guia atual viva exatamente onde
                             * estava (revertendo a navegação com goBack ou restaurando sua URL anterior).
                             * O fechamento com remove(tabId) é restrito EXCLUSIVAMENTE a abas efêmeras/temporárias
                             * recém-criadas sem histórico prévio (criadas há menos de 2.5s e sem carregamento prévio concluído). */
                            const recemCriada = Boolean(reg && reg.criadaEm && (Date.now() - reg.criadaEm < 15000) && !reg.carregamentoConcluido);

                            if (ehAbaPreExistente || !recemCriada) {
                                if (urlAnteriorValida) {
                                    try {
                                        await chromeApi.tabs.goBack(tabId);
                                    } catch (_) {
                                        try {
                                            await chromeApi.tabs.update(tabId, { url: urlAnteriorValida });
                                        } catch (_) { }
                                    }
                                    reg.urlAtual = urlAnteriorValida;
                                    this._p_mapaAbasUrls.set(tabId, reg);
                                    this.salvarMapaAbasSessionDebounced(chromeApi);
                                } else {
                                    try {
                                        await chromeApi.tabs.goBack(tabId);
                                    } catch (_) { }
                                }
                                return { duplicada: true, abaExistente };
                            }

                            /* NAV-01: Protege contra race condition de eventos onUpdated concorrentes usando _p_abasFechando */
                            if (this._p_abasFechando.has(tabId)) {
                                return { duplicada: true, abaExistente };
                            }
                            this._p_abasFechando.add(tabId);
                            try {
                                await chromeApi.tabs.remove(tabId);
                            } catch (_) {
                            } finally {
                                this._p_abasFechando.delete(tabId);
                            }
                            return { duplicada: true, abaExistente };
                        }
                    }
                }

                if (changeInfo.status === 'complete') {
                    let regAtual = this._p_mapaAbasUrls.get(tabId);
                    const eraIsenta = Boolean(regAtual && (regAtual.isentarContraAnteriores || regAtual.duplicacaoManualPermitida));
                    if (regAtual) {
                        const uEstabNova = this.normalizarUrlParaComparacao((tab && tab.url) || regAtual.urlAtual || '');
                        if (uEstabNova && uEstabNova !== 'about:blank' && !uEstabNova.startsWith('chrome://newtab') && !uEstabNova.startsWith('edge://newtab')) {
                            regAtual.urlEstabilizada = uEstabNova;
                            regAtual.urlAtual = uEstabNova;
                        }
                        regAtual.carregamentoConcluido = true;
                        regAtual.ultimoAcessoNavegacao = Date.now();
                        const uConc = regAtual.urlAtual || '';
                        if (uConc && uConc !== 'about:blank' && !uConc.startsWith('chrome://newtab') && !uConc.startsWith('edge://newtab')) {
                            regAtual.isentarContraAnteriores = false;
                            regAtual.duplicacaoManualPermitida = false;
                        }
                        this._p_mapaAbasUrls.set(tabId, regAtual);
                        this.salvarMapaAbasSessionDebounced(chromeApi);
                    }
                    if (!eraIsenta && tab && !this._p_abasFechando.has(tabId)) {
                        const resOnline = await this.verificarDuplicacaoOnline(tab, chromeApi, config);
                        if (resOnline && resOnline.duplicada) {
                            return resOnline;
                        }
                    }
                }
                return { duplicada: false, duplicacaoManualPermitida };
            } catch (_) {
                return { duplicada: false, duplicacaoManualPermitida };
            }
        }

        /**
         * Verifica online (em qualquer evento de aba/janela) se a aba informada é duplicata
         * de outra aba já aberta, fechando/reutilizando ANTES de qualquer ordenação.
         * @param {Object} tab
         * @param {Object} [chromeApi]
         * @param {Object} [config={}]
         * @returns {Promise<{duplicada: boolean, abaExistente?: Object}>}
         */
        async verificarDuplicacaoOnline(tab, chromeApi = (typeof chrome !== 'undefined' ? chrome : null), config = {}) {
            if (!tab || !tab.id || tab.pinned || !chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.query !== 'function') {
                return { duplicada: false };
            }
            if (this._p_abasFechando.has(tab.id)) {
                return { duplicada: true };
            }
            try {
                const reutilizarAtivo = (typeof config.reutilizarAbasAbertas === 'boolean') ? config.reutilizarAbasAbertas : this._p_reutilizarAbasAbertas;
                if (reutilizarAtivo === false) return { duplicada: false };

                const uAtual = this.normalizarUrlParaComparacao(tab.url || tab.pendingUrl || '');
                if (!uAtual || uAtual === 'about:blank' || uAtual.startsWith('chrome://') || uAtual.startsWith('edge://')) {
                    return { duplicada: false };
                }

                const reg = this._p_mapaAbasUrls.get(tab.id);
                if (reg && (reg.isentarContraAnteriores || reg.duplicacaoManualPermitida)) {
                    return { duplicada: false };
                }

                const abasJanela = await chromeApi.tabs.query({});
                const monOrig = (config.monitorarUrlOriginalAbertura !== undefined) ? Boolean(config.monitorarUrlOriginalAbertura) : this._p_monitorarUrlOriginal;
                const monAtual = (config.monitorarUrlAtualPagina !== undefined) ? (config.monitorarUrlAtualPagina !== false) : this._p_monitorarUrlAtual;
                const protegerModificadas = this._p_obterProtegerModificadasEfetivo(config);

                /* Busca a guia mais antiga compativel, respeitando guias ja navegadas/modificadas */
                const abaExistente = this._p_buscarAbaExistenteMaisAntiga(
                    abasJanela, tab.id, uAtual, reg, monAtual, monOrig, protegerModificadas
                );

                if (!abaExistente) return { duplicada: false };

                const regExistente = this._p_mapaAbasUrls.get(abaExistente.id);

                /* Regra global de preservacao: nunca fechar a guia mais antiga nem abas protegidas */
                if (this._p_ehAbaMaisAntigaQue(tab, abaExistente) || (protegerModificadas && reg && reg.paginaModificada)) {
                    return { duplicada: false };
                }

                const focarPrimeiroPlano = (config.reutilizarAbasFocoPrimeiroPlano !== undefined)
                    ? (config.reutilizarAbasFocoPrimeiroPlano !== false)
                    : this._p_focoPrimeiroPlano;

                if (focarPrimeiroPlano) {
                    try { await chromeApi.tabs.update(abaExistente.id, { active: true }); } catch (_) { }
                    if (abaExistente.windowId && chromeApi.windows) {
                        try { await chromeApi.windows.update(abaExistente.windowId, { focused: true }); } catch (_) { }
                    }
                }

                const acao = config.reutilizarAbasAcaoConteudo || this._p_acaoConteudo;
                if (acao === 'recarregar') {
                    try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                } else if (acao === 'recarregar_se_modificada') {
                    if (regExistente && regExistente.paginaModificada) {
                        try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                    }
                } else if (acao === 'recarregar_se_nao_modificada') {
                    if (!regExistente || !regExistente.paginaModificada) {
                        try { await chromeApi.tabs.reload(abaExistente.id); } catch (_) { }
                    }
                }

                this._p_abasFechando.add(tab.id);
                try {
                    await chromeApi.tabs.remove(tab.id);
                } finally {
                    this._p_abasFechando.delete(tab.id);
                }
                return { duplicada: true, abaExistente };
            } catch (_) {
                return { duplicada: false };
            }
        }

        /**
         * Processa o encerramento de uma aba (chrome.tabs.onRemoved)
         * @param {number} tabId
         * @param {Object} [chromeApi]
         */
        processarAbaRemovida(tabId, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            this._p_mapaAbasUrls.delete(tabId);
            this.salvarMapaAbasSessionDebounced(chromeApi);
        }

        /**
         * Notifica modificação de página pelo Content Script para proteção contra fechamento acidental
         * @param {number} tabId
         * @param {boolean} modificada
         * @param {Object} [chromeApi]
         */
        marcarPaginaModificada(tabId, modificada = true, chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
            let reg = this._p_mapaAbasUrls.get(tabId);
            if (!reg) {
                reg = { urlOriginal: '', urlAtual: '', criadaEm: Date.now() };
            }
            reg.paginaModificada = Boolean(modificada);
            reg.modificadaEm = Date.now();
            this._p_mapaAbasUrls.set(tabId, reg);
            this.salvarMapaAbasSessionDebounced(chromeApi);
        }

        /**
         * Encontra todas as guias com URL duplicada na janela especificada e as encerra
         * @param {number|null} windowId
         * @param {Object} chromeApi
         * @param {Object} [config]
         * @returns {Promise<number>} Quantidade de guias duplicadas fechadas
         */
        async fecharGuiasDuplicadas(windowId = null, chromeApi = (typeof chrome !== 'undefined' ? chrome : null), config = {}) {
            if (!chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.query !== 'function') return 0;

            try {
                const query = windowId ? { windowId } : { currentWindow: true };
                const abas = await chromeApi.tabs.query(query);
                if (!abas || abas.length <= 1) return 0;

                const monOrig = (config.monitorarUrlOriginalAbertura !== undefined) ? Boolean(config.monitorarUrlOriginalAbertura) : this._p_monitorarUrlOriginal;
                const monAtual = (config.monitorarUrlAtualPagina !== undefined) ? (config.monitorarUrlAtualPagina !== false) : this._p_monitorarUrlAtual;
                const protegerModificadas = this._p_obterProtegerModificadasEfetivo(config);

                const mapaGrupos = new Map();
                for (const t of abas) {
                    const uAtual = this.normalizarUrlParaComparacao(t.url || t.pendingUrl || '');
                    const reg = this._p_mapaAbasUrls.get(t.id);
                    const uOrig = (reg && reg.urlOriginal) ? reg.urlOriginal : uAtual;

                    const chaves = [];
                    if (monAtual && uAtual && uAtual !== 'about:blank' && !uAtual.startsWith('chrome://')) {
                        chaves.push(`atual:${uAtual}`);
                    }
                    if (monOrig && uOrig && uOrig !== 'about:blank' && !uOrig.startsWith('chrome://')) {
                        chaves.push(`orig:${uOrig}`);
                    }
                    if (chaves.length === 0) continue;

                    let grupoExistente = null;
                    for (const k of chaves) {
                        if (mapaGrupos.has(k)) {
                            grupoExistente = mapaGrupos.get(k);
                            break;
                        }
                    }
                    if (!grupoExistente) {
                        grupoExistente = [];
                        for (const k of chaves) {
                            mapaGrupos.set(k, grupoExistente);
                        }
                    } else {
                        for (const k of chaves) {
                            if (!mapaGrupos.has(k)) {
                                mapaGrupos.set(k, grupoExistente);
                            }
                        }
                    }
                    if (!grupoExistente.includes(t)) {
                        grupoExistente.push(t);
                    }
                }

                const idsParaFechar = [];
                const gruposUnicos = new Set(mapaGrupos.values());

                for (const grupo of gruposUnicos) {
                    if (grupo.length <= 1) continue;

                    const modificadas = [];
                    const naoModificadas = [];

                    for (const t of grupo) {
                        const reg = this._p_mapaAbasUrls.get(t.id);
                        if (reg && reg.paginaModificada) {
                            modificadas.push(t);
                        } else {
                            naoModificadas.push(t);
                        }
                    }

                    /* Regra global absoluta: a guia mais antiga do grupo e sempre eleita/preservada e guias ja navegadas/modificadas nunca sao fechadas */
                    const ordenadasGrupo = this._p_ordenarPorMaisAntiga(grupo);
                    const maisAntiga = ordenadasGrupo[0] || this.selecionarEleitaPorDesempate(grupo);
                    for (const t of ordenadasGrupo) {
                        if (!t || (maisAntiga && t.id === maisAntiga.id) || t.pinned || t.active) continue;
                        const regT = this._p_mapaAbasUrls.get(t.id);
                        const uT = this.normalizarUrlParaComparacao(t.url || t.pendingUrl || '');
                        if (protegerModificadas && this._p_ehAbaJaNavegada(regT, uT)) continue;
                        idsParaFechar.push(t.id);
                    }
                }

                if (idsParaFechar.length > 0) {
                    await chromeApi.tabs.remove(idsParaFechar);
                }
                return idsParaFechar.length;
            } catch (_) {
                return 0;
            }
        }
    }

        const _ext_GerenciadorAntiDuplicacao = [
        { g: 'JusGovNavegadorUrlsNormalizacao', p: './navegador-urls-normalizacao.js' }
    ];
    for (let i = 0; i < _ext_GerenciadorAntiDuplicacao.length; i++) {
        const it = _ext_GerenciadorAntiDuplicacao[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') Cls.instalarEm(GerenciadorAntiDuplicacao.prototype);
    }

    Object.freeze(GerenciadorAntiDuplicacao.prototype);
    return Object.freeze(GerenciadorAntiDuplicacao);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "navegador_anti_duplicacao";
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
            origem: "src/mod-navegador/navegador-anti-duplicacao.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
