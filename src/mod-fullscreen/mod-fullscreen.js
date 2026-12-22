/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Modo Tela Cheia
- Origem: src/mod-fullscreen/mod-fullscreen.js
- Hash: cc45b69ea65555a73e424aa07ff7ca07
- Sign: eb78c6daaa363a48406aa98d5309611a152e87380b4626fec33475c40d535197
- ============================================================================ */

/*
 * MÓDULO: mod-fullscreen - Personalização Completa do Modo Tela Cheia (F11) / Quiosque
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-fullscreen/mod-fullscreen.js
 * - Classe Exportada: JusGovModuloFullscreen (self.JusGovModuloFullscreen / window.JusGovModuloFullscreen) extends BaseModulo
 * - Responsabilidade: Fornecer barras configuráveis em Tela Cheia (Guias + Grupos de Abas, Barra de Endereços,
 *   Favoritos/Bookmarks e Navegação) com 3 modos individuais (sempre / hover / oculto), posicionamento livre,
 *   ocultação automática em reprodução de vídeo/mídia, tema claro/escuro sincronizado e atalho Alt+T.
 * - Isolamento: 100% independente; pode ser removido sem afetar nenhum outro módulo.
 * - Regras / Seções: ENG-00 (POO extends BaseModulo), ENG-01 (Isolamento), FEAT-109 (Seção 6.293)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovModuloFullscreen = fabrica(raiz);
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

    const PADROES_FULLSCREEN = Object.freeze({
        fsModuloAtivo: true,
        fsComGuias: true,
        fsComBarraEnderecos: false,
        fsEnderecosPrimeiro: false,
        fsComFavoritos: false,
        fsFavoritosEmbaixo: false,
        fsTelaHome: true,
        fsNovaJanelaModo: 'vazia', // 'vazia' | 'home'
        fsIniciarTelaCheia: false,
        fsModoGuias: 'hover',      // 'sempre' | 'hover' | 'oculto'
        fsModoEnderecos: 'hover',  // 'sempre' | 'hover' | 'oculto'
        fsModoFavoritos: 'hover',  // 'sempre' | 'hover' | 'oculto'
        fsModoNavegacao: 'hover',  // 'sempre' | 'hover' | 'oculto'
        fsPosicaoBarra: 'topo',    // 'topo' | 'base' | 'esquerda' | 'direita'
        fsOcultarGruposRecolhidos: false,
        fsOcultarEmMidia: true,
        fsAtalhoAlternar: 'Alt+T',
        fsFavoritosLista: []
    });

    /* Rotina auxiliar: criar El */
    function criarEl(tag, estilos, texto) {
        const e = document.createElement(tag);
        if (estilos) Object.assign(e.style, estilos);
        if (texto !== undefined && texto !== null) e.textContent = String(texto);
        return e;
    }

    /* Classe principal do módulo: JusGovModuloFullscreen */
    class JusGovModuloFullscreen extends Base {
        static get PADROES() {
            return PADROES_FULLSCREEN;
        }

        static get NULL_OBJECT() {
            return Object.freeze({ inicializar: () => false, destruir: () => false, alternarVisibilidade: () => false });
        }

        constructor() {
            super('JusGovModuloFullscreen');
            this.cfg = Object.assign({}, PADROES_FULLSCREEN);
            this.host = null;
            this.shadow = null;
            this.visivelForcado = null;
            this.expandidoHover = false;
            this.abas = [];
            this.grupos = [];
            this._onKeyDown = null;
            this._onResize = null;
            this._onFullscreenChange = null;
            this._onStorageChanged = null;
            this._timerAtualizar = null;
        }

        /* Método: inicializar */
        inicializar() {
            if (typeof window === 'undefined' || window !== window.top || typeof document === 'undefined') return false;
            if (window.__jusgovFullscreenInstancia) return true;
            window.__jusgovFullscreenInstancia = this;

            this._carregarConfig(() => {
                this._vincularEventosGlobais();
                this._sincronizarInterface();
            });
            return true;
        }

        /* Método: destruir */
        destruir() {
            if (this._timerAtualizar) { clearInterval(this._timerAtualizar); this._timerAtualizar = null; }
            if (this._onKeyDown) { document.removeEventListener('keydown', this._onKeyDown, true); this._onKeyDown = null; }
            if (this._onResize) { window.removeEventListener('resize', this._onResize); this._onResize = null; }
            if (this._onFullscreenChange) { document.removeEventListener('fullscreenchange', this._onFullscreenChange); this._onFullscreenChange = null; }
            /* NAV-06: Desregistra listener de storage.onChanged e libera ponteiro global para permitir reinicializacao limpa */
            if (this._onStorageChanged && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                try { chrome.storage.onChanged.removeListener(this._onStorageChanged); } catch (_) { }
                this._onStorageChanged = null;
            }
            if (this.host && this.host.parentNode) this.host.remove();
            this.host = null;
            this.shadow = null;
            if (typeof window !== 'undefined' && window.__jusgovFullscreenInstancia === this) {
                delete window.__jusgovFullscreenInstancia;
            }
            return true;
        }

        /* Método: carregar Config */
        _carregarConfig(cb) {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(Object.keys(PADROES_FULLSCREEN), (st) => {
                    if (!chrome.runtime || !chrome.runtime.lastError) {
                        this.cfg = Object.assign({}, PADROES_FULLSCREEN, st || {});
                    }
                    if (typeof cb === 'function') cb();
                });
            } else if (typeof cb === 'function') {
                cb();
            }
        }

        /* Método: esta Em Tela Cheia */
        _estaEmTelaCheia() {
            if (typeof window === 'undefined' || typeof screen === 'undefined') return false;
            if (document.fullscreenElement) return true;
            return Math.abs(window.innerHeight - screen.height) <= 4 && Math.abs(window.innerWidth - screen.width) <= 4;
        }

        /* Método: ha Video Em Reproducao */
        _haVideoEmReproducao() {
            if (!this.cfg.fsOcultarEmMidia) return false;
            if (document.fullscreenElement && document.fullscreenElement.querySelector && document.fullscreenElement.querySelector('video')) return true;
            const videos = document.querySelectorAll('video');
            for (let i = 0; i < videos.length; i++) {
                const v = videos[i];
                if (v && !v.paused && !v.ended && v.readyState > 2 && v.offsetWidth >= 320) return true;
            }
            return false;
        }

        /* Método: vincular Eventos Globais */
        _vincularEventosGlobais() {
            this._onKeyDown = (ev) => {
                if (!ev || ev.repeat) return;
                const atalho = String(this.cfg.fsAtalhoAlternar || 'Alt+T').toLowerCase();
                const partes = atalho.split('+').map((p) => p.trim());
                const teclaAlvo = partes[partes.length - 1];
                const exigeAlt = partes.includes('alt');
                const exigeCtrl = partes.includes('ctrl');
                const exigeShift = partes.includes('shift');
                if (ev.altKey === exigeAlt && ev.ctrlKey === exigeCtrl && ev.shiftKey === exigeShift && String(ev.key || '').toLowerCase() === teclaAlvo) {
                    ev.preventDefault();
                    this.alternarVisibilidade();
                }
            };
            document.addEventListener('keydown', this._onKeyDown, true);

            this._onResize = () => this._sincronizarInterface();
            window.addEventListener('resize', this._onResize, { passive: true });
            this._onFullscreenChange = () => this._sincronizarInterface();
            document.addEventListener('fullscreenchange', this._onFullscreenChange, { passive: true });

            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
                this._onStorageChanged = (changes, area) => {
                    if (area !== 'local') return;
                    let mudou = false;
                    Object.keys(PADROES_FULLSCREEN).forEach((k) => {
                        if (changes[k]) { this.cfg[k] = changes[k].newValue; mudou = true; }
                    });
                    if (mudou) this._sincronizarInterface();
                };
                chrome.storage.onChanged.addListener(this._onStorageChanged);
            }
        }

        /* Método: alternar Visibilidade */
        alternarVisibilidade() {
            if (typeof this.registrarTrabalho === 'function') this.registrarTrabalho('alternar_fullscreen');
            this.visivelForcado = this.visivelForcado === true ? false : true;
            this._sincronizarInterface();
            return this.visivelForcado;
        }

        /* Método: ipc */
        _ipc(acao, payload = {}) {
            return new Promise((res) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) { res(null); return; }
                ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('fullscreen', Object.assign({ acao }, payload), (r) => {
                    if (chrome.runtime && chrome.runtime.lastError) { res(null); return; }
                    res(r || null);
                });
            });
        }

        /* Método: atualizar Dados Abas */
        async _atualizarDadosAbas() {
            const resp = await this._ipc('FULLSCREEN_LISTAR_ABAS');
            if (resp && resp.sucesso) {
                this.abas = Array.isArray(resp.abas) ? resp.abas : [];
                this.grupos = Array.isArray(resp.grupos) ? resp.grupos : [];
                this._renderizarConteudo();
            }
        }

        /* Método: sincronizar Interface */
        _sincronizarInterface() {
            if (!this.cfg.fsModuloAtivo) {
                if (this.host) this.host.style.display = 'none';
                return;
            }
            const deveExibir = (this.visivelForcado === true) || (this.visivelForcado !== false && this._estaEmTelaCheia() && !this._haVideoEmReproducao());
            if (!deveExibir) {
                if (this.host) this.host.style.display = 'none';
                return;
            }
            this._garantirHost();
            this.host.style.display = 'block';
            this._atualizarDadosAbas();
        }

        _aplicarPosicaoHost() {
            if (!this.host) return;
            const pos = this.cfg.fsPosicaoBarra || 'topo';
            const basePos = pos === 'base' ? 'bottom:0;left:0;right:0;' : (pos === 'esquerda' ? 'top:0;bottom:0;left:0;max-width:260px;' : (pos === 'direita' ? 'top:0;bottom:0;right:0;max-width:260px;' : 'top:0;left:0;right:0;'));
            this.host.style.cssText = 'position:fixed !important;' + basePos + 'z-index:2147483645 !important;pointer-events:auto !important;font-family:system-ui,-apple-system,sans-serif !important;';
        }

        _garantirHost() {
            if (this.host && document.documentElement.contains(this.host)) {
                /* NAV-06: Reaplica posicao se fsPosicaoBarra foi alterada nas Opcoes em tempo real */
                this._aplicarPosicaoHost();
                return;
            }
            this.host = document.createElement('div');
            this.host.id = 'jusgov-fullscreen-barra-host';
            this.host.setAttribute('data-jusgov-ignore', 'true');
            this._aplicarPosicaoHost();
            this.shadow = this.host.attachShadow({ mode: 'closed' });
            this.host.addEventListener('mouseenter', () => { this.expandidoHover = true; this._renderizarConteudo(); });
            this.host.addEventListener('mouseleave', () => { this.expandidoHover = false; this._renderizarConteudo(); });
            (document.documentElement || document.body).appendChild(this.host);
        }

        _barraVisivel(habilitada, modo) {
            if (!habilitada) return false;
            if (modo === 'oculto') return false;
            if (modo === 'sempre') return true;
            return this.expandidoHover || this.visivelForcado === true;
        }

        _renderizarConteudo() {
            if (!this.shadow) return;
            while (this.shadow.firstChild) this.shadow.removeChild(this.shadow.firstChild);

            const escuro = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
            const bg = escuro ? 'rgba(15, 23, 42, 0.96)' : 'rgba(248, 250, 252, 0.97)';
            const fg = escuro ? '#f8fafc' : '#0f172a';
            const borda = escuro ? '#334155' : '#cbd5e1';

            const gatilhoHover = criarEl('div', { height: '4px', width: '100%', background: 'transparent' });
            this.shadow.appendChild(gatilhoHover);

            const mostrarGuias = this._barraVisivel(this.cfg.fsComGuias, this.cfg.fsModoGuias);
            const mostrarEnd = this._barraVisivel(this.cfg.fsComBarraEnderecos, this.cfg.fsModoEnderecos);
            const mostrarFav = this._barraVisivel(this.cfg.fsComFavoritos, this.cfg.fsModoFavoritos);
            const mostrarNav = this._barraVisivel(true, this.cfg.fsModoNavegacao);

            if (!mostrarGuias && !mostrarEnd && !mostrarFav && !mostrarNav) return;

            const wrap = criarEl('div', {
                background: bg, color: fg, borderBottom: '1px solid ' + borda,
                boxShadow: '0 4px 16px rgba(0,0,0,0.28)', fontSize: '12px',
                display: 'flex', flexDirection: 'column', gap: '4px', padding: '4px 8px'
            });

            const construirBarraEnderecos = () => {
                const row = criarEl('div', { display: 'flex', alignItems: 'center', gap: '4px' });
                const btn = (txt, title, fn) => {
                    const b = criarEl('button', { background: 'transparent', color: fg, border: '1px solid ' + borda, borderRadius: '4px', padding: '2px 6px', cursor: 'pointer', fontSize: '12px' }, txt);
                    b.type = 'button'; b.title = title; b.addEventListener('click', fn); return b;
                };
                if (mostrarNav) {
                    row.appendChild(btn('←', 'Voltar', () => history.back()));
                    row.appendChild(btn('→', 'Avançar', () => history.forward()));
                    row.appendChild(btn('↻', 'Recarregar', () => location.reload()));
                    if (this.cfg.fsTelaHome) row.appendChild(btn('🏠', 'Início (Home)', () => this._ipc('FULLSCREEN_NAVEGAR_URL', { url: 'chrome://newtab/' })));
                }
                if (mostrarEnd) {
                    const inp = criarEl('input', { flex: '1', padding: '3px 8px', borderRadius: '999px', border: '1px solid ' + borda, background: escuro ? '#020617' : '#ffffff', color: fg, fontSize: '12px' });
                    inp.type = 'text';
                    inp.value = location.href;
                    inp.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            let u = inp.value.trim();
                            if (!/^https?:\/\//i.test(u) && !/^chrome:\/\//i.test(u)) u = u.includes('.') ? ('https://' + u) : ('https://www.google.com/search?q=' + encodeURIComponent(u));
                            this._ipc('FULLSCREEN_NAVEGAR_URL', { url: u });
                        }
                    });
                    row.appendChild(inp);
                }
                row.appendChild(btn('+', 'Nova Aba', () => this._ipc('FULLSCREEN_NOVA_ABA', { modo: this.cfg.fsNovaJanelaModo })));
                return row;
            };

            const construirBarraGuias = () => {
                const row = criarEl('div', { display: 'flex', alignItems: 'center', gap: '4px', overflowX: 'auto', paddingBottom: '2px' });
                const mapaGrupos = new Map();
                this.grupos.forEach((g) => mapaGrupos.set(g.id, g));
                const gruposRenderizados = new Set();

                this.abas.forEach((aba) => {
                    const grp = aba.groupId > -1 ? mapaGrupos.get(aba.groupId) : null;
                    if (grp && !gruposRenderizados.has(grp.id)) {
                        gruposRenderizados.add(grp.id);
                        const gBtn = criarEl('button', {
                            padding: '2px 7px', borderRadius: '999px', border: '1px solid ' + borda,
                            background: escuro ? '#1e293b' : '#e2e8f0', color: fg, fontSize: '11px', fontWeight: '700', cursor: 'pointer', flexShrink: '0'
                        }, (grp.collapsed ? '▸ ' : '▾ ') + (grp.title || 'Grupo'));
                        gBtn.type = 'button';
                        gBtn.addEventListener('click', () => this._ipc('FULLSCREEN_ALTERNAR_GRUPO', { groupId: grp.id, collapsed: !grp.collapsed }).then(() => this._atualizarDadosAbas()));
                        row.appendChild(gBtn);
                    }
                    if (grp && grp.collapsed && this.cfg.fsOcultarGruposRecolhidos) return;

                    const tabEl = criarEl('div', {
                        display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 8px',
                        borderRadius: '6px', cursor: 'pointer', flexShrink: '0', maxWidth: '175px',
                        background: aba.active ? (escuro ? '#2563eb' : '#dbeafe') : (escuro ? '#1e293b' : '#f1f5f9'),
                        color: aba.active && escuro ? '#ffffff' : fg,
                        border: '1px solid ' + (aba.active ? '#3b82f6' : borda)
                    });
                    const tit = criarEl('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, (aba.pinned ? '📌 ' : '') + (aba.title || 'Aba'));
                    tit.addEventListener('click', () => this._ipc('FULLSCREEN_ATIVAR_ABA', { tabId: aba.id }));
                    const btnFix = criarEl('span', { cursor: 'pointer', opacity: '0.7', fontSize: '10px' }, '📌');
                    btnFix.title = aba.pinned ? 'Desafixar aba' : 'Fixar aba';
                    btnFix.addEventListener('click', (e) => { e.stopPropagation(); this._ipc('FULLSCREEN_FIXAR_ABA', { tabId: aba.id, pinned: !aba.pinned }).then(() => this._atualizarDadosAbas()); });
                    const btnFechar = criarEl('span', { cursor: 'pointer', opacity: '0.75', fontWeight: '700' }, '×');
                    btnFechar.title = 'Fechar aba';
                    btnFechar.addEventListener('click', (e) => { e.stopPropagation(); this._ipc('FULLSCREEN_FECHAR_ABA', { tabId: aba.id }).then(() => this._atualizarDadosAbas()); });
                    tabEl.addEventListener('contextmenu', (evCtx) => {
                        evCtx.preventDefault();
                        evCtx.stopPropagation();
                        const antM = this.shadow.getElementById('jg-fs-tab-ctxmenu');
                        if (antM) antM.remove();
                        const m = criarEl('div', {
                            position: 'fixed', left: Math.min(window.innerWidth - 230, evCtx.clientX) + 'px', top: (evCtx.clientY + 4) + 'px',
                            zIndex: '2147483647', background: bg, color: fg, border: '1px solid ' + borda,
                            borderRadius: '7px', padding: '4px', display: 'flex', flexDirection: 'column', gap: '2px',
                            boxShadow: '0 10px 28px rgba(0,0,0,0.65)', fontSize: '11.5px', minWidth: '215px'
                        });
                        m.id = 'jg-fs-tab-ctxmenu';
                        const aoMouseDownFora = (evMd) => {
                            if (evMd && ((typeof evMd.composedPath === 'function' && evMd.composedPath().includes(m)) || (evMd.target && m.contains(evMd.target)))) return;
                            fecharM();
                        };
                        const fecharM = () => {
                            document.removeEventListener('mousedown', aoMouseDownFora, true);
                            if (m.parentNode) m.remove();
                        };
                        const addOp = (txt, fn, cor = '#e2e8f0') => {
                            const b = criarEl('button', { textAlign: 'left', background: 'transparent', color: cor, border: 'none', padding: '5px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }, txt);
                            b.type = 'button';
                            b.addEventListener('mouseenter', () => { b.style.background = '#1e293b'; });
                            b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; });
                            b.addEventListener('click', () => { fecharM(); fn(); });
                            m.appendChild(b);
                        };
                        addOp('🤖 ▶ Iniciar Automação nesta Guia (+Filhas)', () => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('fullscreen', { acao: 'AUTOMATE_ATIVAR_SESSAO', tabId: aba.id, contextoId: '', escopoExecucao: 'guia_mestre', iniciarAgora: true }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
                        }, '#5eead4');
                        addOp('🌐 Iniciar Automação Global (Browser)', () => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('fullscreen', { acao: 'AUTOMATE_ATIVAR_SESSAO', tabId: aba.id, contextoId: '', escopoExecucao: 'global_browser', iniciarAgora: true }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
                        }, '#93c5fd');
                        addOp('⏹ Parar Automação nesta Guia', () => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('fullscreen', { acao: 'AUTOMATE_ENCERRAR_SESSAO', tabId: aba.id }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
                        }, '#fca5a5');
                        addOp('⚡ Abrir Studio de Automação', () => {
                            ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('fullscreen', { acao: 'AUTOMATE_ABRIR_STUDIO' }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
                        }, '#e9d5ff');
                        addOp(aba.pinned ? '📌 Desafixar Guia' : '📌 Fixar Guia', () => this._ipc('FULLSCREEN_FIXAR_ABA', { tabId: aba.id, pinned: !aba.pinned }).then(() => this._atualizarDadosAbas()));
                        addOp('✕ Fechar Guia', () => this._ipc('FULLSCREEN_FECHAR_ABA', { tabId: aba.id }).then(() => this._atualizarDadosAbas()), '#f87171');
                        this.shadow.appendChild(m);
                        setTimeout(() => document.addEventListener('mousedown', aoMouseDownFora, true), 10);
                    });
                    tabEl.appendChild(tit); tabEl.appendChild(btnFix); tabEl.appendChild(btnFechar);
                    row.appendChild(tabEl);
                });
                return row;
            };

            const construirBarraFavoritos = () => {
                const favs = Array.isArray(this.cfg.fsFavoritosLista) ? this.cfg.fsFavoritosLista : [];
                const row = criarEl('div', { display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', fontSize: '11px' });
                if (favs.length === 0) {
                    row.appendChild(criarEl('span', { opacity: '0.65' }, '⭐ Favoritos (adicione em Opções → Tela Cheia)'));
                } else {
                    favs.forEach((f) => {
                        const a = criarEl('button', { background: 'transparent', color: fg, border: '1px solid ' + borda, borderRadius: '4px', padding: '1px 6px', cursor: 'pointer' }, '⭐ ' + (f.titulo || f.url));
                        a.type = 'button';
                        a.addEventListener('click', () => this._ipc('FULLSCREEN_NAVEGAR_URL', { url: f.url }));
                        row.appendChild(a);
                    });
                }
                return row;
            };

            if (this.cfg.fsEnderecosPrimeiro) {
                if (mostrarEnd || mostrarNav) wrap.appendChild(construirBarraEnderecos());
                if (mostrarGuias) wrap.appendChild(construirBarraGuias());
            } else {
                if (mostrarGuias) wrap.appendChild(construirBarraGuias());
                if (mostrarEnd || mostrarNav) wrap.appendChild(construirBarraEnderecos());
            }
            if (mostrarFav && !this.cfg.fsFavoritosEmbaixo) wrap.appendChild(construirBarraFavoritos());

            this.shadow.appendChild(wrap);
            if (mostrarFav && this.cfg.fsFavoritosEmbaixo) {
                const baseFav = criarEl('div', {
                    position: 'fixed', bottom: '0', left: '0', right: '0',
                    background: bg, color: fg, borderTop: '1px solid ' + borda, padding: '4px 8px'
                });
                baseFav.appendChild(construirBarraFavoritos());
                this.shadow.appendChild(baseFav);
            }
        }
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined' && window === window.top) {
        try {
            const inst = new JusGovModuloFullscreen();
            inst.inicializar();
        } catch (_) { }
    }

    Object.freeze(JusGovModuloFullscreen.prototype);
    return JusGovModuloFullscreen;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "mod_fullscreen";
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
            origem: "src/mod-fullscreen/mod-fullscreen.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
