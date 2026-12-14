/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-contextos.js
- Hash: b3ff416b83863ce61162d2c03f2de3ba
- Sign: dd397837658d8daeaa668af30911a2fcc1c4a35dd2f5b42a0f95d0d742ec59c4
- ============================================================================ */

/*
 * MÓDULO: Automate - Resolução de Domínios e Hierarquia de Contextos
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-contextos.js
 * - Classe Exportada: AutomateContextos (self.JusGovAutomateContextos) extends BaseModulo
 * - Métodos Públicos: correspondeDominio, aplicarSobrescritasContextos, listarContextosHierarquicos, obterContextoAtivoParaUrl, deveAtivarAutomaticamenteNaUrl, estaEfetivamenteAtivoNaUrl, ehContextoPjePermitido, static instalarEm(proto)
 * - Regras / Seções: ENG-00 (POO: Herança extends BaseModulo, SRP), ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovAutomateContextos = fabrica(raiz);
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

    class AutomateContextos extends Base {
        constructor() {
            super('AutomateContextos');
        }

        static instalarEm(proto) {
            if (!proto || typeof proto !== 'object') return false;
            const nomes = Object.getOwnPropertyNames(AutomateContextos.prototype);
            for (let i = 0; i < nomes.length; i++) {
                const nome = nomes[i];
                if (nome === 'constructor' || nome === 'inicializar' || nome === 'destruir') continue;
                const descProp = Object.getOwnPropertyDescriptor(AutomateContextos.prototype, nome);
                if (descProp) Object.defineProperty(proto, nome, descProp);
            }
            return true;
        }

        /**
         * Verifica se uma URL corresponde a algum dos padroes de dominio configurados.
         * @param {string} url
         * @param {Array<string>} dominios
         * @returns {boolean}
         */
        correspondeDominio(url, dominios = []) {
            if (!url || !Array.isArray(dominios) || dominios.length === 0) return false;
            const urlLower = String(url).trim().toLowerCase();
            if (!urlLower || /^(?:chrome|edge|about|devtools|chrome-extension):/i.test(urlLower)) return false;
            let hostLower = '';
            try {
                hostLower = new URL(urlLower).hostname.toLowerCase();
            } catch (_) {
                hostLower = urlLower;
            }
            for (let i = 0; i < dominios.length; i++) {
                const raw = String(dominios[i] || '').trim().toLowerCase();
                if (!raw) continue;
                try {
                    if (raw === '<all_urls>' || raw === '*://*/*' || raw === '*') return true;
                    if (!raw.includes('://') && !raw.includes('/')) {
                        const escHost = raw.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
                        const rxHost = new RegExp(`^(?:.*\\.)?${escHost}$`, 'i');
                        if (rxHost.test(hostLower)) return true;
                    }
                    const esc = raw
                        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
                        .replace(/^\*:\/\//, '[^/:]+://')
                        .replace(/:\/\/\*\\\./g, '://(?:[^/]+\\.)?')
                        .replace(/\*/g, '.*');
                    if (new RegExp(`^${esc}$`, 'i').test(urlLower)) return true;
                } catch (_) { }
            }
            return false;
        }

        /**
         * Aplica sobrescritas persistidas de contextos (auto-ativacao por dominio) sobre o schema atual.
         * @param {Object} overrides
         */
        aplicarSobrescritasContextos(overrides = {}) {
            if (!overrides || typeof overrides !== 'object') return;
            this.contextosOverrides = JSON.parse(JSON.stringify(overrides));
            const percorrer = (nos) => {
                if (!Array.isArray(nos)) return;
                for (let i = 0; i < nos.length; i++) {
                    const n = nos[i];
                    if (n && n.id && overrides[n.id] && typeof overrides[n.id] === 'object') {
                        const ov = overrides[n.id];
                        if (Array.isArray(ov.dominiosAutoAtivacao)) {
                            n.dominiosAutoAtivacao = [...ov.dominiosAutoAtivacao];
                        }
                        if (typeof ov.ativarAutomaticamentePorDominio === 'boolean') {
                            n.ativarAutomaticamentePorDominio = ov.ativarAutomaticamentePorDominio;
                        }
                        if (typeof ov.habilitado === 'boolean') {
                            n.habilitado = ov.habilitado;
                        }
                    }
                    if (n && Array.isArray(n.filhos)) percorrer(n.filhos);
                }
            };
            percorrer(this.dadosAutomate && (this.dadosAutomate.contextos || this.dadosAutomate.contextosAutomacao));
        }

        /**
         * Lista todos os contextos hierarquicos em ordem pre-fixa (pai -> filhos).
         * @returns {Array<Object>}
         */
        listarContextosHierarquicos() {
            const lista = [];
            const percorrer = (nos, nivel = 0) => {
                if (!Array.isArray(nos)) return;
                for (let i = 0; i < nos.length; i++) {
                    const n = nos[i];
                    if (!n || !n.id) continue;
                    lista.push({
                        id: n.id,
                        nome: n.nome || n.id,
                        paiId: n.paiId || null,
                        nivel,
                        habilitado: Boolean(n.habilitado),
                        ativarAutomaticamentePorDominio: Boolean(n.ativarAutomaticamentePorDominio),
                        dominiosAutoAtivacao: Array.isArray(n.dominiosAutoAtivacao) ? [...n.dominiosAutoAtivacao] : [],
                        fluxoPrincipal: n.fluxoPrincipal || null
                    });
                    if (Array.isArray(n.filhos)) percorrer(n.filhos, nivel + 1);
                }
            };
            percorrer(this.dadosAutomate && (this.dadosAutomate.contextos || this.dadosAutomate.contextosAutomacao));
            return lista;
        }

        /**
         * Retorna o contexto hierarquico mais especifico compativel com a URL atual (ou contexto raiz do navegador).
         * @param {string} [urlOpcional]
         * @returns {Object}
         */
        obterContextoAtivoParaUrl(urlOpcional = '') {
            const alvo = String(
                urlOpcional ||
                (typeof window !== 'undefined' && window.location ? window.location.href : '')
            );
            const lista = this.listarContextosHierarquicos();
            let melhorFilho = null;
            for (let i = lista.length - 1; i >= 0; i--) {
                const c = lista[i];
                if (c.nivel > 0 && this.correspondeDominio(alvo, c.dominiosAutoAtivacao)) {
                    melhorFilho = c;
                    break;
                }
            }
            if (melhorFilho) return melhorFilho;
            return lista[0] || { id: 'navegador_geral', nome: 'Navegador - Automação Geral', nivel: 0 };
        }

        /**
         * Verifica se algum contexto configurado possui auto-ativacao habilitada para a URL atual.
         * @param {string} [urlOpcional]
         * @returns {boolean}
         */
        deveAtivarAutomaticamenteNaUrl(urlOpcional = '') {
            const alvo = String(
                urlOpcional ||
                (typeof window !== 'undefined' && window.location ? window.location.href : '')
            );
            if (!alvo) return false;
            const lista = this.listarContextosHierarquicos();
            return lista.some((c) =>
                c.habilitado === true &&
                c.ativarAutomaticamentePorDominio === true &&
                this.correspondeDominio(alvo, c.dominiosAutoAtivacao)
            );
        }

        /**
         * Indica se o modulo esta efetivamente ativo na URL (via ativacao manual ou regra de dominio).
         * @param {string} [urlOpcional]
         * @returns {boolean}
         */
        listarTodosContextosDeclarados() {
            const mapa = new Map();
            const excluidos = new Set(Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosExcluidos) ? this.dadosAutomate.contextosExcluidos : []);
            const base = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextos) ? this.dadosAutomate.contextos : [];
            const usr = Array.isArray(this.dadosAutomate && this.dadosAutomate.contextosUsuario) ? this.dadosAutomate.contextosUsuario : [];
            base.forEach((c) => {
                if (c && c.id && !excluidos.has(c.id)) mapa.set(c.id, JSON.parse(JSON.stringify(c)));
            });
            usr.forEach((cu) => {
                if (!cu || !cu.id || excluidos.has(cu.id)) return;
                if (mapa.has(cu.id)) {
                    const prev = mapa.get(cu.id);
                    const pPrev = (prev.parametrosInicializacao && typeof prev.parametrosInicializacao === 'object') ? prev.parametrosInicializacao : {};
                    const pUsr = (cu.parametrosInicializacao && typeof cu.parametrosInicializacao === 'object') ? cu.parametrosInicializacao : {};
                    const pMerged = Object.assign({}, pPrev, pUsr, {
                        variaveisIniciais: Object.assign({}, pPrev.variaveisIniciais || {}, pUsr.variaveisIniciais || {})
                    });
                    mapa.set(cu.id, Object.assign({}, prev, JSON.parse(JSON.stringify(cu)), {
                        subtelas: Array.isArray(cu.subtelas) && cu.subtelas.length > 0 ? cu.subtelas : prev.subtelas,
                        eventos: Array.isArray(cu.eventos) ? cu.eventos : prev.eventos,
                        parametrosInicializacao: pMerged
                    }));
                } else {
                    mapa.set(cu.id, JSON.parse(JSON.stringify(cu)));
                }
            });
            return Array.from(mapa.values());
        }

        _casarPadraoFlexivel(texto, padraoBruto) {
            const t = String(texto || '');
            const p = String(padraoBruto || '').trim();
            if (!p) return { ok: false, valor: '' };
            const mLit = p.match(/^\/(.+)\/([a-z]*)$/i);
            const ehRegex = Boolean(mLit) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(p);
            if (ehRegex) {
                try {
                    const rx = mLit ? new RegExp(mLit[1], mLit[2] || 'i') : new RegExp(p, 'i');
                    const m = t.match(rx);
                    return m ? { ok: true, valor: (m[1] !== undefined ? m[1] : m[0]) } : { ok: false, valor: '' };
                } catch (_) {
                    return { ok: false, valor: '' };
                }
            }
            if (p.endsWith('?') && p.indexOf('*') === -1) {
                const baseP = p.slice(0, -1).replace(/[.+^${}()|[\]\\]/g, '\\$&');
                const ok = new RegExp('(?:^|/)' + baseP.replace(/^\/+/, '') + '(?:\\?.*)?$', 'i').test(t) || new RegExp('^' + baseP + '(?:\\?.*)?$', 'i').test(t);
                return { ok, valor: ok ? t : '' };
            }
            if (p.indexOf('*') === -1 && p.indexOf('?') === -1) {
                const ok = t.toLowerCase().startsWith(p.toLowerCase()) || t.toLowerCase().includes(p.toLowerCase());
                return { ok, valor: ok ? t : '' };
            }
            try {
                const ehQueryUrl = /[a-z0-9/._-]\?/i.test(p) || p.includes('=');
                const esc = p.replace(/[.+^${}()|[\]\\]/g, '\\$&');
                const rxW = '^' + esc.replace(/\*/g, '.*').replace(/\?/g, ehQueryUrl ? '\\?' : '.') + '$';
                const ok = new RegExp(rxW, 'i').test(t);
                return { ok, valor: ok ? t : '' };
            } catch (_) {
                return { ok: false, valor: '' };
            }
        }

        _casarRotaSimplesContexto(urlCompleta, caminhoRel, padraoBruto, pertenceBase, basesCtx = []) {
            const p = String(padraoBruto || '').trim();
            if (!p) return false;
            if (p === '*' || p === '/*') return Boolean(pertenceBase);
            const ehRegexLit = /^\/.+\/[a-z]*$/i.test(p) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(p);
            const urlSemProto = String(urlCompleta || '').replace(/^https?:/i, '');
            if (p.startsWith('//')) {
                return this._casarPadraoFlexivel(urlSemProto, p).ok;
            }
            if (/^https?:\/\//i.test(p) || ehRegexLit) {
                return this._casarPadraoFlexivel(urlCompleta, p).ok;
            }
            if (Array.isArray(basesCtx) && basesCtx.length > 0) {
                const combinouBase = basesCtx.some((b) => {
                    const bl = String(b || '').trim().replace(/\/+$/, '');
                    if (!bl) return false;
                    const comb = bl + (p.startsWith('/') ? p : ('/' + p));
                    if (bl.startsWith('//')) return this._casarPadraoFlexivel(urlSemProto, comb).ok;
                    return this._casarPadraoFlexivel(urlCompleta, comb).ok;
                });
                if (combinouBase) return true;
            }
            return Boolean(pertenceBase) && this._casarPadraoFlexivel(caminhoRel, p).ok;
        }

        _casarTituloSubtela(tituloAtual, padroesTitulo) {
            const tit = String(tituloAtual || '').trim();
            const lista = Array.isArray(padroesTitulo) ? padroesTitulo : String(padroesTitulo || '').split('|');
            for (let i = 0; i < lista.length; i++) {
                const res = this._casarPadraoFlexivel(tit, lista[i]);
                if (res.ok) return res;
            }
            return { ok: false, valor: '' };
        }

        _subtelaCorrespondePagina(st, urlCompleta, caminhoRel, tituloAtual, pertenceBase, basesCtx = []) {
            if (!st) return false;
            const excluirRotas = (Array.isArray(st.excluirRotas) ? st.excluirRotas : []).map((r) => String(r || '').trim()).filter(Boolean);
            if (excluirRotas.length > 0 && excluirRotas.some((r) => this._casarRotaSimplesContexto(urlCompleta, caminhoRel, r, pertenceBase, basesCtx))) return false;
            const rotas = (Array.isArray(st.rotas) ? st.rotas : []).map((r) => String(r || '').trim()).filter(Boolean);
            const titulos = (Array.isArray(st.titulos) ? st.titulos : (st.tituloPadrao ? [st.tituloPadrao] : [])).map((t) => String(t || '').trim()).filter(Boolean);
            if (rotas.length === 0 && titulos.length === 0) return false;
            const okUrl = rotas.length > 0 ? rotas.some((r) => this._casarRotaSimplesContexto(urlCompleta, caminhoRel, r, pertenceBase, basesCtx)) : true;
            const okTit = titulos.length > 0 ? this._casarTituloSubtela(tituloAtual, titulos).ok : true;
            return okUrl && okTit;
        }

        listarContextosCompativeisComUrl(urlOpcional = '', tituloOpcional = '') {
            const url = String(
                urlOpcional ||
                (typeof window !== 'undefined' && window.location ? window.location.href : '')
            ).trim();
            const tituloAtual = String(
                tituloOpcional ||
                (typeof document !== 'undefined' && document.title ? document.title : '')
            ).trim();
            if (!url || /^(?:chrome|edge|about|devtools|chrome-extension):/i.test(url)) return [];

            let caminhoRel = '';
            try {
                const uo = new URL(url);
                caminhoRel = (uo.pathname || '/') + (uo.search || '') + (uo.hash || '');
            } catch (_) {
                caminhoRel = url;
            }

            const cmdsTodos = []
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosInternos) ? this.dadosAutomate.comandosInternos : [])
                .concat(Array.isArray(this.dadosAutomate && this.dadosAutomate.comandosUsuario) ? this.dadosAutomate.comandosUsuario : []);

            const todos = this.listarTodosContextosDeclarados();
            const compativeis = [];

            for (let i = 0; i < todos.length; i++) {
                const ctx = todos[i];
                if (!ctx || !ctx.id || ctx.id === 'navegador_geral') continue;
                // Contexto desabilitado nao aparece no Play nem na micro-barra!
                if (ctx.habilitado === false) continue;
                const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                const doms = Array.isArray(ctx.dominiosAutoAtivacao) ? ctx.dominiosAutoAtivacao : [];
                const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];

                const emSubframe = (typeof window !== 'undefined' && window !== window.top);
                const urlTopo = (!urlOpcional && emSubframe && this._urlTopoAba) ? String(this._urlTopoAba).trim() : '';
                let camRelTopo = '';
                if (urlTopo) {
                    try { const uTop = new URL(urlTopo); camRelTopo = (uTop.pathname || '/') + (uTop.search || '') + (uTop.hash || ''); } catch (_) { camRelTopo = urlTopo; }
                }
                const testarPertenceBase = (uTest) => {
                    if (!uTest) return false;
                    const uSemProto = uTest.replace(/^https?:/i, '').toLowerCase();
                    return bases.some((b) => {
                        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                        if (!bl) return false;
                        if (bl.startsWith('//')) return uSemProto.startsWith(bl);
                        return uTest.toLowerCase().startsWith(bl);
                    });
                };
                const pertenceBase = testarPertenceBase(url) || (emSubframe && testarPertenceBase(urlTopo)) || (!urlOpcional && emSubframe && this._contextoForcadoAbaId === ctx.id);
                const pertenceDom = doms.length > 0 && (this.correspondeDominio(url, doms) || (emSubframe && urlTopo && this.correspondeDominio(urlTopo, doms)));

                const mapaSubCtx = new Map(subtelas.filter((s) => s && s.id).map((s) => [s.id, s]));
                const obterProfundidade = (st) => {
                    let prof = 0, cur = st; const vis = new Set();
                    while (cur && cur.paiSubtelaId && mapaSubCtx.has(cur.paiSubtelaId) && !vis.has(cur.id)) { vis.add(cur.id); prof++; cur = mapaSubCtx.get(cur.paiSubtelaId); }
                    return prof;
                };
                let subtelasAtivas = subtelas
                    .filter((st) => this._subtelaCorrespondePagina(st, url, caminhoRel, tituloAtual, pertenceBase || pertenceDom, bases))
                    .sort((a, b) => obterProfundidade(b) - obterProfundidade(a));
                if (subtelasAtivas.length === 0 && emSubframe && urlTopo) {
                    subtelasAtivas = subtelas
                        .filter((st) => this._subtelaCorrespondePagina(st, urlTopo, camRelTopo, this._tituloTopoAba || tituloAtual, true, bases))
                        .sort((a, b) => obterProfundidade(b) - obterProfundidade(a));
                }

                if (!pertenceBase && !pertenceDom && subtelasAtivas.length === 0) continue;

                /* Janelas filhas (tipo/tipoContainer === 'janela' com paiSubtelaId) nao herdam eventos da guia mae */
                const idsCadeiaAtiva = new Set();
                subtelasAtivas.forEach((st) => {
                    if (!st || !st.id) return;
                    const tipoSt = String(st.tipo || st.tipoContainer || '').toLowerCase();
                    const ehJanelaFilha = Boolean(st.paiSubtelaId && tipoSt === 'janela');
                    if (ehJanelaFilha) {
                        idsCadeiaAtiva.add(st.id);
                        return;
                    }
                    let cur = st; const vis = new Set();
                    while (cur && cur.id && !vis.has(cur.id)) {
                        vis.add(cur.id); idsCadeiaAtiva.add(cur.id);
                        cur = (cur.paiSubtelaId && mapaSubCtx.has(cur.paiSubtelaId)) ? mapaSubCtx.get(cur.paiSubtelaId) : null;
                    }
                });

                const cmdsCtx = cmdsTodos.filter((cmd) => cmd && cmd.ativo !== false && (!cmd.contextoId || cmd.contextoId === ctx.id) && cmd.gatilho && cmd.gatilho !== 'manual');
                const temEventosNestaPagina = cmdsCtx.some((cmd) => {
                    if (cmd.subtelaId && idsCadeiaAtiva.has(cmd.subtelaId)) return true;
                    const alvos = Array.isArray(cmd.urlsAlvo) ? cmd.urlsAlvo : [];
                    return alvos.some((r) => this._casarRotaSimplesContexto(url, caminhoRel, r, pertenceBase || pertenceDom, bases));
                });

                const rotasFilhas = [];
                subtelas.forEach((st) => {
                    if (!st || !Array.isArray(st.rotas)) return;
                    const temEvSub = cmdsCtx.some((c) => c.subtelaId === st.id);
                    if (!temEvSub) {
                        st.rotas.forEach((rt) => rotasFilhas.push(rt));
                    }
                });

                /* Subtela filha passiva: guia filha (com paiSubtelaId) sem eventos proprios vinculados diretamente a ela */
                const ehSubtelaFilhaPassiva = Boolean(
                    subtelasAtivas.length > 0 &&
                    !temEventosNestaPagina &&
                    subtelasAtivas.every((st) => Boolean(st && st.paiSubtelaId) && !cmdsCtx.some((c) => c.subtelaId === st.id))
                );

                const nomeCurto = String(ctx.nomeCurto || String(ctx.nome || ctx.id).split(/[\u2014\-\u2013(]/)[0] || ctx.id).trim().slice(0, 18);
                compativeis.push({
                    id: ctx.id,
                    nome: ctx.nome || ctx.id,
                    nomeCurto,
                    permitirExecucoesParalelas: ctx.permitirExecucoesParalelas === true,
                    sempreAtivo: ctx.sempreAtivo === true,
                    escopoExecucao: ctx.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser',
                    modoPartida: ctx.modoPartida === 'auto_url' ? 'auto_url' : 'manual_guia',
                    dataModificacao: String(ctx.dataModificacao || ''),
                    urlsBase: bases,
                    subtelas,
                    eventos: Array.isArray(ctx.eventos) ? ctx.eventos : [],
                    subtelasAtivas: subtelasAtivas.map((s) => s.id),
                    rotasFilhas,
                    temEventosNestaPagina,
                    ehSubtelaFilhaPassiva,
                    telasDialogo: (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {},
                    parametrosInicializacao: (ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {},
                    temTelaConfiguracao: Boolean(
                        (ctx.telasDialogo && typeof ctx.telasDialogo === 'object' && Object.keys(ctx.telasDialogo).length > 0) ||
                        (ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object' && (
                            Boolean(ctx.parametrosInicializacao.dialogoInicialId) ||
                            (ctx.parametrosInicializacao.variaveisIniciais && Object.keys(ctx.parametrosInicializacao.variaveisIniciais).length > 0)
                        ))
                    )
                });
            }
            return compativeis;
        }

        temContextoCompativelNaUrl(urlOpcional = '') {
            return this.listarContextosCompativeisComUrl(urlOpcional).length > 0;
        }

        estaEfetivamenteAtivoNaUrl(urlOpcional = '') {
            if (!this.temContextoCompativelNaUrl(urlOpcional)) return false;
            return Boolean(this.ativo || this.deveAtivarAutomaticamenteNaUrl(urlOpcional));
        }

        /**
         * Verifica se a URL/hostname atual pertence ao subcontexto pre-configurado do PJe.
         * @param {string} [urlOpcional]
         * @returns {boolean}
         */
        /* ADR-044 / ROOT-21: Mantido apenas como alias genérico compatível sem hardcode de domínio */
        ehContextoPjePermitido(urlOpcional = '') {
            return this.temContextoCompativelNaUrl(urlOpcional);
        }

        /**
         * Frente 7: Converte data de modificacao no formato 'DD/MM/AAAA HH:MM:SS' em timestamp comparavel.
         * @param {string} dataStr
         * @returns {number}
         */
        static parsearDataModificacao(dataStr) {
            const m = String(dataStr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
            if (!m) return 0;
            return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])).getTime();
        }

        /**
         * Frente 7: Formata timestamp ou Date para o padrao canonico 'DD/MM/AAAA HH:MM:SS'.
         */
        static formatarDataModificacao(dt = new Date()) {
            const d = dt instanceof Date ? dt : new Date(dt);
            const p = (n) => String(n).padStart(2, '0');
            return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
        }

        /**
         * Frente 7: Compara duas datas de modificacao ('DD/MM/AAAA HH:MM:SS').
         * Retorna > 0 quando dataNova for estritamente mais recente que dataAtual.
         */
        static compararDataModificacao(dataNova, dataAtual) {
            return AutomateContextos.parsearDataModificacao(dataNova) - AutomateContextos.parsearDataModificacao(dataAtual);
        }

        /**
         * Frente 7: Normaliza metadados de escopo multicontexto ('global' | 'local'), 3 niveis de variaveis e data.
         */
        normalizarMetadadosMulticontexto(ctx) {
            if (!ctx || typeof ctx !== 'object') return ctx;
            const esc = String(ctx.escopoExecucao || ctx.escopo || 'local').toLowerCase();
            ctx.escopoExecucao = (esc === 'global') ? 'global' : 'local';
            if (!ctx.dataModificacao) ctx.dataModificacao = AutomateContextos.formatarDataModificacao();
            if (!ctx.variaveisGlobais || typeof ctx.variaveisGlobais !== 'object') ctx.variaveisGlobais = {};
            if (!ctx.variaveisContexto || typeof ctx.variaveisContexto !== 'object') ctx.variaveisContexto = {};
            if (!ctx.variaveisLocais || typeof ctx.variaveisLocais !== 'object') ctx.variaveisLocais = {};
            return ctx;
        }
    }

    Object.freeze(AutomateContextos.prototype);
    return Object.freeze(AutomateContextos);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_contextos";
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
            origem: "src/mod-automate/automate-contextos.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
