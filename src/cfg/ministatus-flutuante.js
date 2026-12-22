/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/ministatus-flutuante.js
- Hash: e0f6f80795b15fc0a8505bbc8fa42217
- Sign: 6e9a52407d9c0daf7904c3788bdc2ada4cc7df37e9ebc9478b22ebffc7397872
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/ministatus-flutuante.js
 * - Classe Exportada: JusGovMinistatusFlutuante (window.JusGovMinistatusFlutuante)
 * - Responsabilidade: Destaque flutuante 100% SEM BORDAS/TÍTULO DO SO (Shadow DOM + popover="manual" Top-Layer),
 *   arrastável dentro da página com posição persistida, contendo EXCLUSIVAMENTE o Monitor dos Módulos do Kernel
 *   (12 linhas in-place via Push Passivo) e o Monitor da Automação (Camadas 0..6 ativável por ícone interno).
 * - Referências: ADR-263, ENG-00 (<= 500 L), ROOT-00, ROOT-16, ROOT-22.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); return; }
    if (root && typeof root.JusGovMinistatusFlutuante === 'function') {
        if (root.__JUSGOV_MINISTATUS_DESTAQUE__ && typeof root.__JUSGOV_MINISTATUS_DESTAQUE__.sincronizarDeStorage === 'function') {
            root.__JUSGOV_MINISTATUS_DESTAQUE__.sincronizarDeStorage();
        }
        return;
    }
    const Cls = factory(root);
    root.JusGovMinistatusFlutuante = Cls;
    if (typeof document !== 'undefined' && typeof window !== 'undefined' && window.top === window) {
        const inst = new Cls();
        root.__JUSGOV_MINISTATUS_DESTAQUE__ = inst;
        inst.inicializar();
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const HOST_ID = 'jusgov-ministatus-destaque-host';
    const CHAVE_POS = 'jusgovMinistatusTelaPosV1';
    const CHAVE_ESTADO = 'jusgovMinistatusDestaqueV1';
    const PREFIXO_PORTA = 'JUSGOV_KERNEL_UI_BRIDGE::';
    const setTxt = (el, txt) => { const s = String(txt ?? ''); if (el && el.textContent !== s) el.textContent = s; };
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = String(txt); return e; };

    const NULL_MINISTATUS = Object.freeze({ estaAberto: () => false, definirPaineis: () => {}, atualizarAtivo: () => {}, abrir: () => false, fecharLocal: () => true, fecharGlobal: () => true, sincronizarDeStorage: () => {}, inicializar: () => false, destruir: () => true });

    class JusGovMinistatusFlutuante {
        static get NULL_OBJECT() { return NULL_MINISTATUS; }
        constructor(opcoes = {}) {
            this._opts = opcoes || {};
            this._modoJanelaFallback = Boolean(this._opts.modoJanelaFallback || (typeof location !== 'undefined' && String(location.pathname || '').endsWith('ministatus.html')));
            this._tabIdAlvo = Number(this._opts.tabId || (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tabId') : 0) || 0);
            this._aberto = false; this._mostrarKernel = true; this._mostrarAutomate = false;
            this._host = null; this._shadow = null; this._card = null;
            this._secKernel = null; this._secAuto = null; this._lblVazio = null;
            this._btnTogKernel = null; this._btnTogAuto = null;
            this._linhasKernel = new Map(); this._refsAuto = null;
            this._port = null; this._timerRecon = 0; this._tentRecon = 0; this._timerPos = 0;
            this._onMsgRef = null; this._onVisRef = null; this._onResizeRef = null;
        }

        estaAberto() { return this._aberto; }

        _garantirHost() {
            if (this._host && this._host.isConnected && this._card) return this._card;
            const ant = document.getElementById(HOST_ID);
            if (ant) ant.remove();

            const host = document.createElement('div');
            host.id = HOST_ID;
            host.setAttribute('data-jusgov-ignore', 'true');
            if (!this._modoJanelaFallback && 'popover' in HTMLElement.prototype) host.setAttribute('popover', 'manual');
            host.style.cssText = this._modoJanelaFallback
                ? 'position:fixed;inset:0;margin:0;padding:0;border:none;background:#020617;width:100vw;height:100vh;overflow:hidden;'
                : 'position:fixed;top:14px;right:14px;left:auto;margin:0;padding:0;border:none;background:transparent;overflow:visible;z-index:2147483647;pointer-events:none;width:auto;height:auto;';

            /* ROOT-35: Shadow DOM fechado com adoptedStyleSheets (fallback style) */
            const shadow = host.attachShadow({ mode: 'closed' });
            const cssMini = [
                '*{box-sizing:border-box;margin:0;padding:0;font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif;}',
                '.card{pointer-events:auto;background:#0b1120;color:#e2e8f0;border:1px solid rgba(56,189,248,0.45);border-radius:8px;box-shadow:0 12px 32px rgba(2,6,23,0.72);display:flex;flex-direction:column;overflow:hidden;width:436px;max-width:calc(100vw - 16px);max-height:calc(100vh - 24px);}',
                '.card.full{width:100%;height:100%;max-width:100vw;max-height:100vh;border-radius:0;border:none;box-shadow:none;}',
                '.bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;background:#0f172a;border-bottom:1px solid #1e293b;user-select:none;cursor:grab;}',
                '.bar.drag{cursor:grabbing;}',
                '.tit{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#e2e8f0;white-space:nowrap;}',
                '.grip{color:#64748b;letter-spacing:-1px;font-size:11px;}',
                '.acs{display:flex;align-items:center;gap:3px;}',
                '.btn{height:21px;min-width:22px;padding:0 5px;border:1px solid #334155;border-radius:5px;background:#1e293b;color:#cbd5e1;font-size:11px;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}',
                '.btn:hover{border-color:#38bdf8;color:#f8fafc;}',
                '.btn.on{background:#0c4a6e;border-color:#38bdf8;color:#e0f2fe;}',
                '.btn.x{background:transparent;border-color:transparent;color:#94a3b8;font-size:14px;}',
                '.btn.x:hover{color:#fca5a5;background:rgba(239,68,68,0.16);}',
                '.body{display:flex;flex-direction:column;gap:6px;padding:6px 7px;overflow-y:auto;flex:1 1 auto;min-height:0;}',
                '.sec{display:flex;flex-direction:column;gap:3px;}',
                '.st{font-size:10.5px;font-weight:700;color:#38bdf8;display:flex;align-items:center;justify-content:space-between;}',
                'table{width:100%;border-collapse:collapse;font-size:10px;background:#0f172a;border:1px solid #1e293b;border-radius:5px;overflow:hidden;}',
                'tr{border-bottom:1px solid #1e293b;} tr:last-child{border-bottom:none;}',
                'td{padding:3px 5px;vertical-align:middle;}',
                'td.n{font-weight:600;color:#e2e8f0;white-space:nowrap;}',
                'td.s{color:#cbd5e1;white-space:nowrap;}',
                'td.d{color:#94a3b8;overflow:hidden;text-overflow:ellipsis;max-width:190px;white-space:nowrap;}',
                '.vazio{font-size:10.5px;color:#94a3b8;text-align:center;padding:8px 6px;}'
            ].join('');
            let adotouCss = false;
            try {
                if (typeof CSSStyleSheet === 'function' && Array.isArray(shadow.adoptedStyleSheets)) {
                    const folha = new CSSStyleSheet();
                    folha.replaceSync(cssMini);
                    shadow.adoptedStyleSheets = [folha];
                    adotouCss = true;
                }
            } catch (_) { }
            if (!adotouCss) { const st = document.createElement('style'); st.textContent = cssMini; shadow.appendChild(st); }

            const card = mk('div', this._modoJanelaFallback ? 'card full' : 'card');
            const bar = mk('div', 'bar');
            const tit = mk('div', 'tit');
            tit.append(mk('span', 'grip', '⋮⋮'), mk('span', '', 'Monitor do Sistema'));

            const acs = mk('div', 'acs');
            const mkBtn = (txt, title, cls, fn) => {
                const b = mk('button', `btn ${cls || ''}`.trim(), txt);
                b.type = 'button'; b.title = title;
                b.addEventListener('pointerdown', (e) => e.stopPropagation());
                b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
                return b;
            };
            this._btnTogKernel = mkBtn('🛡️', 'Mostrar/ocultar Monitor dos Módulos do Kernel', 'on', () => this.definirPaineis({ kernel: !this._mostrarKernel }));
            this._btnTogAuto = mkBtn('🏗️', 'Ativar/ocultar Monitor da Automação (Camadas da Linguagem)', '', () => this.definirPaineis({ automate: !this._mostrarAutomate }));
            acs.append(
                this._btnTogKernel, this._btnTogAuto,
                mkBtn('↻', 'Consulta ativa pontual', '', () => this.atualizarAtivo()),
                mkBtn('🧹', 'Otimizar memória e caches do Núcleo', '', () => this._otimizarMemoria()),
                mkBtn('⚙', 'Abrir detalhes completos na 5ª aba (5. Núcleo) das Opções', '', () => this._abrirOpcoesKernel()),
                ...(this._modoJanelaFallback ? [] : [
                    mkBtn('⧉', 'Descolar em nova janela', '', () => {
                        const ui = root && root.JusGovInterfaceUsuario;
                        const estadoAtual = { kernel: Boolean(this._mostrarKernel), automate: Boolean(this._mostrarAutomate) };
                        if (ui && typeof ui.descolarEmJanela === 'function') {
                            ui.descolarEmJanela({
                                origem: 'ministatus_flutuante',
                                chaveEstado: CHAVE_ESTADO,
                                urlRelativa: 'src/cfg/ministatus.html',
                                estadoExtra: estadoAtual,
                                onDescolarLocal: () => this.fecharLocal()
                            });
                        }
                    })
                ]),                mkBtn('×', 'Fechar monitor flutuante', 'x', () => this.fecharGlobal())
            );
            bar.append(tit, acs);

            const body = mk('div', 'body');

            /* Seção 1: Monitor dos Módulos do Kernel (12 linhas in-place zero-flicker) */
            const secK = mk('div', 'sec');
            secK.appendChild(mk('div', 'st', '🛡️ Módulos do Sistema (Kernel)'));
            const tblK = document.createElement('table');
            const tbK = document.createElement('tbody'); tblK.appendChild(tbK);
            this._linhasKernel.clear();
            [
                ['com', '📡 Comunicação'], ['obs', '👁️ Observer'], ['mon', '📊 Monitor & SLA'],
                ['health', '❤️ Health Central'], ['res', '🛡️ Resiliência'], ['wdt', '🐕 Watchdog'],
                ['mem', '🧠 Memória (Kernel)'], ['ativ', '⚡ Atividade'],
                ['ctr', '📦 Containers Async'], ['infraN', '🛡️ Infra Nativa'],
                ['wk', '🧵 Web Workers'], ['infra', '⚙️ Serviços Kernel']
            ].forEach(([k, rot]) => {
                const tr = document.createElement('tr');
                const tdS = mk('td', 's', '⚪ ...'), tdD = mk('td', 'd', 'Conectando...');
                tr.append(mk('td', 'n', rot), tdS, tdD); tbK.appendChild(tr);
                this._linhasKernel.set(k, { tdS, tdD });
            });
            secK.appendChild(tblK);

            /* Seção 2: Monitor da Automação (Camadas da Linguagem - só visível se ativado) */
            const secA = mk('div', 'sec'); secA.style.display = 'none';
            const titA = mk('div', 'st', '🏗️ Camadas da Linguagem (Sem contexto)');
            secA.appendChild(titA);
            const tblA = document.createElement('table');
            const tbA = document.createElement('tbody'); tblA.appendChild(tbA);
            const refsA = [
                '⚡ Execução & Debug', '0. Especificação & Definição', '1. Análise Léxica & Sintática',
                '2. Validação Semântica & IR', '3. Contratos de Integração', '4. Execução de Fluxo',
                '5. Observação Reativa & Pipes', '6. Integração & Interface'
            ].map((lbl) => {
                const tr = document.createElement('tr');
                const tdV = mk('td', 'd', '⚪ Sem contexto ativo'); tdV.style.maxWidth = '240px';
                tr.append(mk('td', 'n', lbl), tdV); tbA.appendChild(tr);
                return tdV;
            });
            secA.appendChild(tblA);
            this._refsAuto = { tit: titA, refs: refsA };

            const lblVazio = mk('div', 'vazio', 'Clique em 🛡️ (Kernel) ou 🏗️ (Automação) para exibir o monitor.');
            lblVazio.style.display = 'none';

            body.append(secK, secA, lblVazio);
            card.append(bar, body);
            shadow.appendChild(card);

            if (!this._modoJanelaFallback) this._vincularArraste(bar, host);
            (document.documentElement || document.body).appendChild(host);
            if (!this._modoJanelaFallback && typeof host.showPopover === 'function') { try { host.showPopover(); } catch (_) { } }

            this._host = host; this._shadow = shadow; this._card = card;
            this._secKernel = secK; this._secAuto = secA; this._lblVazio = lblVazio;
            this._restaurarPosicao();
            return card;
        }

        _vincularArraste(bar, host) {
            let arr = false, ox = 0, oy = 0;
            bar.addEventListener('pointerdown', (e) => {
                if (e.button !== 0) return;
                const r = host.getBoundingClientRect();
                arr = true; ox = e.clientX - r.left; oy = e.clientY - r.top;
                bar.classList.add('drag');
                try { bar.setPointerCapture(e.pointerId); } catch (_) { }
            });
            bar.addEventListener('pointermove', (e) => {
                if (!arr) return;
                const w = host.offsetWidth || 436, h = host.offsetHeight || 220;
                const left = Math.max(4, Math.min(Math.max(4, (window.innerWidth || 1200) - Math.min(w, 120)), Math.round(e.clientX - ox)));
                const top = Math.max(4, Math.min(Math.max(4, (window.innerHeight || 800) - Math.min(h, 48)), Math.round(e.clientY - oy)));
                host.style.left = `${left}px`; host.style.top = `${top}px`; host.style.right = 'auto';
            });
            const fim = (e) => {
                if (!arr) return;
                arr = false; bar.classList.remove('drag');
                try { bar.releasePointerCapture(e.pointerId); } catch (_) { }
                const r = host.getBoundingClientRect();
                this._salvarPosicao(Math.round(r.left), Math.round(r.top));
            };
            bar.addEventListener('pointerup', fim); bar.addEventListener('pointercancel', fim);
        }

        _clampingViewport() {
            if (!this._host || this._modoJanelaFallback || !this._host.style.left || this._host.style.left === 'auto') return;
            const l = parseInt(this._host.style.left, 10) || 14, t = parseInt(this._host.style.top, 10) || 14;
            this._host.style.left = `${Math.max(4, Math.min(Math.max(4, (window.innerWidth || 1200) - 120), l))}px`;
            this._host.style.top = `${Math.max(4, Math.min(Math.max(4, (window.innerHeight || 800) - 48), t))}px`;
        }

        _salvarPosicao(left, top) {
            if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            if (this._timerPos) clearTimeout(this._timerPos);
            this._timerPos = setTimeout(() => { this._timerPos = 0; try { chrome.storage.local.set({ [CHAVE_POS]: { left, top } }).catch(() => { }); } catch (_) { } }, 180);
        }

        _restaurarPosicao() {
            if (this._modoJanelaFallback || !this._host || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
            chrome.storage.local.get(CHAVE_POS, (d) => {
                if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                const p = d && d[CHAVE_POS];
                if (!p || !this._host || !Number.isFinite(p.left) || !Number.isFinite(p.top)) return;
                this._host.style.left = `${Math.max(4, p.left)}px`; this._host.style.top = `${Math.max(4, p.top)}px`; this._host.style.right = 'auto';
                this._clampingViewport();
            });
        }

        _aplicarVisibilidadePaineis() {
            if (!this._secKernel || !this._secAuto) return;
            this._secKernel.style.display = this._mostrarKernel ? 'flex' : 'none';
            this._secAuto.style.display = this._mostrarAutomate ? 'flex' : 'none';
            if (this._lblVazio) this._lblVazio.style.display = (!this._mostrarKernel && !this._mostrarAutomate) ? 'block' : 'none';
            if (this._btnTogKernel) this._btnTogKernel.classList.toggle('on', this._mostrarKernel);
            if (this._btnTogAuto) this._btnTogAuto.classList.toggle('on', this._mostrarAutomate);
            if (this._port) {
                try { this._port.postMessage({ tipo: 'UI_ATUALIZAR_FLAGS', visivel: Boolean(this._aberto && this._mostrarKernel && !(typeof document !== 'undefined' && document.hidden)), forcarPush: Boolean(this._mostrarKernel) }); } catch (_) { }
            }
            if (this._mostrarAutomate) this._consultarSnapshotAutomate(true);
        }

        definirPaineis({ kernel, automate } = {}, persistir = true) {
            if (typeof kernel === 'boolean') this._mostrarKernel = kernel;
            if (typeof automate === 'boolean') this._mostrarAutomate = automate;
            this._aplicarVisibilidadePaineis();
            if (persistir && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try { chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESTAQUE_SALVAR_PAINEIS', kernel: this._mostrarKernel, automate: this._mostrarAutomate }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
            }
        }

        _aplicarTelemetriaKernel(snap) {
            if (!snap || !this._aberto || !this._mostrarKernel) return;
            const setL = (k, s, d) => { const r = this._linhasKernel.get(k); if (r) { setTxt(r.tdS, s); setTxt(r.tdD, d); r.tdD.title = String(d || ''); } };
            const com = snap.comunicador, res = snap.resiliencia, hPub = snap.health, wPub = snap.watchdog, kS = snap.kernel;
            const comLoc = (root && root.JusGovComunicador && typeof root.JusGovComunicador.obterMetricas === 'function') ? root.JusGovComunicador.obterMetricas() : null;
            if (com || comLoc) {
                const ipcT = Number((com && com.totalIpc) || 0) + Number((comLoc && comLoc.totalIpc) || 0);
                const dlqT = Number((com && com.dlqCount) || 0) + Number((comLoc && comLoc.dlqCount) || 0);
                const latR = (comLoc && Number(comLoc.latenciaMediaMs) > 0) ? Number(comLoc.latenciaMediaMs) : Number((com && com.latenciaMediaMs) || 0);
                const emF = Boolean((com && com.emFalhaAtiva) || (comLoc && comLoc.emFalhaAtiva));
                setL('com', emF ? `🔴 Falha (${dlqT})` : '🟢 Ativo', `${ipcT} msg(s) · Lat: ${latR}ms · Falhas(<5m): ${dlqT}`);
            }
            const uib = kS && kS.uiBridge, obsS = snap.saudeMonitor && snap.saudeMonitor.observer;
            const pts = uib ? Number(uib.totalUisAbertas || 0) : Number((obsS && obsS.totalPortas) || 0);
            setL('obs', pts > 0 ? `🟢 ${pts} UI(s)` : '⚪ Passivo', 'Push passivo · zero flicker');
            const ot = snap.saudeMonitor && snap.saudeMonitor.observabilidade;
            setL('mon', ot ? `🟢 SLA ${ot.taxaSucessoPct ?? 100}%` : '🟢 Online', ot ? `Exec: ${ot.totalExecucoes || 0} · Auto-Cura: ${ot.totalAlertasAutoCura || 0}` : 'Telemetria sincronizada');
            if (hPub) setL('health', hPub.haErrosAtivos ? '🔴 Erro ativo' : '🟢 Ativo', hPub.haErrosAtivos ? `${hPub.totalErrosAtivos} ativo(s)` : '0 erros ativos (<5m)');
            if (res && res.totais) setL('res', res.ok ? '🟢 Instância única' : '🔴 Recuperando', `Retomadas: ${Number(res.totais.recupInternas || 0) + Number(res.totais.recupExternas || 0)} · Dup evitadas: ${Number(res.totais.duplicacoesEvitadas || 0)}`);
            if (wPub) setL('wdt', Number(wPub.inativos || 0) > 0 ? `⚠️ ${wPub.ativos}/${wPub.totalModulos}` : `🟢 ${wPub.ativos || 0}/${wPub.totalModulos || 0}`, Number(wPub.inativos || 0) > 0 ? `${wPub.inativos} inativo(s)` : 'Todos ativos');
            const dM = kS && kS.memoria;
            if (dM) setL('mem', dM.nivel === 'critico' ? '🔴 Crítico' : (dM.nivel === 'atencao' ? '⚠️ Atenção' : '🟢 Saudável'), `${dM.heapMb !== null ? `RAM: ${dM.heapMb}MB · ` : ''}Caches: ${dM.totalItensCache || 0} · Otim: ${dM.totalOtimizacoes || 0}`);
            if (snap.atividade) {
                const tA = Number(snap.atividade.totalTrabalhandoAtivo || 0), tI = Number(snap.atividade.totalEmIdle || 0);
                setL('ativ', tA > 0 ? `● ${tA} ativo(s)` : `○ ${tI} em idle`, 'Cheia = trabalhando · Rosquinha = online em idle');
            }
            const rc = snap.containers;
            if (rc && rc.ok) {
                setL('ctr', `${rc.totalContainers || 0} (${rc.trabalhandoAtivo || 0}●/${rc.emIdle || 0}○/${rc.hibernados || 0}💤)`, `Prod: ${rc.totais ? rc.totais.produzidas : 0} · Fila: ${rc.filaTotal || 0} · DLQ: ${rc.dlqQtd || 0}`);
                const met = rc.infraNativa && rc.infraNativa.metricas;
                setL('infraN', '🟢 100% Nativo', met ? `Bloqueios: ${met.locksAdquiridosNativo || 0} · Difusão: ${met.broadcastsEnviados || 0}/${met.broadcastsRecebidos || 0} · Pontos: ${met.checkpointsSessaoSalvos || 0}` : 'Canais e bloqueios nativos');
            }
            if (snap.workers) setL('wk', (snap.workers.emThreadWorkerReal || snap.workers.nucleoWorkerAtivo) ? '🟢 Thread Real' : '🟡 Sob demanda', `Segundo plano: ${Array.isArray(snap.workers.modulosAtivos) ? snap.workers.modulosAtivos.length : 0} ativo(s) · Fila: ${Number(snap.workers.tarefasEmAndamento || 0)}`);
            const ab = kS && kS.contextoAbas, stg = kS && kS.storageSync, cln = kS && kS.resilienciaClone;
            setL('infra', '🟢 Nativo MV3', `Abas: ${ab ? ab.abasAbertas : 0} · Stg: ${stg ? stg.itensCache : 0} · Clones: ${cln ? cln.commitsCas : 0}`);
        }

        _aplicarAutomate(snap) {
            if (!this._refsAuto) return;
            const cam = (snap && snap.camadas && typeof snap.camadas === 'object') ? snap.camadas : null;
            const qtdDisp = (snap && Array.isArray(snap.contextosDisponiveis)) ? snap.contextosDisponiveis.length : 0;
            const ctxId = (snap && snap.contextoId) || '';
            const tem = Boolean(ctxId || qtdDisp > 0);
            const titCtx = (snap && snap.resumoCamadasTitulo) || (ctxId || (qtdDisp > 0 ? `${qtdDisp} contexto(s)` : 'Sem contexto'));
            setTxt(this._refsAuto.tit, `🏗️ Camadas da Linguagem (${titCtx})`);
            let valores = null;
            if (cam) {
                valores = [
                    cam.execucaoDebug || '⚪ Sem contexto ativo',
                    cam.c0Spec || '⚪ Sem contexto ativo',
                    cam.c1LexSint || '⚪ Sem contexto ativo na aba',
                    cam.c2SemIr || '⚪ Sem contexto ativo na aba',
                    cam.c3Contratos || '⚪ Sem contexto ativo',
                    cam.c4Execucao || '⚪ Sem contexto ativo na aba',
                    cam.c5ReativoPipes || '⚪ Sem contexto ativo na aba',
                    cam.c6Interface || '✅ Sincronizada'
                ];
            } else {
                const eP = (snap && Array.isArray(snap.errosParser)) ? snap.errosParser.length : 0;
                const aP = (snap && Array.isArray(snap.avisosParser)) ? snap.avisosParser.length : 0;
                const vP = !tem ? '⚪ Sem contexto ativo na aba' : (eP > 0 ? `❌ ${eP} erro(s), ${aP} aviso(s)` : (aP > 0 ? `⚠️ ${aP} aviso(s)` : '✅ Passou (0 erros)'));
                valores = [
                    !tem ? '⚪ Sem contexto ativo' : (snap.executando ? '🟢 Executando' : (snap.pausado ? '🟡 Pausado' : (qtdDisp > 1 ? `🟢 Pronto (${qtdDisp} compatíveis)` : '🟢 Pronto'))),
                    tem ? '✅ Válida' : '⚪ Sem contexto ativo', vP, vP,
                    tem ? '✅ Alinhados' : '⚪ Sem contexto ativo',
                    tem ? (snap.ultimoErro ? `❌ ${String(snap.ultimoErro).slice(0, 45)}` : '✅ Pronto (0 falhas)') : '⚪ Sem contexto ativo na aba',
                    tem ? '✅ Ativo' : '⚪ Sem contexto ativo na aba', tem ? '✅ Sincronizada' : '✅ Passivo (sem contexto na aba)'
                ];
            }
            valores.forEach((v, i) => { setTxt(this._refsAuto.refs[i], v); if (this._refsAuto.refs[i]) this._refsAuto.refs[i].title = String(v || ''); });
        }

        _consultarSnapshotAutomate(forcar = false) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            try { chrome.runtime.sendMessage({ acao: 'AUTOMATE_MONITOR_OBTER_SNAPSHOT_ABA', tabId: this._tabIdAlvo, forcarConsulta: Boolean(forcar), _monitorInterno: true }, (r) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (this._aberto) this._aplicarAutomate((r && r.snapshot) || null); }); } catch (_) { }
        }

        _conectarPortaBridge(ehReconexao = false) {
            if (!ehReconexao) this._tentRecon = 0;
            if (this._timerRecon) { clearTimeout(this._timerRecon); this._timerRecon = 0; }
            if (this._port || !this._aberto || typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.connect !== 'function') return;
            try {
                const uiId = `destaque_${this._modoJanelaFallback ? 'win' : 'page'}_${Date.now().toString(36)}`;
                const port = chrome.runtime.connect({ name: PREFIXO_PORTA + uiId });
                this._port = port;
                port.onMessage.addListener((msg) => {
                    if (!msg || !msg.__jusgovKernelUiPush) return;
                    this._tentRecon = 0;
                    if (msg.tipo === 'PING_SONDA_UI') {
                        try { port.postMessage({ tipo: 'PONG_SONDA_UI', sondaId: msg.sondaId, ativa: Boolean(this._aberto), visivel: Boolean(this._aberto && this._mostrarKernel && !(typeof document !== 'undefined' && document.hidden)) }); } catch (_) { }
                        return;
                    }
                    if (msg.dados) this._aplicarTelemetriaKernel(msg.dados);
                });
                port.onDisconnect.addListener(() => {
                    if (this._port !== port) return;
                    this._port = null;
                    if (this._aberto && this._tentRecon < 3 && !(typeof document !== 'undefined' && document.hidden)) {
                        this._tentRecon++;
                        this._timerRecon = setTimeout(() => { this._timerRecon = 0; if (this._aberto) this._conectarPortaBridge(true); }, 1000 * this._tentRecon);
                    }
                });
                port.postMessage({
                    tipo: 'UI_ANUNCIAR_ABERTA', uiId, nome: 'Monitor Destacado',
                    visivel: Boolean(this._mostrarKernel && !(typeof document !== 'undefined' && document.hidden)),
                    atributos: { owner: 'destaque_tela', modo: this._modoJanelaFallback ? 'fallback' : 'inpage' },
                    topicos: ['trafego', 'memoria', 'saude'], intervaloMinPushMs: 700
                });
            } catch (_) { this._port = null; }
        }

        atualizarAtivo() {
            if (this._mostrarKernel) {
                if (this._port) { try { this._port.postMessage({ tipo: 'PULL_ATIVO', motivo: 'clique_refresh_destaque', reqId: `p_${Date.now().toString(36)}` }); } catch (_) { } }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'KERNEL_OBTER_TELEMETRIA_PAINEL', filtroPainel: 'ocultar', _monitorInterno: true }, (r) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (this._aberto && r && r.ok) this._aplicarTelemetriaKernel(r);
                    });
                }
            }
            if (this._mostrarAutomate) this._consultarSnapshotAutomate(true);
        }

        _otimizarMemoria() {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'KERNEL_MEMORIA_OTIMIZAR', agressivo: false }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (this._aberto) this.atualizarAtivo(); });
            }
        }

        _abrirOpcoesKernel() {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'MINISTATUS_ABRIR_OPCOES_KERNEL' }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; });
            }
        }

        abrir(opts = {}) {
            this._aberto = true;
            if (typeof opts.kernel === 'boolean') this._mostrarKernel = opts.kernel;
            if (typeof opts.automate === 'boolean') this._mostrarAutomate = opts.automate;
            if (Number(opts.tabId || 0) > 0) this._tabIdAlvo = Number(opts.tabId);
            this._garantirHost();
            if (!this._modoJanelaFallback && this._host && typeof this._host.showPopover === 'function') {
                try { if (!this._host.matches || !this._host.matches(':popover-open')) this._host.showPopover(); } catch (_) { }
            }
            this._restaurarPosicao();
            this._aplicarVisibilidadePaineis();
            this._conectarPortaBridge();
            this.atualizarAtivo();
            if (this._modoJanelaFallback && !this._timerJanelaPassivo) {
                this._timerJanelaPassivo = setInterval(() => {
                    if (this._aberto && !(typeof document !== 'undefined' && document.hidden)) this.atualizarAtivo();
                }, 2500);
            }
            return true;
        }

        fecharLocal() {
            this._aberto = false;
            if (this._timerJanelaPassivo) { clearInterval(this._timerJanelaPassivo); this._timerJanelaPassivo = 0; }
            if (this._timerRecon) { clearTimeout(this._timerRecon); this._timerRecon = 0; }
            if (this._port) {
                try { this._port.postMessage({ tipo: 'UI_ANUNCIAR_FECHADA' }); } catch (_) { }
                try { this._port.disconnect(); } catch (_) { }
                this._port = null;
            }
            if (this._host) { try { this._host.remove(); } catch (_) { } this._host = null; this._shadow = null; this._card = null; }
            return true;
        }

        fecharGlobal() {
            this.fecharLocal();
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try { chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESTAQUE_FECHAR' }, () => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
            }
            if (this._modoJanelaFallback && typeof window !== 'undefined' && typeof window.close === 'function') { try { window.close(); } catch (_) { } }
            return true;
        }

        sincronizarDeStorage() {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
            try {
                chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESTAQUE_OBTER_ESTADO', _monitorInterno: true }, (r) => {
                    if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                    const st = r && r.estado;
                    if (st && st.aberto) this.abrir({ kernel: st.kernel !== false, automate: Boolean(st.automate) });
                    else if (!this._modoJanelaFallback && this._aberto) this.fecharLocal();
                });
            } catch (_) { }
        }

        inicializar() {
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && !this._onMsgRef) {
                this._onMsgRef = (msg) => {
                    if (!msg) return;
                    if (msg.acao === 'MINISTATUS_DESTAQUE_APLICAR') {
                        if (msg.aberto === false) this.fecharLocal();
                        else this.abrir({ kernel: msg.kernel, automate: msg.automate, tabId: msg.tabId });
                    } else if (msg.acao === 'MINISTATUS_ATUALIZAR_AUTOMATE' && this._aberto && this._mostrarAutomate) {
                        this._aplicarAutomate(msg.snapshot || null);
                    }
                };
                chrome.runtime.onMessage.addListener(this._onMsgRef);
            }
            if (typeof document !== 'undefined' && !this._onVisRef) {
                this._onVisRef = () => {
                    const visAgora = Boolean(this._aberto && this._mostrarKernel && !document.hidden);
                    if (!this._port && visAgora) { this._conectarPortaBridge(false); return; }
                    if (this._port) { try { this._port.postMessage({ tipo: 'UI_ATUALIZAR_FLAGS', visivel: visAgora, forcarPush: visAgora }); } catch (_) { } }
                };
                document.addEventListener('visibilitychange', this._onVisRef);
            }
            if (typeof window !== 'undefined' && !this._onResizeRef) {
                this._onResizeRef = () => this._clampingViewport();
                window.addEventListener('resize', this._onResizeRef);
            }
            if (typeof window !== 'undefined' && !this._onPageHideRef) {
                this._onPageHideRef = () => this.destruir();
                window.addEventListener('pagehide', this._onPageHideRef, { once: true });
            }
            if (this._modoJanelaFallback) {
                const qs = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
                const p = String(qs.get('painel') || '');
                this.abrir({ kernel: p !== 'automate', automate: p === 'automate' });
            } else {
                this.sincronizarDeStorage();
            }
            return true;
        }

        destruir() {
            this.fecharLocal();
            if (this._timerPos) { clearTimeout(this._timerPos); this._timerPos = 0; }
            if (this._onMsgRef && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) { try { chrome.runtime.onMessage.removeListener(this._onMsgRef); } catch (_) { } this._onMsgRef = null; }
            if (this._onVisRef && typeof document !== 'undefined') { try { document.removeEventListener('visibilitychange', this._onVisRef); } catch (_) { } this._onVisRef = null; }
            if (this._onResizeRef && typeof window !== 'undefined') { try { window.removeEventListener('resize', this._onResizeRef); } catch (_) { } this._onResizeRef = null; }
            if (this._onPageHideRef && typeof window !== 'undefined') { try { window.removeEventListener('pagehide', this._onPageHideRef); } catch (_) { } this._onPageHideRef = null; }
            return true;
        }
    }

    return JusGovMinistatusFlutuante;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ENG-14 / ADR-121) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'ministatus_flutuante';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _seq = 0;
        const _hash = (s) => { let h = 0x811c9dc5; const t = String(s || '').slice(0, 240); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _sinal = (ehAbort, msg, ctx) => {
            try {
                const texto = String((msg && msg.message) || msg || (ehAbort ? 'abort_ministatus' : 'erro_ministatus')).slice(0, 500);
                const eventHash = _hash(`${MOD_ID}|${ehAbort ? 'ABORT' : 'ERR'}|${texto}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seq}_${eventHash}`;
                return { ok: true, moduloId: MOD_ID, eventoUid, eventHash, ehAbort: Boolean(ehAbort), ctx: ctx || null };
            } catch (_) { return null; }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/cfg/ministatus-flutuante.js', reportarErro: (e, c) => _sinal(false, e, c), reportarAbort: (m, c) => _sinal(true, m, c) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
