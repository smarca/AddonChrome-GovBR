/* ==========================================================================
 * ARQUIVO: src/mod-automate/automate-barra-pje.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Automate - Barra Flutuante de Controle PJe e Persistência de Contextos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-barra-pje.js
 * - Classe Exportada: AutomateBarraPje (self.JusGovAutomateBarraPje) extends BaseModulo
 * - Métodos Públicos: abrirDialogoConfiguracao, _persistirOverridesContextosStorage, renderizarOuRemoverBarraControlePje, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 * ========================================================================== */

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
            await this.carregarDadosDeclarativos();
            const ctxsDisp = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const listaTodos = (typeof this.listarTodosContextosDeclarados === 'function')
                ? this.listarTodosContextosDeclarados()
                : (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
            const idAlvo = String(contextoId || (ctxsDisp[0] && ctxsDisp[0].id) || (listaTodos[0] && listaTodos[0].id) || '');
            const ctxAlvo = listaTodos.find((c) => c && c.id === idAlvo) || ctxsDisp.find((c) => c && c.id === idAlvo) || null;
            if (this.motorFluxo && idAlvo) this.motorFluxo.contextoAtivoId = idAlvo;
            if (typeof this._carregarParametrosStorage === 'function') await this._carregarParametrosStorage(idAlvo);
            const paramsInit = (ctxAlvo && ctxAlvo.parametrosInicializacao && typeof ctxAlvo.parametrosInicializacao === 'object') ? ctxAlvo.parametrosInicializacao : {};
            const telasCtx = (ctxAlvo && ctxAlvo.telasDialogo && typeof ctxAlvo.telasDialogo === 'object') ? ctxAlvo.telasDialogo : {};
            const temCfg = Boolean(paramsInit.dialogoInicialId || Object.keys(telasCtx).length > 0 || idAlvo === 'pje_trf1_1g');
            const modoPadraoCfg = String(paramsInit.modoPadrao || (temCfg ? 'Perguntar' : 'Silente'));
            if (!opcoes.pularDialogo && temCfg && modoPadraoCfg === 'Perguntar') {
                const resCfg = await this.abrirDialogoConfiguracao(idAlvo);
                return { ok: true, sucesso: Boolean(resCfg && resCfg.confirmado), aguardouDialogo: true, resultadoDialogo: resCfg };
            }
            const modoFinal = modoPadraoCfg === 'Silente'
                ? 'Silente'
                : (this.motorFluxo ? String(this.motorFluxo.obterVariavel('v_CFGSelecionar', 'Silente', idAlvo)) : 'Silente');
            const ex = (typeof this.iniciarAutomacaoContexto === 'function')
                ? this.iniciarAutomacaoContexto(idAlvo, modoFinal)
                : (typeof this.iniciarMonitorAutomacao === 'function' ? this.iniciarMonitorAutomacao(modoFinal) : null);
            if (paramsInit.minimizarAoIniciar !== false) this.minimizado = true;
            this.atualizarStatusBarra(
                modoFinal === 'Silente' ? 'Silente ●' : `${modoFinal} ●`,
                `Modo ativo: ${modoFinal} - aguardando seleção`
            );
            this.renderizarOuRemoverBarraControlePje(true);
            return { ok: true, sucesso: true, estado: ex, modo: modoFinal };
        }

        async abrirDialogoConfiguracao(contextoId = '') {
            // Ao chamar Configurar, pausa/para qualquer execucao ativa do contexto alvo antes de editar parametros
            if (this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao)) {
                if (contextoId && typeof this.pararAutomacaoContexto === 'function') {
                    this.pararAutomacaoContexto(contextoId);
                } else {
                    if (typeof this.pararMonitorAutomacao === 'function') {
                        this.pararMonitorAutomacao();
                    }
                    this.abortarExecucao();
                }
                this.minimizado = false;
                this.atualizarStatusBarra('Parado', 'Pausado para configuração');
                this.renderizarOuRemoverBarraControlePje(true);
            }
            await this.carregarDadosDeclarativos();
            if (!this.motorFluxo) {
                return { confirmado: false, motivo: 'MOTOR_INDISPONIVEL' };
            }
            const ctxsPagina = (typeof this.listarContextosCompativeisComUrl === 'function') ? this.listarContextosCompativeisComUrl() : [];
            const listaDeclarados = (typeof this.listarTodosContextosDeclarados === 'function')
                ? this.listarTodosContextosDeclarados()
                : (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : []);
            const idDesejado = String(contextoId || (ctxsPagina[0] && ctxsPagina[0].id) || (listaDeclarados[0] && listaDeclarados[0].id) || 'pje_trf1_1g');
            const ctxAlvo = listaDeclarados.find((c) => c && c.id === idDesejado) || listaDeclarados[0] || ctxsPagina[0] || null;
            const idCtx = (ctxAlvo && ctxAlvo.id) ? ctxAlvo.id : idDesejado;
            if (this.motorFluxo && idCtx) this.motorFluxo.contextoAtivoId = idCtx;

            await this._carregarParametrosStorage(idCtx);
            let res = null;
            const telasCtx = (ctxAlvo && ctxAlvo.telasDialogo && typeof ctxAlvo.telasDialogo === 'object') ? ctxAlvo.telasDialogo : null;
            const ehCfgCompletaPje = Boolean(
                this.motorFluxo &&
                this.motorFluxo.dialogos &&
                typeof this.motorFluxo.dialogos.exibirDialogoConfiguracao === 'function' &&
                (idCtx === 'pje_trf1_1g' || (telasCtx && telasCtx.cfg_inicial && telasCtx.cfg_etiquetas))
            );

            if (ehCfgCompletaPje) {
                const varsAtuais = (typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis(idCtx) : {};
                const opcoesSchema = (this.dadosAutomate && this.dadosAutomate.opcoesDialogoConfig) || {};
                const rCfg = await this.motorFluxo.dialogos.exibirDialogoConfiguracao(varsAtuais, opcoesSchema);
                const btnCfg = String((rCfg && (rCfg.ButtonPressed || rCfg.botao)) || 'Cancel');
                if (rCfg && btnCfg !== 'Cancel' && btnCfg !== 'Cancelar') {
                    const vals = rCfg.valores || {};
                    const mapaCampos = {
                        Selecionar: 'v_CFGSelecionar',
                        PrimeiroPlano: 'v_CFGPrimeiroPlano',
                        EtqtListaRemoverTp0Txt: 'v_CFGEtqtListaRemoverTp0Txt',
                        EtqtListaRemoverTp1Lista: 'v_CFGEtqtListaRemoverTp1Lista',
                        EtqtListaRemoverTp2Lista: 'v_CFGEtqtListaRemoverTp2Lista',
                        EtqtListaRemoverTp3Lista: 'v_CFGEtqtListaRemoverTp3Lista',
                        EtqtListaIncluir1: 'v_CFGEtqtListaIncluir1',
                        EtqtListaIncluir2: 'v_CFGEtqtListaIncluir2',
                        EtiquetaEntrada: 'v_CFGEtiquetaEntrada',
                        EtiquetaSaida: 'v_CFGEtiquetaSaida',
                        EtiquetaControleExcludente: 'v_CFGEtiquetaControleExcludente',
                        MarcarLidosDocsAutos: 'v_CFGMarcarLidosDocsAutos',
                        PrazosEmAbertoVerf: 'v_CFGPrazosEmAbertoVerf'
                    };
                    Object.keys(mapaCampos).forEach((k) => {
                        if (vals[k] !== undefined) this.motorFluxo.definirVariavel(mapaCampos[k], vals[k]);
                    });
                    if (btnCfg === 'Silente') this.motorFluxo.definirVariavel('v_CFGSelecionar', 'Silente');
                    this.motorFluxo.definirVariavel('v_inConfig', false);
                    res = { confirmado: true, modoBotao: btnCfg === 'Silente' ? 'Silente' : 'Automatizar', contextoId: idCtx };
                } else {
                    res = { confirmado: false, contextoId: idCtx };
                }
            } else if (telasCtx && Object.keys(telasCtx).length > 0 && this.motorFluxo.dialogos && typeof this.motorFluxo.dialogos.exibirFormularioDeclarativoCompacto === 'function') {
                const idDlgPref = (ctxAlvo && ctxAlvo.parametrosInicializacao && ctxAlvo.parametrosInicializacao.dialogoInicialId) || ''; const telaPadrao = (idDlgPref && telasCtx[idDlgPref]) || telasCtx.cfg_inicial || telasCtx[Object.keys(telasCtx)[0]];
                const varsAtuais = (typeof this.motorFluxo.exportarEstadoVariaveis === 'function') ? this.motorFluxo.exportarEstadoVariaveis() : {};
                const rDlg = await this.motorFluxo.dialogos.exibirFormularioDeclarativoCompacto(telaPadrao, varsAtuais);
                const btnDlg = String((rDlg && (rDlg.botao || rDlg.ButtonPressed)) || '');
                const confFinal = Boolean(rDlg && (rDlg.confirmado === true || (btnDlg && !/^(cancel|cancelar|voltar)$/i.test(btnDlg))));
                if (confFinal) {
                    if (rDlg.valores) this.motorFluxo.importarEstadoVariaveis(rDlg.valores, false);
                    res = { confirmado: true, modoBotao: btnDlg || 'Automatizar', contextoId: idCtx };
                } else {
                    res = { confirmado: false, contextoId: idCtx };
                }
            } else {
                res = await this.motorFluxo.dialogoCfg();
            }

            if (res && res.confirmado) {
                this._contextosConfigurados = this._contextosConfigurados || {};
                this._contextosConfigurados[idCtx] = true;
                this._persistirParametrosStorage(idCtx, ctxAlvo);
                if (Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosAutomacao)) {
                    this._persistirOverridesContextosStorage();
                }
                const modoEscolhido = res.modoBotao === 'Silente'
                    ? 'Silente'
                    : String(this.motorFluxo.obterVariavel('v_CFGSelecionar', 'Silente', idCtx));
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
            const idCtx = String(contextoId || (ctxObj && ctxObj.id) || 'pje_trf1_1g');
            const chavesBase = [
                'v_CFGSelecionar', 'v_CFGPrimeiroPlano', 'v_CFGMarcarLidosDocsAutos', 'v_CFGPrazosEmAbertoVerf',
                'v_CFGEtiquetaAuto', 'v_CFGEtiquetaEntrada', 'v_CFGEtiquetaSaida', 'v_CFGEtiquetaControleExcludente',
                'v_CFGEtqtListaRemoverTp0Txt', 'v_CFGEtqtListaRemoverTp1Lista', 'v_CFGEtqtListaRemoverTp2Lista',
                'v_CFGEtqtListaRemoverTp3Lista', 'v_CFGEtqtListaIncluir1', 'v_CFGEtqtListaIncluir2',
                'v_EtiquetaEntrada', 'v_EtiquetaSaida', 'v_EtiquetaExcluirTp0', 'v_EtiquetaExcluirTp1',
                'v_EtiquetaExcluirTp2', 'v_EtiquetaExcluirTp3', 'v_IncluirEtiqueta'
            ];
            const chavesCtx = (ctxObj && ctxObj.estadoInicial && ctxObj.estadoInicial.variaveis)
                ? Object.keys(ctxObj.estadoInicial.variaveis)
                : [];
            const todasChaves = Array.from(new Set([...chavesBase, ...chavesCtx]));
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
            if (!this.consoleExpandido || this.minimizado) return;
            if (this._timerThrottleMiniConsole) return;
            this._timerThrottleMiniConsole = setTimeout(() => {
                this._timerThrottleMiniConsole = null;
                const doc = this.documentoRaiz || (typeof document !== 'undefined' ? document : null);
                if (!doc || !this.consoleExpandido || this.minimizado) return;
                const contextosPagina = (typeof this.listarContextosCompativeisComUrl === 'function')
                    ? this.listarContextosCompativeisComUrl()
                    : [];
                const emExecucaoAgora = (typeof this.possuiExecucaoAtiva === 'function')
                    ? this.possuiExecucaoAtiva()
                    : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
                this._atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora);
            }, 140);
        }

        _atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora) {
            const box = doc && doc.getElementById('jusgov-automate-mini-console');
            if (!box) return;
            const tit = box.querySelector('#jusgov-automate-mc-tit');
            if (tit) {
                tit.textContent = '🖥 Painel de Automação (' + (emExecucaoAgora ? (this.modoMonitor || 'Ativo') : 'Parado') + ')';
            }
            const corpo = box.querySelector('#jusgov-automate-mc-corpo');
            if (!corpo) return;
            const scrollTopAnt = corpo.scrollTop;

            while (corpo.firstChild) corpo.removeChild(corpo.firstChild);

            // Coleta fibras/instrucoes ativas locais + subframes (cross-origin ngFrame / frame-tarefa)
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

            // 1) Resumo compacto da Tab Mae
            const ctx0 = (contextosPagina && contextosPagina[0]) || { id: 'padrao', nome: 'Contexto' };
            const chavesEx = Object.keys(this.execucoesPorContexto || {});
            const ex0 = (this.execucoesPorContexto && this.execucoesPorContexto[ctx0.id])
                || (chavesEx.length > 0 ? this.execucoesPorContexto[chavesEx[0]] : null);
            const estaAtivoPainel = Boolean((ex0 && ex0.ativo) || emExecucaoAgora);
            const estaPausadoPainel = Boolean(ex0 && ex0.pausado);
            const seg = (ex0 && ex0.inicioTs) ? Math.max(0, Math.floor((Date.now() - ex0.inicioTs) / 1000)) : 0;
            const dur = String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
            const tarAtual = (this.motorFluxo && (this.motorFluxo.obterVariavel('_Tarefa_Agora_Listagem', '', ctx0.id) || this.motorFluxo.obterVariavel('Var_Listagem-Tarefa', '', ctx0.id) || this.motorFluxo.obterVariavel('_Tarefa_Agora_TXT', '', ctx0.id))) || this._tarefaSubframe || '-';
            const procAtual = (this.motorFluxo && (this.motorFluxo.obterVariavel('_Processo_Agora_Tarefa', '', ctx0.id) || this.motorFluxo.obterVariavel('Var_Selecionado-Processo', '', ctx0.id) || this.motorFluxo.obterVariavel('_Processo_Agora_Tarefa_N', '', ctx0.id))) || this._processoSubframe || this._ultimoCnjAberto || '-';
            const paralelasQtd = Math.max(
                ativasTodas.filter((x) => x && x.ehParalelo).length,
                (this.motorFluxo && this.motorFluxo._arvoreTarefasParalelas) ? this.motorFluxo._arvoreTarefasParalelas.size : 0
            );
            const semQtd = (this.motorFluxo && this.motorFluxo._semaforosAtivosDono) ? this.motorFluxo._semaforosAtivosDono.size : 0;

            const blocoHier = doc.createElement('div');
            blocoHier.style.cssText = 'background:#1e293b;border:1px solid #334155;border-radius:4px;padding:4px 6px;display:flex;flex-direction:column;gap:1px;';
            const addL = (txt, cor) => {
                const d = doc.createElement('div');
                d.style.cssText = `color:${cor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                d.textContent = txt;
                blocoHier.appendChild(d);
                return d;
            };
            const tagEstado = estaAtivoPainel ? (estaPausadoPainel ? 'PAUSADO' : (ctx0.sempreAtivo ? 'SEMPRE ATIVO' : 'RODANDO')) : 'PARADO';
            addL(`🏛️ ${ctx0.nome} [${tagEstado}] · ⏱ ${dur} · 📊 ${ex0 ? (ex0.ciclos || 0) : 0} exec. · ⚡ ${paralelasQtd} par. · 🚦 ${semQtd} lock`, '#f8fafc');
            addL(`🎯 Tarefa: ${String(tarAtual).replace(/^-$/, '') || '-'}  |  📄 Processo: ${String(procAtual).replace(/^-$/, '') || '-'}`, '#fde68a');
            const linhaFilhas = addL(this._ultimoResumoGuiasFilhas || '↳ 🗂️ Guias Filhas: verificando...', this._ultimoResumoGuiasFilhasCor || '#94a3b8');
            corpo.appendChild(blocoHier);

            // 1.5) Rotina(s) e Instrucao(oes) em Execucao Agora (incluindo ramos paralelos simultaneos!)
            const bxExecAgora = doc.createElement('div');
            bxExecAgora.style.cssText = 'background:#0f172a;border:1px solid #0d9488;border-radius:4px;padding:4px 6px;display:flex;flex-direction:column;gap:2px;';
            const titExec = doc.createElement('div');
            titExec.style.cssText = 'color:#2dd4bf;font-size:9.5px;font-weight:700;display:flex;justify-content:space-between;';
            titExec.textContent = `⚡ ROTINA & INSTRUÇÃO ATUAL (${ativasTodas.length > 0 ? ativasTodas.length + ' ativa(s)' : (estaAtivoPainel ? 'escutando eventos' : 'inativo')})`;
            bxExecAgora.appendChild(titExec);
            if (ativasTodas.length > 0) {
                ativasTodas.forEach((atv) => {
                    const lnAtv = doc.createElement('div');
                    lnAtv.style.cssText = `color:${atv.ehParalelo ? '#c4b5fd' : '#ecfeff'};font-family:Consolas,monospace;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                    const pRamo = atv.ramoRotulo ? `${atv.ramoRotulo} · ` : '';
                    const pEtapa = atv.caminhoPasso ? ` [${atv.caminhoPasso}]` : '';
                    const pInst = atv.instrucaoAtual ? ` -> ${atv.instrucaoAtual}` : '';
                    const txtCompleto = `${atv.ehParalelo ? '⇉ ' : '▶ '}${pRamo}${atv.rotinaNome || atv.rotinaId}${pEtapa}${pInst}`;
                    lnAtv.title = txtCompleto;
                    lnAtv.textContent = txtCompleto;
                    bxExecAgora.appendChild(lnAtv);
                });
            } else {
                const lnEsc = doc.createElement('div');
                lnEsc.style.cssText = `color:${estaAtivoPainel ? '#6ee7b7' : '#64748b'};font-size:9.5px;`;
                lnEsc.textContent = estaAtivoPainel
                    ? `🟢 Modo ${this.modoMonitor || 'Silente'}${ctx0.sempreAtivo ? ' (Sempre Ativo)' : ''} - aguardando seleção de processo ou evento DOM...`
                    : '⏹ Automação parada.';
                bxExecAgora.appendChild(lnEsc);
            }
            corpo.appendChild(bxExecAgora);

            if (typeof this.enviarComandoBackground === 'function' && (!this._ultimoTsGuiasFilhas || (Date.now() - this._ultimoTsGuiasFilhas > 2000))) {
                this._ultimoTsGuiasFilhas = Date.now();
                this.enviarComandoBackground('AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO', {
                    urlsBase: Array.isArray(ctx0.urlsBase) ? ctx0.urlsBase : [],
                    rotasFilhas: Array.isArray(ctx0.rotasFilhas) ? ctx0.rotasFilhas : []
                }).then((rf) => {
                    if (rf && rf.sucesso && rf.qtd > 0) {
                        this._ultimoResumoGuiasFilhasCor = '#7dd3fc';
                        this._ultimoResumoGuiasFilhas = `↳ 🗂️ Guias Filhas (${rf.qtd}): ${(rf.resumos || []).join(', ')}`;
                    } else {
                        this._ultimoResumoGuiasFilhasCor = '#94a3b8';
                        this._ultimoResumoGuiasFilhas = '↳ 🗂️ Guias Filhas: 0 abertas';
                    }
                    if (linhaFilhas.isConnected) {
                        linhaFilhas.style.color = this._ultimoResumoGuiasFilhasCor;
                        linhaFilhas.textContent = this._ultimoResumoGuiasFilhas;
                    }
                }).catch(() => { });
            }

            // 2) Subtelas & Rotas de Entrada identificadas -> Primarios disponiveis -> Internos em execucao
            const subtelasTela = this._listarSubtelasERotinasTelaAtual(doc, contextosPagina);
            const execAtual = this._obterExecucaoInternaAtual();

            const bxSub = doc.createElement('div');
            bxSub.style.cssText = 'background:#0f172a;border:1px solid #1e293b;border-radius:4px;padding:4px 6px;display:flex;flex-direction:column;gap:3px;';
            const titSub = doc.createElement('div');
            titSub.style.cssText = 'color:#38bdf8;font-size:9.5px;font-weight:700;letter-spacing:0.2px;display:flex;justify-content:space-between;align-items:center;';
            titSub.textContent = `🌐 SUBTELAS & ROTAS DE ENTRADA (${subtelasTela.length} identificada${subtelasTela.length === 1 ? '' : 's'})`;
            bxSub.appendChild(titSub);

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

            let internosExibidos = false;
            const internosRodando = [];
            if (execAtual.pilha.length > 1) {
                execAtual.pilha.slice(1).forEach((fr) => {
                    internosRodando.push({
                        rotulo: fr.rotulo || fr.id,
                        etapa: fr.caminhoPasso || ''
                    });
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
            const subtelasOrd = [];
            const visTela = new Set();
            const walkTela = (paiId, nivel) => {
                subtelasTela.forEach((it) => {
                    const s = (it && it.subtela) || {};
                    const pEf = (s.paiSubtelaId && mapaIdsTela.has(s.paiSubtelaId) && s.paiSubtelaId !== s.id) ? s.paiSubtelaId : '';
                    if (pEf === paiId && !visTela.has(s.id || it)) {
                        visTela.add(s.id || it);
                        subtelasOrd.push({ item: it, nivel });
                        if (s.id) walkTela(s.id, nivel + 1);
                    }
                });
            };
            walkTela('', 0);
            subtelasTela.forEach((it) => { const s = (it && it.subtela) || {}; if (!visTela.has(s.id || it)) subtelasOrd.push({ item: it, nivel: 0 }); });

            subtelasOrd.forEach(({ item, nivel }) => {
                const st = item.subtela || {};
                const rotasStr = Array.isArray(st.rotas) ? st.rotas.join(', ') : '';
                const tipoTag = String(st.tipo || st.tipoContainer || 'janela').toLowerCase() === 'iframe' ? 'iframe' : 'janela';

                const cardSt = doc.createElement('div');
                cardSt.style.cssText = `margin-left:${nivel * 14}px;border-left:2px solid ${nivel > 0 ? '#38bdf8' : '#0ea5e9'};padding-left:5px;display:flex;flex-direction:column;gap:1px;`;

                const lnSt = doc.createElement('div');
                lnSt.style.cssText = 'color:#e2e8f0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                lnSt.title = `${st.nome || st.id} (${tipoTag})${rotasStr ? '\nRotas: ' + rotasStr : ''}`;
                lnSt.textContent = `${nivel > 0 ? '↳ ' : '📌 '}${st.nome || st.id} [${tipoTag}]`;
                cardSt.appendChild(lnSt);

                if (item.primarias.length === 0) {
                    const lnVz = doc.createElement('div');
                    lnVz.style.cssText = 'color:#64748b;padding-left:10px;font-style:italic;';
                    lnVz.textContent = '↳ Nenhum fluxo primário nesta subtela';
                    cardSt.appendChild(lnVz);
                } else {
                    item.primarias.forEach((cmd) => {
                        const rodandoEsta = casarPrimariaEmExecucao(cmd);
                        const lnPrim = doc.createElement('div');
                        lnPrim.style.cssText = rodandoEsta
                            ? 'color:#2dd4bf;font-weight:700;padding-left:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(20,184,166,0.12);border-radius:3px;padding-right:4px;'
                            : 'color:#cbd5e1;padding-left:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                        const gat = cmd.gatilho ? ` [${cmd.gatilho}]` : '';
                        const etapa0 = (rodandoEsta && execAtual.pilha[0] && execAtual.pilha[0].caminhoPasso)
                            ? ` (${execAtual.pilha[0].caminhoPasso})`
                            : '';
                        lnPrim.title = `${cmd.nome || cmd.id}${gat}`;
                        lnPrim.textContent = `${rodandoEsta ? '● ⚡' : '↳ ⚡'} ${cmd.nome || cmd.id}${gat}${etapa0}`;
                        cardSt.appendChild(lnPrim);

                        if (rodandoEsta && internosRodando.length > 0) {
                            internosExibidos = true;
                            internosRodando.forEach((intItem, idxI) => {
                                const lnInt = doc.createElement('div');
                                lnInt.style.cssText = `color:#fbbf24;padding-left:${20 + idxI * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                                lnInt.textContent = `↳ 🔧 ${intItem.rotulo}${intItem.etapa ? ' [' + intItem.etapa + ']' : ''}`;
                                cardSt.appendChild(lnInt);
                            });
                        }
                    });
                }
                bxSub.appendChild(cardSt);
            });

            // Fallback se houver rotina interna ou pilha ativa fora dos primarios listados
            if (!internosExibidos && (execAtual.pilha.length > 0 || execAtual.trilhaTexto.length > 0 || execAtual.paralelas.length > 0)) {
                const bxAtv = doc.createElement('div');
                bxAtv.style.cssText = 'border-left:2px solid #f59e0b;padding-left:5px;margin-top:2px;display:flex;flex-direction:column;gap:1px;';
                const titAtv = doc.createElement('div');
                titAtv.style.cssText = 'color:#fbbf24;font-weight:700;';
                titAtv.textContent = '⚙ Em execução agora:';
                bxAtv.appendChild(titAtv);
                if (execAtual.pilha.length > 0) {
                    execAtual.pilha.forEach((fr, idxF) => {
                        const ln = doc.createElement('div');
                        ln.style.cssText = `color:#fde68a;padding-left:${8 + idxF * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                        ln.textContent = `↳ 🔧 ${fr.rotulo || fr.id}${fr.caminhoPasso ? ' [' + fr.caminhoPasso + ']' : ''}`;
                        bxAtv.appendChild(ln);
                    });
                } else if (execAtual.trilhaTexto.length > 0) {
                    execAtual.trilhaTexto.forEach((segTxt, idxS) => {
                        const ln = doc.createElement('div');
                        ln.style.cssText = `color:#fde68a;padding-left:${8 + idxS * 8}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
                        ln.textContent = `↳ 🔧 ${segTxt}`;
                        bxAtv.appendChild(ln);
                    });
                }
                execAtual.paralelas.forEach((par) => {
                    const ln = doc.createElement('div');
                    ln.style.cssText = 'color:#a78bfa;padding-left:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                    ln.textContent = `↳ ⚡ [paralelo] ${par.nome}`;
                    bxAtv.appendChild(ln);
                });
                bxSub.appendChild(bxAtv);
            }

            corpo.appendChild(bxSub);

            // 3) Log ao vivo do Motor (mesclando janela principal + iframes filhos ordenados por horario)
            const logsLocais = (this.motorFluxo && Array.isArray(this.motorFluxo.historicoLogs)) ? this.motorFluxo.historicoLogs : [];
            const logsRemotos = Array.isArray(this._logsSubframes) ? this._logsSubframes : [];
            const logs = logsLocais.concat(logsRemotos)
                .sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0))
                .slice(-25)
                .reverse();
            const bxLog = doc.createElement('div');
            bxLog.style.cssText = 'background:#020617;border:1px solid #1e293b;border-radius:4px;padding:4px 6px;display:flex;flex-direction:column;gap:1px;flex:1 1 auto;';
            const titLog = doc.createElement('div');
            titLog.style.cssText = 'color:#64748b;font-size:9.5px;font-weight:700;margin-bottom:1px;';
            titLog.textContent = '📜 CONSOLE AO VIVO (' + logs.length + ' últimos eventos)';
            bxLog.appendChild(titLog);
            if (logs.length === 0) {
                const vz = doc.createElement('div');
                vz.style.cssText = 'color:#64748b;font-size:9.5px;';
                vz.textContent = 'Aguardando eventos da automação...';
                bxLog.appendChild(vz);
            } else {
                logs.forEach((lg) => {
                    const dt = new Date(lg.timestamp || Date.now());
                    const hh = String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0') + ':' + String(dt.getSeconds()).padStart(2, '0');
                    const ln = doc.createElement('div');
                    ln.style.cssText = 'color:#cbd5e1;font-size:9.5px;line-height:1.2;word-break:break-word;';
                    ln.textContent = `[${hh}] ${lg.subfluxo}: ${lg.mensagem}`;
                    bxLog.appendChild(ln);
                });
            }
            corpo.appendChild(bxLog);
            corpo.scrollTop = scrollTopAnt;
        }

        /**
         * Atualiza o texto de status exibido na barra flutuante inferior, se ela estiver renderizada.
         * @param {string} texto
         */
        _renderizarOuRemoverMiniConsole(doc, contextosPagina, emExecucaoAgora) {
            const idCon = 'jusgov-automate-mini-console';
            const ant = doc.getElementById(idCon);
            if (ant && ant.parentNode) ant.parentNode.removeChild(ant);
            this._pararTimerMiniConsole();
            if (!doc || !doc.body || this.minimizado || !this.consoleExpandido) return;

            const vw = (typeof window !== 'undefined' && window.innerWidth) || 1024;
            const vh = (typeof window !== 'undefined' && window.innerHeight) || 700;
            const largAtual = Math.max(260, Math.min(vw - 24, Number.isFinite(this._miniConsoleLarguraPx) ? Math.round(this._miniConsoleLarguraPx) : 395));
            const altAtual = Math.max(160, Math.min(vh - 40, Number.isFinite(this._miniConsoleAlturaPx) ? Math.round(this._miniConsoleAlturaPx) : 320));

            const box = doc.createElement('div');
            box.id = idCon;
            box.setAttribute('data-jusgov-ignore', 'true');
            box.style.cssText = `position:fixed !important;right:12px !important;bottom:22px !important;width:${largAtual}px !important;height:${altAtual}px !important;min-width:260px !important;min-height:160px !important;max-width:calc(100vw - 24px) !important;max-height:calc(100vh - 36px) !important;z-index:2147483647 !important;background:#0b1120 !important;color:#f8fafc !important;border:1px solid #14b8a6 !important;border-radius:7px !important;box-shadow:0 8px 26px rgba(0,0,0,0.55) !important;font-family:'Arial Narrow','Roboto Condensed','Bahnschrift Condensed','Liberation Sans Narrow',Arial,sans-serif !important;font-size:10px !important;line-height:1.25 !important;display:flex !important;flex-direction:column !important;overflow:hidden !important;isolation:isolate !important;box-sizing:border-box !important;`;
            const stScrollMc = doc.createElement('style');
            stScrollMc.setAttribute('data-jusgov-ignore', 'true');
            stScrollMc.textContent = '#jusgov-automate-mini-console, #jusgov-automate-mini-console * { scrollbar-width: thin !important; scrollbar-color: #334155 transparent !important; } #jusgov-automate-mini-console ::-webkit-scrollbar { width: 5px !important; height: 5px !important; } #jusgov-automate-mini-console ::-webkit-scrollbar-track { background: transparent !important; } #jusgov-automate-mini-console ::-webkit-scrollbar-thumb { background: #334155 !important; border-radius: 999px !important; } #jusgov-automate-mini-console ::-webkit-scrollbar-thumb:hover { background: #64748b !important; } #jusgov-automate-mini-console ::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }';
            box.appendChild(stScrollMc);

            const iniciarResize = (modo) => (ev) => {
                if (ev.button !== 0) return;
                ev.stopPropagation();
                ev.preventDefault();
                this._redimensionandoMiniConsole = true;
                const xIni = ev.clientX;
                const yIni = ev.clientY;
                const rect = box.getBoundingClientRect();
                const wIni = rect.width;
                const hIni = rect.height;
                const alvoCap = ev.currentTarget;
                const pid = ev.pointerId;
                try { if (alvoCap && typeof alvoCap.setPointerCapture === 'function' && pid !== undefined) alvoCap.setPointerCapture(pid); } catch (_) { }

                const shield = doc.createElement('div');
                shield.setAttribute('data-jusgov-ignore', 'true');
                const curShield = modo === 'w' ? 'ew-resize' : (modo === 'n' ? 'ns-resize' : 'nwse-resize');
                shield.style.cssText = `position:fixed !important;inset:0 !important;z-index:2147483647 !important;background:transparent !important;cursor:${curShield} !important;user-select:none !important;touch-action:none !important;`;
                if (doc.body) doc.body.appendChild(shield);

                let encerrado = false;
                const onMove = (em) => {
                    if (encerrado) return;
                    if (typeof em.buttons === 'number' && em.buttons === 0) { encerrarResize(); return; }
                    const maxW = Math.max(260, ((typeof window !== 'undefined' && window.innerWidth) || 1024) - 24);
                    const maxH = Math.max(160, ((typeof window !== 'undefined' && window.innerHeight) || 700) - 36);
                    if (modo === 'nw' || modo === 'w') {
                        const nw = Math.max(260, Math.min(maxW, Math.round(wIni + (xIni - em.clientX))));
                        this._miniConsoleLarguraPx = nw;
                        box.style.setProperty('width', nw + 'px', 'important');
                    }
                    if (modo === 'nw' || modo === 'n') {
                        const nh = Math.max(160, Math.min(maxH, Math.round(hIni + (yIni - em.clientY))));
                        this._miniConsoleAlturaPx = nh;
                        box.style.setProperty('height', nh + 'px', 'important');
                    }
                };
                const onEsc = (ek) => { if (ek && ek.key === 'Escape') encerrarResize(); };
                const encerrarResize = () => {
                    if (encerrado) return;
                    encerrado = true;
                    this._redimensionandoMiniConsole = false;
                    try { if (alvoCap && typeof alvoCap.releasePointerCapture === 'function' && pid !== undefined) alvoCap.releasePointerCapture(pid); } catch (_) { }
                    if (shield.parentNode) shield.parentNode.removeChild(shield);
                    window.removeEventListener('pointermove', onMove, true);
                    window.removeEventListener('pointerup', encerrarResize, true);
                    window.removeEventListener('pointercancel', encerrarResize, true);
                    window.removeEventListener('blur', encerrarResize, true);
                    doc.removeEventListener('keydown', onEsc, true);
                };
                window.addEventListener('pointermove', onMove, true);
                window.addEventListener('pointerup', encerrarResize, true);
                window.addEventListener('pointercancel', encerrarResize, true);
                window.addEventListener('blur', encerrarResize, true);
                doc.addEventListener('keydown', onEsc, true);
            };

            // Bordas invisiveis de redimensionamento (esquerda e topo)
            const bordaEsq = doc.createElement('div');
            bordaEsq.setAttribute('data-jusgov-ignore', 'true');
            bordaEsq.style.cssText = 'position:absolute;left:0;top:12px;bottom:0;width:6px;cursor:ew-resize;z-index:5;touch-action:none;';
            bordaEsq.addEventListener('pointerdown', iniciarResize('w'));
            box.appendChild(bordaEsq);

            const bordaTopo = doc.createElement('div');
            bordaTopo.setAttribute('data-jusgov-ignore', 'true');
            bordaTopo.style.cssText = 'position:absolute;left:12px;right:0;top:0;height:5px;cursor:ns-resize;z-index:5;touch-action:none;';
            bordaTopo.addEventListener('pointerdown', iniciarResize('n'));
            box.appendChild(bordaTopo);

            const cab = doc.createElement('div');
            cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:4px 7px 4px 4px;background:#0f172a;border-bottom:1px solid #1e293b;gap:5px;flex-shrink:0;user-select:none;';

            const esqCab = doc.createElement('div');
            esqCab.style.cssText = 'display:flex;align-items:center;gap:4px;min-width:0;';

            const alcaResize = doc.createElement('span');
            alcaResize.setAttribute('data-jusgov-ignore', 'true');
            alcaResize.title = 'Arraste para redimensionar a mini-janela (duplo clique = tamanho padrão)';
            alcaResize.textContent = '⤡';
            alcaResize.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;color:#38bdf8;font-size:11px;cursor:nwse-resize;flex-shrink:0;border-radius:3px;background:rgba(56,189,248,0.12);';
            alcaResize.style.touchAction = 'none'; alcaResize.addEventListener('pointerdown', iniciarResize('nw'));
            alcaResize.addEventListener('dblclick', (ev) => {
                ev.stopPropagation();
                this._miniConsoleLarguraPx = 395;
                this._miniConsoleAlturaPx = 320;
                box.style.setProperty('width', '395px', 'important');
                box.style.setProperty('height', '320px', 'important');
            });
            esqCab.appendChild(alcaResize);

            const tit = doc.createElement('strong');
            tit.id = 'jusgov-automate-mc-tit';
            tit.style.cssText = 'color:#2dd4bf;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
            tit.textContent = '🖥 Painel de Automação (' + (emExecucaoAgora ? (this.modoMonitor || 'Ativo') : 'Parado') + ')';
            esqCab.appendChild(tit);
            cab.appendChild(esqCab);

            const btnsCab = doc.createElement('div');
            btnsCab.style.cssText = 'display:flex;gap:3px;align-items:center;flex-shrink:0;';
            const mkBtn = (txt, cor, fn, tip) => {
                const b = doc.createElement('button');
                b.type = 'button'; b.textContent = txt; b.title = tip || txt;
                b.style.cssText = `background:#1e293b;color:${cor};border:1px solid #334155;border-radius:4px;padding:1px 5px;font-size:10px;cursor:pointer;font-family:inherit;`;
                b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
                return b;
            };
            btnsCab.appendChild(mkBtn('⚙', '#60a5fa', () => this.abrirDialogoConfiguracao(), 'Abrir Parâmetros'));
            btnsCab.appendChild(mkBtn('↻', '#38bdf8', () => this._atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora), 'Atualizar Console'));
            btnsCab.appendChild(mkBtn('✕', '#94a3b8', () => { this.consoleExpandido = false; this.renderizarOuRemoverBarraControlePje(true); }, 'Fechar Console'));
            cab.appendChild(btnsCab);
            box.appendChild(cab);

            const corpo = doc.createElement('div');
            corpo.id = 'jusgov-automate-mc-corpo';
            corpo.style.cssText = 'padding:5px 7px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;flex:1 1 auto;min-height:0;';
            box.appendChild(corpo);
            doc.body.appendChild(box);

            this._atualizarConteudoMiniConsole(doc, contextosPagina, emExecucaoAgora);

            // Atualizacao ao vivo enquanto o console estiver aberto (cronometro, internos em execucao e logs)
            this._timerRefreshMiniConsole = setInterval(() => {
                if (this._redimensionandoMiniConsole) return;
                if (!box.isConnected || this.minimizado || !this.consoleExpandido) {
                    this._pararTimerMiniConsole();
                    return;
                }
                const ctxs = (typeof this.listarContextosCompativeisComUrl === 'function')
                    ? this.listarContextosCompativeisComUrl()
                    : contextosPagina;
                const execAtiva = (typeof this.possuiExecucaoAtiva === 'function')
                    ? this.possuiExecucaoAtiva()
                    : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
                this._atualizarConteudoMiniConsole(doc, ctxs, execAtiva);
            }, 450);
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
            const contextosPagina = (typeof this.listarContextosCompativeisComUrl === 'function')
                ? this.listarContextosCompativeisComUrl()
                : [];

            // Regra estrita: em paginas sem contextos compativeis, jamais exibir micro-barra nem bolinha!
            if (!emJanelaTopo || contextosPagina.length === 0) {
                removerBarraAtual();
                return;
            }

            const emExecucaoAgora = (typeof this.possuiExecucaoAtiva === 'function')
                ? this.possuiExecucaoAtiva()
                : Boolean(this.monitorAtivo || (this.motorFluxo && this.motorFluxo.emExecucao));
            const ehAbaFilhaAtiva = Boolean(this._ehAbaFilhaCriadaNaAutomacao);

            if (emExecucaoAgora) {
                this.fechadaNaAba = false;
            }
            if ((!this.estaEfetivamenteAtivoNaUrl() && !emExecucaoAgora && !ehAbaFilhaAtiva) || (this.fechadaNaAba && !emExecucaoAgora)) {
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
            const estaPausadoAgora = (typeof this.estaContextoPausado === 'function') ? this.estaContextoPausado() : false;

            const barra = doc.createElement('div');
            barra.id = idBarra;
            barra.__jusgovAutomateOwner = this;
            barra.setAttribute('data-jusgov-ignore', 'true');
            if (typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                barra.setAttribute('popover', 'manual');
            }

            // Modo Minimizado = Bolinha inteligente no canto inferior direito (estilo ministatus do Pomodoro!)
            if (this.minimizado) {
                const corBordaBolinha = emExecucaoAgora
                    ? (estaPausadoAgora ? '#f59e0b' : '#14b8a6')
                    : (ehAbaFilhaAtiva ? '#38bdf8' : '#475569');
                const corIconeBolinha = emExecucaoAgora
                    ? (estaPausadoAgora ? '#fbbf24' : '#2dd4bf')
                    : (ehAbaFilhaAtiva ? '#38bdf8' : '#cbd5e1');
                const glifoBolinha = emExecucaoAgora
                    ? (estaPausadoAgora ? '⏸' : '⚡')
                    : (ehAbaFilhaAtiva ? '✓' : '⚡');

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
                    emExecucaoAgora ? 'box-shadow:0 2px 8px rgba(20,184,166,0.42) !important' : 'box-shadow:0 2px 6px rgba(15,23,42,0.45) !important',
                    'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif !important',
                    'font-size:10.5px !important', 'font-weight:800 !important', 'line-height:1 !important',
                    'user-select:none !important', 'touch-action:none !important', 'cursor:pointer !important'
                ].join(';');

                const tipBolinha = this._montarTooltipExecucaoBarra(contextoAtual && contextoAtual.nome ? contextoAtual.nome : '');
                barra.title = tipBolinha;

                const spanDot = doc.createElement('span');
                spanDot.id = 'jusgov-automate-min-txt';
                spanDot.setAttribute('data-jusgov-ignore', 'true');
                spanDot.title = tipBolinha;
                spanDot.style.cssText = 'pointer-events:none;line-height:1;display:inline-block;';
                spanDot.textContent = glifoBolinha;
                barra.appendChild(spanDot);
            } else {
                barra.style.cssText = [
                    'position:fixed !important', 'top:auto !important', 'bottom:0px !important',
                    'left:0px !important', 'right:auto !important', 'margin:0 !important',
                    'transform:none !important', 'height:17px !important', 'min-height:0 !important',
                    'box-sizing:border-box !important', 'z-index:2147483647 !important',
                    'isolation:isolate !important', 'display:inline-flex !important',
                    'align-items:center !important', 'gap:3px !important',
                    'background:#0f172a !important', 'color:#f8fafc !important',
                    'padding:0 5px !important', 'border-radius:4px 4px 0 0 !important',
                    'border:none !important', 'outline:none !important',
                    'box-shadow:0 -1px 5px rgba(15,23,42,0.4) !important',
                    'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif !important',
                    'font-size:10px !important', 'line-height:12px !important', 'white-space:nowrap !important',
                    'user-select:none !important', 'touch-action:none !important', 'cursor:grab !important'
                ].join(';');

                const criarMicroBtn = (rotulo, bg, corTxt, tituloTip, onClick, borda = 'none') => {
                    const btn = doc.createElement('button');
                    btn.type = 'button';
                    btn.setAttribute('data-jusgov-ignore', 'true');
                    btn.textContent = rotulo;
                    btn.title = tituloTip;
                    btn.style.cssText = `background:${bg} !important;color:${corTxt} !important;border:${borda} !important;border-radius:2px !important;height:13px !important;min-height:0 !important;min-width:0 !important;line-height:12px !important;padding:0 4px !important;margin:0 !important;font-size:10px !important;font-weight:600 !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;box-sizing:border-box !important;`;
                    btn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        onClick(ev);
                    });
                    return btn;
                };

                const criarIconeLimpoBtn = (rotulo, corIcone, hoverBg, tituloTip, onClick) => {
                    const btn = doc.createElement('button');
                    btn.type = 'button';
                    btn.setAttribute('data-jusgov-ignore', 'true');
                    btn.textContent = rotulo;
                    btn.title = tituloTip;
                    btn.style.cssText = `background:transparent !important;color:${corIcone} !important;border:none !important;border-radius:3px !important;height:14px !important;min-height:0 !important;min-width:14px !important;line-height:13px !important;padding:0 3px !important;margin:0 !important;font-size:11px !important;font-weight:700 !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;box-sizing:border-box !important;`;
                    btn.addEventListener('mouseenter', () => { btn.style.setProperty('background', hoverBg, 'important'); });
                    btn.addEventListener('mouseleave', () => { btn.style.setProperty('background', 'transparent', 'important'); });
                    btn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        onClick(ev);
                    });
                    return btn;
                };

                const alcaLarguraEsq = doc.createElement('span');
                alcaLarguraEsq.setAttribute('data-jusgov-ignore', 'true');
                alcaLarguraEsq.title = 'Arraste horizontalmente para aumentar ou diminuir a largura (duplo clique = padrão)';
                alcaLarguraEsq.textContent = '⋮';
                alcaLarguraEsq.style.cssText = 'display:inline-flex !important;align-items:center !important;justify-content:center !important;width:7px !important;height:14px !important;color:#64748b !important;font-size:10px !important;cursor:ew-resize !important;padding:0 1px !important;margin:0 !important;flex-shrink:0 !important;';

                const textoStatusAtual = String(this._statusBarraTexto || (emExecucaoAgora ? `${this.modoMonitor || 'Ativo'} ●` : 'Pronto'));
                const tipExecucao = this._montarTooltipExecucaoBarra(contextoAtual && contextoAtual.nome ? contextoAtual.nome : '');

                const larguraAtualPx = (Number.isFinite(this.larguraStatusPx) && this.larguraStatusPx >= 120) ? Math.round(this.larguraStatusPx) : null;
                const statusTxt = doc.createElement('span');
                statusTxt.id = 'jusgov-automate-status-txt';
                statusTxt.setAttribute('data-jusgov-ignore', 'true');
                const minAutoPx = (!larguraAtualPx && Number.isFinite(this.larguraMaximaAutoPx) && this.larguraMaximaAutoPx > 0)
                    ? Math.round(this.larguraMaximaAutoPx)
                    : 0;
                statusTxt.style.cssText = `font-size:10px !important;line-height:12px !important;color:#2dd4bf;font-weight:600;max-width:${larguraAtualPx ? larguraAtualPx + 'px' : '78vw'};${larguraAtualPx ? ('width:' + larguraAtualPx + 'px;') : (minAutoPx ? ('min-width:' + minAutoPx + 'px;') : '')}overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px;`;
                statusTxt.textContent = textoStatusAtual;
                statusTxt.title = tipExecucao;

                alcaLarguraEsq.style.setProperty('touch-action', 'none', 'important');
                alcaLarguraEsq.addEventListener('pointerdown', (ev) => {
                    if (ev.button !== 0) return;
                    ev.stopPropagation();
                    ev.preventDefault();
                    const xIni = ev.clientX;
                    const wIni = Math.max(120, Math.round(statusTxt.getBoundingClientRect().width || 240));
                    const shieldW = doc.createElement('div');
                    shieldW.setAttribute('data-jusgov-ignore', 'true');
                    shieldW.style.cssText = 'position:fixed !important;inset:0 !important;z-index:2147483647 !important;background:transparent !important;cursor:ew-resize !important;user-select:none !important;touch-action:none !important;';
                    if (doc.body) doc.body.appendChild(shieldW);
                    let encW = false;
                    const onMoveW = (em) => {
                        if (encW) return;
                        if (typeof em.buttons === 'number' && em.buttons === 0) { onUpW(); return; }
                        const maxW = Math.max(220, Math.min(920, Math.round((window.innerWidth || 1000) * 0.78)));
                        const novaW = Math.max(120, Math.min(maxW, Math.round(wIni + (xIni - em.clientX))));
                        this.larguraStatusPx = novaW;
                        statusTxt.style.maxWidth = novaW + 'px';
                        statusTxt.style.width = novaW + 'px';
                        if (typeof this._reajustarPosicaoBarraAtiva === 'function') this._reajustarPosicaoBarraAtiva();
                    };
                    const onUpW = () => {
                        if (encW) return;
                        encW = true;
                        if (shieldW.parentNode) shieldW.parentNode.removeChild(shieldW);
                        window.removeEventListener('pointermove', onMoveW, true);
                        window.removeEventListener('pointerup', onUpW, true);
                        window.removeEventListener('pointercancel', onUpW, true);
                        window.removeEventListener('blur', onUpW, true);
                        try {
                            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && Number.isFinite(this.larguraStatusPx)) {
                                chrome.storage.local.set({ jusgovAutomateBarraLarguraPx: this.larguraStatusPx }).catch(() => { });
                            }
                        } catch (_) { }
                    };
                    window.addEventListener('pointermove', onMoveW, true);
                    window.addEventListener('pointerup', onUpW, true);
                    window.addEventListener('pointercancel', onUpW, true);
                    window.addEventListener('blur', onUpW, true);
                });
                alcaLarguraEsq.addEventListener('dblclick', (ev) => {
                    ev.stopPropagation();
                    this.larguraStatusPx = null;
                    this.larguraMaximaAutoPx = 0;
                    statusTxt.style.width = '';
                    statusTxt.style.minWidth = '';
                    statusTxt.style.maxWidth = '78vw';
                    try {
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            chrome.storage.local.remove(['jusgovAutomateBarraLarguraPx']).catch(() => { });
                        }
                    } catch (_) { }
                    if (typeof this._reajustarPosicaoBarraAtiva === 'function') this._reajustarPosicaoBarraAtiva();
                });

                const btnMin = criarIconeLimpoBtn(
                    '─',
                    '#94a3b8',
                    'rgba(148,163,184,0.18)',
                    'Minimizar em bolinha no canto inferior direito',
                    () => {
                        this.minimizado = true;
                        this.renderizarOuRemoverBarraControlePje(true);
                    }
                );

                barra.appendChild(alcaLarguraEsq);

                // Pagina filha criada durante automacao -> somente mini ultimo status + minimizar (vira bolinha)
                if (ehAbaFilhaAtiva && !emExecucaoAgora) {
                    barra.appendChild(statusTxt);
                    barra.appendChild(btnMin);
                } else {
                    contextosPagina.forEach((ctxItem) => {
                        const exCtx = (this.execucoesPorContexto && this.execucoesPorContexto[ctxItem.id]) || null;
                        const rodandoEste = Boolean(exCtx && exCtx.ativo);
                        if (rodandoEste) {
                            const pausadoEste = Boolean(exCtx.pausado);
                            barra.appendChild(criarIconeLimpoBtn(
                                pausadoEste ? '▶' : '⏸',
                                pausadoEste ? '#2dd4bf' : '#fbbf24',
                                pausadoEste ? 'rgba(45,212,191,0.18)' : 'rgba(251,191,36,0.18)',
                                pausadoEste ? `Retomar ${ctxItem.nome}` : `Pausar ${ctxItem.nome}`,
                                () => {
                                    if (typeof this.pausarOuRetomarContexto === 'function') {
                                        this.pausarOuRetomarContexto(ctxItem.id);
                                    }
                                }
                            ));
                            barra.appendChild(criarIconeLimpoBtn(
                                '■',
                                '#f87171',
                                'rgba(248,113,113,0.18)',
                                `Parar ${ctxItem.nome}`,
                                () => {
                                    if (typeof this.pararAutomacaoContexto === 'function') {
                                        this.pararAutomacaoContexto(ctxItem.id);
                                    }
                                    if (!this.possuiExecucaoAtiva()) {
                                        this.abortarExecucao();
                                        this.consoleExpandido = false;
                                        this.fechadaNaAba = true;
                                        this._ehAbaFilhaCriadaNaAutomacao = false;
                                        this._telemetriaSubframes = {};
                                        this._pararTimerMiniConsole();
                                        this.renderizarOuRemoverBarraControlePje(true);
                                    }
                                }
                            ));
                        } else if (!ctxItem.ehSubtelaFilhaPassiva) {
                            barra.appendChild(criarIconeLimpoBtn(
                                contextosPagina.length > 1 ? `▶ ${ctxItem.nomeCurto}` : '▶',
                                '#2dd4bf',
                                'rgba(45,212,191,0.18)',
                                `Iniciar automação: ${ctxItem.nome}`,
                                async () => {
                                    await this.iniciarContextoComParametros(ctxItem.id);
                                }
                            ));
                            const ehConfiguradoCtx = Boolean(this._contextosConfigurados && this._contextosConfigurados[ctxItem.id]);
                            barra.appendChild(criarIconeLimpoBtn(
                                '⚙',
                                ehConfiguradoCtx ? '#34d399' : '#60a5fa',
                                ehConfiguradoCtx ? 'rgba(52,211,153,0.22)' : 'rgba(96,165,250,0.18)',
                                `Configurar ${ctxItem.nome} (${ehConfiguradoCtx ? 'Configurado' : 'Padrão'})`,
                                async () => {
                                    await this.abrirDialogoConfiguracao(ctxItem.id);
                                }
                            ));
                        }
                    });

                    barra.appendChild(statusTxt);
                    const btnConsole = criarIconeLimpoBtn(
                        '🖥',
                        this.consoleExpandido ? '#2dd4bf' : '#94a3b8',
                        'rgba(45,212,191,0.18)',
                        this.consoleExpandido ? 'Recolher painel de execução' : 'Abrir painel de execução e registros',
                        () => {
                            this.consoleExpandido = !this.consoleExpandido;
                            this.renderizarOuRemoverBarraControlePje(true);
                        }
                    );
                    barra.appendChild(btnConsole);
                    barra.appendChild(btnMin);

                    if (!emExecucaoAgora) {
                        const btnFechar = criarIconeLimpoBtn(
                            '×',
                            '#fca5a5',
                            'rgba(248,113,113,0.18)',
                            'Fechar barra nesta aba',
                            () => {
                                if (this.possuiExecucaoAtiva && this.possuiExecucaoAtiva()) return;
                                this.fechadaNaAba = true;
                                this.abortarExecucao();
                                this.renderizarOuRemoverBarraControlePje(true);
                            }
                        );
                        barra.appendChild(btnFechar);
                    }
                }
            }

            doc.body.appendChild(barra);
            if (typeof barra.showPopover === 'function') {
                try {
                    if (barra.matches && barra.matches(':popover-open')) barra.hidePopover();
                    barra.showPopover();
                } catch (_) { }
            }

            const aplicarPosicaoColadaBordaInferior = (xDesejado = null) => {
                if (!barra.isConnected) return;
                const m = obterMetricasViewport();
                const margemDir = this.minimizado ? Math.max(3, m.sbW + 3) : m.reservaDireita;
                if (!this.minimizado && !Number.isFinite(this.larguraStatusPx)) {
                    const stEl = doc.getElementById('jusgov-automate-status-txt');
                    if (stEl) {
                        const wMsg = Math.ceil(stEl.getBoundingClientRect().width || 0);
                        if (wMsg > (this.larguraMaximaAutoPx || 0)) {
                            this.larguraMaximaAutoPx = wMsg;
                            stEl.style.minWidth = wMsg + 'px';
                        }
                    }
                }
                if (this.minimizado || xDesejado === null || !Number.isFinite(Number(xDesejado))) {
                    barra.style.setProperty('left', 'auto', 'important');
                    barra.style.setProperty('right', `${Math.round(margemDir)}px`, 'important');
                } else {
                    const rect = barra.getBoundingClientRect();
                    const larg = Math.max(44, Math.ceil(rect.width || 180));
                    const minX = 6;
                    const maxX = Math.max(minX, m.vw - larg - margemDir);
                    const xClamped = Math.max(minX, Math.min(Number(xDesejado), maxX));
                    this.barraX = xClamped;
                    barra.style.setProperty('right', 'auto', 'important');
                    barra.style.setProperty('left', `${Math.round(xClamped)}px`, 'important');
                }
                barra.style.setProperty('bottom', `${this.minimizado ? (m.sbH + 3) : m.sbH}px`, 'important');
            };

            this._reajustarPosicaoBarraAtiva = () => aplicarPosicaoColadaBordaInferior(this.minimizado ? null : this.barraX);
            aplicarPosicaoColadaBordaInferior(this.minimizado ? null : this.barraX);
            if (!this.minimizado && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                try {
                    chrome.storage.local.get(['jusgovAutomateBarraPosX', 'jusgovAutomateBarraLarguraPx'], (resPos) => {
                        if (!barra.isConnected || this.minimizado) return;
                        if (resPos && typeof resPos.jusgovAutomateBarraLarguraPx === 'number' && Number.isFinite(resPos.jusgovAutomateBarraLarguraPx) && !Number.isFinite(this.larguraStatusPx)) {
                            this.larguraStatusPx = Math.max(120, Math.round(resPos.jusgovAutomateBarraLarguraPx));
                            const stEl = doc.getElementById('jusgov-automate-status-txt');
                            if (stEl) {
                                stEl.style.maxWidth = this.larguraStatusPx + 'px';
                                stEl.style.width = this.larguraStatusPx + 'px';
                            }
                        }
                        if (!Number.isFinite(this.barraX) && resPos && typeof resPos.jusgovAutomateBarraPosX === 'number' && Number.isFinite(resPos.jusgovAutomateBarraPosX)) {
                            aplicarPosicaoColadaBordaInferior(resPos.jusgovAutomateBarraPosX);
                        } else {
                            aplicarPosicaoColadaBordaInferior(this.barraX);
                        }
                    });
                } catch (_) { }
            }

            let arrastando = false;
            let deslocou = false;
            let inicioMouseX = 0;
            let inicioLeft = 0;

            const aoMouseDown = (ev) => {
                if (ev.button !== 0) return;
                if (ev.target && ev.target.closest && ev.target.closest('button')) return;
                arrastando = true;
                deslocou = false;
                inicioMouseX = ev.clientX;
                inicioLeft = barra.getBoundingClientRect().left;
                barra.style.setProperty('cursor', 'grabbing', 'important');
                ev.preventDefault();
            };

            const aoMouseMove = (ev) => {
                if (arrastando) {
                    const dx = ev.clientX - inicioMouseX;
                    if (Math.abs(dx) > 4) deslocou = true;
                    aplicarPosicaoColadaBordaInferior(inicioLeft + dx);
                    return;
                }
                if (!this.minimizado) {
                    const m = obterMetricasViewport();
                    if (ev.clientX >= (m.vw - m.reservaDireita - 4)) {
                        const r = barra.getBoundingClientRect();
                        if (r.right >= (m.vw - m.reservaDireita - 2)) {
                            aplicarPosicaoColadaBordaInferior(r.left - 22);
                        }
                    }
                }
            };

            const aoMouseUp = () => {
                if (!arrastando) return;
                arrastando = false;
                barra.style.setProperty('cursor', 'grab', 'important');
                if (deslocou) {
                    try {
                        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                            chrome.storage.local.set({ jusgovAutomateBarraPosX: this.barraX }).catch(() => { });
                        }
                    } catch (_) { }
                } else if (this.minimizado) {
                    this.minimizado = false;
                    this.consoleExpandido = true;
                    this.renderizarOuRemoverBarraControlePje(true);
                }
            };

            const aoResize = () => aplicarPosicaoColadaBordaInferior(this.minimizado ? null : this.barraX);
            if (!this.minimizado && this.consoleExpandido && typeof this._renderizarOuRemoverMiniConsole === 'function') {
                this._renderizarOuRemoverMiniConsole(doc, contextosPagina, emExecucaoAgora);
            } else {
                if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
                const conAnt = doc.getElementById('jusgov-automate-mini-console');
                if (conAnt && conAnt.parentNode) conAnt.parentNode.removeChild(conAnt);
            }

            barra.addEventListener('mousedown', aoMouseDown);
            doc.addEventListener('mousemove', aoMouseMove, { passive: true });
            doc.addEventListener('mouseup', aoMouseUp);
            if (typeof window !== 'undefined') {
                window.addEventListener('resize', aoResize);
            }

            this._limparOuvintesBarra = () => {
                this._reajustarPosicaoBarraAtiva = null;
                if (typeof this._pararTimerMiniConsole === 'function') this._pararTimerMiniConsole();
                barra.removeEventListener('mousedown', aoMouseDown);
                doc.removeEventListener('mousemove', aoMouseMove);
                doc.removeEventListener('mouseup', aoMouseUp);
                if (typeof window !== 'undefined') {
                    window.removeEventListener('resize', aoResize);
                }
            };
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
         * - `AUTOMATE_OBTER_STATUS`
         * - `AUTOMATE_LOCALIZAR_ABA_AUTOS`
         * - `AUTOMATE_FECHAR_ABA_AUTOS`
         * - `AUTOMATE_FECHAR_TODAS_ABAS_AUTOS`
         * - `AUTOMATE_FOCAR_ABA`
         * @param {Object} request
         * @param {Object} sender
         * @param {Function} sendResponse
         * @returns {boolean} true se a resposta for assincrona.
         */
        tratarMensagemRuntime(request, sender, sendResponse) {
            if (!request || typeof request.acao !== 'string') return false;
            const acao = request.acao;

            if (acao === 'AUTOMATE_OBTER_STATUS') {
                sendResponse({
                    sucesso: true,
                    ativo: this.ativo,
                    versaoSchema: (this.dadosAutomate && this.dadosAutomate.meta && this.dadosAutomate.meta.versaoSchema) || '1.0.0'
                });
                return false;
            }

            if (acao === 'AUTOMATE_LOCALIZAR_ABA_AUTOS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, abas: [] });
                    return false;
                }
                const numProc = String(request.numeroProcesso || '').trim();
                chrome.tabs.query({}, (abas) => {
                    const encontradas = (abas || []).filter((aba) => {
                        const url = String(aba.url || '');
                        const titulo = String(aba.title || '');
                        const ehAutos = url.includes('listAutosDigitais.seam') || url.includes('/Detalhe/');
                        if (!ehAutos) return false;
                        return !numProc || titulo.includes(numProc) || url.includes(numProc);
                    }).map(a => ({ id: a.id, url: a.url, title: a.title }));
                    sendResponse({ sucesso: true, abas: encontradas });
                });
                return true;
            }

            if (acao === 'AUTOMATE_FECHAR_ABA_AUTOS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, fechadas: 0 });
                    return false;
                }
                const numProc = String(request.numeroProcesso || '').trim();
                chrome.tabs.query({}, (abas) => {
                    const idsParaFechar = (abas || []).filter((aba) => {
                        const url = String(aba.url || '');
                        const titulo = String(aba.title || '');
                        const ehAutos = url.includes('listAutosDigitais.seam');
                        if (!ehAutos) return false;
                        return !numProc || titulo.includes(numProc);
                    }).map(a => a.id).filter(Boolean);

                    if (idsParaFechar.length === 0) {
                        sendResponse({ sucesso: true, fechadas: 0 });
                        return;
                    }
                    chrome.tabs.remove(idsParaFechar, () => {
                        sendResponse({ sucesso: true, fechadas: idsParaFechar.length });
                    });
                });
                return true;
            }

            if (acao === 'AUTOMATE_FECHAR_TODAS_ABAS_AUTOS') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, fechadas: 0 });
                    return false;
                }
                chrome.tabs.query({}, (abas) => {
                    const idsParaFechar = (abas || [])
                        .filter(aba => String(aba.url || '').includes('listAutosDigitais.seam'))
                        .map(a => a.id)
                        .filter(Boolean);

                    if (idsParaFechar.length === 0) {
                        sendResponse({ sucesso: true, fechadas: 0 });
                        return;
                    }
                    chrome.tabs.remove(idsParaFechar, () => {
                        sendResponse({ sucesso: true, fechadas: idsParaFechar.length });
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

            if (acao === 'AUTOMATE_MARCAR_LIDOS_E_FECHAR_AUTOS_ANTERIORES') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, marcadasComoLidas: 0, fechadas: 0 });
                    return false;
                }
                const cnjAtual = String(request.cnjAtual || '').trim();
                const cnjAnterior = String(request.cnjAnterior || '').trim();
                const marcarLidos = request.marcarLidos !== false;
                const rxCnj = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;

                (async () => {
                    try {
                        const abas = await chrome.tabs.query({});
                        const abasAnteriores = (abas || []).filter((aba) => {
                            if (!aba || !aba.id) return false;
                            const url = String(aba.url || '');
                            const titulo = String(aba.title || '');
                            if (!url.includes('listAutosDigitais.seam')) return false;
                            if (cnjAtual && (titulo.includes(cnjAtual) || url.includes(cnjAtual))) return false;
                            if (cnjAnterior && (titulo.includes(cnjAnterior) || url.includes(cnjAnterior))) return true;
                            const mTit = titulo.match(rxCnj);
                            if (mTit && mTit[0] && mTit[0] !== cnjAtual) return true;
                            return false;
                        });

                        let marcadasComoLidas = 0;
                        let fechadas = 0;

                        for (let i = 0; i < abasAnteriores.length; i++) {
                            const abaAnt = abasAnteriores[i];
                            let clicouMarcar = false;
                            if (marcarLidos && chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
                                try {
                                    const resExec = await chrome.scripting.executeScript({
                                        target: { tabId: abaAnt.id },
                                        func: () => {
                                            const seletores = [
                                                ".panel-doc-nao-lido input[value='Marcar todos como lidos']",
                                                ".panel-doc-nao-lido input[value*='Marcar todos' i]",
                                                ".panel-doc-nao-lido input[type='button']",
                                                "input[value='Marcar todos como lidos']",
                                                "button[title*='Marcar todos como lidos' i]"
                                            ];
                                            for (let k = 0; k < seletores.length; k++) {
                                                const btn = document.querySelector(seletores[k]);
                                                if (btn && btn.offsetParent !== null && !btn.disabled) {
                                                    btn.click();
                                                    return true;
                                                }
                                            }
                                            return false;
                                        }
                                    });
                                    if (Array.isArray(resExec) && resExec[0] && resExec[0].result === true) {
                                        clicouMarcar = true;
                                        marcadasComoLidas++;
                                    }
                                } catch (_) { }
                            }
                            if (clicouMarcar) {
                                await new Promise((r) => setTimeout(r, 750));
                            }
                            try {
                                await chrome.tabs.remove(abaAnt.id);
                                fechadas++;
                            } catch (_) { }
                        }

                        sendResponse({ sucesso: true, marcadasComoLidas, fechadas });
                    } catch (err) {
                        sendResponse({ sucesso: false, erro: String(err), marcadasComoLidas: 0, fechadas: 0 });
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
                        const inspecionarCandidatasUmaVez = async () => {
                            const todasAbas = await chrome.tabs.query({});
                            const cands = (todasAbas || []).filter((aba) => {
                                if (!aba || !aba.id) return false;
                                const url = String(aba.url || aba.pendingUrl || '');
                                if (!padraoUrl) return true;
                                return url.includes(padraoUrl);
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
                                    try {
                                        const resLeitura = await chrome.scripting.executeScript({
                                            target: { tabId: aba.id },
                                            args: [seletoresVerificar, regexExtrair],
                                            func: (sels, rxStr) => {
                                                let bruto = '';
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
                                                        if (el) {
                                                            const t = String(el.textContent || el.innerText || el.value || '').trim();
                                                            if (t) { bruto = t; break; }
                                                        }
                                                    } catch (_) { }
                                                }
                                                if (!bruto) bruto = String(document.title || '');
                                                if (rxStr) {
                                                    try {
                                                        const m = bruto.match(new RegExp(rxStr));
                                                        if (m) return String(m[1] || m[0] || '').trim();
                                                    } catch (_) { }
                                                }
                                                return bruto.trim();
                                            }
                                        });
                                        if (Array.isArray(resLeitura) && resLeitura[0] && typeof resLeitura[0].result === 'string') {
                                            textoExtraido = resLeitura[0].result;
                                        }
                                    } catch (_) { }
                                }

                                if (!textoExtraido) {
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
                                    corresponde = true;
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
                        if (resInsp.cands.length === 0 && (acaoNaAba !== 'verificar' || aguardarCargaMs <= 0)) {
                            if (acaoNaAba === 'verificar') {
                                this._snapshotAbasPorPadrao.set(padraoUrl, { ts: Date.now(), ids: new Set() });
                            }
                            sendResponse({ sucesso: true, semAbasAbertas: true, correspondencias: 0, acoesExecutadas: 0, fechadas: 0, abas: [] });
                            return;
                        }

                        let paresCorrespondentes = resInsp.encontradas;
                        const tempoEsperaEfetivo = (acaoNaAba === 'verificar' && paresCorrespondentes.length === 0)
                            ? (aguardarCargaMs > 0 ? aguardarCargaMs : (resInsp.temNovaCarregando ? 6000 : 0))
                            : 0;

                        if (tempoEsperaEfetivo > 0) {
                            const limite = Date.now() + tempoEsperaEfetivo;
                            while (Date.now() < limite && paresCorrespondentes.length === 0) {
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
                                        const resClique = await chrome.scripting.executeScript({
                                            target: { tabId: aba.id },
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

                        sendResponse({
                            sucesso: true,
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
                const chaveTarefa = `${ctxId}::${tabOrig}`;
                const atual = this._tarefasGlobaisAtivas.get(chaveTarefa) || {
                    tarefaId: chaveTarefa,
                    contextoId: ctxId,
                    tabOrigemId: tabOrig,
                    urlOrigem: String(request.urlOrigem || (sender && sender.tab && sender.tab.url) || ''),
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
                    const rxCnj = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;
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
                        const filhas = todasAbas.filter((a) => a && a.id !== t.tabOrigemId && (idsDesc.has(a.id) || (idsDesc.size === 0 && String(a.url || '').includes('listAutosDigitais.seam')))).map((f) => {
                            const m = String(f.title || f.url || '').match(rxCnj);
                            return { tabId: f.id, windowId: f.windowId, profundidade: mapaProf.get(f.id) || 1, titulo: m ? m[0] : String(f.title || f.url || 'Guia #' + f.id).slice(0, 32) };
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

            if (acao === 'AUTOMATE_GLOBAL_RESETAR') {
                const chave = String(request.chave || '').trim();
                const mon = this._monitoresGlobais.get(chave);
                if (mon) {
                    const valChk = this._validarChaveAcessoMonitor(mon, request.chaveAcesso);
                    if (!valChk.ok) {
                        sendResponse({ sucesso: false, erro: valChk.erro, chave });
                        return false;
                    }
                    mon.bloqueioExclusivo = null;
                    mon.bloqueioIntencaoEscrita = null;
                    mon.detentores = [];
                    mon.delegacoes = [];
                    if (mon.timerLease) { clearTimeout(mon.timerLease); mon.timerLease = null; }
                    this._despacharFilaMonitor(chave);
                }
                sendResponse({ sucesso: true, chave });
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

            if (acao === 'AUTOMATE_GLOBAL_LER_SYNC' || acao === 'AUTOMATE_VAR_SYNC_LER') {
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
                const timeoutMs = Number.isFinite(rawTimeout) ? rawTimeout : (acao === 'AUTOMATE_VAR_SYNC_LER' ? 0 : -1);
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

            if (acao === 'AUTOMATE_GLOBAL_GRAVAR_SYNC' || acao === 'AUTOMATE_VAR_SYNC_GRAVAR') {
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
                const timeoutMs = Number.isFinite(rawTimeout) ? rawTimeout : (acao === 'AUTOMATE_VAR_SYNC_GRAVAR' ? 5000 : -1);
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

            if (acao === 'AUTOMATE_CONTAR_GUIAS_FILHAS_CONTEXTO') {
                if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
                    sendResponse({ sucesso: false, qtd: 0, resumos: [] });
                    return false;
                }
                const rotasFilhas = Array.isArray(request.rotasFilhas) ? request.rotasFilhas : [];
                const urlsBase = Array.isArray(request.urlsBase) ? request.urlsBase : [];
                const tabRemetente = (sender && sender.tab && sender.tab.id) || 0;
                const rxCnj = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;
                chrome.tabs.query({}, (abas) => {
                    const filhas = (abas || []).filter((a) => {
                        if (!a || !a.id || a.id === tabRemetente) return false;
                        const u = String(a.url || a.pendingUrl || '');
                        if (!u) return false;
                        const naBase = urlsBase.length === 0 || urlsBase.some((b) => u.toLowerCase().startsWith(String(b || '').trim().replace(/\/+$/, '').toLowerCase()));
                        if (!naBase) return false;
                        if (rotasFilhas.length === 0) return u.includes('listAutosDigitais.seam');
                        return rotasFilhas.some((rf) => {
                            const limpo = String(rf || '').replace(/\*/g, '').trim().toLowerCase();
                            return limpo && u.toLowerCase().includes(limpo);
                        });
                    });
                    const resumos = filhas.slice(0, 4).map((f) => {
                        const tit = String(f.title || f.url || '');
                        const m = tit.match(rxCnj);
                        return m ? m[0] : tit.slice(0, 26);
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
}));
