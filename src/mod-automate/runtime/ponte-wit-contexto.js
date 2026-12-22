/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/runtime/ponte-wit-contexto.js
- Hash: 3112de711022be9ee4ded3fc11476836
- Sign: 94798bde043b2e7e8ecebe482de57cbab5667da4da8ccc441845627bd05de330
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/runtime/ponte-wit-contexto.js
 * - Classe Exportada: PonteWitContexto (self.JusGovPonteWitContexto) extends BaseModulo
 * - Responsabilidade: Contexto ativo (repositorioObjetos, matrizes, telasDialogo, variaveisVinculadasDom,
 *   subtelas), interpolação preservando { tipo, expressao, filtro* }, tabelas table.* e ##_* com { operator, map }
 *   e namedArgs + definirVariavelAtiva(), montagem/retornos canônicos de diálogos (1.md: form/message ->
 *   ButtonPressed, input -> UserInput, select -> SelectedItem com buttons string preservada para
 *   parsearSpecsBotoes, gravação de res.valores + button=$__Var) e regra anti-chrome-extension:.
 * - Referências: ARQ-142, ADR-181 (Onda 1 / Parte 1.2), ROOT-00, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { if (root && typeof root.JusGovPonteWitContexto === 'function') return; root.JusGovPonteWitContexto = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    const BasePai = (root && typeof root.JusGovBaseModulo === 'function') ? root.JusGovBaseModulo : class BaseFallback { constructor(n) { this._nome = n || 'PonteWitContexto'; } inicializar() { return true; } destruir() { return true; } };
    const NULL_CTX_PONTE = Object.freeze({
        definirContextoAtivo: () => false, obterContextoAtivo: () => null,
        obterMetaSessao: () => ({ sessaoId: '', tabAlvoId: 0, contextoId: '' }),
        deveRotearRemoto: () => false, resolverAlvoComInterpolacao: (a) => ({ alvo: a, subtela: null, subtelaId: '' }),
        executarTabela: () => null, montarPayloadDialogo: () => ({}), aplicarRetornoDialogo: (_t, r) => r,
        registrarErro: () => null, obterUltimoErro: () => ({ ok: true, mensagem: '', codigo: '' }),
        definirStatus: () => '', obterStatus: () => '',
        executarLista: () => [], executarFnTransform: (_o, e) => e, validarSchema: () => ({ ok: true, valido: true, erros: [] }),
        operarFsm: () => null, operarSignal: () => null, operarLock: () => false, consultarSubtela: () => false
    });
    const _normBusca = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const _splitItens = (v) => Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean) : String(v || '').split(/\r?\n|\|/).map((s) => s.trim()).filter(Boolean);

    class PonteWitContexto extends BasePai {
        #ctx = null; #sessaoId = ''; #tabAlvoId = 0; #lerVarFn = null; #gravarVarFn = null; #onStatusFn = null; #pilhaLeitoresLocais = []; #cacheVinculosDom = new Map(); #fsms = new Map(); #signals = null; #signalsMap = new Map(); #locks = new Map(); #ultimoErro = null; #ultimoStatus = '';
        constructor() { super('PonteWitContexto'); }
        static get NULL_OBJECT() { return NULL_CTX_PONTE; }
        /* Propaga desabilitacao em cascata pela hierarquia (Subtela pai -> filhas -> objetos -> vinculos DOM e eventos) */
        static aplicarCascataDesabilitados(ctx) {
            if (!ctx || typeof ctx !== 'object') return ctx;
            const subs = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const subsDesab = new Set();
            subs.forEach((st) => { if (st && st.id && st.desabilitado === true) subsDesab.add(String(st.id).trim().toLowerCase()); });
            let mudou = true;
            while (mudou) {
                mudou = false;
                subs.forEach((st) => {
                    if (!st || !st.id) return;
                    const idL = String(st.id).trim().toLowerCase();
                    const paiL = String(st.paiSubtelaId || '').trim().toLowerCase();
                    if (paiL && subsDesab.has(paiL) && !subsDesab.has(idL)) {
                        st.desabilitado = true;
                        subsDesab.add(idL);
                        mudou = true;
                    }
                });
            }
            const repo = (ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? ctx.repositorioObjetos : {};
            const objsDesab = new Set();
            Object.keys(repo).forEach((k) => {
                const o = repo[k];
                if (!o || typeof o !== 'object') return;
                const subL = String(o.subtelaId || o.subtela || '').trim().toLowerCase();
                if (subL && subsDesab.has(subL)) o.desabilitado = true;
                if (o.desabilitado === true) objsDesab.add(String(k).trim().toLowerCase());
            });
            if (Array.isArray(ctx.variaveisVinculadasDom)) {
                ctx.variaveisVinculadasDom.forEach((b) => {
                    if (!b || !b.objeto) return;
                    const oL = String(b.objeto).trim().replace(/^@_?/, '').toLowerCase();
                    if (objsDesab.has(oL)) b.desabilitado = true;
                });
            }
            if (Array.isArray(ctx.eventos)) {
                ctx.eventos.forEach((ev) => {
                    if (!ev || !ev.alvo) return;
                    const alvL = String(ev.alvo).trim().replace(/^(?:@_?|#_?)/, '').toLowerCase();
                    if (subsDesab.has(alvL) || objsDesab.has(alvL)) ev.ativo = false;
                });
            }
            return ctx;
        }
        /* ADR-196: Filtra entidades desabilitadas (variáveis, parâmetros, vínculos DOM, constantes, funções e diálogo inicial) para execução fiel no runtime */
        static filtrarContextoRuntime(ctx) {
            if (!ctx || typeof ctx !== 'object') return { varsEstado: {}, vinculosAtivos: [], constantesAtivas: {}, varsFuncaoAtivas: [], dialogoInicialId: '', dialogoInicialDef: null };
            PonteWitContexto.aplicarCascataDesabilitados(ctx);
            const desabVars = new Set(Array.isArray(ctx.variaveisDesabilitadas) ? ctx.variaveisDesabilitadas : []);
            const pInit = (ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : null;
            const desabInit = new Set(Array.isArray(pInit && pInit.variaveisIniciaisDesabilitadas) ? pInit.variaveisIniciaisDesabilitadas : []);
            const varsBrutas = Object.assign({}, (ctx.estadoInicial && ctx.estadoInicial.variaveis) || {}, ctx.variaveisPadrao || {});
            const varsEstado = {};
            Object.keys(varsBrutas).forEach((k) => {
                if (desabVars.has(k)) return;
                let vB = varsBrutas[k];
                if (typeof vB === 'string') {
                    const sJ = vB.trim();
                    if ((sJ.startsWith('{') && sJ.endsWith('}')) || (sJ.startsWith('[') && sJ.endsWith(']'))) {
                        try { vB = JSON.parse(sJ); } catch (_) { }
                    }
                }
                varsEstado[k] = vB;
            });
            if (pInit && pInit.variaveisIniciais && typeof pInit.variaveisIniciais === 'object') {
                Object.keys(pInit.variaveisIniciais).forEach((k) => { if (!desabVars.has(k) && !desabInit.has(k)) varsEstado[k] = pInit.variaveisIniciais[k]; });
            }
            const repo = (ctx.repositorioObjetos && typeof ctx.repositorioObjetos === 'object') ? ctx.repositorioObjetos : {};
            const objDesab = (nmObj) => {
                if (!nmObj) return false;
                const k = String(nmObj).trim().replace(/^@_?/, '');
                const o = repo[k] || repo[Object.keys(repo).find((x) => x.toLowerCase() === k.toLowerCase()) || ''];
                return Boolean(o && o.desabilitado === true);
            };
            const vinculosAtivos = (Array.isArray(ctx.variaveisVinculadasDom) ? ctx.variaveisVinculadasDom : []).filter((b) => b && !b.desabilitado && !objDesab(b.objeto));
            const constantesAtivas = {};
            const cSrc = (ctx.constantesContexto && typeof ctx.constantesContexto === 'object') ? ctx.constantesContexto : null;
            if (cSrc) Object.keys(cSrc).forEach((k) => { const it = cSrc[k]; if (k && it !== undefined && !(it && typeof it === 'object' && it.desabilitado === true)) constantesAtivas[k] = (it && typeof it === 'object' && it.valor !== undefined) ? it.valor : it; });
            const varsFuncaoAtivas = (Array.isArray(ctx.variaveisFuncao) ? ctx.variaveisFuncao : []).filter((vf) => vf && !vf.desabilitado && vf.nome && vf.expressao);
            const telas = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const prefDlg = String((pInit && pInit.dialogoInicialId) || '').trim();
            let dialogoInicialId = '';
            if (prefDlg && telas[prefDlg] && !telas[prefDlg].desabilitado) dialogoInicialId = prefDlg;
            else dialogoInicialId = Object.keys(telas).find((idT) => telas[idT] && !telas[idT].desabilitado) || '';
            return { varsEstado, vinculosAtivos, constantesAtivas, varsFuncaoAtivas, dialogoInicialId, dialogoInicialDef: dialogoInicialId ? telas[dialogoInicialId] : null };
        }
        /* ADR-196: Mescla overlays do Studio (objetos, comandos, overrides, variáveis/vínculos/desabilitadas) nos contextos carregados no Offscreen */
        static aplicarOverlaysUsuario(ctxs = [], dados = {}) {
            if (!Array.isArray(ctxs) || !dados || typeof dados !== 'object') return ctxs;
            const objsU = (dados.jusgovAutomateObjetosUsuario && typeof dados.jusgovAutomateObjetosUsuario === 'object') ? dados.jusgovAutomateObjetosUsuario : null;
            const cmdsU = Array.isArray(dados.jusgovAutomateComandosUsuario) ? dados.jusgovAutomateComandosUsuario : [];
            const ovsC = (dados.jusgovAutomateComandosOverrides && typeof dados.jusgovAutomateComandosOverrides === 'object') ? dados.jusgovAutomateComandosOverrides : null;
            const varsU = (dados.jusgovAutomateVariaveisUsuario && typeof dados.jusgovAutomateVariaveisUsuario === 'object') ? dados.jusgovAutomateVariaveisUsuario : null;
            ctxs.forEach((cx) => {
                if (!cx || !cx.id) return;
                if (objsU) {
                    if (!cx.repositorioObjetos || typeof cx.repositorioObjetos !== 'object') cx.repositorioObjetos = {};
                    Object.keys(objsU).forEach((kO) => { const o = objsU[kO]; if (o && (!o.contextoId || o.contextoId === cx.id)) cx.repositorioObjetos[kO] = Object.assign({}, cx.repositorioObjetos[kO] || {}, o); });
                }
                const cmdsBase = Array.isArray(cx.comandosInternos) ? cx.comandosInternos.slice() : [];
                if (ovsC) cmdsBase.forEach((cm, i) => { if (cm && cm.id && ovsC[cm.id]) cmdsBase[i] = Object.assign({}, cm, ovsC[cm.id]); });
                cmdsU.forEach((cu) => { if (!cu || !cu.id || (cu.contextoId && cu.contextoId !== cx.id)) return; const ix = cmdsBase.findIndex((x) => x && x.id === cu.id); if (ix >= 0) cmdsBase[ix] = Object.assign({}, cmdsBase[ix], cu); else cmdsBase.push(cu); });
                if (cmdsBase.length > 0) cx.comandosInternos = cmdsBase;
                const slot = varsU && varsU[cx.id];
                if (slot && typeof slot === 'object') {
                    if (slot.escalares && typeof slot.escalares === 'object') {
                        cx.variaveisPadrao = Object.assign({}, cx.variaveisPadrao || {}, slot.escalares);
                        if (cx.estadoInicial && typeof cx.estadoInicial === 'object') cx.estadoInicial.variaveis = Object.assign({}, cx.estadoInicial.variaveis || {}, slot.escalares);
                    }
                    if (Array.isArray(slot.ocultas) && slot.ocultas.length > 0) {
                        slot.ocultas.forEach((ko) => { if (cx.variaveisPadrao) delete cx.variaveisPadrao[ko]; if (cx.estadoInicial && cx.estadoInicial.variaveis) delete cx.estadoInicial.variaveis[ko]; });
                    }
                    if (Array.isArray(slot.desabilitadas)) cx.variaveisDesabilitadas = slot.desabilitadas.slice();
                    if (Array.isArray(slot.vinculosDom)) cx.variaveisVinculadasDom = slot.vinculosDom.slice();
                    if (slot.matrizes && typeof slot.matrizes === 'object') cx.matrizes = Object.assign({}, cx.matrizes || {}, slot.matrizes);
                }
            });
            return ctxs;
        }
        definirContextoAtivo(ctx, opcoes = {}) {
            this.#ctx = (ctx && typeof ctx === 'object') ? ctx : null;
            if (opcoes && opcoes.sessaoId !== undefined) this.#sessaoId = String(opcoes.sessaoId || '');
            if (opcoes && opcoes.tabAlvoId !== undefined) this.#tabAlvoId = Number(opcoes.tabAlvoId || 0);
            if (opcoes && typeof opcoes.lerVariavel === 'function') this.#lerVarFn = opcoes.lerVariavel;
            if (opcoes && typeof opcoes.definirVariavel === 'function') this.#gravarVarFn = opcoes.definirVariavel;
            if (opcoes && typeof opcoes.onStatus === 'function') this.#onStatusFn = opcoes.onStatus;
            return Boolean(this.#ctx);
        }
        /* Suporta gravacao em variaveis simples e caminhos aninhados (ex.: CFG.Selecionar, Regra.VisualizarAutos) */
        definirVariavelAtiva(nome, valor) {
            const nm = String(nome || '').trim().replace(/^\$__?/, '');
            if (!nm || typeof this.#gravarVarFn !== 'function') return false;
            try {
                if (nm.includes('.')) {
                    const partes = nm.split('.').filter(Boolean);
                    const raiz = partes[0];
                    let objR = (typeof this.#lerVarFn === 'function') ? this.#lerVarFn(raiz) : null;
                    objR = (objR && typeof objR === 'object') ? Object.assign({}, objR) : {};
                    let cur = objR;
                    for (let i = 1; i < partes.length - 1; i++) {
                        if (!cur[partes[i]] || typeof cur[partes[i]] !== 'object') cur[partes[i]] = {};
                        else cur[partes[i]] = Object.assign({}, cur[partes[i]]);
                        cur = cur[partes[i]];
                    }
                    cur[partes[partes.length - 1]] = valor;
                    this.#gravarVarFn(raiz, objR);
                    return true;
                }
                this.#gravarVarFn(nm, valor);
                return true;
            } catch (_) { return false; }
        }
        /* Empilha leitor de variaveis do escopo local da subrotina ativa (permite interpolar $__Etiqueta em seletores) */
        empilharLeitorLocal(fn) { if (typeof fn === 'function') this.#pilhaLeitoresLocais.push(fn); }
        desempilharLeitorLocal(fn) { if (!this.#pilhaLeitoresLocais.length) return; if (fn) { const ix = this.#pilhaLeitoresLocais.lastIndexOf(fn); if (ix >= 0) this.#pilhaLeitoresLocais.splice(ix, 1); } else this.#pilhaLeitoresLocais.pop(); }
        lerVariavelAtiva(nome, mapaExtra = null) {
            const nm = String(nome || '').trim();
            if (!nm) return undefined;
            const limpo = nm.replace(/^\$__?/, '');
            const lerDireto = (k) => {
                if (mapaExtra && typeof mapaExtra === 'object') { if (k in mapaExtra) return mapaExtra[k]; }
                for (let i = this.#pilhaLeitoresLocais.length - 1; i >= 0; i--) {
                    try { const vl = this.#pilhaLeitoresLocais[i](k); if (vl !== undefined) return vl; } catch (_) { }
                }
                if (typeof this.#lerVarFn === 'function') { try { const vr = this.#lerVarFn(k); if (vr !== undefined) return vr; } catch (_) { } }
                return undefined;
            };
            const dir = lerDireto(nm);
            if (dir !== undefined) return dir;
            const dirL = limpo !== nm ? lerDireto(limpo) : undefined;
            if (dirL !== undefined) return dirL;
            if (limpo.includes('.')) {
                const partes = limpo.split('.').filter(Boolean);
                let cur = lerDireto(partes[0]);
                for (let p = 1; p < partes.length && cur !== null && cur !== undefined; p++) cur = cur[partes[p]];
                if (cur !== undefined) return cur;
            }
            return undefined;
        }
        obterMetaSessao() { return { sessaoId: this.#sessaoId, tabAlvoId: this.#tabAlvoId, contextoId: String((this.#ctx && this.#ctx.id) || '') }; }
        deveRotearRemoto(alvoBruto = null) {
            if (typeof alvoBruto === 'string' && /^h@\d+:\d+:h_\d+$/.test(alvoBruto.trim())) return true;
            if (this.#sessaoId || this.#tabAlvoId > 0) return true;
            if (typeof document === 'undefined' || typeof location === 'undefined') return true;
            const proto = String((location && location.protocol) || '').toLowerCase();
            return proto !== 'http:' && proto !== 'https:';
        }
        interpolarTexto(texto, mapaExtra = null) {
            const s = String(texto ?? '');
            if (!s.includes('$')) return s;
            return s.replace(/\$\{([A-Za-z0-9_$-]+)\}/g, (m, k) => { const v = this.lerVariavelAtiva(k, mapaExtra); return v !== undefined ? String(v) : m; })
                .replace(/(\$__?[A-Za-z0-9_-]+)/g, (m, k) => { const v = this.lerVariavelAtiva(k, mapaExtra); return v !== undefined ? String(v) : m; });
        }
        #obterSubtelaBrutaPorId(subId) { if (!subId || !this.#ctx || !Array.isArray(this.#ctx.subtelas)) return null; const alvo = String(subId).trim().toLowerCase(); return this.#ctx.subtelas.find((s) => s && String(s.id || '').trim().toLowerCase() === alvo) || null; }
        #obterSubtelaPorId(subId) { const st = this.#obterSubtelaBrutaPorId(subId); return (st && !st.desabilitado) ? st : null; }
        resolverAlvoComInterpolacao(alvoBruto, mapaExtra = null) {
            if (!alvoBruto) return { alvo: alvoBruto, subtela: null, subtelaId: '' };
            if (typeof alvoBruto === 'object' && alvoBruto.nodeType === 1) return { alvo: alvoBruto, subtela: null, subtelaId: '' };
            if (typeof alvoBruto === 'string') {
                const s = alvoBruto.trim();
                if (/^h@\d+:\d+:h_\d+$/.test(s) || /^h_\d+$/.test(s)) return { alvo: s, subtela: null, subtelaId: '' };
                const chaveObj = s.replace(/^@@?_|^obj\./i, ''), repo = this.#ctx && this.#ctx.repositorioObjetos;
                if (repo && typeof repo === 'object') {
                    let def = repo[chaveObj] || repo[s] || null;
                    if (!def) { const kl = chaveObj.toLowerCase(), kA = Object.keys(repo).find((k) => k.toLowerCase() === kl); if (kA) def = repo[kA]; }
                    if (def && typeof def === 'object') {
                        if (def.desabilitado === true) {
                            const errObj = Object.assign(new Error(`Objeto "@_${chaveObj}" está desabilitado.`), { codigo: 'ENTIDADE_DESABILITADA_EM_USO' });
                            this.registrarErro(errObj); throw errObj;
                        }
                        const subtelaId = String(def.subtela || def.subtelaId || '').trim();
                        const stBruta = this.#obterSubtelaBrutaPorId(subtelaId);
                        if (stBruta && stBruta.desabilitado === true) {
                            const errSub = Object.assign(new Error(`Subtela "#_${subtelaId}" do objeto "@_${chaveObj}" está desabilitada.`), { codigo: 'ENTIDADE_DESABILITADA_EM_USO' });
                            this.registrarErro(errSub); throw errSub;
                        }
                        const selsOrig = Array.isArray(def.seletores) ? def.seletores : [];
                        const seletoresInterp = selsOrig.filter((d) => !(d && typeof d === 'object' && d.desabilitado === true)).map((desc) => {
                            if (!desc || typeof desc !== 'object') return typeof desc === 'string' ? { tipo: 'css', expressao: this.interpolarTexto(desc, mapaExtra) } : desc;
                            const cp = Object.assign({}, desc);
                            ['expressao', 'seletor', 'filtroTexto', 'filtroTextoExato', 'filtroOwnText', 'filtroTitle', 'subSeletorFilho'].forEach((k) => { if (typeof cp[k] === 'string') cp[k] = this.interpolarTexto(cp[k], mapaExtra); });
                            return cp;
                        });
                        if (selsOrig.length > 0 && seletoresInterp.length === 0) {
                            const errSel = Object.assign(new Error(`Todos os seletores do objeto "@_${chaveObj}" estão desabilitados.`), { codigo: 'ENTIDADE_DESABILITADA_EM_USO' });
                            this.registrarErro(errSel); throw errSel;
                        }
                        const selPrim = seletoresInterp[0] ? String(seletoresInterp[0].expressao || seletoresInterp[0].seletor || '') : (typeof def.seletor === 'string' ? this.interpolarTexto(def.seletor, mapaExtra) : '');
                        return { alvo: Object.assign({}, def, { seletor: selPrim, seletores: seletoresInterp }), subtela: stBruta || null, subtelaId };
                    }
                }
                return { alvo: this.interpolarTexto(s, mapaExtra), subtela: null, subtelaId: '' };
            }
            return { alvo: alvoBruto, subtela: null, subtelaId: '' };
        }
        #obterTabela(nomeBruto) {
            if (!this.#ctx || !nomeBruto) return null;
            const nm = String(nomeBruto).trim().replace(/^##_?|^table\./i, ''), mats = (this.#ctx.matrizes && typeof this.#ctx.matrizes === 'object') ? this.#ctx.matrizes : null;
            if (mats) {
                if (Array.isArray(mats[nm])) return { container: mats, chave: nm, lista: mats[nm] };
                const kl = nm.toLowerCase(), kA = Object.keys(mats).find((k) => k.toLowerCase() === kl);
                if (kA && Array.isArray(mats[kA])) return { container: mats, chave: kA, lista: mats[kA] };
            }
            if (Array.isArray(this.#ctx[nm])) return { container: this.#ctx, chave: nm, lista: this.#ctx[nm] };
            return null;
        }
        executarTabela(nomeTabela, operacao, args = [], ctxChamada = {}) {
            const a = Array.isArray(args) ? args : [], named = (ctxChamada && ctxChamada.namedArgs && typeof ctxChamada.namedArgs === 'object') ? ctxChamada.namedArgs : null, op = String(operacao || '').toLowerCase();
            let regTbl = this.#obterTabela(nomeTabela);
            if (op === 'add') {
                const linha = (named && Object.keys(named).length > 0) ? Object.assign({}, named) : ((a[0] && typeof a[0] === 'object') ? Object.assign({}, a[0]) : {});
                if (!regTbl && this.#ctx) { if (!this.#ctx.matrizes) this.#ctx.matrizes = {}; const nmLimpo = String(nomeTabela || '').trim().replace(/^##_?|^table\./i, ''); this.#ctx.matrizes[nmLimpo] = []; regTbl = { container: this.#ctx.matrizes, chave: nmLimpo, lista: this.#ctx.matrizes[nmLimpo] }; }
                if (!regTbl) return null;
                regTbl.lista.push(linha); return linha;
            }
            if (op === 'lookup') {
                if (!regTbl) return null;
                const colBusca = String((named && (named.column || named.coluna)) || a[0] || '').trim(), valBusca = String((named && named.value !== undefined) ? named.value : (a[1] ?? ''));
                let operador = String((named && (named.operator || named.operador)) || 'equals').toLowerCase(), mapaCols = String((named && (named.map || named.mapearColunas)) || '');
                if (!named) { if (a[2] && typeof a[2] === 'object') { operador = String(a[2].operator || a[2].operador || 'equals').toLowerCase(); mapaCols = String(a[2].map || a[2].mapearColunas || ''); } else { if (a[2] !== undefined) operador = String(a[2] || 'equals').toLowerCase(); if (a[3] !== undefined) mapaCols = String(a[3] || ''); } }
                const ag = _normBusca(valBusca);
                const achado = regTbl.lista.find((row) => {
                    if (!row || typeof row !== 'object') return false;
                    const bruto = row[colBusca] !== undefined ? row[colBusca] : row[Object.keys(row).find((k) => k.toLowerCase() === colBusca.toLowerCase()) || ''];
                    const cel = _normBusca(bruto);
                    if (operador === 'contains' || operador === 'contem' || operador === '*=') return cel.includes(ag) || (cel.length > 0 && ag.includes(cel));
                    if (operador === 'notcontains' || operador === 'naocontem' || operador === '!*=') return !(cel.includes(ag) || (cel.length > 0 && ag.includes(cel)));
                    if (operador === 'startswith' || operador === 'comeca' || operador === '^=') return cel.startsWith(ag);
                    if (operador === 'notstartswith' || operador === 'naocomeca' || operador === '!^=') return !cel.startsWith(ag);
                    if (operador === 'endswith' || operador === 'termina' || operador === '$=') return cel.endsWith(ag);
                    if (operador === 'notendswith' || operador === 'naotermina' || operador === '!$=') return !cel.endsWith(ag);
                    if (operador === 'regex' || operador === '@=') { try { return new RegExp(valBusca, 'i').test(String(bruto ?? '')); } catch (_) { return false; } }
                    if (operador === 'notregex' || operador === '!@=') { try { return !new RegExp(valBusca, 'i').test(String(bruto ?? '')); } catch (_) { return true; } }
                    if (operador === 'notequals' || operador === 'diferente' || operador === '!=') return cel !== ag;
                    return cel === ag;
                }) || null;
                if (achado && mapaCols) {
                    mapaCols.split(/[;,]/).forEach((par) => {
                        const idxSeta = par.indexOf('->'), idxDois = par.indexOf(':');
                        const idxSep = idxSeta >= 0 ? idxSeta : idxDois, tamSep = idxSeta >= 0 ? 2 : 1;
                        if (idxSep < 0) return;
                        const colNm = par.slice(0, idxSep).trim(), varNm = par.slice(idxSep + tamSep).trim();
                        if (!colNm || !varNm) return;
                        const kReal = (achado[colNm] !== undefined) ? colNm : Object.keys(achado).find((k) => k.toLowerCase() === colNm.toLowerCase());
                                                if (kReal && achado[kReal] !== undefined) {
                            let valCol = achado[kReal];
                            if (typeof valCol === 'string') {
                                const vTrim = valCol.trim(), vLow = vTrim.toLowerCase();
                                if (vLow === 'true') valCol = true;
                                else if (vLow === 'false') valCol = false;
                                else if (vTrim === '-') valCol = '';
                                else if (/^-?\d+(?:\.\d+)?$/.test(vTrim)) valCol = Number(vTrim);
                            }
                            this.definirVariavelAtiva(varNm, valCol);
                        }
                    });
                }
                return achado;
            }
            return null;
        }
        montarPayloadDialogo(tipo, args = [], ctxChamada = {}) {
            const tp = String(tipo || '').toLowerCase(), a = Array.isArray(args) ? args : [];
            const named = (ctxChamada && ctxChamada.namedArgs && typeof ctxChamada.namedArgs === 'object') ? ctxChamada.namedArgs : {};
            if (tp === 'form') {
                const telaId = String(named.screen || named.tela || a[0] || '').trim().replace(/^@@_/, ''), telas = (this.#ctx && this.#ctx.telasDialogo && typeof this.#ctx.telasDialogo === 'object') ? this.#ctx.telasDialogo : {};
                let defTela = telas[telaId] || null;
                if (!defTela) { const kl = telaId.toLowerCase(), kA = Object.keys(telas).find((k) => k.toLowerCase() === kl); if (kA) defTela = telas[kA]; }
                if (defTela && defTela.desabilitado === true) {
                    const errDlg = Object.assign(new Error(`Diálogo "@@_${telaId}" está desabilitado.`), { codigo: 'ENTIDADE_DESABILITADA_EM_USO' });
                    this.registrarErro(errDlg); throw errDlg;
                }
                const valoresAtuais = {};
                if (defTela && Array.isArray(defTela.campos)) defTela.campos.forEach((c) => { if (c && c.variavel) { const v = this.lerVariavelAtiva(c.variavel); if (v !== undefined) valoresAtuais[c.variavel] = v; } });
                return { defTela: defTela || { id: telaId, titulo: telaId, campos: [] }, valoresAtuais };
            }
            if (tp === 'date') return { defTela: { id: '_dialog_date', titulo: String(named.title || a[0] || 'Selecionar Data'), campos: [{ tipo: 'date', rotulo: String(named.message || a[1] || 'Data'), variavel: '_dataSel', valorPadrao: String(named.default || a[2] || '') }] }, valoresAtuais: { _dataSel: String(named.default || a[2] || '') } };
            if (tp === 'msgbox') return { titulo: String(named.title || a[1] || 'Automação'), mensagem: String(named.message ?? a[0] ?? ''), botoes: 'OK', timeoutSegundos: Number(named.timeout || a[2] || 0) };
            if (tp === 'message') {
                const rawBts = named.buttons !== undefined ? named.buttons : (named.botoes !== undefined ? named.botoes : a[2]);
                return { titulo: String(named.title || a[0] || 'Automação'), mensagem: String(named.message ?? a[1] ?? ''), botoes: Array.isArray(rawBts) ? rawBts.join('|') : String(rawBts || 'OK'), timeoutSegundos: Number(named.timeout ?? named.timeoutSegundos ?? a[3] ?? 0) };
            }
            if (tp === 'input') return { titulo: String(named.title || a[0] || 'Entrada'), mensagem: String(named.message ?? a[1] ?? ''), valorPadrao: String(named.default ?? named.valorPadrao ?? a[2] ?? '') };
            if (tp === 'select') {
                const listaDyn = _splitItens(named.items !== undefined ? named.items : a[2]), listaFix = _splitItens(named.fixed !== undefined ? named.fixed : a[3]);
                const itensMesclados = listaDyn.concat(listaFix.filter((x) => !listaDyn.includes(x)));
                const rawBts = named.buttons !== undefined ? named.buttons : (named.botoes !== undefined ? named.botoes : a[4]);
                const botoesPreservados = Array.isArray(rawBts) ? rawBts.join('|') : String(rawBts || '');
                return { titulo: String(named.title || a[0] || 'Selecionar'), mensagem: String(named.message ?? a[1] ?? ''), itens: itensMesclados, botoes: botoesPreservados, onClose: String(named.onClose || a[5] || '') };
            }
            return {};
        }
        aplicarRetornoDialogo(tipo, res, ctxChamada = {}) {
            const tp = String(tipo || '').toLowerCase();
            const outIdents = (ctxChamada && ctxChamada.namedArgIdentNames && typeof ctxChamada.namedArgIdentNames === 'object') ? ctxChamada.namedArgIdentNames : {};
            const varBtnOut = outIdents.button || outIdents.botao || '';
            const btnFinal = (res && typeof res === 'object') ? String(res.ButtonPressed || res.botao || (res.confirmado ? 'OK' : 'Cancel')) : String(res ?? '');
            if (varBtnOut) this.definirVariavelAtiva(varBtnOut, btnFinal);
            if (tp === 'form') { const ehCanc = (res && res.confirmado === false) || /^(cancel|cancelar|fechar|close)$/i.test(btnFinal); if (!ehCanc && res && res.valores && typeof res.valores === 'object') Object.keys(res.valores).forEach((k) => this.definirVariavelAtiva(k, res.valores[k])); return btnFinal; }
            if (tp === 'date') return (res && res.confirmado && res.valores && res.valores._dataSel !== undefined) ? String(res.valores._dataSel) : null;
            if (tp === 'message' || tp === 'msgbox') return btnFinal;
            if (tp === 'input') return (res && typeof res === 'object') ? String(res.UserInput ?? res.valor ?? '') : String(res ?? '');
            if (tp === 'select') return (res && typeof res === 'object') ? String(res.SelectedItem ?? res.selecionado ?? '') : String(res ?? '');
            return res;
        }
        obterContextoAtivo() { return this.#ctx; }
        /* Consulta definicao e cache de ultimo valor valido de uma variavel vinculada a objeto DOM */
        obterVinculoDom(nomeVar) {
            if (!this.#ctx || !Array.isArray(this.#ctx.variaveisVinculadasDom)) return null;
            const bruto = String(nomeVar || '').trim();
            if (bruto.startsWith('$__') || bruto.startsWith('$$_')) return null;
            const limpo = bruto.replace(/^\$_?/, '').toLowerCase();
            if (!limpo) return null;
            return this.#ctx.variaveisVinculadasDom.find((b) => b && !b.desabilitado && String(b.variavel || '').trim().toLowerCase() === limpo) || null;
        }
        obterCacheVinculoDom(nomeVar) {
            const k = String(nomeVar || '').trim().replace(/^\$_?/, '').toLowerCase();
            return this.#cacheVinculosDom.get(k) || { ultimoValorValido: '', ultimoValorLido: '', disponivel: false, ts: 0 };
        }
        registrarLeituraVinculoDom(nomeVar, disponivel, valor) {
            const k = String(nomeVar || '').trim().replace(/^\$_?/, '').toLowerCase();
            const ant = this.#cacheVinculosDom.get(k) || { ultimoValorValido: '', ultimoValorLido: '', disponivel: false, ts: 0 };
            const valStr = (valor !== null && valor !== undefined) ? String(valor) : '';
            const reg = {
                ultimoValorValido: (disponivel && valStr !== '') ? valStr : ant.ultimoValorValido,
                ultimoValorLido: disponivel ? valStr : '',
                disponivel: Boolean(disponivel),
                ts: Date.now()
            };
            this.#cacheVinculosDom.set(k, reg);
            return reg;
        }
        registrarErro(err) { this.#ultimoErro = { ok: false, mensagem: String((err && err.message) || err || ''), codigo: String((err && err.codigo) || ''), ts: Date.now() }; return this.#ultimoErro; }
        obterUltimoErro() { return this.#ultimoErro || { ok: true, mensagem: '', codigo: '', ts: 0 }; }
        definirStatus(txt) { this.#ultimoStatus = String(txt ?? ''); if (typeof this.#onStatusFn === 'function') { try { this.#onStatusFn(this.#ultimoStatus); } catch (_) { } } return this.#ultimoStatus; }
        obterStatus() { return this.#ultimoStatus; }
        /* ADR-224 (Fase 2): Operações de lista multi-parâmetro automáticas (alinhadas ao ADR-221) */
        executarLista(op, varOuLista, ...extras) {
            const oper = String(op || '').toLowerCase();
            const arg2 = extras[0];
            const ehVar = typeof varOuLista === 'string';
            const lerArr = (v) => {
                if (Array.isArray(v)) return v.slice();
                if (typeof v === 'string') {
                    const val = this.lerVariavelAtiva(v);
                    if (Array.isArray(val)) return val.slice();
                    return val ? [val] : [];
                }
                return [];
            };
            if (oper === 'zip') {
                const listasZ = [varOuLista, ...extras].map((x) => Array.isArray(x) ? x : lerArr(x));
                const mnZ = listasZ.length ? Math.min(...listasZ.map((a) => a.length)) : 0;
                return Array.from({ length: mnZ }, (_, idx) => listasZ.map((a) => a[idx]));
            }
            let arr = lerArr(varOuLista);
            if (oper === 'create') arr = extras.length > 1 ? extras.slice() : (Array.isArray(arg2) ? arg2.slice() : (arg2 !== undefined ? [arg2] : []));
            else if (oper === 'add') arr.push(...extras);
            else if (oper === 'remove') { const remSet = new Set(extras.flat()); arr = arr.filter((x) => !remSet.has(x)); }
            else if (oper === 'sort') arr.sort((a, b) => String(a).localeCompare(String(b)));
            else if (oper === 'unique') arr = Array.from(new Set(arr.concat(...extras.map((x) => Array.isArray(x) ? x : [x]))));
            else if (oper === 'compact') arr = arr.concat(...extras.map((x) => Array.isArray(x) ? x : [x])).filter((x) => x !== null && x !== undefined && String(x).trim() !== '');
            else if (oper === 'flatten') arr = arr.concat(...extras).flat(Infinity);
            else if (oper === 'filter') { const t = String(arg2 ?? '').toLowerCase(); arr = arr.filter((x) => String(x ?? '').toLowerCase().includes(t)); }
            else if (oper === 'merge') extras.forEach((ex) => { arr = arr.concat(Array.isArray(ex) ? ex : lerArr(ex)); });
            else if (oper === 'clear') arr = [];
            else if (oper === 'reverse') arr.reverse();
            else if (oper === 'shuffle') { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; } }
            else if (oper === 'common') { const s2 = new Set(extras.flatMap((ex) => Array.isArray(ex) ? ex : lerArr(ex))); arr = arr.filter((x) => s2.has(x)); }
            else if (oper === 'subtract') { const s2 = new Set(extras.flatMap((ex) => Array.isArray(ex) ? ex : lerArr(ex))); arr = arr.filter((x) => !s2.has(x)); }
            if (ehVar) this.definirVariavelAtiva(varOuLista, arr);
            return arr;
        }
        /* ADR-224 (Fase 2): Suporte nativo a lambdas assíncronas Marca (`($__x) => ...`) em fn.map/filter/reduce/unique/sortBy */
        async executarFnTransform(op, entrada, criterio, inicial) {
            const arr = Array.isArray(entrada) ? entrada.slice() : (entrada && typeof entrada === 'object' ? Object.values(entrada) : []);
            const oper = String(op || '').toLowerCase();
            const fn = typeof criterio === 'function' ? criterio : null;
            if (oper === 'unique') {
                if (!fn) return Array.from(new Set(arr));
                const mp = new Map();
                for (let i = 0; i < arr.length; i++) { const k = await fn(arr[i], i); if (!mp.has(k)) mp.set(k, arr[i]); }
                return Array.from(mp.values());
            }
            if (oper === 'filter') {
                if (fn) { const outF = []; for (let i = 0; i < arr.length; i++) { if (await fn(arr[i], i)) outF.push(arr[i]); } return outF; }
                const sC = String(criterio || '');
                if (sC.includes('=')) { const [k, v] = sC.split('='); return arr.filter((x) => x && String(x[k.trim()] ?? '') === v.trim()); }
                return arr.filter(Boolean);
            }
            if (oper === 'map') {
                if (fn) { const outM = []; for (let i = 0; i < arr.length; i++) outM.push(await fn(arr[i], i)); return outM; }
                const campo = String(criterio || '').trim();
                return campo ? arr.map((x) => (x && typeof x === 'object' ? x[campo] : x)) : arr;
            }
            if (oper === 'sortby') {
                const campo = String(criterio || '').trim();
                const pares = [];
                for (let i = 0; i < arr.length; i++) {
                    const ch = fn ? (await fn(arr[i], i)) : (campo && arr[i] && typeof arr[i] === 'object' ? arr[i][campo] : arr[i]);
                    pares.push({ item: arr[i], ch });
                }
                pares.sort((a, b) => (typeof a.ch === 'number' && typeof b.ch === 'number') ? (a.ch - b.ch) : String(a.ch ?? '').localeCompare(String(b.ch ?? '')));
                return pares.map((p) => p.item);
            }
            if (oper === 'reduce') {
                if (!fn) return arr.reduce((acc, v) => acc + (Number(v) || 0), inicial !== undefined ? Number(inicial) : 0);
                let acc = inicial !== undefined ? inicial : arr[0];
                for (let i = inicial !== undefined ? 0 : 1; i < arr.length; i++) acc = await fn(acc, arr[i], i);
                return acc;
            }
            return arr;
        }
        validarSchema(dados, esquema) {
            const errs = [], d = (dados && typeof dados === 'object') ? dados : {}, sch = (esquema && typeof esquema === 'object') ? esquema : {};
            const reqs = Array.isArray(sch.required) ? sch.required : [];
            reqs.forEach((k) => { if (d[k] === undefined || d[k] === null || d[k] === '') errs.push(`Campo obrigatorio ausente: ${k}`); });
            const props = (sch.properties && typeof sch.properties === 'object') ? sch.properties : sch;
            Object.keys(props).forEach((k) => {
                if (k === 'required' || k === 'properties' || !(k in d)) return;
                const r = props[k]; if (!r || typeof r !== 'object') return;
                const val = d[k];
                if (r.type && typeof val !== r.type && !(r.type === 'array' && Array.isArray(val))) errs.push(`Tipo invalido em ${k}`);
                if (r.min !== undefined && Number(val) < Number(r.min)) errs.push(`Valor abaixo do minimo em ${k}`);
                if (r.max !== undefined && Number(val) > Number(r.max)) errs.push(`Valor acima do maximo em ${k}`);
                if (r.pattern) { try { if (!new RegExp(r.pattern).test(String(val ?? ''))) errs.push(`Padrao invalido em ${k}`); } catch (_) { } }
            });
            return { ok: errs.length === 0, valido: errs.length === 0, erros: errs };
        }
        /* ADR-234: Integração real com JusGovMarcaStatechart (definir/obterEstado/async transicionar + compatibilidade com transicoes simplificadas) */
        async operarFsm(op, id, arg, payload = null) {
            const mId = String(id || 'padrao'), oper = String(op || '').toLowerCase();
            if (oper === 'define') {
                const def = (arg && typeof arg === 'object') ? arg : {};
                const ClsFsm = (root && (root.JusGovMarcaStatechart || root.JusGovAutomatosStatechart)) || null;
                const inicialF = String(def.inicial || def.initial || 'inicial');
                let estadosNorm = (def.estados && typeof def.estados === 'object') ? def.estados : ((def.states && typeof def.states === 'object') ? def.states : null);
                if (!estadosNorm) {
                    const trBruto = (def.transicoes && typeof def.transicoes === 'object') ? def.transicoes : ((def.transitions && typeof def.transitions === 'object') ? def.transitions : {});
                    estadosNorm = {};
                    Object.keys(trBruto).forEach((stK) => {
                        const mapaEv = trBruto[stK] && typeof trBruto[stK] === 'object' ? trBruto[stK] : {};
                        estadosNorm[stK] = { on: Object.assign({}, mapaEv) };
                        Object.values(mapaEv).forEach((dst) => {
                            const nmDst = typeof dst === 'string' ? dst : String((dst && (dst.target || dst.destino)) || '');
                            if (nmDst && !estadosNorm[nmDst]) estadosNorm[nmDst] = { on: {} };
                        });
                    });
                    if (!estadosNorm[inicialF]) estadosNorm[inicialF] = { on: {} };
                }
                if (typeof ClsFsm === 'function') {
                    const instSc = new ClsFsm();
                    if (typeof instSc.definir === 'function') {
                        instSc.definir(mId, { inicial: inicialF, estados: estadosNorm, contexto: def.contexto || def.context || {} });
                        this.#fsms.set(mId, { tipo: 'statechart', inst: instSc });
                        return { ok: true, id: mId, estado: String(instSc.obterEstado(mId) || inicialF) };
                    }
                }
                const instFb = { tipo: 'fallback', _estado: inicialF, _estados: estadosNorm };
                this.#fsms.set(mId, instFb);
                return { ok: true, id: mId, estado: inicialF };
            }
            const reg = this.#fsms.get(mId);
            if (!reg) return oper === 'state' ? '' : { ok: false, erro: 'fsm_nao_definida' };
            if (oper === 'state') {
                return reg.tipo === 'statechart' ? String(reg.inst.obterEstado(mId) || '') : String(reg._estado || '');
            }
            if (oper === 'transition') {
                const ev = String(arg || '');
                if (reg.tipo === 'statechart') {
                    const resT = await reg.inst.transicionar(mId, ev, payload);
                    return String((resT && resT.estado) || reg.inst.obterEstado(mId) || '');
                }
                const stAt = reg._estados && reg._estados[reg._estado];
                const regra = stAt && stAt.on ? stAt.on[ev] : null;
                const dst = typeof regra === 'string' ? regra : String((regra && (regra.target || regra.destino)) || '');
                if (dst && reg._estados[dst]) reg._estado = dst;
                return String(reg._estado || '');
            }
            return null;
        }
        operarSignal(op, nome, valor) {
            const nm = String(nome || '').trim(), oper = String(op || '').toLowerCase();
            if (!this.#signals && root && typeof root.JusGovMarcaSignalsReativos === 'function') {
                try { this.#signals = new root.JusGovMarcaSignalsReativos(); } catch (_) { }
            }
            if (this.#signals) {
                if (oper === 'create' && !this.#signalsMap.has(nm)) { this.#signalsMap.set(nm, valor); if (typeof this.#signals.definir === 'function') this.#signals.definir(nm, valor); }
                else if (oper === 'set') { this.#signalsMap.set(nm, valor); if (typeof this.#signals.definir === 'function') this.#signals.definir(nm, valor); }
                else if (oper === 'get' && typeof this.#signals.obter === 'function') return this.#signals.obter(nm, this.#signalsMap.get(nm));
                return this.#signalsMap.get(nm);
            }
            if (oper === 'create') { if (!this.#signalsMap.has(nm)) this.#signalsMap.set(nm, valor); }
            else if (oper === 'set') this.#signalsMap.set(nm, valor);
            return this.#signalsMap.get(nm);
        }
        operarLock(op, chave, arg2) {
            const oper = String(op || '').toLowerCase();
            if (Array.isArray(chave) && (oper === 'acquire' || oper === 'release')) {
                const ks = Array.from(new Set(chave.map((x) => String(x || 'default')))).sort();
                if (oper === 'acquire') {
                    if (ks.some((k) => this.#locks.has(k))) return false;
                    ks.forEach((k) => this.#locks.set(k, { chaveAcesso: String(arg2 || ''), tokens: new Set(), ts: Date.now() }));
                    return true;
                }
                return ks.every((k) => this.#locks.delete(k));
            }
            const k = String(chave || 'default');
            if (oper === 'acquire') {
                if (this.#locks.has(k)) return false;
                this.#locks.set(k, { chaveAcesso: String(arg2 || ''), tokens: new Set(), ts: Date.now() });
                return true;
            }
            if (oper === 'release') return this.#locks.delete(k);
            const lk = this.#locks.get(k);
            if (!lk) return oper === 'delegate' ? '' : false;
            if (oper === 'delegate') { const tk = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') ? `lk_${crypto.randomUUID().slice(0, 12)}` : `lk_${Date.now().toString(36)}`; lk.tokens.add(tk); return tk; }
            if (oper === 'revoke') return lk.tokens.delete(String(arg2 || ''));
            return false;
        }
        consultarSubtela(op, alvo) {
            const id = String(alvo || '').trim().replace(/^#_?/, '').toLowerCase();
            const subs = (this.#ctx && Array.isArray(this.#ctx.subtelas)) ? this.#ctx.subtelas : [];
            const stBruta = subs.find((s) => s && (String(s.id || '').toLowerCase() === id || String(s.nome || '').toLowerCase() === id)) || null;
            const st = (stBruta && !stBruta.desabilitado) ? stBruta : null;
            if (String(op || '').toLowerCase() === 'exists') return Boolean(st);
            return st ? { ok: true, id: st.id, nome: st.nome || st.id, rotas: st.rotas || [], estados: st.estadosSubtela || [] } : { ok: false, id, desabilitado: Boolean(stBruta && stBruta.desabilitado), estados: [] };
        }
    }
    return PonteWitContexto;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ponte_wit_contexto';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/runtime/ponte-wit-contexto.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
