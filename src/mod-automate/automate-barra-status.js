/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-barra-status.js
- Hash: 7598a1d3f56af90375e2abff7423be8d
- Sign: a5021f325133487a3163d28bec77f517afb95a8c1e1542ec3910055d36883272
- ============================================================================ */

/*
 * MÓDULO: Automate - Barra Flutuante de Controle PJe e Persistência de Contextos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-barra-status.js
 * - ADR-020 (Console Ao Vivo selecionável sem SET_STATUS), ADR-026 (Roteador genérico de telasDialogo), ADR-189 (Widget UI exclusivo do frame topo) | Classe Exportada: AutomateBarraPje (self.JusGovAutomateBarraPje) extends BaseModulo
 * - Métodos Públicos: abrirDialogoConfiguracao, _persistirOverridesContextosStorage, renderizarOuRemoverBarraControlePje, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        if (raiz && typeof raiz.JusGovAutomateBarraPje === 'function') return;
        raiz.JusGovAutomateBarraPje = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';
    const _obterCanalBarra = () => (globalThis && globalThis.JusGovComunicador && typeof globalThis.JusGovComunicador.obterCanal === 'function') ? globalThis.JusGovComunicador.obterCanal('automate') : null;
    const _comEnviarRuntime = (...a) => { const c = _obterCanalBarra(); return c ? c.enviarRuntime(...a) : Promise.resolve({ ok: false }); };

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const NULL_BARRA_PJE = Object.freeze({
        renderizarOuRemoverBarraControlePje: () => undefined,
        enviarComandoBackground: async () => ({ sucesso: false, motivo: 'null_object' }),
        destruir: () => true
    });

    /* Classe AutomateBarraPje: encapsula a logica e o estado de automate barra pje */
    class AutomateBarraPje extends Base {
        static get NULL_OBJECT() { return NULL_BARRA_PJE; }

        constructor() {
            super('AutomateBarraPje');
        }

        /* Rotina auxiliar: instalar em */
        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(AutomateBarraPje.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(AutomateBarraPje.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        /**
         * Abre diretamente o dialogo `Parametros` (`DialogoCFG`), persiste as configuracoes e inicia o monitoramento
         * quando o usuario confirma com `Automatizar` ou `Silente`.
         * @returns {Promise<Object>}
         */
        async iniciarContextoComParametros(contextoId = '', opcoes = {}) {
            if (!this.motorFluxo && typeof this._inicializarSubmodulos === 'function') this._inicializarSubmodulos();
            if (typeof this.carregarDadosDeclarativos === 'function') await this.carregarDadosDeclarativos();
            const ctxsDisp = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const listaTodos = (typeof this.listarTodosContextosDeclarados === 'function')
                ? this.listarTodosContextosDeclarados()
                : (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
            const idAlvo = String(contextoId || (ctxsDisp[0] && ctxsDisp[0].id) || (listaTodos[0] && listaTodos[0].id) || '');
            const idCtx = idAlvo;
            let res = null;
            const ctxAlvo = listaTodos.find((c) => c && c.id === idAlvo) || ctxsDisp.find((c) => c && c.id === idAlvo) || null;
            if (this.motorFluxo && idAlvo) this.motorFluxo.contextoAtivoId = idAlvo;
            if (typeof this._carregarParametrosStorage === 'function') await this._carregarParametrosStorage(idAlvo);
            const paramsInit = (ctxAlvo && ctxAlvo.parametrosInicializacao && typeof ctxAlvo.parametrosInicializacao === 'object') ? ctxAlvo.parametrosInicializacao : {};
            const telasCtx = (ctxAlvo && ctxAlvo.telasDialogo && typeof ctxAlvo.telasDialogo === 'object') ? ctxAlvo.telasDialogo : null;
            const normBtn = (txt) => String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.{2,}$/, '').trim().toLowerCase();

            /* ADR-026: Roteador 100% genérico de telas declarativas encadeadas (suporta botões de subtela como "Etiquetas...", "Avançado...", etc. para qualquer .md) */
            const pularDialogoPlay = Boolean(opcoes && opcoes.pularDialogo);
            const dlgBarra = (this.motorFluxo && this.motorFluxo.dialogos) || (typeof this._garantirDialogos === 'function' ? this._garantirDialogos() : this.dialogos); if (!pularDialogoPlay && telasCtx && Object.keys(telasCtx).length > 0 && dlgBarra && typeof dlgBarra.exibirFormularioDeclarativoCompacto === 'function') {
                const idsTelas = Object.keys(telasCtx);
                const idDlgPref = (ctxAlvo && ctxAlvo.parametrosInicializacao && ctxAlvo.parametrosInicializacao.dialogoInicialId) || '';
                const idTelaInicial = (idDlgPref && telasCtx[idDlgPref]) ? idDlgPref : idsTelas[0];
                const telaInicial = telasCtx[idTelaInicial];

                const localizarSubtelaParaBotao = (rotuloBotao) => {
                    const bNorm = normBtn(rotuloBotao);
                    if (!bNorm || /^(cancel|cancelar|ok|salvar|confirmar|voltar|fechar|automatizar|iniciar|executar|silente)$/i.test(bNorm)) return null;
                    const outrasIds = idsTelas.filter((idT) => idT !== idTelaInicial);
                    if (outrasIds.length === 0) return null;
                    for (let i = 0; i < outrasIds.length; i++) {
                        const cand = telasCtx[outrasIds[i]];
                        const idN = normBtn(outrasIds[i]);
                        const titN = normBtn((cand && cand.titulo) || '');
                        if (idN === bNorm || idN.includes(bNorm) || titN.includes(bNorm)) return cand;
                    }
                    if (/\.{2,}$/.test(String(rotuloBotao || '').trim()) && outrasIds.length === 1) {
                        return telasCtx[outrasIds[0]];
                    }
                    return null;
                };

                let iterDlg = 0;
                while (iterDlg < 20) {
                    iterDlg++;
                    const varsAtuais = (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : Object.assign({}, this._varsSnapshotLocal || {});
                    const rDlg = await dlgBarra.exibirFormularioDeclarativoCompacto(telaInicial, varsAtuais);
                    const btnDlg = String((rDlg && (rDlg.botao || rDlg.ButtonPressed)) || '').trim();
                    const cancelou = !rDlg || !btnDlg || /^(cancel|cancelar|fechar)$/i.test(btnDlg);
                    if (cancelou) {
                        res = { confirmado: false, contextoId: idCtx };
                        break;
                    }
                    if (rDlg.valores) { this._varsSnapshotLocal = Object.assign(this._varsSnapshotLocal || {}, rDlg.valores); if (this.motorFluxo && typeof this.motorFluxo.importarEstadoVariaveis === 'function') this.motorFluxo.importarEstadoVariaveis(rDlg.valores, false); }

                    const telaSub = localizarSubtelaParaBotao(btnDlg);
                    if (telaSub) {
                        const varsSub = (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : Object.assign({}, this._varsSnapshotLocal || {});
                        const rSub = await dlgBarra.exibirFormularioDeclarativoCompacto(telaSub, varsSub);
                        const btnSub = String((rSub && (rSub.botao || rSub.ButtonPressed)) || '').trim();
                        if (rSub && rSub.valores && btnSub && !/^(cancel|cancelar|voltar|fechar)$/i.test(btnSub)) {
                            { this._varsSnapshotLocal = Object.assign(this._varsSnapshotLocal || {}, rSub.valores); if (this.motorFluxo && typeof this.motorFluxo.importarEstadoVariaveis === 'function') this.motorFluxo.importarEstadoVariaveis(rSub.valores, false); }
                        }
                        continue;
                    }

                    /* Detecta genericamente a variável de modo caso a tela inicial possua um campo select de seleção/modo */
                    const campoModo = Array.isArray(telaInicial && telaInicial.campos)
                        ? telaInicial.campos.find((cp) => cp && cp.tipo === 'select' && cp.variavel)
                        : null;
                    const modoSelecionadoCampo = (campoModo && rDlg.valores && rDlg.valores[campoModo.variavel])
                        ? String(rDlg.valores[campoModo.variavel])
                        : '';
                    if (/^silente$/i.test(btnDlg) && campoModo && campoModo.variavel) {
                        { this._varsSnapshotLocal = this._varsSnapshotLocal || {}; this._varsSnapshotLocal[campoModo.variavel] = 'Silente'; if (this.motorFluxo && typeof this.motorFluxo.definirVariavel === 'function') this.motorFluxo.definirVariavel(campoModo.variavel, 'Silente'); }
                    }
                    res = {
                        confirmado: true,
                        modoBotao: /^silente$/i.test(btnDlg) ? 'Silente' : (modoSelecionadoCampo || btnDlg || 'Automatizar'),
                        contextoId: idCtx
                    };
                    break;
                }
            } else if (!pularDialogoPlay && this.motorFluxo && typeof this.motorFluxo.dialogoCfg === 'function') {
                res = await this.motorFluxo.dialogoCfg();
            } else {
                const modoSalvoPlay = (this.motorFluxo && typeof this.motorFluxo.obterVariavel === 'function')
                    ? String(this.motorFluxo.obterVariavel('_Modo_Execucao', '') || (ctxAlvo && ctxAlvo.parametrosInicializacao && ctxAlvo.parametrosInicializacao.modoPadrao) || '')
                    : '';
                res = { confirmado: true, modoBotao: modoSalvoPlay || 'Silente', contextoId: idCtx };
            }

            if (res && res.confirmado) {
                this._contextosConfigurados = this._contextosConfigurados || {};
                this._contextosConfigurados[idCtx] = true;
                this._persistirParametrosStorage(idCtx, ctxAlvo);
                if (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosAutomacao)) {
                    this._persistirOverridesContextosStorage();
                }
                const modoPadCtx = String((ctxAlvo && ctxAlvo.parametrosInicializacao && ctxAlvo.parametrosInicializacao.modoPadrao) || 'Silente');
                const modoEscolhido = /^silente$/i.test(String(res.modoBotao || ''))
                    ? 'Silente'
                    : (res.modoBotao && !/^(automatizar|ok|salvar|perguntar)$/i.test(String(res.modoBotao)) ? String(res.modoBotao) : (modoPadCtx === 'Perguntar' ? 'Silente' : modoPadCtx));
                if (typeof this.iniciarAutomacaoContexto === 'function') {
                    this.iniciarAutomacaoContexto(idCtx, modoEscolhido);
                } else if (typeof this.iniciarMonitorAutomacao === 'function') {
                    this.iniciarMonitorAutomacao(modoEscolhido, idCtx);
                }
                this.atualizarStatusBarra(
                    modoEscolhido === 'Silente' ? 'Silente ●' : `${modoEscolhido} ●`,
                    `[${(ctxAlvo && ctxAlvo.nome) || idCtx}] Configurado (${modoEscolhido})`
                );
                this.renderizarOuRemoverBarraControlePje(true);
            }
            return res;
        }

        /**
         * ADR-090 / BUG-167: Alias público oficial para abrir o diálogo inicial de configuração do contexto
         * a partir do botão ⚙ do Minipopup, botão direito da bolinha ou atalho de teclado.
         * @param {string} [contextoId]
         * @param {Object} [opcoes]
         * @returns {Promise<Object>}
         */
        async abrirDialogoConfiguracao(contextoId = '', opcoes = {}) {
            return await this.iniciarContextoComParametros(
                contextoId,
                Object.assign({}, opcoes || {}, { pularDialogo: false })
            );
        }

        /**
         * Carrega os parametros padrao do contexto (.md) e aplica overrides salvos por contextoId.
         * Se o contexto ainda nao foi configurado pelo usuario, prevalecem integralmente os padroes do container (ex.: Silente).
         * @private
         */
        async _carregarParametrosStorage(contextoId = '') {
            if (!this.motorFluxo) return;
            const listaTodos = (typeof this.listarTodosContextosDeclarados === 'function')
                ? this.listarTodosContextosDeclarados()
                : (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
            const ctxAlvo = contextoId ? listaTodos.find((c) => c && c.id === contextoId) : listaTodos[0];
            const idCtx = (ctxAlvo && ctxAlvo.id) ? ctxAlvo.id : (contextoId || 'padrao');
            if (ctxAlvo && ctxAlvo.estadoInicial && ctxAlvo.estadoInicial.variaveis && typeof ctxAlvo.estadoInicial.variaveis === 'object') {
                this.motorFluxo.importarEstadoVariaveis(ctxAlvo.estadoInicial.variaveis, false);
            }
            if (ctxAlvo && ctxAlvo.constantesContexto && typeof ctxAlvo.constantesContexto === 'object' && typeof this.motorFluxo.definirConstante === 'function') {
                Object.keys(ctxAlvo.constantesContexto).forEach((kc) => {
                    const itC = ctxAlvo.constantesContexto[kc];
                    if (kc && itC !== undefined) {
                        this.motorFluxo.definirConstante(kc, itC && typeof itC === 'object' && Object.prototype.hasOwnProperty.call(itC, 'valor') ? itC.valor : itC, true);
                    }
                });
            }
            if (ctxAlvo && ctxAlvo.parametrosInicializacao && ctxAlvo.parametrosInicializacao.variaveisIniciais && typeof ctxAlvo.parametrosInicializacao.variaveisIniciais === 'object') {
                this.motorFluxo.importarEstadoVariaveis(ctxAlvo.parametrosInicializacao.variaveisIniciais, false);
            }
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            try {
                const res = await chrome.storage.local.get(['jusgovAutomateParametrosPorContexto', 'jusgovAutomateParametrosCfg']);
                const mapa = (res && res.jusgovAutomateParametrosPorContexto && typeof res.jusgovAutomateParametrosPorContexto === 'object') ? res.jusgovAutomateParametrosPorContexto : {};
                const salvoCtx = mapa[idCtx];
                if (salvoCtx && typeof salvoCtx === 'object') {
                    this.motorFluxo.importarEstadoVariaveis(salvoCtx, false);
                    this._contextosConfigurados = this._contextosConfigurados || {};
                    this._contextosConfigurados[idCtx] = true;
                } else if (!contextoId && res && res.jusgovAutomateParametrosCfg && typeof res.jusgovAutomateParametrosCfg === 'object') {
                    this.motorFluxo.importarEstadoVariaveis(res.jusgovAutomateParametrosCfg, false);
                }
            } catch (_) { }
        }

        /**
         * Persiste os parametros configurados isoladamente por contextoId em chrome.storage.local.
         * @private
         */
        _persistirParametrosStorage(contextoId = '', ctxObj = null) {
            if (!this.motorFluxo || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            const idCtx = String(contextoId || (ctxObj && ctxObj.id) || '');
            /* ADR-027: Coleta 100% dinâmica das variáveis declaradas no .md do contexto (estadoInicial, telasDialogo e parametrosInicializacao) */
            const chavesCtx = (ctxObj && ctxObj.estadoInicial && ctxObj.estadoInicial.variaveis)
                ? Object.keys(ctxObj.estadoInicial.variaveis)
                : [];
            const chavesTelas = [];
            if (ctxObj && ctxObj.telasDialogo && typeof ctxObj.telasDialogo === 'object') {
                Object.values(ctxObj.telasDialogo).forEach((tDef) => {
                    if (tDef && Array.isArray(tDef.campos)) {
                        tDef.campos.forEach((cp) => { if (cp && cp.variavel) chavesTelas.push(String(cp.variavel)); });
                    }
                });
            }
            const chavesInit = (ctxObj && ctxObj.parametrosInicializacao && ctxObj.parametrosInicializacao.variaveisIniciais)
                ? Object.keys(ctxObj.parametrosInicializacao.variaveisIniciais)
                : [];
            const todasChaves = Array.from(new Set([...chavesCtx, ...chavesTelas, ...chavesInit]));
            const dadosSalvar = {};
            for (let i = 0; i < todasChaves.length; i++) {
                const k = todasChaves[i];
                const val = this.motorFluxo.obterVariavel(k);
                if (val !== undefined) dadosSalvar[k] = val;
            }
            this._contextosConfigurados = this._contextosConfigurados || {};
            this._contextosConfigurados[idCtx] = true;
            try {
                chrome.storage.local.get(['jusgovAutomateParametrosPorContexto'], (res) => {
                    const mapa = (res && res.jusgovAutomateParametrosPorContexto && typeof res.jusgovAutomateParametrosPorContexto === 'object') ? { ...res.jusgovAutomateParametrosPorContexto } : {};
                    mapa[idCtx] = dadosSalvar;
                    chrome.storage.local.set({ jusgovAutomateParametrosPorContexto: mapa, jusgovAutomateParametrosCfg: dadosSalvar }).catch(() => { });
                });
            } catch (_) { }
        }

        /* Executa rotina operacional: parar timer mini console */
        _pararTimerMiniConsole() {
            if (this._timerRefreshMiniConsole) {
                clearInterval(this._timerRefreshMiniConsole);
                this._timerRefreshMiniConsole = null;
            }
            if (this._timerThrottleMiniConsole) {
                clearTimeout(this._timerThrottleMiniConsole);
                this._timerThrottleMiniConsole = null;
            }
        }

        /* Verifica condicao ou integridade: eh rotina interna console */
        _ehRotinaInternaConsole(cmd) {
            if (!cmd) return false;
            if (cmd.tipoRotina === 'interna') return true;
            if (cmd.tipoRotina === 'primaria') return false;
            const gat = String(cmd.gatilho || 'manual');
            if (gat !== 'manual') return false;
            const idLow = String(cmd.id || '').toLowerCase();
            const nomeLow = String(cmd.nome || '').toLowerCase();
            if (idLow.includes('principal') || nomeLow.startsWith('main')) return false;
            return true;
        }

        /* Listar Subtelas ERotinas Tela Atual no escopo do modulo */
        _listarSubtelasERotinasTelaAtual(doc, contextosPagina) {
            const urlAtual = (typeof window !== 'undefined' && window.location) ? String(window.location.href || '') : '';
            let caminhoRel = urlAtual;
            try {
                const uo = new URL(urlAtual);
                caminhoRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || '');
            } catch (_) { }

            const urlsIframes = [];
            if (doc && typeof doc.querySelectorAll === 'function') {
                try {
                    const iframes = doc.querySelectorAll('iframe');
                    for (let i = 0; i < iframes.length; i++) {
                        const ifr = iframes[i];
                        if (ifr && ifr.src) urlsIframes.push(String(ifr.src));
                        try {
                            const hrefIfr = ifr && ifr.contentWindow && ifr.contentWindow.location && ifr.contentWindow.location.href;
                            if (hrefIfr && hrefIfr !== 'about:blank') urlsIframes.push(String(hrefIfr));
                        } catch (_) { }
                    }
                } catch (_) { }
            }

            const todosDeclarados = (typeof this.listarTodosContextosDeclarados === 'function')
                ? this.listarTodosContextosDeclarados()
                : [];
            const idsPagina = new Set((Array.isArray(contextosPagina) ? contextosPagina : []).map((c) => c && c.id).filter(Boolean));
            const ctxsAlvo = todosDeclarados.filter((c) => c && idsPagina.has(c.id));
            if (ctxsAlvo.length === 0 && Array.isArray(contextosPagina) && contextosPagina.length > 0) {
                contextosPagina.forEach((c) => { if (c) ctxsAlvo.push(c); });
            }

            const ovr = (this.dadosAutomate && this.dadosAutomate.comandosOverrides) || {};
            const cmdsRaiz = []
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosInternos) ? this.dadosAutomate.comandosInternos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosUsuario) ? this.dadosAutomate.comandosUsuario : []);

            const casarRota = (urlAlvo, camAlvo, padrao, pertBase) => {
                if (typeof this._casarRotaSimplesContexto === 'function') {
                    return this._casarRotaSimplesContexto(urlAlvo, camAlvo, padrao, pertBase);
                }
                const p = String(padrao || '').trim();
                if (!p) return false;
                return urlAlvo.toLowerCase().includes(p.replace(/\*/g, '').toLowerCase());
            };

            const resultado = [];
            ctxsAlvo.forEach((ctx) => {
                const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                const doms = Array.isArray(ctx.dominiosAutoAtivacao) ? ctx.dominiosAutoAtivacao : [];
                const pertBase = bases.some((b) => {
                    const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                    return bl && urlAtual.toLowerCase().startsWith(bl);
                }) || (doms.length > 0 && typeof this.correspondeDominio === 'function' && this.correspondeDominio(urlAtual, doms));

                const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
                const identificadas = [];
                const idsIdent = new Set();

                // 1) Subtelas cuja rota casa diretamente com a URL atual
                subtelas.forEach((st) => {
                    if (!st || !st.id) return;
                    const rotas = Array.isArray(st.rotas) ? st.rotas : [];
                    const excl = Array.isArray(st.excluirRotas) ? st.excluirRotas : [];
                    const excluida = excl.some((r) => casarRota(urlAtual, caminhoRel, r, pertBase));
                    if (excluida) return;
                    const casaTopo = rotas.some((r) => casarRota(urlAtual, caminhoRel, r, pertBase));
                    if (casaTopo) {
                        identificadas.push(st);
                        idsIdent.add(st.id);
                    }
                });

                // 2) Subtelas do tipo iframe filhas das identificadas ou presentes em iframes da tela atual
                subtelas.forEach((st) => {
                    if (!st || !st.id || idsIdent.has(st.id)) return;
                    const tipo = String(st.tipo || '').toLowerCase();
                    const pai = String(st.pai || st.paiId || '').trim();
                    const rotas = Array.isArray(st.rotas) ? st.rotas : [];
                    const excl = Array.isArray(st.excluirRotas) ? st.excluirRotas : [];
                    const ehFilhoDeIdent = Boolean(pai && idsIdent.has(pai));
                    const casaIframe = urlsIframes.some((uIfr) => {
                        let camIfr = uIfr;
                        try {
                            const ui = new URL(uIfr);
                            camIfr = (ui.pathname || '/') + (ui.search || '') + (ui.hash || '');
                        } catch (_) { }
                        if (excl.some((r) => casarRota(uIfr, camIfr, r, true))) return false;
                        return rotas.some((r) => casarRota(uIfr, camIfr, r, true));
                    });
                    if ((tipo === 'iframe' && ehFilhoDeIdent) || casaIframe) {
                        identificadas.push(st);
                        idsIdent.add(st.id);
                    }
                });

                if (identificadas.length === 0) {
                    identificadas.push({
                        id: ctx.id,
                        nome: ctx.nome || ctx.id,
                        tipo: 'janela',
                        rotas: bases.length > 0 ? bases : [caminhoRel || '/']
                    });
                }

                // Coleta comandos unicos do contexto
                const mapaCmds = new Map();
                const listaBruta = []
                    .concat(Array.isArray(ctx.comandosInternos) ? ctx.comandosInternos : [])
                    .concat(cmdsRaiz.filter((c) => c && (!c.contextoId || c.contextoId === ctx.id)));
                listaBruta.forEach((c) => {
                    if (!c || !c.id) return;
                    const aplicado = ovr[c.id] ? Object.assign({}, c, ovr[c.id], { id: c.id }) : c;
                    if (aplicado.ativo === false) return;
                    mapaCmds.set(aplicado.id, aplicado);
                });
                const primariasCtx = Array.from(mapaCmds.values()).filter((c) => !this._ehRotinaInternaConsole(c));

                identificadas.forEach((st, idxSt) => {
                    const primariasSt = primariasCtx.filter((c) => {
                        if (c.subtelaId) return c.subtelaId === st.id;
                        return idxSt === 0;
                    });
                    resultado.push({
                        contextoId: ctx.id,
                        contextoNome: ctx.nome || ctx.id,
                        subtela: st,
                        primarias: primariasSt
                    });
                });
            });
            return resultado;
        }

        /* Obter Execucao Interna Atual no escopo do modulo */
        _obterExecucaoInternaAtual() {
            const pilha = (this.motorFluxo && Array.isArray(this.motorFluxo._pilhaFluxosExecucao))
                ? this.motorFluxo._pilhaFluxosExecucao.map((f) => ({
                    id: String((f && f.id) || ''),
                    rotulo: String((f && f.rotulo) || (f && f.id) || ''),
                    subtela: String((f && f.subtela) || ''),
                    gatilho: String((f && f.gatilho) || ''),
                    caminhoPasso: String((f && f.caminhoPasso) || '')
                }))
                : [];

            const paralelas = [];
            if (this.motorFluxo && this.motorFluxo._arvoreTarefasParalelas instanceof Map) {
                this.motorFluxo._arvoreTarefasParalelas.forEach((t) => {
                    if (t && t.status === 'rodando') {
                        paralelas.push({
                            id: String(t.id || ''),
                            nome: String(t.nome || '').replace(/^CMD:/, '')
                        });
                    }
                });
            }

            const trilhaTexto = String(this._fluxoAtual || '')
                .split(' > ')
                .map((s) => s.trim())
                .filter(Boolean);

            return {
                pilha,
                paralelas,
                trilhaTexto,
                onde: String(this._ondeFluxo || '').trim()
            };
        }

        /* Rotina auxiliar: agendar atualizacao mini console */
        _agendarAtualizacaoMiniConsole() {
            if (typeof window !== 'undefined' && window !== window.top) return;
            if (this._timerThrottleMiniConsole) return;
            this._timerThrottleMiniConsole = setTimeout(() => {
                this._timerThrottleMiniConsole = null;
                const doc = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
                const contextosPagina = (typeof this.listarContextosCompativeisComUrl === 'function')
                    ? this.listarContextosCompativeisComUrl()
                    : [];
                const emExecucaoAgora = (typeof this.possuiExecucaoAtiva === 'function')
                    ? this.possuiExecucaoAtiva()
                    : Boolean(this.monitorAtivo || (this._estadoOffscreenCache && this._estadoOffscreenCache.executando) || (this.motorFluxo && this.motorFluxo.emExecucao));
                if (this._sidePanelGlobalAberto) {
                    this._publicarSnapshotParaSidePanelGlobal(doc, contextosPagina, emExecucaoAgora);
                }
                if (typeof this._publicarEstadoBolinhaPai === 'function') {
                    this._publicarEstadoBolinhaPai(contextosPagina, emExecucaoAgora);
                }
            }, 120);
        }

        /* ADR-075: Publica estado enxuto da bolinha da guia Pai para espelhamento em tempo real em TODAS as guias Filhas */
        _publicarEstadoBolinhaPai(contextosOpt = null, emExecucaoOpt = null) {
            if (typeof window !== 'undefined' && window !== window.top) return;
            if (this._ehAbaFilhaCriadaNaAutomacao || this._papelGuiaAutomate === 'filha') return;
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            const ctxsLocal = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const ctxsOff = Array.isArray(this._contextosPainelOffscreenCache) ? this._contextosPainelOffscreenCache : [];
            const ctxs = Array.isArray(contextosOpt) ? contextosOpt : (ctxsLocal.length > 0 ? ctxsLocal : ctxsOff);
            const ctx0 = ctxs[0] || (typeof this.obterContextoAtivoParaUrl === 'function' ? this.obterContextoAtivoParaUrl() : null);
            const emExec = (typeof emExecucaoOpt === 'boolean')
                ? emExecucaoOpt
                : ((typeof this.possuiExecucaoAtiva === 'function') ? this.possuiExecucaoAtiva() : Boolean(this.monitorAtivo || (this._estadoOffscreenCache && this._estadoOffscreenCache.executando) || (this.motorFluxo && this.motorFluxo.emExecucao)));
            const pausado = (typeof this.estaContextoPausado === 'function') ? this.estaContextoPausado() : false;
            const temErroParser = Array.isArray(this._errosParserAtivos) && this._errosParserAtivos.length > 0;
            const tooltip = this._montarTooltipExecucaoBarra(ctx0 && ctx0.nome ? ctx0.nome : '');
            const exAtiva = (ctx0 && this.execucoesPorContexto && this.execucoesPorContexto[ctx0.id]) || null;
            const trabAtivoPai = Boolean(
                !pausado && (
                    (this.motorFluxo && (this.motorFluxo.emExecucao || (Array.isArray(this.motorFluxo._pilhaFluxosExecucao) && this.motorFluxo._pilhaFluxosExecucao.length > 0))) ||
                    (this._sessaoDebugRemoto && this._sessaoDebugRemoto.motor && !this._sessaoDebugRemoto.motor.estaPausado()) ||
                    (typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.obterAtividadeModulo && !JusGovBaseModulo.obterAtividadeModulo('motor_fluxo', 8000).emIdle)
                )
            );
            const estadoBolinha = {
                contextoId: (ctx0 && ctx0.id) || '',
                contextoNome: (ctx0 && (ctx0.nome || ctx0.id)) || '',
                executando: Boolean(emExec),
                trabalhandoAtivo: trabAtivoPai,
                emIdle: !trabAtivoPai,
                pausado: Boolean(pausado),
                temErroParser: Boolean(temErroParser),
                modo: String(this.modoMonitor || 'Silente'),
                status: String(this._statusPrincipal || this._statusBarraTexto || (emExec ? 'Em execução' : 'Pronto')),
                substatus: String(this._substatus || ''),
                fluxo: String(this._fluxoAtual || ''),
                onde: String(this._ondeFluxo || ''),
                detalhe: String(this._statusBarraDetalhe || ''),
                inicioTs: Number((exAtiva && exAtiva.inicioTs) || 0),
                tooltip: String(tooltip || ''),
                ts: Date.now()
            };
            const assinatura = `${estadoBolinha.contextoId}|${estadoBolinha.executando}|${estadoBolinha.trabalhandoAtivo}|${estadoBolinha.pausado}|${estadoBolinha.temErroParser}|${estadoBolinha.tooltip}`;
            if (assinatura === this._ultimaAssinaturaBolinhaPai) return;
            this._ultimaAssinaturaBolinhaPai = assinatura;
            try {
                _comEnviarRuntime({
                    acao: 'AUTOMATE_PUBLICAR_ESTADO_BOLINHA',
                    estadoBolinha
                }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
        }

        /**
         * ADR-068 / ARQ-102: Extrai o snapshot canônico (100% JSON-serializável) com TODOS os
         * dados do Monitor da guia-mãe para renderização compartilhada entre o mini-console e o Side Panel.
         */
        extrairSnapshotPainelMonitor(docOpt = null, contextosOpt = null, emExecucaoOpt = null) {
            const doc = docOpt || this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            const contextosPagina = Array.isArray(contextosOpt)
                ? contextosOpt
                : ((typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : []);
            const emExecucaoAgora = (typeof emExecucaoOpt === 'boolean')
                ? emExecucaoOpt
                : ((typeof this.possuiExecucaoAtiva === 'function') ? this.possuiExecucaoAtiva() : Boolean(this.monitorAtivo || (this._estadoOffscreenCache && this._estadoOffscreenCache.executando) || (this.motorFluxo && this.motorFluxo.emExecucao)));

            if (!contextosPagina || contextosPagina.length === 0) {
                return { ok: false, semContexto: true, ts: Date.now() };
            }

            const ativasTodas = [];
            if (this.motorFluxo && typeof this.motorFluxo.obterRotinasEInstrucoesAtivas === 'function') {
                this.motorFluxo.obterRotinasEInstrucoesAtivas().forEach((it) => ativasTodas.push(it));
            }
            if (this._telemetriaSubframes && typeof this._telemetriaSubframes === 'object') {
                const agoraTel = Date.now();
                Object.keys(this._telemetriaSubframes).forEach((fk) => {
                    const entry = this._telemetriaSubframes[fk];
                    if (entry && Array.isArray(entry.ativas) && (agoraTel - (entry.ts || 0) < 30000)) {
                        entry.ativas.forEach((it) => ativasTodas.push(it));
                    }
                });
            }

            const ctx0 = contextosPagina[0] || { id: 'padrao', nome: 'Contexto' };
            const chavesEx = Object.keys(this.execucoesPorContexto || {});
            const ex0 = (this.execucoesPorContexto && this.execucoesPorContexto[ctx0.id])
                || (chavesEx.length > 0 ? this.execucoesPorContexto[chavesEx[0]] : null);
            const estaAtivoPainel = Boolean((ex0 && ex0.ativo) || emExecucaoAgora);
            const estaPausadoPainel = Boolean((ex0 && ex0.pausado) || (typeof this.estaContextoPausado === 'function' && this.estaContextoPausado()));
            const inicioTs = (ex0 && ex0.inicioTs) ? Number(ex0.inicioTs) : 0;
            const seg = inicioTs ? Math.max(0, Math.floor((Date.now() - inicioTs) / 1000)) : 0;
            const dur = String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');

            let secaoAtual = (this.motorFluxo && this.motorFluxo.obterVariavel('_Contexto_Secao_Atual', '', ctx0.id)) || this._tarefaSubframe || '';
            let itemAtual = (this.motorFluxo && this.motorFluxo.obterVariavel('_Alvo_Atual', '', ctx0.id)) || this._processoSubframe || '';
            if ((!secaoAtual || !itemAtual) && this.motorFluxo && Array.isArray(ctx0.variaveisVinculadasDom)) {
                for (let vi = 0; vi < ctx0.variaveisVinculadasDom.length; vi++) {
                    const vb = ctx0.variaveisVinculadasDom[vi];
                    if (!vb || vb.desabilitado || !vb.variavel) continue;
                    const vv = String(this.motorFluxo.obterVariavel(vb.variavel, '', ctx0.id) || '').trim();
                    if (!vv || vv === '-') continue;
                    if (!secaoAtual) secaoAtual = vv;
                    else if (!itemAtual && vv !== secaoAtual) { itemAtual = vv; break; }
                }
            }
            const paralelasQtd = Math.max(
                ativasTodas.filter((x) => x && x.ehParalelo).length,
                (this.motorFluxo && this.motorFluxo._arvoreTarefasParalelas) ? this.motorFluxo._arvoreTarefasParalelas.size : 0
            );
            const semQtd = (this.motorFluxo && this.motorFluxo._semaforosAtivosDono) ? this.motorFluxo._semaforosAtivosDono.size : 0;

            const subtelasTela = doc ? this._listarSubtelasERotinasTelaAtual(doc, contextosPagina) : [];
            const execAtual = this._obterExecucaoInternaAtual();

            const casarPrimariaEmExecucao = (cmd) => {
                if (!cmd) return false;
                const idL = String(cmd.id || '').toLowerCase();
                const nomeL = String(cmd.nome || '').toLowerCase();
                const nomeCurtoL = String(cmd.nomeCurto || '').toLowerCase();
                if (execAtual.pilha.length > 0) {
                    const p0 = execAtual.pilha[0];
                    if (p0.id && p0.id.toLowerCase() === idL) return true;
                    if (p0.rotulo && (nomeL.includes(p0.rotulo.toLowerCase()) || (nomeCurtoL && p0.rotulo.toLowerCase() === nomeCurtoL))) return true;
                }
                if (execAtual.trilhaTexto.length > 0) {
                    const t0 = execAtual.trilhaTexto[0].toLowerCase();
                    if (t0 === idL || nomeL.includes(t0) || (nomeCurtoL && t0 === nomeCurtoL)) return true;
                }
                return false;
            };

            const internosRodando = [];
            if (execAtual.pilha.length > 1) {
                execAtual.pilha.slice(1).forEach((fr) => {
                    internosRodando.push({ rotulo: fr.rotulo || fr.id, etapa: fr.caminhoPasso || '' });
                });
            } else if (execAtual.trilhaTexto.length > 1) {
                execAtual.trilhaTexto.slice(1).forEach((segTxt, idxS) => {
                    internosRodando.push({
                        rotulo: segTxt,
                        etapa: (idxS === execAtual.trilhaTexto.length - 2 && execAtual.onde) ? execAtual.onde : ''
                    });
                });
            }

            const mapaIdsTela = new Set(subtelasTela.map((it) => it && it.subtela && it.subtela.id).filter(Boolean));
            const subtelasOrdRaw = [];
            const visTela = new Set();
            const walkTela = (paiId, nivel) => {
                subtelasTela.forEach((it) => {
                    const s = (it && it.subtela) || {};
                    const pEf = (s.paiSubtelaId && mapaIdsTela.has(s.paiSubtelaId) && s.paiSubtelaId !== s.id) ? s.paiSubtelaId : '';
                    if (pEf === paiId && !visTela.has(s.id || it)) {
                        visTela.add(s.id || it);
                        subtelasOrdRaw.push({ item: it, nivel });
                        if (s.id) walkTela(s.id, nivel + 1);
                    }
                });
            };
            walkTela('', 0);
            subtelasTela.forEach((it) => { const s = (it && it.subtela) || {}; if (!visTela.has(s.id || it)) subtelasOrdRaw.push({ item: it, nivel: 0 }); });

            const subtelasOrd = subtelasOrdRaw.map(({ item, nivel }) => {
                const st = item.subtela || {};
                const rotasStr = Array.isArray(st.rotas) ? st.rotas.join(', ') : '';
                const tipoTag = String(st.tipo || st.tipoContainer || 'janela').toLowerCase() === 'iframe' ? 'iframe' : 'janela';
                const primarias = (Array.isArray(item.primarias) ? item.primarias : []).map((cmd) => {
                    const rodando = casarPrimariaEmExecucao(cmd);
                    return {
                        id: cmd.id || '',
                        nome: cmd.nome || cmd.id || '',
                        gatilho: cmd.gatilho || '',
                        rodando,
                        etapa: (rodando && execAtual.pilha[0] && execAtual.pilha[0].caminhoPasso) ? execAtual.pilha[0].caminhoPasso : ''
                    };
                });
                return { id: st.id || '', nome: st.nome || st.id || '', tipoTag, rotasStr, nivel, primarias };
            });

            const logsLocais = (this.motorFluxo && Array.isArray(this.motorFluxo.historicoLogs)) ? this.motorFluxo.historicoLogs : [];
            const logsRemotos = Array.isArray(this._logsSubframes) ? this._logsSubframes : [];
            /* FEAT-157: Ultimas 50 linhas com status(...), severidade e eliminacao total de repeticao cross-iframe de ValoresPadrao */
            let viuValoresPadraoConsole = false;
            const logsOrdenados = logsLocais.concat(logsRemotos)
                .filter((lg) => {
                    if (!lg || !String(lg.mensagem || '').trim()) return false;
                    const subLow = String(lg.subfluxo || '').toLowerCase();
                    if (subLow === 'valorespadrão' || subLow === 'valorespadrao') {
                        if (viuValoresPadraoConsole) return false;
                        viuValoresPadraoConsole = true;
                    }
                    return true;
                })
                .sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0));
            const logsDedup = [];
            for (let li = 0; li < logsOrdenados.length; li++) {
                const curL = logsOrdenados[li];
                const antL = logsDedup.length > 0 ? logsDedup[logsDedup.length - 1] : null;
                if (antL && antL.subfluxo === curL.subfluxo && antL.mensagem === curL.mensagem && Math.abs((Number(curL.timestamp) || 0) - (Number(antL.timestamp) || 0)) < 5000) {
                    continue;
                }
                logsDedup.push(curL);
            }
            /* AUD-17: Ordem cronologica crescente (mais recente no fundo) alinhada ao botao ⬇ Ultimo e ao auto-scroll seguirFim */
            const logs = logsDedup
                .slice(-50)
                .map((lg) => ({
                    timestamp: Number(lg.timestamp) || Date.now(),
                    subfluxo: String(lg.subfluxo || ''),
                    mensagem: String(lg.mensagem || ''),
                    severidade: String(lg.severidade || '')
                }));

            const varsAt = (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function')
                ? this.motorFluxo.exportarEstadoVariaveis(ctx0.id)
                : {};
            const variaveisPorEscopo = (() => {
                const constantes = {};
                const globais = {};
                const contexto = {};
                const locais = {};
                /* MON-10: Popula escopo constantes (ctx0.constantesContexto + _constantesImutaveis) para exibicao no Monitor Online */
                const mapCstCtx = (ctx0 && ctx0.constantesContexto && typeof ctx0.constantesContexto === 'object') ? ctx0.constantesContexto : {};
                Object.keys(mapCstCtx).forEach((kc) => {
                    if (!kc) return;
                    const itC = mapCstCtx[kc];
                    const nmC = String(kc).replace(/^(?:&_?|\$_?)/, '');
                    if (nmC) constantes[nmC] = (itC && typeof itC === 'object' && itC.valor !== undefined) ? itC.valor : itC;
                });
                const mapCstMot = (this.motorFluxo && this.motorFluxo._constantesImutaveis && typeof this.motorFluxo._constantesImutaveis === 'object') ? this.motorFluxo._constantesImutaveis : {};
                Object.keys(mapCstMot).forEach((kc) => {
                    const nmC = String(kc || '').replace(/^(?:&_?|\$_?)/, '');
                    if (nmC && !Object.prototype.hasOwnProperty.call(constantes, nmC)) constantes[nmC] = mapCstMot[kc];
                });
                const preG = (this.dadosAutomate && Array.isArray(this.dadosAutomate.variaveisGlobaisPreDefinidas)) ? this.dadosAutomate.variaveisGlobaisPreDefinidas : [];
                preG.forEach((g) => { if (g && g.nome) globais[g.nome] = g.valorPadrao !== undefined ? g.valorPadrao : ''; });
                Object.keys(varsAt || {}).forEach((k) => {
                    if (!k || k.startsWith('__')) return;
                    if (Object.prototype.hasOwnProperty.call(constantes, k)) return;
                    if (/^g_/i.test(k) || Object.prototype.hasOwnProperty.call(globais, k)) globais[k] = varsAt[k];
                    else if (k.startsWith('_') && !/^_(?:Modo|Contexto|Alvo)/i.test(k)) {
                        const nmLocLimpo = k.replace(/^_+/, '') || k;
                        locais[nmLocLimpo] = varsAt[k];
                    } else contexto[k] = varsAt[k];
                });
                /* FEAT-157: Mescla variaveis locais vivas do frame de execucao atual no modo Online */
                if (this.motorFluxo && typeof this.motorFluxo.obterVariaveisLocaisAtivas === 'function') {
                    const locaisVivos = this.motorFluxo.obterVariaveisLocaisAtivas();
                    Object.keys(locaisVivos || {}).forEach((kl) => {
                        if (kl && !kl.startsWith('__')) {
                            const nmLocV = kl.replace(/^_+/, '') || kl;
                            locais[nmLocV] = locaisVivos[kl];
                        }
                    });
                }
                return { constantes, globais, contexto, locais };
            })();

            const todosDeclSp = (typeof this.listarTodosContextosDeclarados === 'function') ? this.listarTodosContextosDeclarados() : [];
            const ctxFullSp = todosDeclSp.find((c) => c && c.id === ctx0.id) || ctx0;
            const listaC = []
                .concat(Array.isArray(ctxFullSp.comandosInternos) ? ctxFullSp.comandosInternos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosInternos) ? this.dadosAutomate.comandosInternos.filter((cm) => cm && cm.contextoId === ctx0.id) : []);
            const vistosRot = new Set();
            const rotinasDisponiveis = listaC
                .filter((c) => c && c.id && !vistosRot.has(c.id) && (vistosRot.add(c.id), true))
                .sort((a, b) => (b.tipoRotina === 'primaria' ? 1 : 0) - (a.tipoRotina === 'primaria' ? 1 : 0))
                .map((c) => ({ id: c.id, nome: c.nomePad || c.nome || c.id, primaria: c.tipoRotina === 'primaria' }));

            return {
                ok: true,
                ts: Date.now(),
                contextoId: ctx0.id,
                contextoNome: ctx0.nome || ctx0.id,
                urlsBase: Array.isArray(ctx0.urlsBase) ? ctx0.urlsBase : [],
                rotasFilhas: Array.isArray(ctx0.rotasFilhas) ? ctx0.rotasFilhas : [],
                sempreAtivo: Boolean(ctx0.sempreAtivo),
                modo: this.modoMonitor || (ex0 && ex0.modo) || 'Silente',
                executando: estaAtivoPainel,
                pausado: estaPausadoPainel,
                debugPausado: Boolean(this._sessaoDebugRemoto && this._sessaoDebugRemoto.motor && this._sessaoDebugRemoto.motor.estaPausado()),
                debugOnlineStatus: (this._sessaoDebugRemoto && this._sessaoDebugRemoto.motor)
                    ? (this._sessaoDebugRemoto.motor.estaPausado() ? 'pausado' : 'depurando')
                    : (estaAtivoPainel ? (estaPausadoPainel ? 'pausado' : 'executando') : 'ocioso'),
                status: this._statusPrincipal || this._statusBarraTexto || (estaAtivoPainel ? 'Em execução' : 'Pronto'),
                substatus: this._substatus || this._statusBarraDetalhe || '',
                inicioTs,
                duracao: dur,
                ciclos: ex0 ? Number(ex0.ciclos || 0) : 0,
                paralelasQtd,
                semQtd,
                secaoAtual: String(secaoAtual || '-'),
                itemAtual: String(itemAtual || '-'),
                guiasFilhasTexto: this._ultimoResumoGuiasFilhas || '↳ 🗂️ Guias Filhas: 0 abertas',
                guiasFilhasCor: this._ultimoResumoGuiasFilhasCor || '#94a3b8',
                guiasFilhas: Array.isArray(this._ultimasGuiasFilhasResumos) ? this._ultimasGuiasFilhasResumos : [],
                errosParser: (Array.isArray(this._errosParserAtivos) ? this._errosParserAtivos : []).slice(-8),
                ativasTodas,
                subtelasOrd,
                internosRodando,
                execAtual,
                logs,
                variaveis: varsAt,
                variaveisPorEscopo,
            variaveisModificadasExecucao: (this.motorFluxo && typeof this.motorFluxo.obterVariaveisModificadasExecucao === 'function')
                ? this.motorFluxo.obterVariaveisModificadasExecucao()
                : [],
                rotinasDisponiveis
            };
        }

        /* Atualizar Guias Filhas Assincrono mantendo consistencia do estado */
        _atualizarGuiasFilhasAssincrono(ctx0, linhaFilhasEl = null, notificarGlobal = false) {
            if (typeof this.enviarComandoBackground !== 'function') return;
            if (this._ultimoTsGuiasFilhas && (Date.now() - this._ultimoTsGuiasFilhas <= 2000)) return;
            this._ultimoTsGuiasFilhas = Date.now();
            this.enviarComandoBackground('AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO', {
                urlsBase: Array.isArray(ctx0 && ctx0.urlsBase) ? ctx0.urlsBase : [],
                rotasFilhas: Array.isArray(ctx0 && ctx0.rotasFilhas) ? ctx0.rotasFilhas : []
            }).then((rf) => {
                if (rf && rf.sucesso && rf.qtd > 0) {
                    this._ultimoResumoGuiasFilhasCor = '#7dd3fc';
                    this._ultimasGuiasFilhasResumos = Array.isArray(rf.resumos) ? rf.resumos : [];
                    this._ultimoResumoGuiasFilhas = `↳ 🗂️ Guias Filhas (${rf.qtd}): ${this._ultimasGuiasFilhasResumos.join(', ')}`;
                } else {
                    this._ultimoResumoGuiasFilhasCor = '#94a3b8';
                    this._ultimasGuiasFilhasResumos = [];
                    this._ultimoResumoGuiasFilhas = '↳ 🗂️ Guias Filhas: 0 abertas';
                }
                if (linhaFilhasEl && linhaFilhasEl.isConnected) {
                    linhaFilhasEl.style.color = this._ultimoResumoGuiasFilhasCor;
                    linhaFilhasEl.textContent = this._ultimoResumoGuiasFilhas;
                }
                if (notificarGlobal && this._sidePanelGlobalAberto) {
                    this._publicarSnapshotParaSidePanelGlobal();
                }
            }).catch(() => { });
        }

        /* Rotina auxiliar: publicar snapshot para side panel global */
        _publicarSnapshotParaSidePanelGlobal(docOpt = null, contextosOpt = null, emExecucaoOpt = null) {
            if (typeof window !== 'undefined' && window !== window.top) return;
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            const snap = this.extrairSnapshotPainelMonitor(docOpt, contextosOpt, emExecucaoOpt);
            if (snap && snap.ok) {
                this._atualizarGuiasFilhasAssincrono(snap, null, true);
            }
            try {
                _comEnviarRuntime({
                    acao: 'AUTOMATE_SIDEPANEL_PUBLICAR_SNAPSHOT',
                    snapshot: snap
                }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
        }

        /* Atualizar Conteudo Mini Console mantendo consistencia do estado */
        _atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora) {
            /* ADR-075: Mini-console em página removido em definitivo (migrado integralmente para o Chrome Side Panel). */
            const conEx = doc && doc.getElementById('jusgov-automate-mini-console');
            if (conEx && conEx.parentNode) conEx.parentNode.removeChild(conEx);
            if (this._sidePanelGlobalAberto) {
                this._publicarSnapshotParaSidePanelGlobal(doc, contextosPagina, emExecucaoAgora);
            }
        }

        /* Renderizar Ou Remover Mini Console na interface do usuario */
        _renderizarOuRemoverMiniConsole(doc) {
            /* ADR-075: Garante remoção de qualquer mini-console legado na página. */
            const conEx = doc && doc.getElementById('jusgov-automate-mini-console');
            if (conEx && conEx.parentNode) conEx.parentNode.removeChild(conEx);
            if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
        }

        /* UX-102 / BUG-192: Monta tooltip detalhado por estado (Disponivel, Em Execucao, Pausada, Erro e Guia Filha) */
        _montarTooltipExecucaoBarra(opcoesOuNome = '') {
            const opts = (opcoesOuNome && typeof opcoesOuNome === 'object')
                ? opcoesOuNome
                : { nomeContextoFallback: String(opcoesOuNome || '') };
            const contextos = Array.isArray(opts.contextos)
                ? opts.contextos
                : ((typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : []);
            const ctxAtual = opts.contextoAtual || contextos[0] || ((typeof this.obterContextoAtivoParaUrl === 'function') ? this.obterContextoAtivoParaUrl() : null);
            const ehFilha = Boolean(opts.ehFilha);
            const espelhoPai = (opts.espelhoPai && typeof opts.espelhoPai === 'object') ? opts.espelhoPai : null;
            const emExecucao = (typeof opts.emExecucao === 'boolean')
                ? opts.emExecucao
                : ((typeof this.possuiExecucaoAtiva === 'function') ? this.possuiExecucaoAtiva() : Boolean(this.monitorAtivo || (this._estadoOffscreenCache && this._estadoOffscreenCache.executando) || (this.motorFluxo && this.motorFluxo.emExecucao)));
            const pausado = (typeof opts.pausado === 'boolean')
                ? opts.pausado
                : ((typeof this.estaContextoPausado === 'function') ? this.estaContextoPausado() : false);
            const temErro = (typeof opts.temErro === 'boolean')
                ? opts.temErro
                : (Array.isArray(this._errosParserAtivos) && this._errosParserAtivos.length > 0);

            const nomePrincipal = String(
                (ehFilha && espelhoPai && (espelhoPai.contextoNome || espelhoPai.contextoId))
                || this._contextoExec
                || (ctxAtual && (ctxAtual.nome || ctxAtual.id))
                || opts.nomeContextoFallback
                || 'Automação'
            ).trim();

            const nomesDisponiveis = contextos
                .map((c) => String((c && (c.nome || c.id)) || '').trim())
                .filter(Boolean);
            const listaNomesUnicos = Array.from(new Set(nomesDisponiveis.length > 0 ? nomesDisponiveis : [nomePrincipal]));

            const linhas = [];

            if (ehFilha) {
                const cabFilha = temErro
                    ? 'Automação com Erro (Guia Filha):'
                    : (pausado ? 'Automação Pausada (Guia Filha):' : 'Automação em Execução (Guia Filha):');
                linhas.push(cabFilha);
                const tMestreF = Number((espelhoPai && espelhoPai.tabPaiId) || this._tabMestreId || 0);
                const tFilhaF = Number(this._tabAtualId || this._numeroFilha || 0);
                linhas.push(`• Escopo: Filha ${tMestreF}.${tFilhaF}`);
                linhas.push(`• Automação: ${nomePrincipal}`);
                const stPai = String((espelhoPai && espelhoPai.status) || this._statusPrincipal || (pausado ? 'Pausada' : 'Em execução')).trim();
                const subPai = String((espelhoPai && espelhoPai.substatus) || this._substatus || '').trim();
                linhas.push(`• Status da Principal: ${subPai && subPai !== stPai ? `${stPai} > ${subPai}` : stPai}`);
                const fluxoPai = String((espelhoPai && (espelhoPai.onde || espelhoPai.fluxo)) || this._ondeFluxo || this._fluxoAtual || '').trim();
                if (fluxoPai) linhas.push(`• Fluxo: ${fluxoPai}`);
                const detPai = String((espelhoPai && espelhoPai.detalhe) || this._statusBarraDetalhe || '').trim();
                if (detPai && detPai !== stPai && detPai !== subPai) linhas.push(`• Detalhe: ${detPai}`);
                return linhas.join('\n');
            }

            if (temErro) {
                linhas.push('Automação com Erro:');
                const tMestreM = Number(this._tabMestreId || this._tabAtualId || 0);
                linhas.push(tMestreM > 0 ? `• Escopo: Guia-Mestre Local ${tMestreM}` : '• Escopo: Guia-Mestre Local');
                linhas.push(`• Automação: ${nomePrincipal}`);
                const qtdErr = Array.isArray(this._errosParserAtivos) ? this._errosParserAtivos.length : 0;
                const primErr = (qtdErr > 0 && this._errosParserAtivos[0] && (this._errosParserAtivos[0].mensagem || this._errosParserAtivos[0].erro))
                    ? String(this._errosParserAtivos[0].mensagem || this._errosParserAtivos[0].erro).trim()
                    : String(this._statusBarraDetalhe || this._statusPrincipal || 'Verifique o Painel Lateral ou o Studio').trim();
                linhas.push(`• Ocorrências: ${qtdErr > 0 ? `${qtdErr} erro(s) detectado(s)` : 'Erro operacional'}`);
                if (primErr) linhas.push(`• Detalhe: ${primErr.slice(0, 160)}`);
                return linhas.join('\n');
            }

            if (emExecucao) {
                linhas.push(pausado ? 'Automação Pausada:' : 'Automação em Execução:');
                const tMestreM = Number(this._tabMestreId || this._tabAtualId || 0);
                linhas.push(tMestreM > 0 ? `• Escopo: Guia-Mestre Local ${tMestreM}` : '• Escopo: Guia-Mestre Local');
                linhas.push(`• Automação: ${nomePrincipal}`);
                const modoAt = String(this.modoMonitor || 'Silente').trim();
                if (modoAt) linhas.push(`• Modo: ${modoAt}`);
                const segsSt = [];
                const addS = (v) => { const s = String(v || '').trim(); if (s && segsSt[segsSt.length - 1] !== s) segsSt.push(s); };
                addS(this._statusPrincipal || (pausado ? 'Pausada' : 'Em execução'));
                addS(this._substatus);
                if (segsSt.length > 0) linhas.push(`• Status: ${segsSt.join(' > ')}`);
                const fluxoAt = String(this._ondeFluxo || this._fluxoAtual || '').trim();
                if (fluxoAt) linhas.push(`• Fluxo: ${fluxoAt}`);
                const qtdFilhas = Array.isArray(this._ultimasGuiasFilhasResumos) ? this._ultimasGuiasFilhasResumos.length : 0;
                if (qtdFilhas > 0) linhas.push(`• Guias Filhas: ${qtdFilhas} vinculada(s)`);
                const detAt = String(this._statusBarraDetalhe || '').trim();
                if (detAt && detAt !== segsSt[0] && detAt !== segsSt[segsSt.length - 1]) linhas.push(`• Detalhe: ${detAt}`);
                return linhas.join('\n');
            }

            /* Estado Disponivel / Pronto na Pagina Principal */
            linhas.push('Automação Disponível:');
            linhas.push('• Página: Principal (Pronto para executar)');
            if (listaNomesUnicos.length > 1) {
                linhas.push(`• Automações (${listaNomesUnicos.length}): ${listaNomesUnicos.join(', ')}`);
            } else {
                linhas.push(`• Automação: ${listaNomesUnicos[0]}`);
            }
            const partidaRot = (ctxAtual && ctxAtual.modoPartida === 'auto_url') ? 'Automática por URL' : 'Início Manual';
            const escopoRot = (ctxAtual && ctxAtual.escopoExecucao === 'guia_mestre') ? 'Guia Principal + Filhas' : 'Navegador';
            linhas.push(`• Partida: ${partidaRot} · Escopo: ${escopoRot}`);
            linhas.push('• Status: Pronto para iniciar pelo ícone da extensão ou Painel Lateral');
            return linhas.join('\n');
        }

        /* Atualizar Status Barra mantendo consistencia do estado */
        atualizarStatusBarra(textoOuObj, detalhe = '') {
            if (textoOuObj && typeof textoOuObj === 'object') {
                if (textoOuObj.status !== undefined && textoOuObj.status !== '') {
                    this._statusPrincipal = String(textoOuObj.status);
                }
                if (textoOuObj.substatus !== undefined) {
                    this._substatus = String(textoOuObj.substatus || '');
                }
                if (textoOuObj.fluxo !== undefined) {
                    this._fluxoAtual = String(textoOuObj.fluxo || '');
                }
                if (textoOuObj.onde !== undefined) {
                    this._ondeFluxo = String(textoOuObj.onde || '');
                }
                if (textoOuObj.contexto !== undefined && textoOuObj.contexto !== '') {
                    this._contextoExec = String(textoOuObj.contexto);
                }
                if (textoOuObj.detalhe !== undefined) {
                    this._statusBarraDetalhe = String(textoOuObj.detalhe || '');
                }
                const p = String(this._statusPrincipal || '').trim();
                const sub = String(this._substatus || '').trim();
                this._statusBarraTexto = (p && sub) ? `${p} · ${sub}` : (p || sub || 'Pronto');
            } else {
                const txt = String(textoOuObj || 'Pronto');
                this._statusPrincipal = txt;
                this._substatus = '';
                this._fluxoAtual = '';
                this._ondeFluxo = '';
                this._statusBarraTexto = txt;
                this._statusBarraDetalhe = detalhe ? String(detalhe) : '';
            }
            const doc = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
            if (!doc) return;
            const ctxAtivo = (typeof this.obterContextoAtivoParaUrl === 'function') ? this.obterContextoAtivoParaUrl() : null;
            const tipExec = this._montarTooltipExecucaoBarra(ctxAtivo && ctxAtivo.nome ? ctxAtivo.nome : '');
            const st = doc.getElementById('jusgov-automate-status-txt');
            if (st) {
                st.textContent = this._statusBarraTexto;
                st.title = tipExec;
            }
            const barraEl = doc.getElementById('jusgov-automate-pje-barra');
            if (barraEl && this.minimizado) {
                barraEl.title = tipExec;
            }
            const minTxt = doc.getElementById('jusgov-automate-min-txt');
            if (minTxt) {
                minTxt.title = tipExec;
            }
            Object.keys(this.execucoesPorContexto || {}).forEach((k) => {
                const ex = this.execucoesPorContexto[k];
                if (ex && ex.ativo) {
                    if (this._statusPrincipal) ex.ultimoAlvo = this._statusPrincipal;
                    if (this._substatus) ex.ultimoSubstatus = this._substatus;
                }
            });
            if (typeof this._persistirSessaoMonitorGlobal === 'function' && (this.monitorAtivo || (typeof this.possuiExecucaoAtiva === 'function' && this.possuiExecucaoAtiva()))) {
                this._persistirSessaoMonitorGlobal();
            }
            if (typeof this._reajustarPosicaoBarraAtiva === 'function') {
                try { this._reajustarPosicaoBarraAtiva(); } catch (_) { }
            }
            if (typeof this._agendarAtualizacaoMiniConsole === 'function') {
                try { this._agendarAtualizacaoMiniConsole(); } catch (_) { }
            }
            if (typeof this._publicarEstadoBolinhaPai === 'function') {
                try { this._publicarEstadoBolinhaPai(); } catch (_) { }
            }
        }

        /**
         * Persiste sobrescritas de auto-ativacao por dominio em chrome.storage.local para sobreviver a recargas.
         * @private
         */
        _persistirOverridesContextosStorage() {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            const lista = (typeof this.listarContextosHierarquicos === 'function') ? this.listarContextosHierarquicos() : [];
            const mapa = {};
            for (let i = 0; i < lista.length; i++) {
                const c = lista[i];
                mapa[c.id] = {
                    habilitado: Boolean(c.habilitado),
                    ativarAutomaticamentePorDominio: Boolean(c.ativarAutomaticamentePorDominio),
                    dominiosAutoAtivacao: Array.isArray(c.dominiosAutoAtivacao) ? c.dominiosAutoAtivacao : []
                };
            }
            this.contextosOverrides = mapa;
            try {
                chrome.storage.local.set({ jusgovAutomateContextosCustom: mapa }).catch(() => { });
            } catch (_) { }
        }

        /**
         * Renderiza (quando ativo no navegador ou por dominio) ou remove (quando inativo/fechada)
         * a barra ultracompacta "Automação de Tarefas" colada na borda inferior e desviando das scrollbars.
         * @param {boolean} [forcarReconstrucao=false]
         */
        renderizarOuRemoverBarraControlePje(forcarReconstrucao = false) {
            if (!this.documentoRaiz || !this.documentoRaiz.body) return;
            if (typeof window !== 'undefined' && window.__TESTE_HEADLESS__) return;
            const idBarra = 'jusgov-automate-pje-barra';
            const doc = this.documentoRaiz;
            const existente = doc.getElementById(idBarra);
            const pertenceEstaInstancia = Boolean(existente && existente.__jusgovAutomateOwner === this);

            const removerBarraAtual = () => {
                if (typeof this._limparOuvintesBarra === 'function') {
                    try { this._limparOuvintesBarra(); } catch (_) { }
                    this._limparOuvintesBarra = null;
                }
                if (existente) {
                    try {
                        if (typeof existente.hidePopover === 'function') existente.hidePopover();
                    } catch (_) { }
                    if (existente.parentNode) existente.parentNode.removeChild(existente);
                }
                const conEx = doc.getElementById('jusgov-automate-mini-console');
                if (conEx && conEx.parentNode) conEx.parentNode.removeChild(conEx);
                if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
            };

            const emJanelaTopo = (typeof window === 'undefined' || window === window.top);
            if (!emJanelaTopo) {
                removerBarraAtual();
                return;
            }

            /* ADR-075: Modo exclusivo Bolinha - nunca expande barra horizontal nem mini-console na página */
            this.minimizado = true;
            this.consoleExpandido = false;

            /* UX-104: Bolinha sempre ativa durante Play (pai e filhas) - sem travas de ocultacao */

            const ctxsLocalRend = (typeof this.listarContextosCompativeisComUrl === 'function')
                ? this.listarContextosCompativeisComUrl()
                : [];
            const ctxsOffRend = Array.isArray(this._contextosPainelOffscreenCache) ? this._contextosPainelOffscreenCache : [];
            const contextosPagina = ctxsLocalRend.length > 0
                ? ctxsLocalRend
                : (ctxsOffRend.length > 0
                    ? ctxsOffRend
                    : ((this._estadoOffscreenCache && this._estadoOffscreenCache.contextoAtivoId)
                        ? [{ id: String(this._estadoOffscreenCache.contextoAtivoId), nome: String(this._estadoOffscreenCache.contextoNome || this._estadoOffscreenCache.contextoAtivoId) }]
                        : []));
            const espelhoPai = (this._espelhoPaiBolinha && typeof this._espelhoPaiBolinha === 'object') ? this._espelhoPaiBolinha : null;

            const espelhoPaiAtivo = Boolean(
                espelhoPai && Number(espelhoPai.tabPaiId || 0) > 0 && (espelhoPai.executando === true || espelhoPai.pausado === true)
            );
            const ehSubtelaFilhaPassiva = Boolean(contextosPagina.length > 0 && contextosPagina.every((c) => c && c.ehSubtelaFilhaPassiva));
            const ehAbaFilhaAtiva = Boolean(
                !this._promovidaTitularGlobal && (
                    espelhoPaiAtivo ||
                    ehSubtelaFilhaPassiva ||
                    (this._papelGuiaAutomate === 'filha' && this._ehAbaFilhaCriadaNaAutomacao)
                )
            );

            const emExecucaoLocal = (typeof this.possuiExecucaoAtiva === 'function')
                ? this.possuiExecucaoAtiva()
                : Boolean(this.monitorAtivo || (this._estadoOffscreenCache && this._estadoOffscreenCache.executando) || (this.motorFluxo && this.motorFluxo.emExecucao));
            /* BUG-191: Guia filha NUNCA inventa execucao sem o pai estar efetivamente rodando ou pausado */
            const emExecucaoAgora = ehAbaFilhaAtiva
                ? Boolean(espelhoPaiAtivo || emExecucaoLocal)
                : emExecucaoLocal;

            /* UX-104: Bolinha de execucao permanece ativa sempre durante Play (guia principal e filhas ativas) */
            if (!emExecucaoAgora) {
                removerBarraAtual();
                if (!ehAbaFilhaAtiva && typeof this._publicarEstadoBolinhaPai === 'function') {
                    this._publicarEstadoBolinhaPai(contextosPagina, false);
                }
                return;
            }
            if (contextosPagina.length === 0 && !ehAbaFilhaAtiva) {
                removerBarraAtual();
                return;
            }
            this.fechadaNaAba = false;

            const obterMetricasViewport = () => {
                const docEl = doc.documentElement;
                const vw = Math.max((typeof window !== 'undefined' && window.innerWidth) || 0, (docEl && docEl.clientWidth) || 0, 320);
                const cw = (docEl && docEl.clientWidth > 0) ? docEl.clientWidth : vw;
                const vh = Math.max((typeof window !== 'undefined' && window.innerHeight) || 0, (docEl && docEl.clientHeight) || 0, 200);
                const ch = (docEl && docEl.clientHeight > 0) ? docEl.clientHeight : vh;
                const sbW = Math.max(0, vw - cw);
                const sbH = Math.max(0, vh - ch);
                const temScrollVert = Boolean(docEl && docEl.scrollHeight > ch + 2);
                const reservaDireita = Math.max(temScrollVert ? 24 : 20, sbW + 8);
                return { vw, cw, vh, ch, sbW, sbH, reservaDireita };
            };

            const contextoAtual = contextosPagina[0] || this.obterContextoAtivoParaUrl();
            const ctxIdAlvo = (ehAbaFilhaAtiva && espelhoPai && espelhoPai.contextoId)
                ? String(espelhoPai.contextoId)
                : ((contextoAtual && contextoAtual.id) || '');
            const ctxNomeAlvo = (ehAbaFilhaAtiva && espelhoPai && espelhoPai.contextoNome)
                ? String(espelhoPai.contextoNome)
                : ((contextoAtual && contextoAtual.nome) || '');
            const tabPaiAlvo = Number((ehAbaFilhaAtiva && ((espelhoPai && espelhoPai.tabPaiId) || this._tabMestreId)) || 0);

            /* Na guia Filha, a bolinha espelha EXATAMENTE o mesmo estado visual/status/tooltip da guia Pai! */
            const estaPausadoAgora = ehAbaFilhaAtiva && espelhoPai
                ? Boolean(espelhoPai.pausado)
                : ((typeof this.estaContextoPausado === 'function') ? this.estaContextoPausado() : false);
            const temErroParserBarra = ehAbaFilhaAtiva && espelhoPai
                ? Boolean(espelhoPai.temErroParser)
                : (Array.isArray(this._errosParserAtivos) && this._errosParserAtivos.length > 0);

            /* UX-104 / FEAT-169: Cores semanticas avancadas padronizadas + pulso alternado de brilho (sem apagar) */
            const ehDebugAtivo = Boolean(this._sessaoDebugRemoto && this._sessaoDebugRemoto.motor);
            const modoAtualNorm = String((ehAbaFilhaAtiva && espelhoPai && espelhoPai.modo) || this.modoMonitor || '').toLowerCase();
            const statusChave = temErroParserBarra
                ? 'erro'
                : (estaPausadoAgora ? 'pausado' : (ehDebugAtivo ? 'debug' : (modoAtualNorm === 'silente' ? 'silente' : 'executando')));
            const uiCtrlPag = (typeof window !== 'undefined' && window.JusGovInterfaceUsuario) || (typeof self !== 'undefined' && self.JusGovInterfaceUsuario) || null;
            const palStatus = (uiCtrlPag && typeof uiCtrlPag.resolverEstiloStatusAvancado === 'function')
                ? uiCtrlPag.resolverEstiloStatusAvancado(statusChave)
                : { id: statusChave, cor: statusChave === 'erro' ? '#ef4444' : (statusChave === 'pausado' ? '#f59e0b' : (statusChave === 'debug' ? '#a855f7' : (statusChave === 'silente' ? '#22c55e' : '#14b8a6'))), sombra: 'rgba(20,184,166,0.8)' };
            const corBolinha = palStatus.cor;
            const baseModPag = (typeof window !== 'undefined' && window.JusGovBaseModulo) || (typeof self !== 'undefined' && self.JusGovBaseModulo) || null;
            const trabMotorRecente = Boolean(baseModPag && typeof baseModPag.obterAtividadeModulo === 'function' && !baseModPag.obterAtividadeModulo('motor_fluxo', 8000).emIdle);
            const trabAstRecente = Boolean(baseModPag && typeof baseModPag.obterAtividadeModulo === 'function' && !baseModPag.obterAtividadeModulo('interpretador_ast', 8000).emIdle);
            const emTrabalhoEfetivo = Boolean(
                !estaPausadoAgora && (
                    (ehAbaFilhaAtiva && espelhoPai && espelhoPai.trabalhandoAtivo === true) ||
                    (this.motorFluxo && (this.motorFluxo.emExecucao || (Array.isArray(this.motorFluxo._pilhaFluxosExecucao) && this.motorFluxo._pilhaFluxosExecucao.length > 0))) ||
                    (ehDebugAtivo && !estaPausadoAgora) ||
                    trabMotorRecente ||
                    trabAstRecente
                )
            );
            const ehRosquinhaBolinha = !emTrabalhoEfetivo;
            /* BUG-208: Reavalia automaticamente apos a janela de 8s para retornar a bolinha ao formato rosquinha em idle */
            if (this._timerRetornoIdleBolinha) { clearTimeout(this._timerRetornoIdleBolinha); this._timerRetornoIdleBolinha = 0; }
            if (emTrabalhoEfetivo) {
                this._timerRetornoIdleBolinha = setTimeout(() => {
                    this._timerRetornoIdleBolinha = 0;
                    try { if (typeof this.renderizarOuRemoverBarraControlePje === 'function') this.renderizarOuRemoverBarraControlePje(false); } catch (_) { }
                }, 8200);
            }
            this._fasePulsoBolinhaExec = ((this._fasePulsoBolinhaExec || 0) + 1) % 2;
            const brilhoPleno = this._fasePulsoBolinhaExec === 0;
            const sombraBolinha = ehRosquinhaBolinha
                ? (brilhoPleno ? `0 0 6px ${palStatus.sombra}, inset 0 0 2px ${palStatus.sombra}` : `0 0 2px ${palStatus.sombra}`)
                : (brilhoPleno ? `0 0 7px ${palStatus.sombra}` : `0 0 2px ${palStatus.sombra}`);
            const bgBolinhaCss = ehRosquinhaBolinha ? 'transparent' : corBolinha;
            const bordaBolinhaCss = ehRosquinhaBolinha ? `2px solid ${corBolinha}` : '1px solid rgba(15,23,42,0.65)';

            /* Atualiza cor, forma (bolinha cheia vs rosquinha idle) e pulso ao vivo sem recriar o no DOM */
            if (existente && pertenceEstaInstancia && !forcarReconstrucao) {
                existente.style.setProperty('background', bgBolinhaCss, 'important');
                existente.style.setProperty('border', bordaBolinhaCss, 'important');
                existente.style.setProperty('box-shadow', sombraBolinha, 'important');
                existente.style.setProperty('opacity', brilhoPleno ? '1' : '0.58', 'important');
                existente.style.setProperty('filter', brilhoPleno ? 'brightness(1.16)' : 'brightness(0.80)', 'important');
                existente.setAttribute('data-jusgov-papel', ehAbaFilhaAtiva ? 'filha' : 'principal');
                existente.setAttribute('data-jusgov-estado', statusChave);
                existente.setAttribute('data-jusgov-idle', ehRosquinhaBolinha ? 'true' : 'false');
                existente.setAttribute('data-jusgov-forma', ehRosquinhaBolinha ? 'rosquinha' : 'solida');
                existente.removeAttribute('title');
                if (!ehAbaFilhaAtiva && typeof this._publicarEstadoBolinhaPai === 'function') {
                    this._publicarEstadoBolinhaPai(contextosPagina, emExecucaoAgora);
                }
                return;
            }
            if (existente) removerBarraAtual();

            /* UX-104: Bolinha passiva no canto inferior direito - sem drag, sem tooltip, sem cliques, foge longe do mouse */
            const barra = doc.createElement('div');
            barra.id = idBarra;
            barra.__jusgovAutomateOwner = this;
            barra.setAttribute('data-jusgov-ignore', 'true');
            barra.setAttribute('data-jusgov-papel', ehAbaFilhaAtiva ? 'filha' : 'principal');
            barra.setAttribute('data-jusgov-estado', statusChave);
            barra.setAttribute('data-jusgov-idle', ehRosquinhaBolinha ? 'true' : 'false');
            barra.setAttribute('data-jusgov-forma', ehRosquinhaBolinha ? 'rosquinha' : 'solida');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                barra.setAttribute('popover', 'manual');
            }
            barra.style.cssText = [
                'position:fixed !important', 'margin:0 !important',
                'width:10px !important', 'height:10px !important',
                'min-width:10px !important', 'min-height:10px !important', 'padding:0 !important',
                'box-sizing:border-box !important', 'z-index:2147483647 !important',
                'isolation:isolate !important', 'display:block !important',
                'background:' + bgBolinhaCss + ' !important',
                'border-radius:999px !important', 'border:' + bordaBolinhaCss + ' !important',
                'outline:none !important',
                'box-shadow:' + sombraBolinha + ' !important',
                'opacity:' + (brilhoPleno ? '1' : '0.58') + ' !important',
                'filter:' + (brilhoPleno ? 'brightness(1.16)' : 'brightness(0.80)') + ' !important',
                'transition:left 180ms ease-out, top 180ms ease-out, opacity 140ms ease, filter 140ms ease !important',
                'user-select:none !important', 'pointer-events:none !important'
            ].join(';');
            /* AUD-24: Injecao obrigatoria na raiz HTML (document.documentElement) */
            (doc.documentElement || doc.body).appendChild(barra);
            try { if (typeof barra.showPopover === 'function') barra.showPopover(); } catch (_) { }

            let fugindoDoMouse = false;
            let rafFuga = 0;
            const calcularAncoraBase = () => {
                const m = obterMetricasViewport();
                const w = 10, h = 10;
                const vw = m.vw;
                const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : m.vh;
                const resDir = Math.max(m.reservaDireita || 24, 24);
                const resInf = Math.max(m.sbH + 14, 20);
                return {
                    baseX: Math.max(8, Math.round(vw - w - resDir)),
                    baseY: Math.max(8, Math.round(vh - h - resInf)),
                    vw, vh
                };
            };
            const posicionarBolinha = (x, y) => {
                barra.style.setProperty('left', String(Math.round(x)) + 'px', 'important');
                barra.style.setProperty('top', String(Math.round(y)) + 'px', 'important');
                barra.style.setProperty('right', 'auto', 'important');
                barra.style.setProperty('bottom', 'auto', 'important');
            };
            const aplicarAncoraOuFuga = (mouseX = -9999, mouseY = -9999) => {
                const anc = calcularAncoraBase();
                const distAnc = Math.hypot(mouseX - (anc.baseX + 5), mouseY - (anc.baseY + 5));
                const pertoBordaScrollDirInf = (mouseX >= anc.vw - 95 && mouseY >= anc.vh - 115);
                if (!fugindoDoMouse && (distAnc < 105 || pertoBordaScrollDirInf)) {
                    fugindoDoMouse = true;
                } else if (fugindoDoMouse && distAnc > 155 && !(mouseX >= anc.vw - 110 && mouseY >= anc.vh - 130)) {
                    fugindoDoMouse = false;
                }
                if (fugindoDoMouse) {
                    /* Foge bem longe da area inferior direita / scrollbars (deslocamento 145px esquerda e 135px cima) */
                    const fugaX = Math.max(12, anc.baseX - 145);
                    const fugaY = Math.max(12, anc.baseY - 135);
                    posicionarBolinha(fugaX, fugaY);
                } else {
                    posicionarBolinha(anc.baseX, anc.baseY);
                }
            };
            this._reajustarPosicaoBarraAtiva = () => aplicarAncoraOuFuga(-9999, -9999);
            aplicarAncoraOuFuga(-9999, -9999);

            const aoMouseMoveFuga = (ev) => {
                if (rafFuga) return;
                const mx = ev.clientX, my = ev.clientY;
                rafFuga = requestAnimationFrame(() => {
                    rafFuga = 0;
                    aplicarAncoraOuFuga(mx, my);
                });
            };
            const aoMouseLeaveJanela = () => {
                fugindoDoMouse = false;
                aplicarAncoraOuFuga(-9999, -9999);
            };
            const aoResize = () => aplicarAncoraOuFuga(-9999, -9999);
            doc.addEventListener('mousemove', aoMouseMoveFuga, { passive: true });
            doc.addEventListener('mouseleave', aoMouseLeaveJanela, { passive: true });
            if (typeof window !== 'undefined') window.addEventListener('resize', aoResize, { passive: true });
            this._limparOuvintesBarra = () => {
                this._reajustarPosicaoBarraAtiva = null;
                if (this._timerRetornoIdleBolinha) { clearTimeout(this._timerRetornoIdleBolinha); this._timerRetornoIdleBolinha = 0; }
                if (rafFuga) { try { cancelAnimationFrame(rafFuga); } catch (_) { } rafFuga = 0; }
                if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
                doc.removeEventListener('mousemove', aoMouseMoveFuga);
                doc.removeEventListener('mouseleave', aoMouseLeaveJanela);
                if (typeof window !== 'undefined') window.removeEventListener('resize', aoResize);
            };

            if (!ehAbaFilhaAtiva && typeof this._publicarEstadoBolinhaPai === 'function') {
                this._publicarEstadoBolinhaPai(contextosPagina, emExecucaoAgora);
            }
        }

        /**
         * Envia comando de coordenacao de abas ao Background SW.
         * @param {string} acao
         * @param {Object} [payload]
         * @returns {Promise<Object>}
         */
        async enviarComandoBackground(acao, payload = {}) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
                return { sucesso: false, motivo: 'RUNTIME_INDISPONIVEL' };
            }
            return new Promise((resolve) => {
                try {
                    _comEnviarRuntime(Object.assign({ acao }, payload), (resposta) => {
                        if (chrome.runtime.lastError) {
                            resolve({ sucesso: false, erro: chrome.runtime.lastError.message });
                        } else {
                            resolve(resposta || { sucesso: false });
                        }
                    });
                } catch (e) {
                    resolve({ sucesso: false, erro: String(e) });
                }
            });
        }

        /* Parte 3.1 (ARQ-142 / ADR-189): Handlers SW migrados para src/mod-automate/runtime/hal-frame-router-sw.js; módulo restrito ao widget UI do frame topo */
    }

    /* Frente 7 / BUG-189: Exibe comentarios de execucao na minibarra (movido para antes do return) */
    if (typeof window !== 'undefined' && !window.__JUSGOV_BARRA_COMENTARIO_LISTENER__) {
        window.__JUSGOV_BARRA_COMENTARIO_LISTENER__ = true;
        window.addEventListener('jusgov:automate-comentario', (ev) => {
            try {
                const txt = ev && ev.detail && ev.detail.texto ? String(ev.detail.texto) : '';
                if (!txt) return;
                const elStatus = document.querySelector('#jusgov-automate-barra-status .jusgov-barra-status, #jusgov-pje-barra-controle .jusgov-status-texto');
                if (elStatus) { elStatus.textContent = txt; elStatus.title = txt; }
                const instCom = raiz && raiz.JusGovAutomateInstancia;
                if (instCom) {
                    instCom._ondeFluxo = txt;
                    const sr = instCom._raizShadowBarra || (instCom._hospedeiroBarra && instCom._hospedeiroBarra.shadowRoot) || null;
                    const elSh = sr && typeof sr.querySelector === 'function' ? sr.querySelector('.jusgov-barra-status, .jusgov-status-texto') : null;
                    if (elSh) { elSh.textContent = txt; elSh.title = txt; }
                    if (typeof instCom._agendarAtualizacaoMiniConsole === 'function') instCom._agendarAtualizacaoMiniConsole();
                }
            } catch (_) { }
        });
    }

    Object.freeze(AutomateBarraPje.prototype);
    if (raiz && typeof raiz.JusGovModuloAutomate === 'function' && raiz.JusGovModuloAutomate.prototype && !raiz.JusGovModuloAutomate.prototype.renderizarOuRemoverBarraControlePje && Object.isExtensible(raiz.JusGovModuloAutomate.prototype)) {
        AutomateBarraPje.instalarEm(raiz.JusGovModuloAutomate.prototype);
    }
    if (raiz && raiz.JusGovAutomateInstancia && typeof raiz.JusGovAutomateInstancia.renderizarOuRemoverBarraControlePje !== 'function' && Object.isExtensible(raiz.JusGovAutomateInstancia)) {
        AutomateBarraPje.instalarEm(raiz.JusGovAutomateInstancia);
    }
    /* Estabilizacao Base (Onda 1): ao concluir late-binding no frame topo, sincroniza a barra caso a instancia ja esteja ativa ou rodando no Offscreen */
    if (typeof window !== 'undefined' && window === window.top && raiz && raiz.JusGovAutomateInstancia && typeof raiz.JusGovAutomateInstancia.renderizarOuRemoverBarraControlePje === 'function') {
        const instLate = raiz.JusGovAutomateInstancia;
        if (instLate.ativo || (instLate._estadoOffscreenCache && instLate._estadoOffscreenCache.executando) || instLate._espelhoPaiBolinha) {
            try { instLate.renderizarOuRemoverBarraControlePje(true); } catch (_) { }
        }
        if (!instLate._espelhoPaiBolinha && !(instLate._estadoOffscreenCache && instLate._estadoOffscreenCache.executando) && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            /* Garante que guias filhas sempre puxem o espelho do pai e exibam a bolinha automaticamente ao carregar */
            const consultarEspelhoLate = () => {
                try {
                    const envRt = (raiz && raiz.JusGovComunicador && typeof raiz.JusGovComunicador.enviarRuntimeSegura === 'function')
                        ? raiz.JusGovComunicador.enviarRuntimeSegura
                        : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    envRt('automate_barra_status', { acao: 'AUTOMATE_SOLICITAR_ESPELHO_PAI' }, (rEsp) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (rEsp && rEsp.ok && rEsp.ehFilha && rEsp.estadoPai && (rEsp.estadoPai.executando === true || rEsp.estadoPai.pausado === true)) {
                            instLate._espelhoPaiBolinha = rEsp.estadoPai;
                            instLate._ehAbaFilhaCriadaNaAutomacao = true;
                            instLate._papelGuiaAutomate = 'filha';
                            if (rEsp.tabPaiId) instLate._tabMestreId = Number(rEsp.tabPaiId);
                            instLate.fechadaNaAba = false;
                            instLate.minimizado = true;
                            try { instLate.renderizarOuRemoverBarraControlePje(true); } catch (_) { }
                        }
                    });
                } catch (_) { }
            };
            consultarEspelhoLate();
            setTimeout(consultarEspelhoLate, 900);
        }
    }
    return Object.freeze(AutomateBarraPje);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_barra_pje";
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
            origem: "src/mod-automate/automate-barra-status.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
