/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-barra-pje.js
- Hash: f9e5e9dcd3df3369f9f1c631123a3548
- Sign: 4041510b0b8149b1bae92268d0db875537fe53e248a040a3a6ef16611594845a
- ============================================================================ */

/*
 * MÓDULO: Automate - Barra Flutuante de Controle PJe e Persistência de Contextos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-barra-pje.js
 * - ADR-020 (Console Ao Vivo selecionável sem SET_STATUS), ADR-024 (Ponte Cross-Origin ARQ-35 AUTOMATE_INFRAME_CROSS_ORIGIN), ADR-026 (Roteador genérico de telasDialogo) | Classe Exportada: AutomateBarraPje (self.JusGovAutomateBarraPje) extends BaseModulo
 * - Métodos Públicos: abrirDialogoConfiguracao, _persistirOverridesContextosStorage, renderizarOuRemoverBarraControlePje, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovAutomateBarraPje = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'BaseFallback'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    class AutomateBarraPje extends Base {
        constructor() {
            super('AutomateBarraPje');
        }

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
            await this.carregarDadosDeclarativos();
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
            if (!pularDialogoPlay && telasCtx && Object.keys(telasCtx).length > 0 && this.motorFluxo && this.motorFluxo.dialogos && typeof this.motorFluxo.dialogos.exibirFormularioDeclarativoCompacto === 'function') {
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
                    const varsAtuais = (typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : {};
                    const rDlg = await this.motorFluxo.dialogos.exibirFormularioDeclarativoCompacto(telaInicial, varsAtuais);
                    const btnDlg = String((rDlg && (rDlg.botao || rDlg.ButtonPressed)) || '').trim();
                    const cancelou = !rDlg || !btnDlg || /^(cancel|cancelar|fechar)$/i.test(btnDlg);
                    if (cancelou) {
                        res = { confirmado: false, contextoId: idCtx };
                        break;
                    }
                    if (rDlg.valores) this.motorFluxo.importarEstadoVariaveis(rDlg.valores, false);

                    const telaSub = localizarSubtelaParaBotao(btnDlg);
                    if (telaSub) {
                        const varsSub = (typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : {};
                        const rSub = await this.motorFluxo.dialogos.exibirFormularioDeclarativoCompacto(telaSub, varsSub);
                        const btnSub = String((rSub && (rSub.botao || rSub.ButtonPressed)) || '').trim();
                        if (rSub && rSub.valores && btnSub && !/^(cancel|cancelar|voltar|fechar)$/i.test(btnSub)) {
                            this.motorFluxo.importarEstadoVariaveis(rSub.valores, false);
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
                        this.motorFluxo.definirVariavel(campoModo.variavel, 'Silente');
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
         * ADR-090 / BUG-167: Alias público oficial para abrir a tela inicial de configuração (`cfg_inicial`)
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
                    : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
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
            const ctxs = Array.isArray(contextosOpt)
                ? contextosOpt
                : ((typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : []);
            const ctx0 = ctxs[0] || (typeof this.obterContextoAtivoParaUrl === 'function' ? this.obterContextoAtivoParaUrl() : null);
            const emExec = (typeof emExecucaoOpt === 'boolean')
                ? emExecucaoOpt
                : ((typeof this.possuiExecucaoAtiva === 'function') ? this.possuiExecucaoAtiva() : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao)));
            const pausado = (typeof this.estaContextoPausado === 'function') ? this.estaContextoPausado() : false;
            const temErroParser = Array.isArray(this._errosParserAtivos) && this._errosParserAtivos.length > 0;
            const tooltip = this._montarTooltipExecucaoBarra(ctx0 && ctx0.nome ? ctx0.nome : '');
            const estadoBolinha = {
                contextoId: (ctx0 && ctx0.id) || '',
                contextoNome: (ctx0 && (ctx0.nome || ctx0.id)) || '',
                executando: Boolean(emExec),
                pausado: Boolean(pausado),
                temErroParser: Boolean(temErroParser),
                modo: String(this.modoMonitor || 'Silente'),
                status: String(this._statusPrincipal || this._statusBarraTexto || (emExec ? 'Em execução' : 'Pronto')),
                substatus: String(this._substatus || this._statusBarraDetalhe || ''),
                tooltip: String(tooltip || ''),
                ts: Date.now()
            };
            const assinatura = `${estadoBolinha.contextoId}|${estadoBolinha.executando}|${estadoBolinha.pausado}|${estadoBolinha.temErroParser}|${estadoBolinha.tooltip}`;
            if (assinatura === this._ultimaAssinaturaBolinhaPai) return;
            this._ultimaAssinaturaBolinhaPai = assinatura;
            try {
                chrome.runtime.sendMessage({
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
                : ((typeof this.possuiExecucaoAtiva === 'function') ? this.possuiExecucaoAtiva() : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao)));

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
                    if (!vb || !vb.variavel) continue;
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
            const logs = logsLocais.concat(logsRemotos)
                .filter((lg) => lg && String(lg.subfluxo || '').toUpperCase() !== 'SET_STATUS')
                .sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0))
                .slice(-30)
                .reverse()
                .map((lg) => ({
                    timestamp: Number(lg.timestamp) || Date.now(),
                    subfluxo: String(lg.subfluxo || ''),
                    mensagem: String(lg.mensagem || '')
                }));

            const varsAt = (this.motorFluxo && typeof this.motorFluxo.exportarEstadoVariaveis === 'function')
                ? this.motorFluxo.exportarEstadoVariaveis(ctx0.id)
                : {};
            const variaveisPorEscopo = (() => {
                const globais = {};
                const contexto = {};
                const locais = {};
                const preG = (this.dadosAutomate && Array.isArray(this.dadosAutomate.variaveisGlobaisPreDefinidas)) ? this.dadosAutomate.variaveisGlobaisPreDefinidas : [];
                preG.forEach((g) => { if (g && g.nome) globais[g.nome] = g.valorPadrao !== undefined ? g.valorPadrao : ''; });
                Object.keys(varsAt || {}).forEach((k) => {
                    if (!k || k.startsWith('__')) return;
                    if (/^g_/i.test(k) || Object.prototype.hasOwnProperty.call(globais, k)) globais[k] = varsAt[k];
                    else if (k.startsWith('_') && !/^_(?:Modo|Contexto|Alvo)/i.test(k)) locais[k] = varsAt[k];
                    else contexto[k] = varsAt[k];
                });
                return { globais, contexto, locais };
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
                rotinasDisponiveis
            };
        }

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

        _publicarSnapshotParaSidePanelGlobal(docOpt = null, contextosOpt = null, emExecucaoOpt = null) {
            if (typeof window !== 'undefined' && window !== window.top) return;
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            const snap = this.extrairSnapshotPainelMonitor(docOpt, contextosOpt, emExecucaoOpt);
            if (snap && snap.ok) {
                this._atualizarGuiasFilhasAssincrono(snap, null, true);
            }
            try {
                chrome.runtime.sendMessage({
                    acao: 'AUTOMATE_SIDEPANEL_PUBLICAR_SNAPSHOT',
                    snapshot: snap
                }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            } catch (_) { }
        }

        _atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora) {
            /* ADR-075: Mini-console em página removido em definitivo (migrado integralmente para o Chrome Side Panel). */
            const conEx = doc && doc.getElementById('jusgov-automate-mini-console');
            if (conEx && conEx.parentNode) conEx.parentNode.removeChild(conEx);
            if (this._sidePanelGlobalAberto) {
                this._publicarSnapshotParaSidePanelGlobal(doc, contextosPagina, emExecucaoAgora);
            }
        }

        _renderizarOuRemoverMiniConsole(doc) {
            /* ADR-075: Garante remoção de qualquer mini-console legado na página. */
            const conEx = doc && doc.getElementById('jusgov-automate-mini-console');
            if (conEx && conEx.parentNode) conEx.parentNode.removeChild(conEx);
            if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
        }

        _montarTooltipExecucaoBarra(nomeContextoFallback = '') {
            const segmentos = [];
            const empilharSeg = (valor) => {
                const limpo = String(valor || '').trim();
                if (limpo && segmentos[segmentos.length - 1] !== limpo) {
                    segmentos.push(limpo);
                }
            };
            empilharSeg(this._statusPrincipal || this._statusBarraTexto || 'Pronto');
            empilharSeg(this._substatus);
            empilharSeg(this._fluxoAtual);

            const linhas = [];
            if (segmentos.length > 0) {
                linhas.push(segmentos.join(' > '));
            }
            const ondeLimpo = String(this._ondeFluxo || '').trim();
            if (ondeLimpo) {
                linhas.push(`Fluxo: ${ondeLimpo}`);
            } else if (!this._fluxoAtual) {
                const ctxLimpo = String(this._contextoExec || nomeContextoFallback || '').trim();
                if (ctxLimpo) linhas.push(`Contexto: ${ctxLimpo}`);
            }
            const detLimpo = String(this._statusBarraDetalhe || '').trim();
            if (detLimpo && detLimpo !== linhas[0]) {
                linhas.push(detLimpo);
            }
            return linhas.join('\n');
        }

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
            const lista = this.listarContextosHierarquicos();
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

            /* ADR-075: Modo exclusivo Bolinha — nunca expande barra horizontal nem mini-console na página */
            this.minimizado = true;
            this.consoleExpandido = false;

            /* Se o usuário desativou a bolinha via switch de olho no Side Panel/Opções, remove da página */
            if (this._usarApenasSidePanel === true) {
                removerBarraAtual();
                return;
            }

            const contextosPagina = (typeof this.listarContextosCompativeisComUrl === 'function')
                ? this.listarContextosCompativeisComUrl()
                : [];
            const espelhoPai = (this._espelhoPaiBolinha && typeof this._espelhoPaiBolinha === 'object') ? this._espelhoPaiBolinha : null;

            const ehAbaFilhaAtiva = Boolean(
                !this._promovidaTitularGlobal && (
                    Boolean(espelhoPai && Number(espelhoPai.tabPaiId || 0) > 0) ||
                    this._ehAbaFilhaCriadaNaAutomacao ||
                    this._papelGuiaAutomate === 'filha' ||
                    (contextosPagina.length > 0 && contextosPagina.every((c) => c && c.ehSubtelaFilhaPassiva))
                )
            );

            /* Exibe a bolinha em guias com contexto compatível OU em qualquer guia filha vinculada a uma guia Pai */
            if (contextosPagina.length === 0 && !ehAbaFilhaAtiva) {
                removerBarraAtual();
                return;
            }

            const emExecucaoLocal = (typeof this.possuiExecucaoAtiva === 'function')
                ? this.possuiExecucaoAtiva()
                : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
            const emExecucaoAgora = ehAbaFilhaAtiva
                ? Boolean((espelhoPai && espelhoPai.executando) || emExecucaoLocal || this._ehAbaFilhaCriadaNaAutomacao)
                : emExecucaoLocal;

            if (emExecucaoAgora || ehAbaFilhaAtiva) {
                this.fechadaNaAba = false;
            }
            if (!ehAbaFilhaAtiva && ((!this.estaEfetivamenteAtivoNaUrl() && !emExecucaoAgora) || (this.fechadaNaAba && !emExecucaoAgora))) {
                removerBarraAtual();
                return;
            }

            if (existente && pertenceEstaInstancia && !forcarReconstrucao) return;
            if (existente) removerBarraAtual();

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

            const corBordaBolinha = temErroParserBarra
                ? '#ef4444'
                : (emExecucaoAgora ? (estaPausadoAgora ? '#f59e0b' : '#14b8a6') : '#475569');
            const corIconeBolinha = temErroParserBarra
                ? '#f87171'
                : (emExecucaoAgora ? (estaPausadoAgora ? '#fbbf24' : '#2dd4bf') : '#cbd5e1');
            const glifoBolinha = temErroParserBarra
                ? '⛔'
                : (emExecucaoAgora ? (estaPausadoAgora ? '⏸' : '⚡') : '⚡');

            const barra = doc.createElement('div');
            barra.id = idBarra;
            barra.__jusgovAutomateOwner = this;
            barra.setAttribute('data-jusgov-ignore', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                barra.setAttribute('popover', 'manual');
            }

            barra.style.cssText = [
                'position:fixed !important', 'top:auto !important', 'bottom:5px !important',
                'left:0px !important', 'right:auto !important', 'margin:0 !important',
                'transform:none !important', 'width:20px !important', 'height:20px !important',
                'min-width:20px !important', 'min-height:20px !important', 'padding:0 !important',
                'box-sizing:border-box !important', 'z-index:2147483647 !important',
                'isolation:isolate !important', 'display:inline-flex !important',
                'align-items:center !important', 'justify-content:center !important',
                'background:#0f172a !important', `color:${corIconeBolinha} !important`,
                'border-radius:999px !important', `border:1.5px solid ${corBordaBolinha} !important`,
                'outline:none !important',
                emExecucaoAgora
                    ? (estaPausadoAgora ? 'box-shadow:0 2px 8px rgba(245,158,11,0.45) !important' : 'box-shadow:0 2px 8px rgba(20,184,166,0.52) !important')
                    : 'box-shadow:0 2px 6px rgba(15,23,42,0.45) !important',
                'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif !important',
                'font-size:10.5px !important', 'font-weight:800 !important', 'line-height:1 !important',
                'user-select:none !important', 'touch-action:none !important', 'cursor:pointer !important'
            ].join(';');

            const tipBase = (ehAbaFilhaAtiva && espelhoPai && espelhoPai.tooltip)
                ? String(espelhoPai.tooltip)
                : this._montarTooltipExecucaoBarra(ctxNomeAlvo);
            const temCfgContextoBolinha = (() => {
                const c = contextoAtual;
                if (!c) return Boolean(ehAbaFilhaAtiva && tabPaiAlvo > 0);
                const telasC = (c.telasDialogo && typeof c.telasDialogo === 'object') ? c.telasDialogo : {};
                const pInitC = (c.parametrosInicializacao && typeof c.parametrosInicializacao === 'object') ? c.parametrosInicializacao : {};
                return Boolean(
                    c.temTelaConfiguracao ||
                    Object.keys(telasC).length > 0 ||
                    Boolean(pInitC.dialogoInicialId) ||
                    (pInitC.variaveisIniciais && Object.keys(pInitC.variaveisIniciais).length > 0)
                );
            })();
            const tipBolinha = tipBase + '\nClique: Painel Lateral (Monitor / Debug)' + (temCfgContextoBolinha ? '\nBotão direito: Configurar contexto (⚙)' : '');
            barra.title = tipBolinha;

            const spanDot = doc.createElement('span');
            spanDot.id = 'jusgov-automate-min-txt';
            spanDot.setAttribute('data-jusgov-ignore', 'true');
            spanDot.title = tipBolinha;
            spanDot.style.cssText = 'pointer-events:none;line-height:1;display:inline-block;';
            spanDot.textContent = glifoBolinha;
            barra.appendChild(spanDot);

            doc.body.appendChild(barra);
            try {
                if (typeof barra.showPopover === 'function') barra.showPopover();
            } catch (_) { }

            const aplicarPosicaoColadaBordaInferior = (xDesejado) => {
                const m = obterMetricasViewport();
                const w = barra.offsetWidth || 20;
                const minLeft = 4;
                const maxLeft = Math.max(minLeft, m.vw - w - m.reservaDireita);
                const xFinal = Number.isFinite(xDesejado)
                    ? Math.max(minLeft, Math.min(maxLeft, Math.round(xDesejado)))
                    : maxLeft;
                barra.style.setProperty('left', `${xFinal}px`, 'important');
                barra.style.setProperty('top', 'auto', 'important');
                barra.style.setProperty('bottom', '5px', 'important');
                if (Number.isFinite(xDesejado)) this.barraX = xFinal;
            };
            this._reajustarPosicaoBarraAtiva = () => aplicarPosicaoColadaBordaInferior(this.barraX);
            aplicarPosicaoColadaBordaInferior(this.barraX);

            if (!Number.isFinite(this.barraX) && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                try {
                    chrome.storage.local.get(['jusgovAutomateBarraPosX'], (resPos) => {
                        if (resPos && typeof resPos.jusgovAutomateBarraPosX === 'number' && Number.isFinite(resPos.jusgovAutomateBarraPosX)) {
                            aplicarPosicaoColadaBordaInferior(resPos.jusgovAutomateBarraPosX);
                        }
                    });
                } catch (_) { }
            }

            let arrastando = false;
            let deslocou = false;
            let inicioMouseX = 0;
            let inicioLeft = 0;

            const dispararAberturaDepurador = () => {
                barra.style.setProperty('box-shadow', '0 0 0 3px rgba(56,189,248,0.85)', 'important');
                setTimeout(() => {
                    try { barra.style.setProperty('box-shadow', emExecucaoAgora ? '0 2px 8px rgba(20,184,166,0.52)' : '0 2px 6px rgba(15,23,42,0.45)', 'important'); } catch (_) { }
                }, 260);
                /* ADR-075 / ADR-081: Abre e foca obrigatoriamente o Depurador/Painel Lateral mirado na guia Pai */
                const payloadAbrir = {
                    acao: 'AUTOMATE_ABRIR_SIDEPANEL',
                    modoInicial: 'dividir',
                    contextoId: ctxIdAlvo,
                    tabPaiId: tabPaiAlvo || 0,
                    ativarFamiliaCompleta: true,
                    origemBolinha: true,
                    forcarAbertura: true
                };
                if (typeof this.enviarComandoBackground === 'function') {
                    this.enviarComandoBackground('AUTOMATE_ABRIR_SIDEPANEL', payloadAbrir).catch(() => { });
                } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage(payloadAbrir, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
            };

            const aoMouseDown = (ev) => {
                if (ev.button !== 0) return;
                ev.stopPropagation();
                ev.preventDefault();
                arrastando = true;
                deslocou = false;
                inicioMouseX = ev.clientX;
                inicioLeft = barra.getBoundingClientRect().left;
                barra.style.setProperty('cursor', 'grabbing', 'important');
            };

            const aoMouseMove = (ev) => {
                if (!arrastando) return;
                const dx = ev.clientX - inicioMouseX;
                if (Math.abs(dx) > 6) deslocou = true;
                if (deslocou) aplicarPosicaoColadaBordaInferior(inicioLeft + dx);
            };

            const aoMouseUp = (ev) => {
                if (!arrastando) return;
                arrastando = false;
                barra.style.setProperty('cursor', 'pointer', 'important');
                if (deslocou) {
                    try {
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            chrome.storage.local.set({ jusgovAutomateBarraPosX: this.barraX }).catch(() => { });
                        }
                    } catch (_) { }
                    return;
                }
                if (ev) { ev.stopPropagation(); }
                dispararAberturaDepurador();
            };

            /* ADR-089 / UX-80: Clique esquerdo na bolinha abre Debug/Painel Lateral; botão direito abre Config do contexto (se houver)! */
            const aoContextMenuBolinha = (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                if (!temCfgContextoBolinha) return;
                barra.style.setProperty('box-shadow', '0 0 0 3px rgba(245,158,11,0.85)', 'important');
                setTimeout(() => {
                    try { barra.style.setProperty('box-shadow', emExecucaoAgora ? '0 2px 8px rgba(20,184,166,0.52)' : '0 2px 6px rgba(15,23,42,0.45)', 'important'); } catch (_) { }
                }, 260);
                if (!ehAbaFilhaAtiva && typeof this.abrirDialogoConfiguracao === 'function') {
                    this.abrirDialogoConfiguracao(ctxIdAlvo || '').catch(() => { });
                    return;
                }
                if (ehAbaFilhaAtiva && tabPaiAlvo > 0) {
                    const payCfgPai = { acao: 'AUTOMATE_ABRIR_CFG_PAI', tabPaiId: tabPaiAlvo, contextoId: ctxIdAlvo || '' };
                    if (typeof this.enviarComandoBackground === 'function') {
                        this.enviarComandoBackground('AUTOMATE_ABRIR_CFG_PAI', payCfgPai).catch(() => { });
                    } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                        chrome.runtime.sendMessage(payCfgPai, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    }
                }
            };

            const aoResize = () => aplicarPosicaoColadaBordaInferior(this.barraX);

            barra.addEventListener('mousedown', aoMouseDown);
            barra.addEventListener('contextmenu', aoContextMenuBolinha);
            doc.addEventListener('mousemove', aoMouseMove, { passive: true });
            doc.addEventListener('mouseup', aoMouseUp);
            if (typeof window !== 'undefined') {
                window.addEventListener('resize', aoResize);
            }

            this._limparOuvintesBarra = () => {
                this._reajustarPosicaoBarraAtiva = null;
                if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
                barra.removeEventListener('mousedown', aoMouseDown);
                barra.removeEventListener('contextmenu', aoContextMenuBolinha);
                doc.removeEventListener('mousemove', aoMouseMove);
                doc.removeEventListener('mouseup', aoMouseUp);
                if (typeof window !== 'undefined') {
                    window.removeEventListener('resize', aoResize);
                }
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
                    chrome.runtime.sendMessage(Object.assign({ acao }, payload), (resposta) => {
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

        // =========================================================================
        // COORDENADOR DE ABAS NO BACKGROUND SERVICE WORKER
        // =========================================================================

        /**
         * Trata mensagens IPC de coordenacao de abas do PJe no Background Service Worker:
         * - `AUTOMATE_FECHAR_ABA_ATUAL`
         * - `AUTOMATE_FOCAR_ABA`
         * @param {Object} request
         * @param {Object} sender
         * @param {Function} sendResponse
         * @returns {boolean} true se a resposta for assincrona.
         */
        tratarMensagemRuntime(request, sender, sendResponse) {
            if (!request || typeof request.acao !== 'string') return false;
            const acao = request.acao;

            /* ADR-100 / ROOT-21: Fechamento genérico de guia (por padrão URL/título ou guia remetente em `browser.closeTab()`) */
            if (acao === 'AUTOMATE_FECHAR_ABA_ATUAL') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.remove !== 'function') {
                    sendResponse({ sucesso: false, fechadas: 0 });
                    return false;
                }
                const padUrlF = String(request.padraoUrl || '').trim().toLowerCase();
                const tabRemId = Number((sender && sender.tab && sender.tab.id) || 0);
                if (!padUrlF) {
                    if (!tabRemId) { sendResponse({ sucesso: false, fechadas: 0 }); return false; }
                    chrome.tabs.remove(tabRemId, () => {
                        sendResponse({ sucesso: !chrome.runtime.lastError, fechadas: chrome.runtime.lastError ? 0 : 1 });
                    });
                    return true;
                }
                chrome.tabs.query({}, (abas) => {
                    const idsParaFechar = (abas || []).filter((aba) => {
                        if (!aba || !aba.id) return false;
                        const u = String(aba.url || '').toLowerCase();
                        const t = String(aba.title || '').toLowerCase();
                        return u.includes(padUrlF) || t.includes(padUrlF);
                    }).map((a) => a.id);
                    if (idsParaFechar.length === 0) {
                        sendResponse({ sucesso: true, fechadas: 0 });
                        return;
                    }
                    chrome.tabs.remove(idsParaFechar, () => {
                        sendResponse({ sucesso: !chrome.runtime.lastError, fechadas: chrome.runtime.lastError ? 0 : idsParaFechar.length });
                    });
                });
                return true;
            }

            if (acao === 'AUTOMATE_FOCAR_ABA') {
                const tabId = Number(request.tabId);
                if (!tabId || typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.update !== 'function') {
                    sendResponse({ sucesso: false });
                    return false;
                }
                chrome.tabs.update(tabId, { active: true }, () => {
                    sendResponse({ sucesso: !chrome.runtime.lastError });
                });
                return true;
            }

            /* ADR-051: Coordenador Cross-Frame & Cross-Tab para sync.* (signal, barrier, latch, queue CSP, waitState) — 100% orientado a eventos */
            if (acao === 'AUTOMATE_SYNC_COORD') {
                if (!this._syncState) {
                    this._syncState = {
                        sinais: new Map(),
                        ouvintesSinais: new Map(),
                        barreiras: new Map(),
                        latches: new Map(),
                        filas: new Map(),
                        estados: new Map()
                    };
                }
                const ss = this._syncState;
                const op = String(request.operacao || '').toLowerCase();
                const nm = String(request.nome || request.chave || '').trim();
                const tMs = Math.max(100, Number(request.timeoutMs) || 15000);

                if (op === 'signal') {
                    const reg = { payload: request.payload !== undefined ? request.payload : true, ts: Date.now() };
                    ss.sinais.set(nm, reg);
                    const ws = ss.ouvintesSinais.get(nm) || [];
                    if (ws.length > 0) {
                        ss.ouvintesSinais.delete(nm);
                        ws.forEach((fn) => { try { fn(reg); } catch (_) { } });
                    }
                    sendResponse({ sucesso: true, ok: true, ts: reg.ts });
                    return false;
                }
                if (op === 'waitsignal') {
                    const recMs = Math.max(0, Number(request.aceitarRecenteMs ?? 3000));
                    const rec = ss.sinais.get(nm);
                    if (rec && (Date.now() - rec.ts) <= recMs) {
                        sendResponse({ sucesso: true, ok: true, payload: rec.payload, recente: true });
                        return false;
                    }
                    let fim = false;
                    const done = (ok, payload) => { if (fim) return; fim = true; clearTimeout(tm); sendResponse({ sucesso: true, ok, payload }); };
                    if (!ss.ouvintesSinais.has(nm)) ss.ouvintesSinais.set(nm, []);
                    const cb = (reg) => done(true, reg.payload);
                    ss.ouvintesSinais.get(nm).push(cb);
                    const tm = setTimeout(() => {
                        const arr = ss.ouvintesSinais.get(nm);
                        if (arr) { const ix = arr.indexOf(cb); if (ix >= 0) arr.splice(ix, 1); }
                        done(false, '');
                    }, tMs);
                    return true;
                }
                if (op === 'barrier') {
                    const alvo = Math.max(1, Number(request.parties) || 2);
                    let bar = ss.barreiras.get(nm);
                    if (!bar) { bar = { alvo, waiters: [] }; ss.barreiras.set(nm, bar); }
                    if (bar.waiters.length + 1 >= bar.alvo) {
                        const ws = bar.waiters.slice();
                        ss.barreiras.delete(nm);
                        ws.forEach((fn) => { try { fn(true); } catch (_) { } });
                        sendResponse({ sucesso: true, liberado: true });
                        return false;
                    }
                    let fim = false;
                    const done = (lib) => { if (fim) return; fim = true; clearTimeout(tm); sendResponse({ sucesso: true, liberado: lib }); };
                    bar.waiters.push(done);
                    const tm = setTimeout(() => {
                        const ix = bar.waiters.indexOf(done); if (ix >= 0) bar.waiters.splice(ix, 1);
                        done(false);
                    }, tMs);
                    return true;
                }
                if (op === 'latch_init') {
                    ss.latches.set(nm, { count: Math.max(0, Number(request.count) || 1), waiters: [] });
                    sendResponse({ sucesso: true, ok: true });
                    return false;
                }
                if (op === 'latch_countdown') {
                    let lt = ss.latches.get(nm);
                    if (!lt) { lt = { count: 0, waiters: [] }; ss.latches.set(nm, lt); }
                    lt.count = Math.max(0, lt.count - 1);
                    if (lt.count === 0 && lt.waiters.length > 0) {
                        const ws = lt.waiters.slice(); lt.waiters = [];
                        ws.forEach((fn) => { try { fn(true); } catch (_) { } });
                    }
                    sendResponse({ sucesso: true, ok: true, restante: lt.count });
                    return false;
                }
                if (op === 'latch_await') {
                    const lt = ss.latches.get(nm);
                    if (!lt || lt.count <= 0) { sendResponse({ sucesso: true, ok: true }); return false; }
                    let fim = false;
                    const done = (ok) => { if (fim) return; fim = true; clearTimeout(tm); sendResponse({ sucesso: true, ok }); };
                    lt.waiters.push(done);
                    const tm = setTimeout(() => {
                        const ix = lt.waiters.indexOf(done); if (ix >= 0) lt.waiters.splice(ix, 1);
                        done(false);
                    }, tMs);
                    return true;
                }
                if (op === 'queue_size') {
                    const fq = ss.filas.get(nm);
                    sendResponse({ sucesso: true, ok: true, tamanho: fq ? fq.itens.length : 0 });
                    return false;
                }
                if (op === 'queue_push') {
                    let fq = ss.filas.get(nm);
                    if (!fq) { fq = { itens: [], waiters: [] }; ss.filas.set(nm, fq); }
                    if (fq.waiters.length > 0) {
                        const w = fq.waiters.shift();
                        w(request.item);
                    } else {
                        fq.itens.push(request.item);
                    }
                    sendResponse({ sucesso: true, ok: true, tamanho: fq.itens.length });
                    return false;
                }
                if (op === 'queue_pop') {
                    let fq = ss.filas.get(nm);
                    if (!fq) { fq = { itens: [], waiters: [] }; ss.filas.set(nm, fq); }
                    if (fq.itens.length > 0) {
                        sendResponse({ sucesso: true, ok: true, item: fq.itens.shift() });
                        return false;
                    }
                    let fim = false;
                    const done = (ok, item) => { if (fim) return; fim = true; clearTimeout(tm); sendResponse({ sucesso: true, ok, item }); };
                    const cb = (it) => done(true, it);
                    fq.waiters.push(cb);
                    const tm = setTimeout(() => {
                        const ix = fq.waiters.indexOf(cb); if (ix >= 0) fq.waiters.splice(ix, 1);
                        done(false, '');
                    }, tMs);
                    return true;
                }
                if (op === 'state_set') {
                    let st = ss.estados.get(nm);
                    if (!st) { st = { valor: '', waiters: [] }; ss.estados.set(nm, st); }
                    st.valor = request.valor;
                    const rest = [];
                    st.waiters.forEach((w) => {
                        const bateu = w.esperado === '' ? (String(st.valor ?? '').trim() !== '') : (String(st.valor ?? '') === String(w.esperado));
                        if (bateu) w.done(true); else rest.push(w);
                    });
                    st.waiters = rest;
                    sendResponse({ sucesso: true, ok: true });
                    return false;
                }
                if (op === 'state_wait') {
                    let st = ss.estados.get(nm);
                    if (!st) { st = { valor: '', waiters: [] }; ss.estados.set(nm, st); }
                    const esp = request.valor !== undefined ? request.valor : '';
                    const jaBate = esp === '' ? (String(st.valor ?? '').trim() !== '') : (String(st.valor ?? '') === String(esp));
                    if (jaBate) { sendResponse({ sucesso: true, ok: true, valor: st.valor }); return false; }
                    let fim = false;
                    const entry = { esperado: esp, done: (ok) => { if (fim) return; fim = true; clearTimeout(tm); sendResponse({ sucesso: true, ok, valor: st.valor }); } };
                    st.waiters.push(entry);
                    const tm = setTimeout(() => {
                        const ix = st.waiters.indexOf(entry); if (ix >= 0) st.waiters.splice(ix, 1);
                        entry.done(false);
                    }, tMs);
                    return true;
                }
                sendResponse({ sucesso: false, ok: false, erro: 'OPERACAO_SYNC_DESCONHECIDA' });
                return false;
            }

            /* ADR-042: Foco programático em guia por URL ou troca para guia anterior (substitui SendKeys OS) */
            if (acao === 'AUTOMATE_FOCAR_ABA') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, focada: false });
                    return false;
                }
                const padUrlF = String(request.padraoUrl || '').trim();
                const titF = String(request.titulo || '').trim().toLowerCase();
                const modoF = String(request.modo || 'url').toLowerCase();
                (async () => {
                    try {
                        const abas = await chrome.tabs.query({ currentWindow: true });
                        let alvo = null;
                        if (modoF === 'anterior' && Array.isArray(abas) && abas.length > 1) {
                            const idxAt = abas.findIndex((a) => a && a.active);
                            const idxAnt = idxAt > 0 ? (idxAt - 1) : (abas.length - 1);
                            alvo = abas[idxAnt];
                        } else if (padUrlF || titF) {
                            const todas = await chrome.tabs.query({});
                            alvo = (todas || []).find((a) => {
                                if (!a || !a.id) return false;
                                const uOk = !padUrlF || String(a.url || '').includes(padUrlF);
                                const tOk = !titF || String(a.title || '').toLowerCase().includes(titF);
                                return uOk && tOk;
                            }) || null;
                        } else if (sender && sender.tab && sender.tab.id) {
                            alvo = sender.tab;
                        }
                        if (alvo && alvo.id) {
                            await chrome.tabs.update(alvo.id, { active: true });
                            if (alvo.windowId && chrome.windows && typeof chrome.windows.update === 'function') {
                                try { await chrome.windows.update(alvo.windowId, { focused: true }); } catch (_) { }
                            }
                            sendResponse({ sucesso: true, focada: true, tabId: alvo.id, url: alvo.url || '' });
                            return;
                        }
                        sendResponse({ sucesso: false, focada: false });
                    } catch (eF) {
                        sendResponse({ sucesso: false, focada: false, erro: String(eF) });
                    }
                })();
                return true;
            }

            /* ADR-043 / ARQ-70: Abrir nova guia + espera opcional orientada a eventos */
            if (acao === 'AUTOMATE_ABRIR_ABA') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.create !== 'function') {
                    sendResponse({ sucesso: false, tabId: 0 });
                    return false;
                }
                const urlNovo = String(request.url || '').trim();
                const ativaNovo = Boolean(request.ativa);
                const espNovo = Number(request.aguardarCargaMs || 0);
                (async () => {
                    try {
                        const tab = await chrome.tabs.create({ url: urlNovo, active: ativaNovo });
                        const tid = tab && tab.id ? tab.id : 0;
                        if (tid && espNovo > 0 && tab.status !== 'complete' && chrome.tabs.onUpdated) {
                            await new Promise((resolve) => {
                                let fim = false;
                                const done = () => { if (fim) return; fim = true; clearTimeout(tm); chrome.tabs.onUpdated.removeListener(onUpd); resolve(); };
                                const onUpd = (idU, info) => { if (idU === tid && info && info.status === 'complete') done(); };
                                chrome.tabs.onUpdated.addListener(onUpd);
                                const tm = setTimeout(done, espNovo);
                            });
                        }
                        sendResponse({ sucesso: Boolean(tid), tabId: tid, url: urlNovo });
                    } catch (eOp) {
                        sendResponse({ sucesso: false, tabId: 0, erro: String(eOp) });
                    }
                })();
                return true;
            }

            /* ADR-043 / ARQ-70: Aguardar fechamento de guia externa por evento chrome.tabs.onRemoved (zero polling) */
            if (acao === 'AUTOMATE_AGUARDAR_FECHAR_ABA') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, fechou: false });
                    return false;
                }
                const padWC = String(request.padraoUrl || '').trim();
                const toutWC = Math.max(500, Number(request.timeoutMs || 30000));
                (async () => {
                    try {
                        const todas = await chrome.tabs.query({});
                        const alvos = new Set((todas || []).filter((a) => a && a.id && (!padWC || String(a.url || '').includes(padWC))).map((a) => a.id));
                        if (alvos.size === 0) {
                            sendResponse({ sucesso: true, fechou: true, jaEstavaFechada: true });
                            return;
                        }
                        const fechou = await new Promise((resolve) => {
                            let fim = false;
                            const done = (ok) => { if (fim) return; fim = true; clearTimeout(tm); if (chrome.tabs.onRemoved) chrome.tabs.onRemoved.removeListener(onRm); resolve(ok); };
                            const onRm = (tidRm) => { alvos.delete(tidRm); if (alvos.size === 0) done(true); };
                            if (chrome.tabs.onRemoved) chrome.tabs.onRemoved.addListener(onRm);
                            const tm = setTimeout(() => done(false), toutWC);
                        });
                        sendResponse({ sucesso: true, fechou });
                    } catch (eWc) {
                        sendResponse({ sucesso: false, fechou: false, erro: String(eWc) });
                    }
                })();
                return true;
            }

            /* ADR-088 / ARQ-119: Inspeção profunda de estado de guia/janela (`tab.state`, `tab.waitLoaded`, `tab.isBlank`, `tab.hasObject`, `tab.waitObject`, `tab.verify`, `window.state(#Win)`) */
            if (acao === 'AUTOMATE_INSPECIONAR_GUIAS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ ok: false, exists: false, opened: false, loaded: false, isBlank: false, hasDocument: false, hasObject: false, matched: false, mismatch: false, reason: 'tabs_api_indisponivel' });
                    return false;
                }
                const padraoUrl = String(request.padraoUrl || '').trim();
                const rotasArr = Array.isArray(request.rotas) ? request.rotas.map((r) => String(r || '').trim()).filter(Boolean) : [];
                const seletoresVerificar = Array.isArray(request.seletoresVerificar) ? request.seletoresVerificar : [];
                const regexExtrair = String(request.regexExtrair || '');
                const textoEsperado = String(request.textoEsperado || '').trim();
                const aguardarCargaMs = Math.max(0, Number(request.aguardarCargaMs || 0));
                const exigirNaoBranco = request.exigirNaoBranco !== false;
                const exigirObjeto = Boolean(request.exigirObjeto);
                const apenasFilhas = Boolean(request.apenasFilhas);
                const tabIdExplicito = Number(request.tabId || 0);
                const frameSeletor = String(request.frameSeletor || '').trim();
                const tabRemetente = (sender && sender.tab && sender.tab.id) || 0;

                if (!this._guiasAbertasAutomacao) this._guiasAbertasAutomacao = new Map();

                const urlCasaPadraoRota = (urlTxt) => {
                    const u = String(urlTxt || '');
                    if (!padraoUrl && rotasArr.length === 0) return true;
                    const testarUm = (pat) => {
                        if (!pat) return false;
                        const limpo = pat.replace(/^\*+|\*+$/g, '').trim();
                        if (!limpo) return true;
                        if (u.toLowerCase().includes(limpo.toLowerCase())) return true;
                        try {
                            const rx = new RegExp(pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i');
                            return rx.test(u);
                        } catch (_) { return false; }
                    };
                    if (padraoUrl && testarUm(padraoUrl)) return true;
                    for (let i = 0; i < rotasArr.length; i++) {
                        if (testarUm(rotasArr[i])) return true;
                    }
                    return false;
                };

                const fnSondarDocumentoGuia = (sels, rxStr, frameSel) => {
                    /* ADR-089 / ARQ-120: Resolve subframe específico (same-origin recursivo ou identificação dentro de allFrames) */
                    const normalizarAlvoFrame = (fs) => String(fs || '').trim();
                    const fsAlvo = normalizarAlvoFrame(frameSel);
                    const frameCasaComSeletor = (frEl, seletor) => {
                        if (!frEl || !seletor) return false;
                        try { if (typeof frEl.matches === 'function' && frEl.matches(seletor)) return true; } catch (_) { }
                        const limpo = seletor.replace(/^(?:iframe|frame)/i, '').replace(/^[#.\[]/, '').replace(/\]$/, '').trim().toLowerCase();
                        if (!limpo) return false;
                        const idF = String(frEl.id || '').toLowerCase();
                        const nmF = String(frEl.name || '').toLowerCase();
                        const srcF = String(frEl.getAttribute && frEl.getAttribute('src') || frEl.src || '').toLowerCase();
                        return idF === limpo || nmF === limpo || idF.includes(limpo) || nmF.includes(limpo) || srcF.includes(limpo);
                    };
                    const localizarSubframeRecursivo = (docBase, seletor) => {
                        if (!docBase || !seletor || typeof docBase.querySelectorAll !== 'function') return null;
                        const listaFr = docBase.querySelectorAll('iframe, frame');
                        for (let i = 0; i < listaFr.length; i++) {
                            const fr = listaFr[i];
                            if (frameCasaComSeletor(fr, seletor)) {
                                try {
                                    const cDoc = fr.contentDocument || (fr.contentWindow && fr.contentWindow.document);
                                    if (cDoc) return { doc: cDoc, frameEl: fr, frameUrl: String((fr.contentWindow && fr.contentWindow.location && fr.contentWindow.location.href) || fr.src || '') };
                                } catch (_) {
                                    return { doc: null, crossOrigin: true, frameEl: fr, frameUrl: String(fr.src || '') };
                                }
                            }
                            try {
                                const childDoc = fr.contentDocument || (fr.contentWindow && fr.contentWindow.document);
                                if (childDoc) {
                                    const hitSub = localizarSubframeRecursivo(childDoc, seletor);
                                    if (hitSub) return hitSub;
                                }
                            } catch (_) { }
                        }
                        return null;
                    };

                    let docAlvo = (typeof document !== 'undefined') ? document : null;
                    let frameMatched = !fsAlvo;
                    let frameUrl = '';
                    let frameCrossOriginHint = false;

                    if (fsAlvo && docAlvo) {
                        /* 1) Quando rodando dentro do próprio iframe (via allFrames: true), checa se este frame casa com `frameSel` */
                        const ehSubFrameAtual = (typeof window !== 'undefined' && window !== window.top);
                        let selfCasou = false;
                        if (ehSubFrameAtual) {
                            try { if (window.frameElement && frameCasaComSeletor(window.frameElement, fsAlvo)) selfCasou = true; } catch (_) { }
                            if (!selfCasou) {
                                const limpoSelf = fsAlvo.replace(/^(?:iframe|frame)/i, '').replace(/^[#.\[]/, '').replace(/\]$/, '').trim().toLowerCase();
                                const hrefSelf = String((typeof location !== 'undefined' && location.href) || '').toLowerCase();
                                const nmSelf = String((typeof window !== 'undefined' && window.name) || '').toLowerCase();
                                if (limpoSelf && (hrefSelf.includes(limpoSelf) || nmSelf === limpoSelf || nmSelf.includes(limpoSelf))) selfCasou = true;
                            }
                        }
                        if (selfCasou) {
                            frameMatched = true;
                            frameUrl = String((typeof location !== 'undefined' && location.href) || '');
                        } else {
                            /* 2) Procura iframe descendente same-origin a partir deste documento */
                            const subHit = localizarSubframeRecursivo(docAlvo, fsAlvo);
                            if (subHit && subHit.doc) {
                                docAlvo = subHit.doc;
                                frameMatched = true;
                                frameUrl = subHit.frameUrl || '';
                            } else if (subHit && subHit.crossOrigin) {
                                frameMatched = false;
                                frameCrossOriginHint = true;
                                frameUrl = subHit.frameUrl || '';
                            } else {
                                frameMatched = false;
                            }
                        }
                    }

                    const href = frameUrl || String((docAlvo && docAlvo.URL) || (typeof location !== 'undefined' && location.href) || '');
                    const readyState = String((docAlvo && docAlvo.readyState) || 'unknown');
                    const title = String((docAlvo && docAlvo.title) || '');
                    const body = (docAlvo && docAlvo.body) || null;
                    const bodyText = body ? String(body.innerText || body.textContent || '').replace(/\s+/g, ' ').trim() : '';
                    const bodyHtmlLen = body ? String(body.innerHTML || '').trim().length : 0;
                    const elemVisiveis = body ? body.querySelectorAll('a, button, input, select, textarea, table, iframe, frame, form, h1, h2, h3, span, div').length : 0;
                    const ehPaginaErro = /^(?:chrome-error:\/\/|about:neterror)/i.test(href)
                        || /(?:HTTP Status [45]\d\d|502 Bad Gateway|503 Service|504 Gateway|Erro Inesperado|Não é possível acessar esse site|This site can.?t be reached|ERR_CONNECTION)/i.test(title + ' ' + bodyText.slice(0, 400));
                    const ehAboutBlank = !href || href === 'about:blank' || href.startsWith('about:blank');
                    let isBlank = false;
                    let blankReason = '';
                    if (ehAboutBlank) { isBlank = true; blankReason = 'about_blank'; }
                    else if (ehPaginaErro) { isBlank = true; blankReason = 'error_page'; }
                    else if (!body || bodyHtmlLen === 0) { isBlank = true; blankReason = 'empty_body'; }
                    else if (bodyText.length === 0 && elemVisiveis < 3) { isBlank = true; blankReason = 'no_visible_content'; }

                    let hasObject = false;
                    let extractedText = '';
                    let rxObj = null;
                    if (rxStr) { try { rxObj = new RegExp(rxStr, 'i'); } catch (_) { rxObj = null; } }
                    const testarTxt = (t) => {
                        const l = String(t || '').replace(/\s+/g, ' ').trim();
                        if (!l) return '';
                        if (!rxObj) return l;
                        const m = l.match(rxObj);
                        return m ? String(m[1] !== undefined ? m[1] : (m[0] || '')).trim() : '';
                    };
                    if (frameMatched && Array.isArray(sels) && sels.length > 0 && docAlvo) {
                        const raizes = [docAlvo];
                        try {
                            const allN = docAlvo.querySelectorAll('*');
                            for (let i = 0; i < allN.length; i++) {
                                if (allN[i] && allN[i].shadowRoot) raizes.push(allN[i].shadowRoot);
                            }
                        } catch (_) { }
                        for (let k = 0; k < sels.length; k++) {
                            const item = sels[k];
                            if (!item || !item.expressao) continue;
                            for (let r = 0; r < raizes.length; r++) {
                                try {
                                    const raiz = raizes[r];
                                    const els = [];
                                    if (String(item.tipo || 'css').toLowerCase() === 'xpath') {
                                        const ctxXp = raiz.nodeType === 11 ? (raiz.children[0] || docAlvo) : raiz;
                                        const snap = docAlvo.evaluate(item.expressao, ctxXp, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                        for (let j = 0; j < snap.snapshotLength; j++) els.push(snap.snapshotItem(j));
                                    } else {
                                        const nl = raiz.querySelectorAll(item.expressao);
                                        for (let j = 0; j < nl.length; j++) els.push(nl[j]);
                                    }
                                    if (els.length > 0) hasObject = true;
                                    for (let j = 0; j < els.length; j++) {
                                        const hit = testarTxt(els[j].innerText || els[j].textContent || els[j].value || '');
                                        if (hit) { extractedText = hit; break; }
                                    }
                                    if (extractedText) break;
                                } catch (_) { }
                            }
                            if (extractedText) break;
                        }
                    }
                    return {
                        href, readyState, title, isBlank, blankReason,
                        frameMatched, frameUrl, frameCrossOriginHint,
                        hasDocument: Boolean(frameMatched && body && !isBlank),
                        hasObject, extractedText,
                        textLength: bodyText.length, bodyHtmlLength: bodyHtmlLen
                    };
                };

                const sondarUmaVez = async () => {
                    const todas = await chrome.tabs.query({});
                    const cands = (todas || []).filter((aba) => {
                        if (!aba || !aba.id) return false;
                        if (tabIdExplicito > 0) return aba.id === tabIdExplicito;
                        if (apenasFilhas && tabRemetente > 0) {
                            const regA = this._guiasAbertasAutomacao.get(aba.id);
                            const ehFilha = (aba.openerTabId === tabRemetente) || Boolean(regA && regA.tabMaeId === tabRemetente);
                            if (!ehFilha) return false;
                        }
                        const u = String(aba.url || aba.pendingUrl || '');
                        return urlCasaPadraoRota(u);
                    }).sort((a, b) => {
                        const aF = (tabRemetente > 0 && a.openerTabId === tabRemetente) ? 1 : 0;
                        const bF = (tabRemetente > 0 && b.openerTabId === tabRemetente) ? 1 : 0;
                        if (bF !== aF) return bF - aF;
                        return (b.id || 0) - (a.id || 0);
                    });

                    if (cands.length === 0) {
                        return {
                            ok: false, exists: false, opened: false, tabId: 0, url: '', title: '',
                            status: 'absent', loaded: false, readyState: 'absent', isBlank: false, blankReason: '',
                            hasDocument: false, hasObject: false, textLength: 0, bodyHtmlLength: 0,
                            extractedText: '', expectedText: textoEsperado, matched: false, mismatch: false,
                            reason: 'not_open', totalAbas: 0, abas: []
                        };
                    }

                    const avaliadas = [];
                    for (let i = 0; i < cands.length; i++) {
                        const aba = cands[i];
                        const uAba = String(aba.url || aba.pendingUrl || '');
                        const statusAba = String(aba.status || 'loading');
                        let sonda = null;
                        if (statusAba === 'complete' && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                            try {
                                const rTop = await chrome.scripting.executeScript({
                                    target: { tabId: aba.id },
                                    args: [seletoresVerificar, regexExtrair, frameSeletor],
                                    func: fnSondarDocumentoGuia
                                });
                                if (Array.isArray(rTop) && rTop[0] && rTop[0].result) sonda = rTop[0].result;
                                if (sonda && ((frameSeletor && !sonda.frameMatched) || (seletoresVerificar.length > 0 && (!sonda.hasObject || !sonda.extractedText)))) {
                                    const rAll = await chrome.scripting.executeScript({
                                        target: { tabId: aba.id, allFrames: true },
                                        args: [seletoresVerificar, regexExtrair],
                                        func: fnSondarDocumentoGuia
                                    });
                                    if (Array.isArray(rAll)) {
                                        const hitObj = frameSeletor
                                            ? (rAll.find((x) => x && x.result && x.result.frameMatched && (x.result.extractedText || x.result.hasObject)) || rAll.find((x) => x && x.result && x.result.frameMatched))
                                            : rAll.find((x) => x && x.result && (x.result.extractedText || x.result.hasObject));
                                        if (hitObj && hitObj.result) {
                                            if (frameSeletor) sonda = hitObj.result;
                                            else {
                                                if (hitObj.result.hasObject) sonda.hasObject = true;
                                                if (hitObj.result.extractedText) sonda.extractedText = hitObj.result.extractedText;
                                                if (!hitObj.result.isBlank) { sonda.isBlank = false; sonda.hasDocument = true; sonda.blankReason = ''; }
                                            }
                                        }
                                    }
                                }
                            } catch (_) {
                                if (/^(?:chrome-error:\/\/|about:blank)/i.test(uAba)) {
                                    sonda = { readyState: 'complete', isBlank: true, blankReason: uAba.startsWith('about:blank') ? 'about_blank' : 'error_page', hasDocument: false, hasObject: false, extractedText: '', textLength: 0, bodyHtmlLength: 0 };
                                }
                            }
                        }

                        const readyState = (sonda && sonda.readyState) || (statusAba === 'complete' ? 'complete' : 'loading');
                        const loaded = Boolean(statusAba === 'complete' && readyState === 'complete');
                        const isBlank = Boolean(
                            (!uAba || uAba === 'about:blank' || uAba.startsWith('chrome-error://'))
                            || (sonda && sonda.isBlank)
                        );
                        const blankReason = (sonda && sonda.blankReason) || (uAba.startsWith('about:blank') ? 'about_blank' : (uAba.startsWith('chrome-error://') ? 'error_page' : ''));
                        const hasDocument = Boolean(loaded && !isBlank && (!sonda || sonda.hasDocument));
                        const hasObject = Boolean(sonda && sonda.hasObject);
                        const extractedText = String((sonda && sonda.extractedText) || '').trim();
                        const matched = Boolean(textoEsperado ? (extractedText && extractedText.toLowerCase() === textoEsperado.toLowerCase()) : (loaded && !isBlank && (seletoresVerificar.length === 0 || hasObject)));
                        const mismatch = Boolean(textoEsperado && extractedText && extractedText.toLowerCase() !== textoEsperado.toLowerCase());

                        const frameMatched = frameSeletor ? Boolean(sonda && sonda.frameMatched) : true;
                        const frameUrlRes = String((sonda && sonda.frameUrl) || '');
                        let reason = 'ok';
                        if (!loaded) reason = 'loading';
                        else if (frameSeletor && !frameMatched) reason = 'frame_not_found';
                        else if (isBlank) reason = 'blank_page';
                        else if ((seletoresVerificar.length > 0 || exigirObjeto) && !hasObject && !extractedText) reason = 'object_missing';
                        else if (mismatch) reason = 'process_mismatch';
                        else if (textoEsperado && !matched) reason = 'text_not_matched';

                        const okItem = Boolean(
                            loaded
                            && frameMatched
                            && (!exigirNaoBranco || !isBlank)
                            && (!exigirObjeto || hasObject || Boolean(extractedText))
                            && (!textoEsperado || matched)
                        );

                        avaliadas.push({
                            ok: okItem, exists: true, opened: true, tabId: aba.id, url: uAba,
                            title: String((sonda && sonda.title) || aba.title || ''),
                            status: statusAba, loaded, readyState, isBlank, blankReason,
                            hasDocument, hasObject,
                            textLength: Number((sonda && sonda.textLength) || 0),
                            bodyHtmlLength: Number((sonda && sonda.bodyHtmlLength) || 0),
                            frameSeletor, frameMatched, frameUrl: frameUrlRes, extractedText, expectedText: textoEsperado, matched, mismatch, reason
                        });
                    }

                    const melhor = avaliadas.find((x) => x.ok)
                        || avaliadas.find((x) => x.loaded && !x.isBlank && x.hasObject)
                        || avaliadas.find((x) => x.loaded && !x.isBlank)
                        || avaliadas[0];
                    return Object.assign({}, melhor, { totalAbas: avaliadas.length, abas: avaliadas });
                };

                (async () => {
                    try {
                        const prazoFim = Date.now() + aguardarCargaMs;
                        let ult = await sondarUmaVez();
                        while (Date.now() < prazoFim && !ult.ok) {
                            await new Promise((r) => setTimeout(r, 220));
                            ult = await sondarUmaVez();
                        }
                        sendResponse(ult);
                    } catch (eInsp) {
                        sendResponse({ ok: false, exists: false, opened: false, loaded: false, isBlank: false, hasDocument: false, hasObject: false, matched: false, mismatch: false, reason: 'erro_interno', erro: String(eInsp) });
                    }
                })();
                return true;
            }

            /* ADR-088 / ARQ-119: Fechamento seguro de guias (`tab.close` / `window.close(#Win)`) com filtro `onlyChildren` */
            if (acao === 'AUTOMATE_FECHAR_GUIAS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ ok: false, fechadas: 0 });
                    return false;
                }
                const padraoUrl = String(request.padraoUrl || '').trim();
                const rotasArr = Array.isArray(request.rotas) ? request.rotas.map((r) => String(r || '').trim()).filter(Boolean) : [];
                const tabIdAlvo = Number(request.tabId || 0);
                const apenasFilhas = request.apenasFilhas !== false;
                const tabRemetente = (sender && sender.tab && sender.tab.id) || 0;
                if (!this._guiasAbertasAutomacao) this._guiasAbertasAutomacao = new Map();

                (async () => {
                    try {
                        const todas = await chrome.tabs.query({});
                        const paraFechar = (todas || []).filter((aba) => {
                            if (!aba || !aba.id) return false;
                            if (aba.id === tabRemetente) return false;
                            if (tabIdAlvo > 0) return aba.id === tabIdAlvo;
                            if (apenasFilhas && tabRemetente > 0) {
                                const regA = this._guiasAbertasAutomacao.get(aba.id);
                                const ehFilha = (aba.openerTabId === tabRemetente) || Boolean(regA && regA.tabMaeId === tabRemetente);
                                if (!ehFilha) return false;
                            }
                            const u = String(aba.url || aba.pendingUrl || '');
                            if (!padraoUrl && rotasArr.length === 0) return false;
                            const listaP = padraoUrl ? [padraoUrl].concat(rotasArr) : rotasArr;
                            return listaP.some((pat) => {
                                const limpo = pat.replace(/^\*+|\*+$/g, '').trim();
                                return limpo ? u.toLowerCase().includes(limpo.toLowerCase()) : false;
                            });
                        });
                        let fechadas = 0;
                        for (let i = 0; i < paraFechar.length; i++) {
                            try {
                                await chrome.tabs.remove(paraFechar[i].id);
                                this._guiasAbertasAutomacao.delete(paraFechar[i].id);
                                fechadas++;
                            } catch (_) { }
                        }
                        sendResponse({ ok: true, fechadas });
                    } catch (eFc) {
                        sendResponse({ ok: false, fechadas: 0, erro: String(eFc) });
                    }
                })();
                return true;
            }

            if (acao === 'AUTOMATE_EXECUTAR_EM_ABAS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, correspondencias: 0, acoesExecutadas: 0, fechadas: 0, abas: [] });
                    return false;
                }
                const padraoUrl = String(request.padraoUrl || '').trim();
                const seletoresVerificar = Array.isArray(request.seletoresVerificar) ? request.seletoresVerificar : [];
                const regexExtrair = String(request.regexExtrair || '');
                const textoEsperado = String(request.textoEsperado || '').trim();
                const modoMatch = String(request.modoMatch || 'igual').toLowerCase();
                const acaoNaAba = String(request.acaoNaAba || 'verificar').toLowerCase();
                const seletoresAcao = Array.isArray(request.seletoresAcao) ? request.seletoresAcao : [];
                const executarAcao = request.executarAcao !== false;
                const delayAposAcaoMs = Number(request.delayAposAcaoMs) || 0;
                const aguardarCargaMs = request.aguardarCargaMs !== undefined ? Number(request.aguardarCargaMs) : 0;
                const textoPreencher = String(request.textoPreencher || '');

                if (!this._guiasAbertasAutomacao) this._guiasAbertasAutomacao = new Map();
                if (!this._snapshotAbasPorPadrao) this._snapshotAbasPorPadrao = new Map();
                if (!this._listenerLimparGuiasAbertas && chrome.tabs && chrome.tabs.onRemoved) {
                    this._listenerLimparGuiasAbertas = true;
                    chrome.tabs.onRemoved.addListener((tidRm) => {
                        if (this._guiasAbertasAutomacao) this._guiasAbertasAutomacao.delete(tidRm);
                    });
                }

                (async () => {
                    try {
                        const snapAnt = this._snapshotAbasPorPadrao.get(padraoUrl) || null;
                        const tabRemetenteExec = (sender && sender.tab && sender.tab.id) || 0;
                        const apenasFilhas = Boolean(request.apenasFilhas);
                        const inspecionarCandidatasUmaVez = async () => {
                            const todasAbas = await chrome.tabs.query({});
                            const cands = (todasAbas || []).filter((aba) => {
                                if (!aba || !aba.id) return false;
                                if (apenasFilhas && tabRemetenteExec > 0) {
                                    const regA = this._guiasAbertasAutomacao.get(aba.id);
                                    const ehFilha = (aba.openerTabId === tabRemetenteExec) || Boolean(regA && regA.tabMaeId === tabRemetenteExec);
                                    if (!ehFilha) return false;
                                }
                                const url = String(aba.url || aba.pendingUrl || '');
                                if (!padraoUrl) return true;
                                return url.includes(padraoUrl);
                            }).sort((a, b) => {
                                /* ADR-061: Prioriza guias filhas genuínas da guia-mãe e abas mais recentes antes de abas antigas/manuais */
                                const aFilha = (tabRemetenteExec > 0 && a.openerTabId === tabRemetenteExec) ? 1 : 0;
                                const bFilha = (tabRemetenteExec > 0 && b.openerTabId === tabRemetenteExec) ? 1 : 0;
                                if (bFilha !== aFilha) return bFilha - aFilha;
                                return (b.id || 0) - (a.id || 0);
                            });

                            if (cands.length === 0) {
                                return { encontradas: [], cands: [], temNovaCarregando: false };
                            }

                            const temNovaCarregando = cands.some((a) => {
                                const ehNova = snapAnt && snapAnt.ids && !snapAnt.ids.has(a.id);
                                return a.status === 'loading' && (ehNova || !this._guiasAbertasAutomacao.has(a.id));
                            });

                            const encontradas = [];
                            for (let i = 0; i < cands.length; i++) {
                                const aba = cands[i];
                                const regMarcada = this._guiasAbertasAutomacao.get(aba.id);
                                if (modoMatch === 'diferente') {
                                    if (aba.status !== 'complete') continue;
                                    if (regMarcada && textoEsperado && regMarcada.esperado === textoEsperado) continue;
                                }
                                let textoExtraido = '';
                                let corresponde = false;

                                if (aba.status === 'complete' && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                                    /* ADR-042: Varre TODOS os elementos casados (querySelectorAll / XPath snapshot) contra regexExtrair + Shadow DOM */
                                    const fnLerNaGuia = (sels, rxStr) => {
                                        let rxObj = null;
                                        if (rxStr) {
                                            try { rxObj = new RegExp(rxStr, 'i'); } catch (_) { rxObj = null; }
                                        }
                                        const testarTexto = (txt) => {
                                            const limpo = String(txt || '').replace(/\s+/g, ' ').trim();
                                            if (!limpo) return '';
                                            if (!rxObj) return limpo;
                                            const m = limpo.match(rxObj);
                                            return m ? String(m[1] !== undefined ? m[1] : (m[0] || '')).trim() : '';
                                        };
                                        const coletarRaizes = (base) => {
                                            const out = [base];
                                            try {
                                                const nos = base.querySelectorAll('*');
                                                for (let n = 0; n < nos.length; n++) {
                                                    if (nos[n] && nos[n].shadowRoot) out.push(nos[n].shadowRoot);
                                                }
                                            } catch (_) { }
                                            return out;
                                        };
                                        const raizes = coletarRaizes(document);
                                        for (let k = 0; k < sels.length; k++) {
                                            const item = sels[k];
                                            if (!item || !item.expressao) continue;
                                            for (let r = 0; r < raizes.length; r++) {
                                                try {
                                                    const raiz = raizes[r];
                                                    const els = [];
                                                    if (String(item.tipo || 'css').toLowerCase() === 'xpath') {
                                                        const ctxXp = raiz.nodeType === 11 ? (raiz.children[0] || document) : raiz;
                                                        const snap = document.evaluate(item.expressao, ctxXp, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                                        for (let j = 0; j < snap.snapshotLength; j++) els.push(snap.snapshotItem(j));
                                                    } else {
                                                        const nl = raiz.querySelectorAll(item.expressao);
                                                        for (let j = 0; j < nl.length; j++) els.push(nl[j]);
                                                    }
                                                    for (let j = 0; j < els.length; j++) {
                                                        const el = els[j];
                                                        if (!el) continue;
                                                        const t = el.innerText || el.textContent || el.value || '';
                                                        const hit = testarTexto(t);
                                                        if (hit) return hit;
                                                    }
                                                } catch (_) { }
                                            }
                                        }
                                        if (sels.length === 0 && window === window.top) {
                                            return testarTexto(document.title || '');
                                        }
                                        return '';
                                    };
                                    try {
                                        /* P1: Leitura na raiz + Shadow DOM da guia externa */
                                        const resLeitura = await chrome.scripting.executeScript({
                                            target: { tabId: aba.id },
                                            args: [seletoresVerificar, regexExtrair],
                                            func: fnLerNaGuia
                                        });
                                        if (Array.isArray(resLeitura) && resLeitura[0] && typeof resLeitura[0].result === 'string') {
                                            textoExtraido = resLeitura[0].result;
                                        }
                                        /* P2 Failback ARQ-35: se vazio, tenta allFrames: true (subframes cross-origin da guia externa) */
                                        if (!textoExtraido && seletoresVerificar.length > 0) {
                                            const resFrames = await chrome.scripting.executeScript({
                                                target: { tabId: aba.id, allFrames: true },
                                                args: [seletoresVerificar, regexExtrair],
                                                func: fnLerNaGuia
                                            });
                                            if (Array.isArray(resFrames)) {
                                                const hit = resFrames.find((x) => x && typeof x.result === 'string' && x.result.trim());
                                                if (hit) textoExtraido = hit.result.trim();
                                            }
                                        }
                                    } catch (_) { }
                                }

                                if (!textoExtraido && (seletoresVerificar.length === 0 || request.fallbackTitulo === true)) {
                                    const tit = String(aba.title || '');
                                    if (regexExtrair) {
                                        try {
                                            const m = tit.match(new RegExp(regexExtrair));
                                            textoExtraido = m ? String(m[1] || m[0] || '').trim() : '';
                                        } catch (_) { textoExtraido = ''; }
                                    } else {
                                        textoExtraido = tit;
                                    }
                                }

                                if (!textoEsperado) {
                                    /* ADR-042: Em modo 'ler', só considera correspondência pronta quando extraiu texto real */
                                    corresponde = (acaoNaAba === 'ler')
                                        ? Boolean(textoExtraido)
                                        : true;
                                } else if (modoMatch === 'diferente') {
                                    corresponde = Boolean(textoExtraido && textoExtraido !== textoEsperado);
                                } else if (modoMatch === 'contem') {
                                    corresponde = Boolean(textoExtraido && textoExtraido.toLowerCase().includes(textoEsperado.toLowerCase()));
                                } else {
                                    corresponde = Boolean(textoExtraido && (textoExtraido === textoEsperado || textoExtraido.includes(textoEsperado)));
                                }

                                if (corresponde) {
                                    encontradas.push({ aba, info: { id: aba.id, url: aba.url, title: aba.title, textoExtraido } });
                                }
                            }
                            return { encontradas, cands, temNovaCarregando };
                        };

                        let resInsp = await inspecionarCandidatasUmaVez();
                        if (resInsp.cands.length === 0 && ((acaoNaAba !== 'verificar' && acaoNaAba !== 'ler') || aguardarCargaMs <= 0)) {
                            if (acaoNaAba === 'verificar') {
                                this._snapshotAbasPorPadrao.set(padraoUrl, { ts: Date.now(), ids: new Set() });
                            }
                            sendResponse({ sucesso: true, semAbasAbertas: true, correspondencias: 0, acoesExecutadas: 0, fechadas: 0, abas: [] });
                            return;
                        }

                        let paresCorrespondentes = resInsp.encontradas;
                        const precisaAguardarNova = Boolean(acaoNaAba === 'ler' && resInsp.temNovaCarregando && aguardarCargaMs > 0);
                        const tempoEsperaEfetivo = ((acaoNaAba === 'verificar' || acaoNaAba === 'ler') && (paresCorrespondentes.length === 0 || precisaAguardarNova))
                            ? (aguardarCargaMs > 0 ? aguardarCargaMs : (resInsp.temNovaCarregando ? 6000 : 0))
                            : 0;

                        if (tempoEsperaEfetivo > 0) {
                            const limite = Date.now() + tempoEsperaEfetivo;
                            while (Date.now() < limite && (paresCorrespondentes.length === 0 || (acaoNaAba === 'ler' && resInsp.temNovaCarregando))) {
                                await new Promise((r) => setTimeout(r, 350));
                                resInsp = await inspecionarCandidatasUmaVez();
                                paresCorrespondentes = resInsp.encontradas;
                            }
                        }

                        if (acaoNaAba === 'verificar') {
                            if (paresCorrespondentes.length > 0 && textoEsperado) {
                                paresCorrespondentes.forEach(({ aba, info }) => {
                                    this._guiasAbertasAutomacao.set(aba.id, {
                                        padraoUrl,
                                        tabMaeId: tabRemetenteExec,
                                        textoExtraido: info.textoExtraido || '',
                                        esperado: textoEsperado,
                                        confirmadaEmTs: Date.now()
                                    });
                                });
                            }
                            this._snapshotAbasPorPadrao.set(padraoUrl, {
                                ts: Date.now(),
                                ids: new Set((resInsp.cands || []).map((a) => a.id))
                            });
                        }

                        let acoesExecutadas = 0;
                        let fechadas = 0;
                        const abasCorrespondentes = [];

                        for (let i = 0; i < paresCorrespondentes.length; i++) {
                            const { aba, info } = paresCorrespondentes[i];
                            abasCorrespondentes.push(info);

                            if (acaoNaAba === 'clicar' || acaoNaAba === 'clicar_e_fechar') {
                                let clicou = false;
                                if (executarAcao && seletoresAcao.length > 0 && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                                    try {
                                        /* ADR-090 / BUG-168: Executa clique em world:'MAIN' para respeitar a CSP da página em links href="javascript:..." (PJe/RichFaces) sem disparar erro de CSP da extensão */
                                        const resClique = await chrome.scripting.executeScript({
                                            target: { tabId: aba.id },
                                            world: 'MAIN',
                                            args: [seletoresAcao],
                                            func: (sels) => {
                                                for (let k = 0; k < sels.length; k++) {
                                                    const item = sels[k];
                                                    if (!item || !item.expressao) continue;
                                                    try {
                                                        let el = null;
                                                        if (String(item.tipo || 'css').toLowerCase() === 'xpath') {
                                                            el = document.evaluate(item.expressao, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
                                                        } else {
                                                            el = document.querySelector(item.expressao);
                                                        }
                                                        if (el && el.offsetParent !== null && !el.disabled) {
                                                            el.click();
                                                            return true;
                                                        }
                                                    } catch (_) { }
                                                }
                                                return false;
                                            }
                                        });
                                        if (Array.isArray(resClique) && resClique[0] && resClique[0].result === true) {
                                            clicou = true;
                                            acoesExecutadas++;
                                        }
                                    } catch (_) { }
                                }
                                if (clicou) {
                                    const esperaPosClique = delayAposAcaoMs > 0 ? delayAposAcaoMs : 250;
                                    await new Promise((r) => setTimeout(r, esperaPosClique));
                                }
                            }

                            if (acaoNaAba === 'preencher') {
                                if (executarAcao && seletoresAcao.length > 0 && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                                    try {
                                        const resPre = await chrome.scripting.executeScript({
                                            target: { tabId: aba.id },
                                            args: [seletoresAcao, textoPreencher],
                                            func: (sels, valTxt) => {
                                                for (let k = 0; k < sels.length; k++) {
                                                    const item = sels[k];
                                                    if (!item || !item.expressao) continue;
                                                    try {
                                                        let el = null;
                                                        if (String(item.tipo || 'css').toLowerCase() === 'xpath') {
                                                            el = document.evaluate(item.expressao, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
                                                        } else {
                                                            el = document.querySelector(item.expressao);
                                                        }
                                                        if (el && !el.disabled) {
                                                            el.value = valTxt;
                                                            el.dispatchEvent(new Event('input', { bubbles: true }));
                                                            el.dispatchEvent(new Event('change', { bubbles: true }));
                                                            return true;
                                                        }
                                                    } catch (_) { }
                                                }
                                                return false;
                                            }
                                        });
                                        if (Array.isArray(resPre) && resPre[0] && resPre[0].result === true) {
                                            acoesExecutadas++;
                                        }
                                    } catch (_) { }
                                }
                            }

                            if (acaoNaAba === 'fechar' || acaoNaAba === 'clicar_e_fechar') {
                                try {
                                    await chrome.tabs.remove(aba.id);
                                    fechadas++;
                                } catch (_) { }
                            }
                        }

                        let itensExtraidos = [];
                        if (acaoNaAba === 'ler_todos' && paresCorrespondentes.length > 0 && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                            const fnLerTodos = (sels, rxStr) => {
                                let rxObj = null;
                                if (rxStr) { try { rxObj = new RegExp(rxStr, 'i'); } catch (_) { rxObj = null; } }
                                const saida = [];
                                const vistos = new Set();
                                for (let k = 0; k < sels.length; k++) {
                                    const it = sels[k];
                                    if (!it || !it.expressao) continue;
                                    try {
                                        const els = [];
                                        if (String(it.tipo || 'css').toLowerCase() === 'xpath') {
                                            const sn = document.evaluate(it.expressao, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                            for (let j = 0; j < sn.snapshotLength; j++) els.push(sn.snapshotItem(j));
                                        } else {
                                            const nl = document.querySelectorAll(it.expressao);
                                            for (let j = 0; j < nl.length; j++) els.push(nl[j]);
                                        }
                                        for (let j = 0; j < els.length; j++) {
                                            const t = String((els[j] && (els[j].innerText || els[j].textContent || els[j].value)) || '').replace(/\s+/g, ' ').trim();
                                            if (!t) continue;
                                            let hit = t;
                                            if (rxObj) {
                                                const m = t.match(rxObj);
                                                if (!m) continue;
                                                hit = String(m[1] !== undefined ? m[1] : (m[0] || '')).trim();
                                            }
                                            if (hit && !vistos.has(hit)) { vistos.add(hit); saida.push(hit); }
                                        }
                                    } catch (_) { }
                                    if (saida.length > 0) break;
                                }
                                return saida;
                            };
                            try {
                                const rAll = await chrome.scripting.executeScript({
                                    target: { tabId: paresCorrespondentes[0].aba.id, allFrames: true },
                                    args: [seletoresVerificar, regexExtrair],
                                    func: fnLerTodos
                                });
                                if (Array.isArray(rAll)) {
                                    rAll.forEach((f) => { if (f && Array.isArray(f.result)) itensExtraidos.push(...f.result); });
                                }
                            } catch (_) { }
                        }
                        const primeiroTexto = (abasCorrespondentes[0] && abasCorrespondentes[0].textoExtraido) || '';
                        sendResponse({
                            sucesso: true,
                            textoExtraido: primeiroTexto,
                            itensExtraidos,
                            correspondencias: abasCorrespondentes.length,
                            acoesExecutadas,
                            fechadas,
                            abas: abasCorrespondentes
                        });
                    } catch (err) {
                        sendResponse({ sucesso: false, erro: String(err), correspondencias: 0, acoesExecutadas: 0, fechadas: 0, abas: [] });
                    }
                })();
                return true;
            }

            // Coordenador Transacional Multi-Processo + Fiscalizador Global de Tarefas (FEAT-122)
            this._garantirInicializacaoMonitoresGlobais();
            if (!this._tarefasGlobaisAtivas) this._tarefasGlobaisAtivas = new Map();
            const tabRemetenteLock = (sender && sender.tab && sender.tab.id) ? Number(sender.tab.id) : 0;

            if (acao === 'AUTOMATE_TAREFA_GLOBAL_REGISTRAR' || acao === 'AUTOMATE_TAREFA_GLOBAL_ATUALIZAR') {
                const ctxId = String(request.contextoId || 'padrao').trim();
                const tabOrig = Number(request.tabOrigemId || tabRemetenteLock || 0);
                const urlOrigStr = String(request.urlOrigem || (sender && sender.tab && sender.tab.url) || '');
                const openerSenderId = Number((sender && sender.tab && sender.tab.openerTabId) || 0);

                /* Impede que guias filhas (por papel, subtela passiva ou openerTabId de uma mae ativa) se registrem como 'Outras Guias Mae' */
                const ehFilhaPorPayload = Boolean(
                    request.papelGuia === 'filha' ||
                    request.ehAbaFilha === true ||
                    request.ehSubtelaFilhaPassiva === true
                );
                const ehFilhaDeMaeAtiva = Boolean(openerSenderId > 0 && Array.from(this._tarefasGlobaisAtivas.values()).some((tEx) =>
                    tEx && tEx.contextoId === ctxId && Number(tEx.tabOrigemId) === openerSenderId && Number(tEx.tabOrigemId) !== tabOrig
                ));
                if (ehFilhaPorPayload || ehFilhaDeMaeAtiva) {
                    sendResponse({ sucesso: true, ignoradoFilha: true, totalGlobais: this._tarefasGlobaisAtivas.size });
                    return false;
                }

                const chaveTarefa = `${ctxId}::${tabOrig}`;
                let numeroInst = 1;
                if (!this._tarefasGlobaisAtivas.has(chaveTarefa)) {
                    const usados = new Set(Array.from(this._tarefasGlobaisAtivas.values()).filter((x) => x && x.contextoId === ctxId).map((x) => Number(x.numeroInstancia || 1)));
                    while (usados.has(numeroInst)) numeroInst++;
                }
                const atual = this._tarefasGlobaisAtivas.get(chaveTarefa) || {
                    tarefaId: chaveTarefa,
                    contextoId: ctxId,
                    tabOrigemId: tabOrig,
                    numeroInstancia: numeroInst,
                    urlOrigem: urlOrigStr,
                    escopoExecucao: request.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser',
                    modoPartida: request.modoPartida === 'auto_url' ? 'auto_url' : 'manual_guia',
                    modo: String(request.modo || 'Silente'),
                    estado: 'executando',
                    inicioTs: Date.now(),
                    ciclos: 0,
                    ultimoAlvo: '',
                    ultimoSubstatus: ''
                };
                if (request.modo) atual.modo = String(request.modo);
                if (request.estado) atual.estado = String(request.estado);
                if (typeof request.pausado === 'boolean') atual.estado = request.pausado ? 'pausada' : 'executando';
                if (Number.isFinite(Number(request.ciclos))) atual.ciclos = Number(request.ciclos);
                if (request.ultimoAlvo !== undefined) atual.ultimoAlvo = String(request.ultimoAlvo);
                if (request.ultimoSubstatus !== undefined) atual.ultimoSubstatus = String(request.ultimoSubstatus);
                atual.ultimoHeartbeatTs = Date.now();
                this._tarefasGlobaisAtivas.set(chaveTarefa, atual);
                this._persistirTarefasGlobaisSessao();
                sendResponse({ sucesso: true, tarefa: atual, totalGlobais: this._tarefasGlobaisAtivas.size });
                return false;
            }

            if (acao === 'AUTOMATE_TAREFA_GLOBAL_PARAR') {
                const ctxId = String(request.contextoId || '').trim();
                const tabOrig = Number(request.tabOrigemId || tabRemetenteLock || 0);
                let removidas = 0;
                Array.from(this._tarefasGlobaisAtivas.keys()).forEach((k) => {
                    const t = this._tarefasGlobaisAtivas.get(k);
                    if (!t) return;
                    const casaCtx = !ctxId || t.contextoId === ctxId;
                    const casaTab = !tabOrig || t.tabOrigemId === tabOrig || request.todasGuias === true;
                    if (casaCtx && casaTab) {
                        this._tarefasGlobaisAtivas.delete(k);
                        removidas++;
                    }
                });
                this._persistirTarefasGlobaisSessao();
                sendResponse({ sucesso: true, removidas, totalGlobais: this._tarefasGlobaisAtivas.size });
                return false;
            }

            if (acao === 'AUTOMATE_TAREFA_GLOBAL_LISTAR') {
                (async () => {
                    if (this._tarefasGlobaisAtivas.size === 0 && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
                        const stSes = await chrome.storage.session.get(['jusgovAutomateTarefasGlobais']).catch(() => ({}));
                        if (stSes && Array.isArray(stSes.jusgovAutomateTarefasGlobais)) {
                            stSes.jusgovAutomateTarefasGlobais.forEach((t) => { if (t && t.tarefaId) this._tarefasGlobaisAtivas.set(t.tarefaId, t); });
                        }
                    }
                    const todasAbas = (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) ? await chrome.tabs.query({}).catch(() => []) : [];
                    const mapaAbas = new Map();
                    todasAbas.forEach((a) => { if (a && a.id) mapaAbas.set(a.id, a); });
                    /* Helper para identificar se uma guia e descendente de outra guia mae ativa */
                    const ehDescendenteDe = (tabFilhaCand, tabMaeCand) => {
                        if (!tabFilhaCand || !tabMaeCand || Number(tabFilhaCand) === Number(tabMaeCand)) return false;
                        const vis = new Set([Number(tabFilhaCand)]);
                        let cur = mapaAbas.get(Number(tabFilhaCand));
                        while (cur && cur.openerTabId && !vis.has(Number(cur.openerTabId))) {
                            const paiId = Number(cur.openerTabId);
                            if (paiId === Number(tabMaeCand)) return true;
                            vis.add(paiId);
                            cur = mapaAbas.get(paiId);
                        }
                        return false;
                    };

                    /* Expurga de _tarefasGlobaisAtivas qualquer guia filha registrada indevidamente como mae */
                    const entradasSnapshot = Array.from(this._tarefasGlobaisAtivas.entries());
                    entradasSnapshot.forEach(([k, t]) => {
                        if (!t) { this._tarefasGlobaisAtivas.delete(k); return; }
                        const abaOrig = mapaAbas.get(t.tabOrigemId);
                        if (t.tabOrigemId && todasAbas.length > 0 && !abaOrig) {
                            this._tarefasGlobaisAtivas.delete(k);
                            return;
                        }
                        const urlAtualAba = String((abaOrig && abaOrig.url) || t.urlOrigem || '');
                        const existeMaeDoMesmoCtx = entradasSnapshot.some(([k2, t2]) =>
                            k2 !== k && t2 && t2.contextoId === t.contextoId && mapaAbas.has(t2.tabOrigemId) &&
                            ehDescendenteDe(t.tabOrigemId, t2.tabOrigemId)
                        );
                        if (existeMaeDoMesmoCtx) {
                            this._tarefasGlobaisAtivas.delete(k);
                        }
                    });

                    const validas = [];
                    Array.from(this._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => {
                        const abaOrig = mapaAbas.get(t.tabOrigemId);
                        if (t.tabOrigemId && todasAbas.length > 0 && !abaOrig) {
                            this._tarefasGlobaisAtivas.delete(k);
                            return;
                        }
                        const idsDesc = new Set();
                        const filaDesc = [{ id: Number(t.tabOrigemId), prof: 0 }];
                        const mapaProf = new Map();
                        while (filaDesc.length > 0) {
                            const curD = filaDesc.shift();
                            todasAbas.forEach((cand) => {
                                if (cand && cand.id && cand.openerTabId === curD.id && !idsDesc.has(cand.id)) {
                                    idsDesc.add(cand.id);
                                    mapaProf.set(cand.id, curD.prof + 1);
                                    filaDesc.push({ id: cand.id, prof: curD.prof + 1 });
                                }
                            });
                        }
                        const filhas = todasAbas.filter((a) => a && a.id !== t.tabOrigemId && idsDesc.has(a.id)).map((f) => {
                            return { tabId: f.id, windowId: f.windowId, profundidade: mapaProf.get(f.id) || 1, titulo: String(f.title || f.url || 'Guia #' + f.id).trim().slice(0, 32) };
                        });
                        validas.push(Object.assign({}, t, {
                            windowId: abaOrig ? abaOrig.windowId : 0,
                            tabTitulo: abaOrig ? String(abaOrig.title || '').slice(0, 42) : t.contextoId,
                            guiasFilhas: filhas
                        }));
                    });
                    this._persistirTarefasGlobaisSessao();
                    sendResponse({ sucesso: true, tarefas: validas, total: validas.length });
                })();
                return true;
            }

            if (acao === 'AUTOMATE_FOCAR_TAB_E_CONSOLE') {
                const tId = Number(request.tabId);
                const wId = Number(request.windowId);
                (async () => {
                    try {
                        if (wId && chrome.windows && chrome.windows.update) await chrome.windows.update(wId, { focused: true }).catch(() => { });
                        if (tId && chrome.tabs && chrome.tabs.update) await chrome.tabs.update(tId, { active: true });
                        if (tId && request.abrirConsole !== false && chrome.tabs && chrome.tabs.sendMessage) {
                            chrome.tabs.sendMessage(tId, { acao: 'AUTOMATE_ABRIR_CONSOLE' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                        }
                        sendResponse({ sucesso: true });
                    } catch (e) {
                        sendResponse({ sucesso: false, erro: String(e) });
                    }
                })();
                return true;
            }

            if (acao === 'AUTOMATE_GLOBAL_STATUS') {
                const filtroChave = String(request.chave || '').trim();
                const resumo = {};
                this._monitoresGlobais.forEach((mon, k) => {
                    if (filtroChave && k !== filtroChave && k !== ('global:' + filtroChave)) return;
                    this._limparLeasesExpiradosMonitor(mon);
                    resumo[k] = this._montarMetadadosMonitor(mon, 0);
                });
                sendResponse({ sucesso: true, variaveis: resumo });
                return false;
            }

            if (acao === 'AUTOMATE_GLOBAL_EXCLUIR') {
                const chave = String(request.chave || '').trim();
                this._garantirInicializacaoMonitoresGlobais();
                const mon = this._monitoresGlobais.get(chave);
                if (mon && mon.timerLease) clearTimeout(mon.timerLease);
                const existia = this._monitoresGlobais.delete(chave);
                this._persistirSnapshotMonitoresSessao();
                sendResponse({ sucesso: true, excluida: existia, chave });
                return false;
            }

            if (acao === 'AUTOMATE_SEM_ADQUIRIR') {
                const chave = String(request.chave || '').trim();
                if (!chave) {
                    sendResponse({ sucesso: false, erro: 'CHAVE_SEMAFORO_VAZIA' });
                    return false;
                }
                const mon = this._obterOuCriarMonitorGlobal(chave, request);
                const valChk = this._validarChaveAcessoMonitor(mon, request.chaveAcesso);
                if (!valChk.ok) {
                    sendResponse({ sucesso: false, adquirido: false, erro: valChk.erro, motivo: valChk.erro, chave });
                    return false;
                }
                const dono = String(request.dono || ('proc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)));
                const rawTimeout = Number(request.timeoutMs);
                const timeoutMs = Number.isFinite(rawTimeout) ? rawTimeout : 30000;
                const leaseMs = Math.max(250, Number(request.leaseMs || request.tempoBloqueioMs) || mon.tempoBloqueioMs || 15000);
                const tipoAcesso = String(request.tipoAcesso || (mon.modo === 'rwlock_intent' ? 'intent_write' : 'exclusive')).toLowerCase();
                const pedidoEm = Date.now();

                this._limparLeasesExpiradosMonitor(mon);

                // Reentrancia do mesmo dono ou tokenPosse renova lease sem auto-deadlock
                const detExistente = this._encontrarDetentorMonitor(mon, dono, request.tokenPosse);
                if (detExistente) {
                    detExistente.expiraEm = Date.now() + leaseMs;
                    this._agendarProximoExpirarMonitor(chave, mon);
                    sendResponse(Object.assign({
                        sucesso: true, adquirido: true, reentrante: true, chave, dono,
                        tokenPosse: detExistente.tokenPosse
                    }, this._montarMetadadosMonitor(mon, 0)));
                    return false;
                }

                if (mon.fila.length === 0 && this._podeAdquirirLockExplicito(mon, tipoAcesso)) {
                    const tokenPosse = this._concederLockExplicito(chave, mon, dono, tabRemetenteLock, leaseMs, tipoAcesso);
                    sendResponse(Object.assign({
                        sucesso: true, adquirido: true, chave, dono, tokenPosse,
                        tipoAcesso,
                        ocupados: mon.bloqueioExclusivo ? 1 : mon.detentores.length,
                        maxPermissoes: mon.maxPermissoes
                    }, this._montarMetadadosMonitor(mon, 0)));
                    return false;
                }

                if (timeoutMs === 0) {
                    sendResponse({ sucesso: false, adquirido: false, motivo: 'VARIAVEL_BLOQUEADA', chave });
                    return false;
                }

                this._enfileirarPedidoMonitor(chave, mon, {
                    tipo: 'LOCK',
                    dono,
                    tipoAcesso,
                    tabId: tabRemetenteLock,
                    leaseMs,
                    pedidoEm,
                    timeoutMs,
                    resolver: sendResponse
                });
                return true;
            }

            if (acao === 'AUTOMATE_SEM_LIBERAR') {
                const chave = String(request.chave || '').trim();
                const dono = String(request.dono || '').trim();
                const tokenPosse = String(request.tokenPosse || '').trim();
                const mon = this._monitoresGlobais.get(chave);
                if (!mon) {
                    sendResponse({ sucesso: true, liberado: true, chave });
                    return false;
                }
                const valChk = this._validarChaveAcessoMonitor(mon, request.chaveAcesso);
                if (!valChk.ok) {
                    sendResponse({ sucesso: false, liberado: false, erro: valChk.erro, chave });
                    return false;
                }
                let liberou = false;
                if (mon.bloqueioExclusivo) {
                    const b = mon.bloqueioExclusivo;
                    const autorizado = (tokenPosse && b.tokenPosse === tokenPosse)
                        || (dono && b.dono === dono)
                        || (!dono && !tokenPosse);
                    if (autorizado) {
                        mon.bloqueioExclusivo = null;
                        liberou = true;
                    }
                }
                if (mon.bloqueioIntencaoEscrita) {
                    const bi = mon.bloqueioIntencaoEscrita;
                    const autInt = (tokenPosse && bi.tokenPosse === tokenPosse)
                        || (dono && bi.dono === dono)
                        || (!dono && !tokenPosse);
                    if (autInt) {
                        mon.bloqueioIntencaoEscrita = null;
                        liberou = true;
                    }
                }
                const antes = mon.detentores.length;
                if (tokenPosse) {
                    mon.detentores = mon.detentores.filter((d) => d.tokenPosse !== tokenPosse);
                } else if (dono) {
                    mon.detentores = mon.detentores.filter((d) => d.dono !== dono);
                } else if (!liberou && mon.detentores.length > 0) {
                    mon.detentores.shift();
                }
                if (mon.detentores.length !== antes) liberou = true;
                this._agendarProximoExpirarMonitor(chave, mon);
                this._despacharFilaMonitor(chave);
                sendResponse({ sucesso: true, liberado: liberou, chave });
                return false;
            }

            if (acao === 'AUTOMATE_SEM_DELEGAR') {
                const chave = String(request.chave || '').trim();
                const donoOrigem = String(request.dono || '').trim();
                const tokenOrigem = String(request.tokenPosse || '').trim();
                const destinatarioDono = String(request.destinatarioDono || request.destinatario || ('delegado_' + Date.now().toString(36))).trim();
                const comReserva = request.comReserva !== false;
                const duracaoMs = Number(request.duracaoMs) > 0 ? Number(request.duracaoMs) : null;
                const maxUsos = Number(request.maxUsos) > 0 ? Math.floor(Number(request.maxUsos)) : null;
                const mon = this._monitoresGlobais && this._monitoresGlobais.get(chave);
                if (!mon) {
                    sendResponse({ sucesso: false, erro: 'MONITOR_INEXISTENTE', chave });
                    return false;
                }
                this._limparLeasesExpiradosMonitor(mon);
                const detentor = this._encontrarDetentorMonitor(mon, donoOrigem, tokenOrigem, false);
                if (!detentor || detentor._ehDelegacao) {
                    sendResponse({ sucesso: false, erro: 'SEM_PERMISSAO_PARA_DELEGAR', chave });
                    return false;
                }
                const agora = Date.now();
                const tokenDelegado = 'del_' + agora.toString(36) + '_' + Math.random().toString(36).slice(2, 7);
                if (comReserva) {
                    if (!Array.isArray(mon.delegacoes)) mon.delegacoes = [];
                    const expiraEm = duracaoMs ? Math.min(detentor.expiraEm || (agora + duracaoMs), agora + duracaoMs) : (detentor.expiraEm || null);
                    mon.delegacoes.push({
                        tokenDelegado,
                        concedidoPorDono: detentor.dono,
                        concedidoPorToken: detentor.tokenPosse,
                        destinatarioDono,
                        comReserva: true,
                        expiraEm,
                        usosRestantes: maxUsos,
                        criadoEm: agora
                    });
                    this._agendarProximoExpirarMonitor(chave, mon);
                } else {
                    // Sem reserva de poderes: transfere integralmente a posse e o cedente perde acesso e direito de revogacao
                    detentor.dono = destinatarioDono;
                    detentor.tokenPosse = tokenDelegado;
                    if (Array.isArray(mon.delegacoes)) {
                        mon.delegacoes = mon.delegacoes.filter((dl) => dl.concedidoPorToken !== tokenOrigem && dl.concedidoPorDono !== donoOrigem);
                    }
                }
                sendResponse({
                    sucesso: true,
                    chave,
                    comReserva,
                    tokenDelegado,
                    destinatarioDono,
                    duracaoMs,
                    maxUsos
                });
                return false;
            }

            if (acao === 'AUTOMATE_SEM_REVOGAR') {
                const chave = String(request.chave || '').trim();
                const donoOrigem = String(request.dono || '').trim();
                const tokenOrigem = String(request.tokenPosse || '').trim();
                const tokenAlvo = String(request.tokenDelegado || '').trim();
                const mon = this._monitoresGlobais && this._monitoresGlobais.get(chave);
                if (!mon || !Array.isArray(mon.delegacoes)) {
                    sendResponse({ sucesso: false, erro: 'MONITOR_INEXISTENTE', chave });
                    return false;
                }
                const antes = mon.delegacoes.length;
                mon.delegacoes = mon.delegacoes.filter((dl) => {
                    const ehCedente = (tokenOrigem && dl.concedidoPorToken === tokenOrigem) || (donoOrigem && dl.concedidoPorDono === donoOrigem);
                    if (!ehCedente) return true;
                    if (tokenAlvo && dl.tokenDelegado !== tokenAlvo) return true;
                    return false;
                });
                const revogadas = antes - mon.delegacoes.length;
                sendResponse({ sucesso: revogadas > 0, revogadas, erro: revogadas > 0 ? undefined : 'REVOGACAO_NAO_AUTORIZADA', chave });
                return false;
            }

            if (acao === 'AUTOMATE_GLOBAL_LER_SYNC') {
                const chave = String(request.chave || '').trim();
                if (!chave) {
                    sendResponse({ sucesso: false, erro: 'CHAVE_VAZIA' });
                    return false;
                }
                const mon = this._obterOuCriarMonitorGlobal(chave, request);
                const valChk = this._validarChaveAcessoMonitor(mon, request.chaveAcesso);
                if (!valChk.ok) {
                    sendResponse({ sucesso: false, erro: valChk.erro, motivo: valChk.erro, chave });
                    return false;
                }
                const dono = String(request.dono || '').trim();
                const tokenPosse = String(request.tokenPosse || '').trim();
                const rawTimeout = Number(request.timeoutMs);
                const timeoutMs = Number.isFinite(rawTimeout) ? rawTimeout : (-1);
                const aguardarMudanca = Boolean(request.aguardarMudanca);
                const desdeVersao = Number.isFinite(Number(request.desdeVersao)) ? Number(request.desdeVersao) : mon.versao;
                const desdeTimestamp = Number(request.desdeTimestamp) || 0;
                const pedidoEm = Date.now();

                this._limparLeasesExpiradosMonitor(mon);

                // Se pediu para aguardar mudanca futura e ainda nao mudou, aguarda nova versao
                if (aguardarMudanca && mon.versao <= desdeVersao && (!desdeTimestamp || mon.atualizadoEm <= desdeTimestamp)) {
                    if (timeoutMs === 0) {
                        sendResponse(Object.assign({ sucesso: false, motivo: 'SEM_NOVA_MUDANCA', chave }, this._montarMetadadosMonitor(mon, 0)));
                        return false;
                    }
                    this._enfileirarObservadorMudancaMonitor(chave, mon, {
                        dono,
                        desdeVersao,
                        desdeTimestamp,
                        pedidoEm,
                        timeoutMs,
                        resolver: sendResponse
                    });
                    return true;
                }

                // Reentrancia: o proprio detentor do bloqueio exclusivo pode ler imediatamente
                const ehProprioDetentor = Boolean(this._encontrarDetentorMonitor(mon, dono, tokenPosse, true));
                if (ehProprioDetentor || (mon.fila.length === 0 && this._podeLerImediatamente(mon))) {
                    const respLeitura = this._executarLeituraAtomicaMonitor(mon, 0);
                    sendResponse(respLeitura);
                    return false;
                }

                if (timeoutMs === 0) {
                    sendResponse(Object.assign({ sucesso: false, motivo: 'VARIAVEL_BLOQUEADA', chave }, this._montarMetadadosMonitor(mon, 0)));
                    return false;
                }

                // Aguarda na fila FIFO justa ate o bloqueio terminar para ler o valor atualizado
                this._enfileirarPedidoMonitor(chave, mon, {
                    tipo: 'LER',
                    dono,
                    tabId: tabRemetenteLock,
                    pedidoEm,
                    timeoutMs,
                    resolver: sendResponse
                });
                return true;
            }

            if (acao === 'AUTOMATE_GLOBAL_GRAVAR_SYNC') {
                const chave = String(request.chave || '').trim();
                if (!chave) {
                    sendResponse({ sucesso: false, erro: 'CHAVE_VAZIA' });
                    return false;
                }
                const mon = this._obterOuCriarMonitorGlobal(chave, request);
                const valChk = this._validarChaveAcessoMonitor(mon, request.chaveAcesso);
                if (!valChk.ok) {
                    sendResponse({ sucesso: false, erro: valChk.erro, motivo: valChk.erro, chave });
                    return false;
                }
                const dono = String(request.dono || '').trim();
                const autor = String(request.autor || dono || ('tab_' + (tabRemetenteLock || 'bg'))).trim();
                const tokenPosse = String(request.tokenPosse || '').trim();
                const rawTimeout = Number(request.timeoutMs);
                const timeoutMs = Number.isFinite(rawTimeout) ? rawTimeout : (-1);
                const retencaoEscritaMs = Math.max(0, Number(request.retencaoEscritaMs !== undefined ? request.retencaoEscritaMs : mon.retencaoEscritaMs) || 0);
                const pedidoEm = Date.now();

                this._limparLeasesExpiradosMonitor(mon);

                if (mon.modo === 'readonly' && !request.forcarEscrita) {
                    sendResponse(Object.assign({ sucesso: false, gravado: false, erro: 'VARIAVEL_SOMENTE_LEITURA', motivo: 'VARIAVEL_SOMENTE_LEITURA', chave }, this._montarMetadadosMonitor(mon, 0)));
                    return false;
                }

                // Reentrancia se esta mesma tarefa ja detem o bloqueio exclusivo, intencao de escrita ou delegacao valida
                const detProprio = this._encontrarDetentorMonitor(mon, dono, tokenPosse, true);
                const podeReentrarEscrita = Boolean(detProprio && (
                    mon.bloqueioExclusivo === detProprio
                    || mon.bloqueioIntencaoEscrita === detProprio
                    || detProprio._ehDelegacao
                    || (mon.detentores.length === 1 && mon.detentores[0] === detProprio)
                ));

                if (podeReentrarEscrita || (mon.fila.length === 0 && this._podeEscreverImediatamente(mon))) {
                    const respGrav = this._executarEscritaAtomicaMonitor(chave, mon, request, autor, dono, tabRemetenteLock, retencaoEscritaMs, 0, podeReentrarEscrita);
                    sendResponse(respGrav);
                    return false;
                }

                if (timeoutMs === 0) {
                    sendResponse(Object.assign({ sucesso: false, gravado: false, motivo: 'VARIAVEL_BLOQUEADA', chave }, this._montarMetadadosMonitor(mon, 0)));
                    return false;
                }

                // Aguarda na fila FIFO exclusiva ate todos os leitores/escritor anteriores concluirem
                this._enfileirarPedidoMonitor(chave, mon, {
                    tipo: 'ESCREVER',
                    dono,
                    autor,
                    tabId: tabRemetenteLock,
                    requestPayload: request,
                    retencaoEscritaMs,
                    pedidoEm,
                    timeoutMs,
                    resolver: sendResponse
                });
                return true;
            }

            if (acao === 'AUTOMATE_INFRAME_CROSS_ORIGIN') {
                /* ARQ-35 / ADR-024: Ponte Cross-Origin MV3 para Iframes de Terceiros com 4 níveis de failback:
                 * P1 webNavigation.getAllFrames + chrome.scripting.executeScript({ target: { tabId, frameIds } })
                 * P2 chrome.scripting.executeScript({ target: { tabId, allFrames: true } })
                 * P3 chrome.tabs.sendMessage(tabId, { acao: 'AUTOMATE_INFRAME_LOCAL_EXEC' }, { frameId })
                 * P4 Retorno estruturado com telemetria de diagnóstico */
                const tabIdAlvo = Number(request.tabId || (sender && sender.tab && sender.tab.id) || 0);
                const filtroFrame = String(request.filtroFrame || request.iframeUrl || request.seletorIframe || '').trim();
                const seletorInterno = String(request.seletorInterno || '').trim();
                const acaoFrame = String(request.acaoFrame || 'query').trim().toLowerCase();
                const valorAcao = request.valor !== undefined ? String(request.valor) : '';
                const attrAcao = String(request.atributo || 'Text');
                const tipoEvAcao = String(request.tipoEvento || 'input');
                const opcoesEvAcao = (request.opcoes && typeof request.opcoes === 'object') ? request.opcoes : {};

                if (!tabIdAlvo || !seletorInterno) {
                    sendResponse({ sucesso: false, ok: false, crossOrigin: true, estrategia: 'invalido', erro: 'tabId ou seletorInterno ausente.' });
                    return false;
                }

                /* Função autônoma MV3-safe injetada no frame isolado (suporta CSS moderno, XPath, Shadow DOM >>>, PointerEvent, React/Angular/Vue fill, DOMRect e dataset) */
                const executorFrameIsolado = (selInt, acaoF, valF, attrF, tipoEvF, opsEvF, filtroUrlEsp) => {
                    try {
                        if (filtroUrlEsp && window === window.top) return { pulado: true };
                        const urlFrame = String((typeof location !== 'undefined' && location.href) || '');
                        if (filtroUrlEsp && !urlFrame.toLowerCase().includes(filtroUrlEsp.toLowerCase())) {
                            /* Aceita se o filtro não parecia URL (ex.: seletor CSS de iframe no pai) */
                            if (/^(?:https?:|\/\/|\/)|\.[a-z]{2,}/i.test(filtroUrlEsp)) return { pulado: true };
                        }

                        const ehXPath = (s) => s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('(');
                        const coletarRaizes = (base) => {
                            const lista = [base];
                            const vist = new Set([base]);
                            const varrer = (r, p) => {
                                if (!r || p > 5 || typeof r.querySelectorAll !== 'function') return;
                                try {
                                    const nos = r.querySelectorAll('*');
                                    for (let i = 0; i < nos.length; i++) {
                                        if (nos[i] && nos[i].shadowRoot && !vist.has(nos[i].shadowRoot)) {
                                            vist.add(nos[i].shadowRoot);
                                            lista.push(nos[i].shadowRoot);
                                            varrer(nos[i].shadowRoot, p + 1);
                                        }
                                    }
                                } catch (_) { }
                            };
                            varrer(base, 0);
                            return lista;
                        };

                        const localizar = (sel) => {
                            if (/(?:>>>|::shadow)/.test(sel) && !ehXPath(sel)) {
                                const segs = sel.split(/\s*(?:>>>|::shadow)\s*/).filter(Boolean);
                                let ctxs = [document];
                                for (let i = 0; i < segs.length; i++) {
                                    const prox = [];
                                    ctxs.forEach((c) => {
                                        if (!c || typeof c.querySelectorAll !== 'function') return;
                                        try { prox.push(...Array.from(c.querySelectorAll(segs[i]))); } catch (_) { }
                                    });
                                    ctxs = (i < segs.length - 1) ? prox.map((e) => e && e.shadowRoot).filter(Boolean) : prox;
                                }
                                return ctxs.filter((n) => n && n.nodeType === 1);
                            }
                            const raizes = coletarRaizes(document);
                            const res = [];
                            const vist = new Set();
                            for (let r = 0; r < raizes.length; r++) {
                                const rz = raizes[r];
                                try {
                                    if (ehXPath(sel)) {
                                        const ctxNo = rz.nodeType === 11 ? (rz.children[0] || document) : rz;
                                        const xp = rz.nodeType === 11 && sel.startsWith('//') ? ('.' + sel) : sel;
                                        const snap = document.evaluate(xp, ctxNo, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
                                        for (let k = 0; k < snap.snapshotLength; k++) {
                                            const it = snap.snapshotItem(k);
                                            if (it && !vist.has(it)) { vist.add(it); res.push(it); }
                                        }
                                    } else if (typeof rz.querySelectorAll === 'function') {
                                        const ns = rz.querySelectorAll(sel);
                                        for (let k = 0; k < ns.length; k++) {
                                            if (ns[k] && !vist.has(ns[k])) { vist.add(ns[k]); res.push(ns[k]); }
                                        }
                                    }
                                } catch (_) { }
                            }
                            return res;
                        };

                        const achados = localizar(selInt);
                        if (achados.length === 0) return { ok: false, qtd: 0, frameUrl: urlFrame };
                        const el = achados[0];

                        if (acaoF === 'exists' || acaoF === 'existe') {
                            return { ok: true, qtd: achados.length, valor: true, frameUrl: urlFrame };
                        }
                        if (acaoF === 'rect') {
                            const rc = el.getBoundingClientRect ? el.getBoundingClientRect() : { top: 0, left: 0, width: 0, height: 0 };
                            return { ok: true, qtd: achados.length, valor: { top: Math.round(rc.top), left: Math.round(rc.left), width: Math.round(rc.width), height: Math.round(rc.height), visivel: rc.width > 0 && rc.height > 0 }, frameUrl: urlFrame };
                        }
                        if (acaoF === 'dataset') {
                            const ds = Object.assign({}, el.dataset || {});
                            const vDs = attrF && attrF !== 'Text' ? (ds[attrF] ?? '') : ds;
                            return { ok: true, qtd: achados.length, valor: vDs, frameUrl: urlFrame };
                        }
                        if (acaoF === 'click' || acaoF === 'pointerclick' || acaoF === 'clicar') {
                            const rc = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
                            const initEv = { bubbles: true, cancelable: true, composed: true, clientX: Math.round(rc.left + rc.width / 2), clientY: Math.round(rc.top + rc.height / 2) };
                            try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (_) { }
                            ['pointerover', 'mouseover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((tp) => {
                                try {
                                    const Ctor = tp.startsWith('pointer') && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
                                    el.dispatchEvent(new Ctor(tp, initEv));
                                } catch (_) { }
                            });
                            if (typeof el.click === 'function') el.click();
                            else el.dispatchEvent(new MouseEvent('click', initEv));
                            return { ok: true, qtd: achados.length, valor: true, frameUrl: urlFrame };
                        }
                        if (acaoF === 'fill' || acaoF === 'preencher') {
                            try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (_) { }
                            if (el.isContentEditable) {
                                el.textContent = valF;
                            } else {
                                const tag = String(el.tagName || '').toUpperCase();
                                const proto = tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : (tag === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype);
                                const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
                                if (desc && typeof desc.set === 'function') desc.set.call(el, valF);
                                else el.value = valF;
                            }
                            ['beforeinput', 'input', 'change', 'blur'].forEach((tp) => {
                                try { el.dispatchEvent(new Event(tp, { bubbles: true, cancelable: true, composed: true })); } catch (_) { }
                            });
                            return { ok: true, qtd: achados.length, valor: true, frameUrl: urlFrame };
                        }
                        if (acaoF === 'dispatch') {
                            const baseInit = Object.assign({ bubbles: true, cancelable: true, composed: true }, opsEvF || {});
                            const ev = Object.prototype.hasOwnProperty.call(baseInit, 'detail') ? new CustomEvent(tipoEvF, baseInit) : new Event(tipoEvF, baseInit);
                            const okD = el.dispatchEvent(ev);
                            return { ok: true, qtd: achados.length, valor: okD, frameUrl: urlFrame };
                        }

                        /* Padrão: query / read */
                        const aLow = String(attrF || 'Text').toLowerCase();
                        const lerNo = (no) => {
                            if (aLow === 'value' && 'value' in no) return String(no.value ?? '');
                            if (aLow === 'text' || aLow === 'owntext' || aLow === 'own text') return String(no.innerText || no.textContent || '').trim();
                            if (aLow === 'html' || aLow === 'outerhtml') return String(no.outerHTML || '');
                            return String(no.getAttribute(attrF) ?? no[attrF] ?? no.textContent ?? '').trim();
                        };
                        const textos = achados.slice(0, 30).map((no) => ({ tag: String(no.tagName || '').toLowerCase(), id: no.id || '', texto: lerNo(no) }));
                        return { ok: true, qtd: achados.length, valor: textos[0] ? textos[0].texto : '', itens: textos, frameUrl: urlFrame };
                    } catch (eIso) {
                        return { ok: false, qtd: 0, erro: String(eIso && eIso.message || eIso) };
                    }
                };

                (async () => {
                    const erros = [];
                    /* P1: webNavigation.getAllFrames + chrome.scripting.executeScript({ frameIds }) */
                    if (typeof chrome !== 'undefined' && chrome.webNavigation && typeof chrome.webNavigation.getAllFrames === 'function' && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                        try {
                            const frames = await new Promise((res) => chrome.webNavigation.getAllFrames({ tabId: tabIdAlvo }, (f) => res(Array.isArray(f) ? f : [])));
                            const subframes = frames.filter((f) => f && Number(f.frameId) > 0 && f.url && !/^about:blank$/i.test(f.url));
                            const filtroLow = filtroFrame.toLowerCase();
                            const filtrados = filtroLow
                                ? subframes.filter((f) => String(f.url || '').toLowerCase().includes(filtroLow))
                                : subframes;
                            const listaAlvos = filtrados.length > 0 ? filtrados : subframes;

                            for (let fi = 0; fi < listaAlvos.length; fi++) {
                                const fr = listaAlvos[fi];
                                try {
                                    const outP1 = await chrome.scripting.executeScript({
                                        target: { tabId: tabIdAlvo, frameIds: [fr.frameId] },
                                        args: [seletorInterno, acaoFrame, valorAcao, attrAcao, tipoEvAcao, opcoesEvAcao, ''],
                                        func: executorFrameIsolado
                                    });
                                    const r1 = Array.isArray(outP1) && outP1[0] ? outP1[0].result : null;
                                    if (r1 && r1.ok) {
                                        sendResponse(Object.assign({ sucesso: true, crossOrigin: true, estrategia: 'P1_webNavigation_frameId', frameId: fr.frameId }, r1));
                                        return;
                                    }
                                } catch (eF1) { erros.push(`P1(frame ${fr.frameId}): ${String(eF1 && eF1.message || eF1)}`); }
                            }
                        } catch (eP1) { erros.push(`P1: ${String(eP1 && eP1.message || eP1)}`); }
                    }

                    /* P2 Failback: chrome.scripting.executeScript({ target: { tabId, allFrames: true } }) */
                    if (typeof chrome !== 'undefined' && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                        try {
                            const outP2 = await chrome.scripting.executeScript({
                                target: { tabId: tabIdAlvo, allFrames: true },
                                args: [seletorInterno, acaoFrame, valorAcao, attrAcao, tipoEvAcao, opcoesEvAcao, filtroFrame],
                                func: executorFrameIsolado
                            });
                            if (Array.isArray(outP2)) {
                                const hitP2 = outP2.find((item) => item && item.frameId > 0 && item.result && item.result.ok);
                                if (hitP2) {
                                    sendResponse(Object.assign({ sucesso: true, crossOrigin: true, estrategia: 'P2_executeScript_allFrames', frameId: hitP2.frameId }, hitP2.result));
                                    return;
                                }
                            }
                        } catch (eP2) { erros.push(`P2: ${String(eP2 && eP2.message || eP2)}`); }
                    }

                    /* P3 Failback: chrome.tabs.sendMessage direcionado ao content script em cada frameId */
                    if (typeof chrome !== 'undefined' && chrome.webNavigation && chrome.tabs && typeof chrome.tabs.sendMessage === 'function') {
                        try {
                            const frames3 = await new Promise((res) => chrome.webNavigation.getAllFrames({ tabId: tabIdAlvo }, (f) => res(Array.isArray(f) ? f : [])));
                            const subs3 = frames3.filter((f) => f && Number(f.frameId) > 0);
                            for (let k = 0; k < subs3.length; k++) {
                                const respMsg = await new Promise((res) => {
                                    try {
                                        chrome.tabs.sendMessage(tabIdAlvo, {
                                            acao: 'AUTOMATE_INFRAME_LOCAL_EXEC',
                                            seletorInterno, acaoFrame, valor: valorAcao, atributo: attrAcao, tipoEvento: tipoEvAcao, opcoes: opcoesEvAcao
                                        }, { frameId: subs3[k].frameId }, (r) => {
                                            if (chrome.runtime && chrome.runtime.lastError) { res(null); return; }
                                            res(r || null);
                                        });
                                    } catch (_) { res(null); }
                                });
                                if (respMsg && respMsg.ok) {
                                    sendResponse(Object.assign({ sucesso: true, crossOrigin: true, estrategia: 'P3_sendMessage_frameId', frameId: subs3[k].frameId }, respMsg));
                                    return;
                                }
                            }
                        } catch (eP3) { erros.push(`P3: ${String(eP3 && eP3.message || eP3)}`); }
                    }

                    sendResponse({ sucesso: false, ok: false, crossOrigin: true, estrategia: 'P4_sem_correspondencia', qtd: 0, valor: null, erros });
                })();
                return true;
            }

            if (acao === 'AUTOMATE_VERIFICAR_EXISTENCIA_GUIA') {
                /* ADR-021: Verifica existência de janela/aba aberta por padrão de URL ou título (case-insensitive) */
                const padrao = String(request.padraoUrl || request.padrao || request.filtro || '').trim().toLowerCase();
                if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function') {
                    chrome.tabs.query({}, (abas) => {
                        const lista = Array.isArray(abas) ? abas : [];
                        const casadas = lista.filter((a) => {
                            if (!a) return false;
                            if (!padrao) return true;
                            const u = String(a.url || a.pendingUrl || '').toLowerCase();
                            const t = String(a.title || '').toLowerCase();
                            return u.includes(padrao) || t.includes(padrao);
                        });
                        sendResponse({
                            sucesso: true,
                            existe: casadas.length > 0,
                            encontrou: casadas.length > 0,
                            qtd: casadas.length,
                            tabs: casadas.slice(0, 15).map((a) => ({ tabId: a.id, windowId: a.windowId, url: a.url || '', title: a.title || '' }))
                        });
                    });
                    return true;
                }
                sendResponse({ sucesso: false, existe: false, encontrou: false, qtd: 0, tabs: [] });
                return false;
            }

            if (acao === 'AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, qtd: 0, resumos: [] });
                    return false;
                }
                const rotasFilhas = Array.isArray(request.rotasFilhas) ? request.rotasFilhas : [];
                const urlsBase = Array.isArray(request.urlsBase) ? request.urlsBase : [];
                const tabRemetente = (sender && sender.tab && sender.tab.id) || 0;
                const mapaGuiasAuto = this._guiasAbertasAutomacao || new Map();
                chrome.tabs.query({}, (abas) => {
                    /* ADR-061 / ROOT-21: Contabiliza EXCLUSIVAMENTE guias filhas vinculadas à guia-mãe (openerTabId ou registradas pela sessão); jamais confunde abas abertas manualmente pelo usuário */
                    const filhas = (abas || []).filter((a) => {
                        if (!a || !a.id || a.id === tabRemetente) return false;
                        const regAuto = mapaGuiasAuto.get(a.id);
                        const ehFilhaDaMae = (tabRemetente > 0 && a.openerTabId === tabRemetente) || Boolean(regAuto && (!regAuto.tabMaeId || regAuto.tabMaeId === tabRemetente));
                        if (!ehFilhaDaMae) return false;
                        const u = String(a.url || a.pendingUrl || '');
                        if (!u) return false;
                        const naBase = urlsBase.length === 0 || urlsBase.some((b) => u.toLowerCase().startsWith(String(b || '').trim().replace(/\/+$/, '').toLowerCase()));
                        if (!naBase) return false;
                        if (rotasFilhas.length === 0) return true;
                        return rotasFilhas.some((rf) => {
                            const limpo = String(rf || '').replace(/\*/g, '').trim().toLowerCase();
                            return limpo && u.toLowerCase().includes(limpo);
                        });
                    });
                    const resumos = filhas.slice(0, 4).map((f) => {
                        const tit = String(f.title || f.url || '').trim();
                        return tit.slice(0, 32);
                    });
                    sendResponse({ sucesso: true, qtd: filhas.length, resumos });
                });
                return true;
            }

            if (acao === 'AUTOMATE_CHAMAR_SUB_EXTERNA_ABA') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, erro: 'TABS_INDISPONIVEL' });
                    return false;
                }
                const padraoUrl = String(request.padraoUrl || '').trim().toLowerCase();
                (async () => {
                    try {
                        const abas = await chrome.tabs.query({});
                        const alvo = (abas || []).find((a) => a && a.id && (!padraoUrl || String(a.url || '').toLowerCase().includes(padraoUrl)));
                        if (!alvo) {
                            sendResponse({ sucesso: false, erro: 'ABA_EXTERNA_NAO_ENCONTRADA' });
                            return;
                        }
                        let respondido = false;
                        const tOut = setTimeout(() => {
                            if (!respondido) {
                                respondido = true;
                                sendResponse({ sucesso: false, erro: 'TIMEOUT_SUB_EXTERNA_ABA' });
                            }
                        }, 15000);
                        chrome.tabs.sendMessage(alvo.id, {
                            acao: 'AUTOMATE_EXECUTAR_SUBFLUXO_EXTERNO',
                            contextoAlvo: request.contextoAlvo || '',
                            subfluxo: request.subfluxo || '',
                            argumentos: request.argumentos || {}
                        }, (resp) => {
                            if (respondido) return;
                            respondido = true;
                            clearTimeout(tOut);
                            if (chrome.runtime && chrome.runtime.lastError) {
                                sendResponse({ sucesso: false, erro: chrome.runtime.lastError.message });
                            } else {
                                sendResponse(Object.assign({ tabId: alvo.id }, resp || { sucesso: false }));
                            }
                        });
                    } catch (e) {
                        sendResponse({ sucesso: false, erro: String(e) });
                    }
                })();
                return true;
            }

            if (acao === 'AUTOMATE_BROADCAST_ABA') {
                const tabId = (sender && sender.tab && sender.tab.id) || Number(request.tabId);
                if (!tabId || !request.subAcao || typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.sendMessage !== 'function') {
                    sendResponse({ sucesso: false });
                    return false;
                }
                const msgRepasse = Object.assign({}, request.payload || {}, { acao: request.subAcao });
                chrome.tabs.sendMessage(tabId, msgRepasse, () => {
                    const err = chrome.runtime.lastError;
                    sendResponse({ sucesso: !err, erro: err ? err.message : undefined });
                });
                return true;
            }

            return false;
        }

        _formatarDataLocalMs(ts) {
            if (!ts || !Number.isFinite(ts)) return '';
            const d = new Date(ts);
            const p2 = (n) => String(n).padStart(2, '0');
            const p3 = (n) => String(n).padStart(3, '0');
            return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${p3(d.getMilliseconds())}`;
        }

        _garantirInicializacaoMonitoresGlobais() {
            if (!this._monitoresGlobais) {
                this._monitoresGlobais = new Map();
            }
            if (!this._hidratouMonitoresSessao && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
                this._hidratouMonitoresSessao = true;
                try {
                    chrome.storage.session.get(['jusgovAutomateMonitorGlobaisSnapshot'], (res) => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        const snap = res && res.jusgovAutomateMonitorGlobaisSnapshot;
                        if (!snap || typeof snap !== 'object') return;
                        Object.keys(snap).forEach((k) => {
                            if (this._monitoresGlobais.has(k)) return;
                            const s = snap[k];
                            if (!s || typeof s !== 'object') return;
                            this._monitoresGlobais.set(k, {
                                chave: k,
                                modo: s.modo || 'rwlock',
                                chaveAcesso: String(s.chaveAcesso || ''),
                                maxPermissoes: Math.max(1, Number(s.maxPermissoes) || 1),
                                tempoBloqueioMs: Math.max(250, Number(s.tempoBloqueioMs) || 15000),
                                retencaoEscritaMs: Math.max(0, Number(s.retencaoEscritaMs) || 0),
                                temValorDefinido: true,
                                valor: s.valor,
                                valorAnterior: s.valorAnterior,
                                versao: Number(s.versao) || 0,
                                criadoEm: Number(s.criadoEm) || Date.now(),
                                atualizadoEm: Number(s.atualizadoEm) || 0,
                                dataMudanca: String(s.dataMudanca || ''),
                                dataMudancaLocal: String(s.dataMudancaLocal || ''),
                                ultimoLeitorEm: Number(s.ultimoLeitorEm) || 0,
                                autorUltimaMudanca: String(s.autorUltimaMudanca || ''),
                                totalLeituras: Number(s.totalLeituras) || 0,
                                totalEscritas: Number(s.totalEscritas) || 0,
                                bloqueioExclusivo: null,
                                bloqueioIntencaoEscrita: null,
                                detentores: [],
                                delegacoes: [],
                                fila: [],
                                observadoresMudanca: [],
                                timerLease: null
                            });
                        });
                    });
                } catch (_) { }
            }
        }

        _persistirSnapshotMonitoresSessao() {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.session || !this._monitoresGlobais) return;
            try {
                const snap = {};
                this._monitoresGlobais.forEach((m, k) => {
                    if (!m.temValorDefinido && m.versao === 0) return;
                    snap[k] = {
                        modo: m.modo,
                        chaveAcesso: m.chaveAcesso,
                        maxPermissoes: m.maxPermissoes,
                        tempoBloqueioMs: m.tempoBloqueioMs,
                        retencaoEscritaMs: m.retencaoEscritaMs,
                        valor: m.valor,
                        valorAnterior: m.valorAnterior,
                        versao: m.versao,
                        criadoEm: m.criadoEm,
                        atualizadoEm: m.atualizadoEm,
                        dataMudanca: m.dataMudanca,
                        dataMudancaLocal: m.dataMudancaLocal,
                        ultimoLeitorEm: m.ultimoLeitorEm,
                        autorUltimaMudanca: m.autorUltimaMudanca,
                        totalLeituras: m.totalLeituras,
                        totalEscritas: m.totalEscritas
                    };
                });
                chrome.storage.session.set({ jusgovAutomateMonitorGlobaisSnapshot: snap }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                });
            } catch (_) { }
        }

        _obterOuCriarMonitorGlobal(chave, req = {}) {
            this._garantirInicializacaoMonitoresGlobais();
            if (!this._monitoresGlobais.has(chave)) {
                const agora = Date.now();
                const temPadrao = req && req.valorPadrao !== undefined;
                this._monitoresGlobais.set(chave, {
                    chave,
                    modo: String(req.modo || 'rwlock').toLowerCase(),
                    chaveAcesso: String(req.chaveAcessoConfigurada || ''),
                    maxPermissoes: Math.max(1, Number(req.maxPermissoes) || 1),
                    tempoBloqueioMs: Math.max(250, Number(req.tempoBloqueioMs || req.leaseMs) || 15000),
                    retencaoEscritaMs: Math.max(0, Number(req.retencaoEscritaMs) || 0),
                    temValorDefinido: temPadrao,
                    valor: temPadrao ? req.valorPadrao : undefined,
                    valorAnterior: undefined,
                    versao: 0,
                    criadoEm: agora,
                    atualizadoEm: 0,
                    dataMudanca: '',
                    dataMudancaLocal: '',
                    ultimoLeitorEm: 0,
                    autorUltimaMudanca: '',
                    totalLeituras: 0,
                    totalEscritas: 0,
                    bloqueioExclusivo: null,
                    bloqueioIntencaoEscrita: null,
                    detentores: [],
                    delegacoes: [],
                    fila: [],
                    observadoresMudanca: [],
                    timerLease: null
                });
            }
            const mon = this._monitoresGlobais.get(chave);
            if (req.modo) mon.modo = String(req.modo).toLowerCase();
            if (req.maxPermissoes) mon.maxPermissoes = Math.max(1, Number(req.maxPermissoes) || 1);
            if (req.chaveAcessoConfigurada !== undefined) mon.chaveAcesso = String(req.chaveAcessoConfigurada || '');
            if (req.tempoBloqueioMs) mon.tempoBloqueioMs = Math.max(250, Number(req.tempoBloqueioMs) || 15000);
            if (req.retencaoEscritaMs !== undefined && Number.isFinite(Number(req.retencaoEscritaMs))) {
                mon.retencaoEscritaMs = Math.max(0, Number(req.retencaoEscritaMs));
            }
            if (!mon.temValorDefinido && req.valorPadrao !== undefined) {
                mon.valor = req.valorPadrao;
                mon.temValorDefinido = true;
            }
            return mon;
        }

        _validarChaveAcessoMonitor(mon, chaveInformada) {
            const exigida = String((mon && mon.chaveAcesso) || '').trim();
            if (!exigida) return { ok: true };
            const recebida = String(chaveInformada || '').trim();
            if (recebida !== exigida) {
                return { ok: false, erro: 'CHAVE_ACESSO_INVALIDA' };
            }
            return { ok: true };
        }

        _limparLeasesExpiradosMonitor(mon) {
            if (!mon) return false;
            const agora = Date.now();
            let alterou = false;
            if (mon.bloqueioExclusivo && mon.bloqueioExclusivo.expiraEm <= agora) {
                mon.bloqueioExclusivo = null;
                alterou = true;
            }
            if (mon.bloqueioIntencaoEscrita && mon.bloqueioIntencaoEscrita.expiraEm <= agora) {
                mon.bloqueioIntencaoEscrita = null;
                alterou = true;
            }
            if (mon.detentores.length > 0) {
                const antes = mon.detentores.length;
                mon.detentores = mon.detentores.filter((d) => d.expiraEm > agora);
                if (mon.detentores.length !== antes) alterou = true;
            }
            if (Array.isArray(mon.delegacoes) && mon.delegacoes.length > 0) {
                const antesDel = mon.delegacoes.length;
                mon.delegacoes = mon.delegacoes.filter((dl) => (!dl.expiraEm || dl.expiraEm > agora) && (dl.usosRestantes === null || dl.usosRestantes > 0));
                if (mon.delegacoes.length !== antesDel) alterou = true;
            }
            return alterou;
        }

        _agendarProximoExpirarMonitor(chave, mon) {
            if (!mon) return;
            if (mon.timerLease) {
                clearTimeout(mon.timerLease);
                mon.timerLease = null;
            }
            let menorExpira = Infinity;
            if (mon.bloqueioExclusivo && mon.bloqueioExclusivo.expiraEm < menorExpira) {
                menorExpira = mon.bloqueioExclusivo.expiraEm;
            }
            if (mon.bloqueioIntencaoEscrita && mon.bloqueioIntencaoEscrita.expiraEm < menorExpira) {
                menorExpira = mon.bloqueioIntencaoEscrita.expiraEm;
            }
            for (let i = 0; i < mon.detentores.length; i++) {
                if (mon.detentores[i].expiraEm < menorExpira) menorExpira = mon.detentores[i].expiraEm;
            }
            if (Array.isArray(mon.delegacoes)) {
                for (let j = 0; j < mon.delegacoes.length; j++) {
                    if (mon.delegacoes[j].expiraEm && mon.delegacoes[j].expiraEm < menorExpira) menorExpira = mon.delegacoes[j].expiraEm;
                }
            }
            if (Number.isFinite(menorExpira)) {
                const espera = Math.max(15, menorExpira - Date.now() + 5);
                mon.timerLease = setTimeout(() => {
                    mon.timerLease = null;
                    if (this._limparLeasesExpiradosMonitor(mon)) {
                        this._despacharFilaMonitor(chave);
                    } else {
                        this._agendarProximoExpirarMonitor(chave, mon);
                    }
                }, espera);
            }
        }

        _encontrarDetentorMonitor(mon, dono, tokenPosse, consumirUso = false) {
            if (!mon) return null;
            const tok = String(tokenPosse || '').trim();
            const dn = String(dono || '').trim();
            if (mon.bloqueioExclusivo) {
                if ((tok && mon.bloqueioExclusivo.tokenPosse === tok) || (dn && mon.bloqueioExclusivo.dono === dn)) {
                    return mon.bloqueioExclusivo;
                }
            }
            if (mon.bloqueioIntencaoEscrita) {
                if ((tok && mon.bloqueioIntencaoEscrita.tokenPosse === tok) || (dn && mon.bloqueioIntencaoEscrita.dono === dn)) {
                    return mon.bloqueioIntencaoEscrita;
                }
            }
            for (let i = 0; i < mon.detentores.length; i++) {
                const d = mon.detentores[i];
                if ((tok && d.tokenPosse === tok) || (dn && d.dono === dn)) return d;
            }
            if (Array.isArray(mon.delegacoes) && mon.delegacoes.length > 0) {
                const agora = Date.now();
                for (let j = 0; j < mon.delegacoes.length; j++) {
                    const dl = mon.delegacoes[j];
                    if (dl.expiraEm && dl.expiraEm <= agora) continue;
                    if (dl.usosRestantes !== null && dl.usosRestantes <= 0) continue;
                    if ((tok && dl.tokenDelegado === tok) || (dn && dl.destinatarioDono === dn)) {
                        if (consumirUso && dl.usosRestantes !== null) {
                            dl.usosRestantes -= 1;
                            if (dl.usosRestantes <= 0) mon.delegacoes.splice(j, 1);
                        }
                        return Object.assign({}, dl, { _ehDelegacao: true, dono: dl.destinatarioDono, tokenPosse: dl.tokenDelegado });
                    }
                }
            }
            return null;
        }

        _podeAdquirirLockExplicito(mon, tipoAcesso = 'exclusive') {
            if (mon.bloqueioExclusivo) return false;
            if (tipoAcesso === 'intent_write') {
                return !mon.bloqueioIntencaoEscrita;
            }
            if (mon.bloqueioIntencaoEscrita) return false;
            if (mon.modo === 'semaforo' && mon.maxPermissoes > 1) {
                return mon.detentores.length < mon.maxPermissoes;
            }
            return mon.detentores.length === 0;
        }

        _concederLockExplicito(chave, mon, dono, tabId, leaseMs, tipoAcesso = 'exclusive') {
            const agora = Date.now();
            const tokenPosse = 'tok_' + agora.toString(36) + '_' + Math.random().toString(36).slice(2, 7);
            const registro = { dono, tabId: tabId || 0, tokenPosse, tipoAcesso, adquiridoEm: agora, expiraEm: agora + leaseMs };
            if (tipoAcesso === 'intent_write') {
                mon.bloqueioIntencaoEscrita = registro;
            } else if (mon.modo === 'semaforo' && mon.maxPermissoes > 1) {
                mon.detentores.push(registro);
            } else {
                mon.bloqueioExclusivo = registro;
            }
            this._agendarProximoExpirarMonitor(chave, mon);
            return tokenPosse;
        }

        _podeLerImediatamente(mon) {
            if (mon.bloqueioExclusivo) return false;
            if (mon.modo === 'mutex') return mon.detentores.length === 0;
            if (mon.modo === 'semaforo') return mon.detentores.length < mon.maxPermissoes;
            // rwlock, rwlock_intent, readonly: leitura paralela liberada mesmo com bloqueio antecipado de escrita!
            return true;
        }

        _podeEscreverImediatamente(mon) {
            if (mon.modo === 'readonly') return false;
            return !mon.bloqueioExclusivo && !mon.bloqueioIntencaoEscrita && mon.detentores.length === 0;
        }

        _montarMetadadosMonitor(mon, esperouMs = 0) {
            const bloqueada = Boolean(mon.bloqueioExclusivo) || Boolean(mon.bloqueioIntencaoEscrita) || (mon.modo === 'mutex' && mon.detentores.length > 0) || (mon.modo === 'semaforo' && mon.detentores.length >= mon.maxPermissoes);
            return {
                chave: mon.chave,
                modo: mon.modo,
                protegidaPorChave: Boolean(mon.chaveAcesso),
                valor: mon.valor,
                valorAnterior: mon.valorAnterior,
                versao: mon.versao,
                criadoEm: mon.criadoEm,
                atualizadoEm: mon.atualizadoEm,
                dataMudanca: mon.dataMudanca,
                dataMudancaLocal: mon.dataMudancaLocal,
                ultimoLeitorEm: mon.ultimoLeitorEm,
                autorUltimaMudanca: mon.autorUltimaMudanca,
                totalLeituras: mon.totalLeituras,
                totalEscritas: mon.totalEscritas,
                bloqueada,
                intencaoEscrita: Boolean(mon.bloqueioIntencaoEscrita),
                delegacoesAtivas: Array.isArray(mon.delegacoes) ? mon.delegacoes.length : 0,
                tamanhoFila: mon.fila.length,
                ocupados: mon.bloqueioExclusivo ? 1 : mon.detentores.length,
                maxPermissoes: mon.maxPermissoes,
                tempoBloqueioMs: mon.tempoBloqueioMs,
                esperouMs: Math.max(0, Math.round(esperouMs || 0))
            };
        }

        _executarLeituraAtomicaMonitor(mon, esperouMs = 0) {
            mon.ultimoLeitorEm = Date.now();
            mon.totalLeituras += 1;
            return Object.assign({ sucesso: true }, this._montarMetadadosMonitor(mon, esperouMs));
        }

        _executarEscritaAtomicaMonitor(chave, mon, req, autor, dono, tabId, retencaoEscritaMs, esperouMs = 0, ehReentrante = false) {
            const op = String(req.operacaoEscrita || 'definir').toLowerCase();
            const anterior = mon.valor;
            let proximoValor = req.valor;
            let itemRetirado = undefined;

            if (op === 'cas') {
                const versaoEsp = Number(req.versaoEsperada);
                if (Number.isFinite(versaoEsp) && mon.versao !== versaoEsp) {
                    return Object.assign({
                        sucesso: false,
                        gravado: false,
                        motivo: 'CAS_VERSAO_DIVERGENTE',
                        versaoEsperada: versaoEsp
                    }, this._montarMetadadosMonitor(mon, esperouMs));
                }
                if (req.valorEsperado !== undefined && JSON.stringify(mon.valor) !== JSON.stringify(req.valorEsperado)) {
                    return Object.assign({
                        sucesso: false,
                        gravado: false,
                        motivo: 'CAS_VALOR_DIVERGENTE'
                    }, this._montarMetadadosMonitor(mon, esperouMs));
                }
            } else if (op === 'incrementar') {
                const baseNum = Number(mon.valor) || 0;
                const delta = req.valor !== undefined && Number.isFinite(Number(req.valor)) ? Number(req.valor) : 1;
                proximoValor = baseNum + delta;
            } else if (op === 'fila_push' || op === 'fila_shift') {
                let arr = [];
                if (Array.isArray(mon.valor)) {
                    arr = mon.valor.slice();
                } else if (typeof mon.valor === 'string' && mon.valor.trim()) {
                    try {
                        const parsed = JSON.parse(mon.valor);
                        if (Array.isArray(parsed)) arr = parsed;
                    } catch (_) { arr = []; }
                }
                if (op === 'fila_push') {
                    arr.push(req.valor);
                } else {
                    itemRetirado = arr.length > 0 ? arr.shift() : null;
                }
                proximoValor = typeof mon.valor === 'string' ? JSON.stringify(arr) : arr;
            }

            const mudou = !mon.temValorDefinido || JSON.stringify(anterior) !== JSON.stringify(proximoValor);
            if (op === 'se_diferente' && !mudou) {
                return Object.assign({
                    sucesso: true,
                    gravado: false,
                    mudou: false
                }, this._montarMetadadosMonitor(mon, esperouMs));
            }

            const agora = Date.now();
            mon.valorAnterior = anterior;
            mon.valor = proximoValor;
            mon.temValorDefinido = true;
            mon.versao += 1;
            mon.atualizadoEm = agora;
            mon.dataMudanca = new Date(agora).toISOString();
            mon.dataMudancaLocal = this._formatarDataLocalMs(agora);
            mon.autorUltimaMudanca = autor || dono || 'sistema';
            mon.totalEscritas += 1;

            if (!ehReentrante && retencaoEscritaMs > 0) {
                mon.bloqueioExclusivo = {
                    dono: dono || autor || 'escrita',
                    tabId: tabId || 0,
                    tokenPosse: 'ret_' + agora.toString(36),
                    adquiridoEm: agora,
                    expiraEm: agora + retencaoEscritaMs
                };
                this._agendarProximoExpirarMonitor(chave, mon);
            }

            this._persistirSnapshotMonitoresSessao();
            this._notificarObservadoresMudancaMonitor(mon);
            if (!mon.bloqueioExclusivo) {
                this._despacharFilaMonitor(chave);
            }

            const resp = Object.assign({
                sucesso: true,
                gravado: true,
                mudou
            }, this._montarMetadadosMonitor(mon, esperouMs));
            if (itemRetirado !== undefined) resp.itemRetirado = itemRetirado;
            return resp;
        }

        _enfileirarPedidoMonitor(chave, mon, item) {
            item.cancelado = false;
            item.timer = null;
            if (item.timeoutMs > 0) {
                item.timer = setTimeout(() => {
                    if (item.cancelado) return;
                    item.cancelado = true;
                    const idx = mon.fila.indexOf(item);
                    if (idx >= 0) mon.fila.splice(idx, 1);
                    this._limparLeasesExpiradosMonitor(mon);
                    const esperouMs = Date.now() - item.pedidoEm;
                    item.resolver(Object.assign({
                        sucesso: false,
                        adquirido: false,
                        gravado: false,
                        motivo: 'TIMEOUT_ESPERA_VARIAVEL',
                        chave
                    }, this._montarMetadadosMonitor(mon, esperouMs)));
                    this._despacharFilaMonitor(chave);
                }, item.timeoutMs);
            }
            mon.fila.push(item);
        }

        _enfileirarObservadorMudancaMonitor(chave, mon, obs) {
            obs.cancelado = false;
            obs.timer = null;
            if (obs.timeoutMs > 0) {
                obs.timer = setTimeout(() => {
                    if (obs.cancelado) return;
                    obs.cancelado = true;
                    const idx = mon.observadoresMudanca.indexOf(obs);
                    if (idx >= 0) mon.observadoresMudanca.splice(idx, 1);
                    obs.resolver(Object.assign({
                        sucesso: false,
                        motivo: 'TIMEOUT_AGUARDANDO_MUDANCA',
                        chave
                    }, this._montarMetadadosMonitor(mon, Date.now() - obs.pedidoEm)));
                }, obs.timeoutMs);
            }
            mon.observadoresMudanca.push(obs);
        }

        _notificarObservadoresMudancaMonitor(mon) {
            if (!mon || !mon.observadoresMudanca || mon.observadoresMudanca.length === 0) return;
            const pendentes = mon.observadoresMudanca.slice();
            mon.observadoresMudanca.length = 0;
            for (let i = 0; i < pendentes.length; i++) {
                const obs = pendentes[i];
                if (obs.cancelado) continue;
                if (obs.timer) clearTimeout(obs.timer);
                obs.cancelado = true;
                const esperouMs = Date.now() - obs.pedidoEm;
                obs.resolver(this._executarLeituraAtomicaMonitor(mon, esperouMs));
            }
        }

        _despacharFilaMonitor(chave) {
            const mon = this._monitoresGlobais && this._monitoresGlobais.get(chave);
            if (!mon) return;
            this._limparLeasesExpiradosMonitor(mon);

            while (mon.fila.length > 0) {
                const cabeca = mon.fila[0];
                if (cabeca.cancelado) {
                    mon.fila.shift();
                    continue;
                }
                const esperouMs = Date.now() - cabeca.pedidoEm;

                if (cabeca.tipo === 'LER') {
                    if (!this._podeLerImediatamente(mon)) break;
                    mon.fila.shift();
                    if (cabeca.timer) clearTimeout(cabeca.timer);
                    cabeca.cancelado = true;
                    cabeca.resolver(this._executarLeituraAtomicaMonitor(mon, esperouMs));
                    // Em modo mutex estrito, cada leitura e serializada; em rwlock, acorda todos os leitores consecutivos da cabeca!
                    continue;
                }

                if (cabeca.tipo === 'ESCREVER') {
                    if (!this._podeEscreverImediatamente(mon)) break;
                    mon.fila.shift();
                    if (cabeca.timer) clearTimeout(cabeca.timer);
                    cabeca.cancelado = true;
                    const respEsc = this._executarEscritaAtomicaMonitor(
                        chave,
                        mon,
                        cabeca.requestPayload || {},
                        cabeca.autor,
                        cabeca.dono,
                        cabeca.tabId,
                        cabeca.retencaoEscritaMs,
                        esperouMs,
                        false
                    );
                    cabeca.resolver(respEsc);
                    if (mon.bloqueioExclusivo) break;
                    continue;
                }

                if (cabeca.tipo === 'LOCK') {
                    if (!this._podeAdquirirLockExplicito(mon, cabeca.tipoAcesso || 'exclusive')) break;
                    mon.fila.shift();
                    if (cabeca.timer) clearTimeout(cabeca.timer);
                    cabeca.cancelado = true;
                    const tok = this._concederLockExplicito(chave, mon, cabeca.dono, cabeca.tabId, cabeca.leaseMs, cabeca.tipoAcesso || 'exclusive');
                    cabeca.resolver(Object.assign({
                        sucesso: true,
                        adquirido: true,
                        chave,
                        dono: cabeca.dono,
                        tokenPosse: tok,
                        tipoAcesso: cabeca.tipoAcesso || 'exclusive',
                        ocupados: mon.bloqueioExclusivo ? 1 : mon.detentores.length,
                        maxPermissoes: mon.maxPermissoes
                    }, this._montarMetadadosMonitor(mon, esperouMs)));
                    if (mon.bloqueioExclusivo) break;
                    continue;
                }

                break;
            }
        }

        /**
         * Libera automaticamente todos os bloqueios e pedidos em fila pertencentes a uma guia fechada.
         */
        _persistirTarefasGlobaisSessao() {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.session || !this._tarefasGlobaisAtivas) return;
            try {
                const arr = Array.from(this._tarefasGlobaisAtivas.values());
                chrome.storage.session.set({ jusgovAutomateTarefasGlobais: arr }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                });
            } catch (_) { }
        }

        liberarBloqueiosPorTabId(tabId) {
            const idNum = Number(tabId);
            if (idNum && this._tarefasGlobaisAtivas && this._tarefasGlobaisAtivas.size > 0) {
                let altTarefas = false;
                Array.from(this._tarefasGlobaisAtivas.entries()).forEach(([k, t]) => {
                    if (t && t.tabOrigemId === idNum) {
                        this._tarefasGlobaisAtivas.delete(k);
                        altTarefas = true;
                    }
                });
                if (altTarefas) this._persistirTarefasGlobaisSessao();
            }
            if (!idNum || !this._monitoresGlobais) return 0;
            let liberados = 0;
            this._monitoresGlobais.forEach((mon, chave) => {
                let mudou = false;
                if (mon.bloqueioExclusivo && mon.bloqueioExclusivo.tabId === idNum) {
                    mon.bloqueioExclusivo = null;
                    mudou = true;
                    liberados++;
                }
                if (mon.bloqueioIntencaoEscrita && mon.bloqueioIntencaoEscrita.tabId === idNum) {
                    mon.bloqueioIntencaoEscrita = null;
                    mudou = true;
                    liberados++;
                }
                if (mon.detentores.length > 0) {
                    const antes = mon.detentores.length;
                    mon.detentores = mon.detentores.filter((d) => d.tabId !== idNum);
                    if (mon.detentores.length !== antes) {
                        mudou = true;
                        liberados += (antes - mon.detentores.length);
                    }
                }
                if (mon.fila.length > 0) {
                    mon.fila = mon.fila.filter((f) => {
                        if (f.tabId === idNum) {
                            f.cancelado = true;
                            if (f.timer) clearTimeout(f.timer);
                            return false;
                        }
                        return true;
                    });
                }
                if (mudou) {
                    this._agendarProximoExpirarMonitor(chave, mon);
                    this._despacharFilaMonitor(chave);
                }
            });
            return liberados;
        }
    }

    Object.freeze(AutomateBarraPje.prototype);
    return Object.freeze(AutomateBarraPje);

    /* Frente 7: Exibe comentarios de execucao na minibarra e aborta passo pendente em cliques rapidos sucessivos */
    if (typeof window !== 'undefined' && !window.__JUSGOV_BARRA_COMENTARIO_LISTENER__) {
        window.__JUSGOV_BARRA_COMENTARIO_LISTENER__ = true;
        window.addEventListener('jusgov:automate-comentario', (ev) => {
            try {
                const txt = ev && ev.detail && ev.detail.texto ? String(ev.detail.texto) : '';
                const elStatus = document.querySelector('#jusgov-automate-barra-pje .jusgov-barra-status, #jusgov-pje-barra-controle .jusgov-status-texto');
                if (elStatus && txt) {
                    elStatus.textContent = txt;
                    elStatus.title = txt;
                }
            } catch (_) { }
        });
    }
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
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
            origem: "src/mod-automate/automate-barra-pje.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
