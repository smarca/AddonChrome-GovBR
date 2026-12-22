/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/popup-ministatus.js
- Hash: 1a7334d2057e0a4c5ba49802fd8406d5
- Sign: e993150c1fd537475cd9a21118bedb8bc9d4db717e42d28972be3b19d243a252
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/popup-ministatus.js
 * - Classe Exportada: JusGovPopupMinistatus (window.JusGovPopupMinistatus)
 * - Responsabilidade: Réplica compacta e ZERO-FLICKER (atualização in-place por célula via Push Passivo)
 *   das tabelas de Debug (Módulos do Sistema/Kernel e Camadas da Linguagem/Automações) dentro do Minipopup,
 *   com destaque automático para janela popup flutuante arrastável associada ao botão do addon.
 * - Referências: ADR-258, ENG-00 (<= 500 L), ROOT-16, ROOT-22.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovPopupMinistatus = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const setTxt = (el, txt) => { const s = String(txt ?? ''); if (el && el.textContent !== s) el.textContent = s; };
    const mkEl = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt !== undefined && txt !== null) e.textContent = String(txt); return e; };
    const _enviarRuntime = (payload, cb) => {
        const com = root && root.JusGovComunicador;
        if (com && typeof com.enviarRuntimeSegura === 'function') { com.enviarRuntimeSegura('popup', payload, cb); return; }
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            chrome.runtime.sendMessage(payload, (r) => { if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError; if (typeof cb === 'function') cb(r); });
        } else if (typeof cb === 'function') cb(null);
    };
    const NULL_POPUP_MINISTATUS = Object.freeze({ estaFlutuante: () => false, obterTabIdAlvo: () => 0, destacarParaFlutuante: async () => false, alternarPainelKernel: async () => false, alternarPainelAutomate: async () => false, inicializar: () => false, destruir: () => true });

    class JusGovPopupMinistatus {
        static get NULL_OBJECT() { return NULL_POPUP_MINISTATUS; }
        constructor(opcoes = {}) {
            this._opts = opcoes || {};
            this._params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
            this._ehFlutuante = false;
            this._tabIdAlvo = Number(this._params.get('tabId') || 0);
            this._bridgeCli = null;
            this._destruido = false;
            this._painelKernelAberto = false;
            this._painelAutoAberto = false;
            this._refsKernel = null;
            this._refsAuto = null;
            this._onPageHideRef = null;
        }

        estaFlutuante() { return false; }
        obterTabIdAlvo() { return this._tabIdAlvo; }

        async _obterAbaRealAtiva() {
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return null;
            if (this._tabIdAlvo > 0 && typeof chrome.tabs.get === 'function') {
                const tb = await new Promise((r) => chrome.tabs.get(this._tabIdAlvo, (t) => { if (chrome.runtime) void chrome.runtime.lastError; r(t || null); }));
                if (tb && tb.id && !String(tb.url || '').includes('src/cfg/popup.html')) return tb;
            }
            const abas = await new Promise((r) => chrome.tabs.query({ active: true, windowType: 'normal' }, (ts) => { if (chrome.runtime) void chrome.runtime.lastError; r(ts || []); }));
            return (abas && abas[0]) || null;
        }

        async destacarParaFlutuante(painelAlvo = '') {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return false;
            const aba = await this._obterAbaRealAtiva();
            const tabId = (aba && aba.id) || this._tabIdAlvo || 0;
            const resp = await new Promise((resolve) => {
                try {
                    chrome.runtime.sendMessage({ acao: 'POPUP_FLUTUANTE_ABRIR_OU_FOCAR', painel: String(painelAlvo || ''), tabId }, (r) => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                        resolve(r || { ok: false });
                    });
                } catch (_) { resolve({ ok: false }); }
            });
            if (resp && resp.ok && !this._ehFlutuante && typeof window !== 'undefined' && typeof window.close === 'function') {
                window.close();
            }
            return Boolean(resp && resp.ok);
        }

        _garantirUiKernel(host) {
            if (this._refsKernel && host.contains(this._refsKernel.box)) return this._refsKernel;
            while (host.firstChild) host.removeChild(host.firstChild);
            const box = mkEl('div', 'display:flex;flex-direction:column;gap:4px;');
            const hdr = mkEl('div', 'display:flex;align-items:center;justify-content:space-between;gap:6px;');
            hdr.appendChild(mkEl('strong', 'font-size:11px;color:#38bdf8;', '🛡️ Módulos do Sistema (Núcleo)'));
            const acs = mkEl('div', 'display:flex;gap:4px;align-items:center;');
            const btnRef = mkEl('button', 'padding:1px 6px;font-size:10px;border:1px solid #334155;border-radius:4px;background:#1e293b;color:#cbd5e1;cursor:pointer;', '↻');
            btnRef.type = 'button'; btnRef.title = 'Consulta ativa pontual';
            btnRef.addEventListener('click', () => this._solicitarAtualizacaoKernel(true));
            const btnOtim = mkEl('button', 'padding:1px 6px;font-size:10px;border:1px solid #3730a3;border-radius:4px;background:#312e81;color:#e0e7ff;cursor:pointer;', '🧹');
            btnOtim.type = 'button'; btnOtim.title = 'Otimizar memória e caches do Núcleo';
            btnOtim.addEventListener('click', () => {
                const comL = root && root.JusGovComunicador;
                if (comL && typeof comL.podarCachesMemoria === 'function') comL.podarCachesMemoria({ agressivo: false });
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'KERNEL_MEMORIA_OTIMIZAR', agressivo: false }, () => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        if (!this._destruido) this._solicitarAtualizacaoKernel(true);
                    });
                }
            });
            const btnOp = mkEl('button', 'padding:1px 6px;font-size:10px;border:1px solid #0369a1;border-radius:4px;background:#0c4a6e;color:#e0f2fe;cursor:pointer;', '⚙ Opções');
            btnOp.type = 'button'; btnOp.title = 'Abrir detalhes completos na última aba (5. Núcleo) das Opções';
            btnOp.addEventListener('click', () => {
                if (typeof chrome === 'undefined' || !chrome.tabs) return;
                const urlOptBase = chrome.runtime.getURL('src/cfg/options.html');
                const urlOpt = urlOptBase + '#kernel';
                if (typeof chrome.tabs.query === 'function') {
                    chrome.tabs.query({ url: urlOptBase + '*' }, (abasOpt) => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                        const ab = Array.isArray(abasOpt) && abasOpt[0];
                        if (ab && ab.id) {
                            chrome.tabs.update(ab.id, { active: true, url: urlOpt }).catch(() => { });
                            if (ab.windowId && chrome.windows && typeof chrome.windows.update === 'function') chrome.windows.update(ab.windowId, { focused: true }).catch(() => { });
                        } else if (typeof chrome.tabs.create === 'function') {
                            chrome.tabs.create({ url: urlOpt });
                        }
                    });
                } else if (typeof chrome.tabs.create === 'function') {
                    chrome.tabs.create({ url: urlOpt });
                }
            });
            const btnX = mkEl('button', 'padding:0 5px;font-size:12px;border:none;background:transparent;color:#94a3b8;cursor:pointer;', '×');
            btnX.type = 'button'; btnX.title = 'Recolher painel do Núcleo';
            btnX.addEventListener('click', () => this.alternarPainelKernel(false));
            acs.append(btnRef, btnOtim, btnOp, btnX); hdr.appendChild(acs); box.appendChild(hdr);

            const tbl = mkEl('table', 'width:100%;border-collapse:collapse;font-size:10px;background:#0f172a;border:1px solid #334155;border-radius:5px;overflow:hidden;');
            const tbody = document.createElement('tbody'); tbl.appendChild(tbody);
            const linhas = new Map();
            [
                ['com', '📡 Comunicação'], ['obs', '👁️ Observer'], ['mon', '📊 Monitor & SLA'],
                ['health', '❤️ Health Central'], ['res', '🛡️ Resiliência'], ['wdt', '🐕 Watchdog'],
                ['mem', '🧠 Memória (Kernel)'], ['ativ', '⚡ Atividade'],
                ['ctr', '📦 Containers Async'], ['infraN', '🛡️ Infra Nativa'],
                ['wk', '🧵 Web Workers'], ['infra', '⚙️ Serviços Kernel']
            ].forEach(([k, rot]) => {
                const tr = mkEl('tr', 'border-bottom:1px solid #1e293b;');
                const tdN = mkEl('td', 'padding:3px 5px;font-weight:600;color:#e2e8f0;white-space:nowrap;', rot);
                const tdS = mkEl('td', 'padding:3px 5px;color:#cbd5e1;white-space:nowrap;', '⚪ ...');
                const tdD = mkEl('td', 'padding:3px 5px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;max-width:190px;white-space:nowrap;', 'Conectando...');
                tr.append(tdN, tdS, tdD); tbody.appendChild(tr);
                linhas.set(k, { tdS, tdD });
            });
            box.appendChild(tbl);
            host.appendChild(box);
            this._refsKernel = { host, box, linhas };
            return this._refsKernel;
        }

        _aplicarTelemetriaKernelInPlace(snap) {
            if (!snap) return;
            const dotBtn = document.getElementById('dotStatusKernelBtnPopup');
            const com = snap.comunicador, res = snap.resiliencia, hPub = snap.health, wPub = snap.watchdog, kS = snap.kernel;
            const emFal = Boolean((com && com.emFalhaAtiva) || (hPub && hPub.haErrosAtivos) || (res && res.ok === false));
            const cor = emFal ? '#ef4444' : '#10b981';
            if (dotBtn) dotBtn.style.background = cor;

            if (!this._painelKernelAberto || !this._refsKernel) return;
            const setL = (k, s, d) => { const r = this._refsKernel.linhas.get(k); if (r) { setTxt(r.tdS, s); setTxt(r.tdD, d); r.tdD.title = String(d || ''); } };
            const comLoc = (root && root.JusGovComunicador && typeof root.JusGovComunicador.obterMetricas === 'function') ? root.JusGovComunicador.obterMetricas() : null;
            if (com || comLoc) {
                const ipcTot = Number((com && com.totalIpc) || 0) + Number((comLoc && comLoc.totalIpc) || 0);
                const dlqTot = Number((com && com.dlqCount) || 0) + Number((comLoc && comLoc.dlqCount) || 0);
                const latReal = (comLoc && Number(comLoc.latenciaMediaMs) > 0) ? Number(comLoc.latenciaMediaMs) : Number((com && com.latenciaMediaMs) || 0);
                const emFalC = Boolean((com && com.emFalhaAtiva) || (comLoc && comLoc.emFalhaAtiva));
                setL('com', emFalC ? `🔴 Falha (${dlqTot})` : '🟢 Ativo', `${ipcTot} msg(s) · Lat: ${latReal}ms · Falhas(<5m): ${dlqTot}`);
            }
            const uib = kS && kS.uiBridge;
            const obsS = snap.saudeMonitor && snap.saudeMonitor.observer;
            const pts = uib ? Number(uib.totalUisAbertas || 0) : Number((obsS && obsS.totalPortas) || 0);
            setL('obs', pts > 0 ? `🟢 ${pts} UI(s)` : '⚪ Passivo', 'Push passivo · zero flicker');
            const ot = snap.saudeMonitor && snap.saudeMonitor.observabilidade;
            setL('mon', ot ? `🟢 SLA ${ot.taxaSucessoPct ?? 100}%` : '🟢 Online', ot ? `Exec: ${ot.totalExecucoes || 0} · Auto-Cura: ${ot.totalAlertasAutoCura || 0}` : 'Telemetria sincronizada');
            if (hPub) setL('health', hPub.haErrosAtivos ? '🔴 Erro ativo' : '🟢 Ativo', hPub.haErrosAtivos ? `${hPub.totalErrosAtivos} ativo(s)` : '0 erros ativos (<5m)');
            if (res && res.totais) {
                const rec = Number(res.totais.recupInternas || 0) + Number(res.totais.recupExternas || 0);
                setL('res', res.ok ? '🟢 Instância única' : '🔴 Recuperando', `Retomadas: ${rec} · Dup evitadas: ${Number(res.totais.duplicacoesEvitadas || 0)}`);
            }
            if (wPub) setL('wdt', Number(wPub.inativos || 0) > 0 ? `⚠️ ${wPub.ativos}/${wPub.totalModulos}` : `🟢 ${wPub.ativos || 0}/${wPub.totalModulos || 0}`, Number(wPub.inativos || 0) > 0 ? `${wPub.inativos} inativo(s)` : 'Todos ativos');
            const dM = kS && kS.memoria;
            if (dM) setL('mem', dM.nivel === 'critico' ? '🔴 Crítico' : (dM.nivel === 'atencao' ? '⚠️ Atenção' : '🟢 Saudável'), `${dM.heapMb !== null ? `RAM: ${dM.heapMb}MB · ` : ''}Caches: ${dM.totalItensCache || 0} · Otim: ${dM.totalOtimizacoes || 0}`);
            const resAt = snap.atividade;
            if (resAt) {
                const totAtv = Number(resAt.totalTrabalhandoAtivo || 0), totIdl = Number(resAt.totalEmIdle || 0);
                setL('ativ', totAtv > 0 ? `● ${totAtv} ativo(s)` : `○ ${totIdl} em idle`, 'Cheia = trabalhando · Rosquinha = online em idle');
            }
            const rc = snap.containers;
            if (rc && rc.ok) {
                setL('ctr', `${rc.totalContainers || 0} (${rc.trabalhandoAtivo || 0}●/${rc.emIdle || 0}○/${rc.hibernados || 0}💤)`, `Prod: ${rc.totais ? rc.totais.produzidas : 0} · Fila: ${rc.filaTotal || 0} · DLQ: ${rc.dlqQtd || 0}`);
                const met = rc.infraNativa && rc.infraNativa.metricas;
                setL('infraN', '🟢 100% Nativo', met ? `Bloqueios: ${met.locksAdquiridosNativo || 0} · Difusão: ${met.broadcastsEnviados || 0}/${met.broadcastsRecebidos || 0} · Pontos: ${met.checkpointsSessaoSalvos || 0}` : 'Canais e bloqueios nativos');
            }
            const wkS = snap.workers;
            if (wkS) {
                const emThr = Boolean(wkS.emThreadWorkerReal || wkS.nucleoWorkerAtivo);
                const qtdModsOff = Array.isArray(wkS.modulosAtivos) ? wkS.modulosAtivos.length : 0;
                setL('wk', emThr ? '🟢 Thread Real' : '🟡 Sob demanda', `Segundo plano: ${qtdModsOff} ativo(s) · Fila: ${Number(wkS.tarefasEmAndamento || 0)}`);
            }
            const ab = kS && kS.contextoAbas, stg = kS && kS.storageSync, cln = kS && kS.resilienciaClone;
            setL('infra', '🟢 Nativo MV3', `Abas: ${ab ? ab.abasAbertas : 0} · Stg: ${stg ? stg.itensCache : 0} · Clones: ${cln ? cln.commitsCas : 0}`);
        }

        _solicitarAtualizacaoKernel(ativo = false) {
            if (this._bridgeCli) { this._bridgeCli.solicitarAtivo(ativo ? 'clique_refresh_popup' : 'abrir_popup'); return; }
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'KERNEL_OBTER_TELEMETRIA_PAINEL', filtroPainel: 'ocultar', _monitorInterno: !ativo }, (r) => {
                    if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                    if (!this._destruido && r && r.ok) this._aplicarTelemetriaKernelInPlace(r);
                });
            }
        }

        _conectarBridgeSePreciso() {
            if (this._bridgeCli || typeof root.JusGovKernelUiBridgeClient !== 'function') return;
            this._bridgeCli = new root.JusGovKernelUiBridgeClient({
                uiId: `ministatus_popup_${Date.now().toString(36)}`,
                nome: this._ehFlutuante ? 'Ministatus Flutuante' : 'Minipopup',
                atributos: { owner: 'popup', flutuante: this._ehFlutuante },
                topicos: ['trafego', 'memoria', 'saude'],
                intervaloMinPushMs: 700,
                aoReceberPush: (dados) => this._aplicarTelemetriaKernelInPlace(dados),
                aoSondarAtivo: () => ({ ativa: true, visivel: Boolean(this._painelKernelAberto && !(typeof document !== 'undefined' && document.hidden)) })
            });
            this._bridgeCli.abrir();
        }

        async alternarPainelKernel(forcarEstado = null) {
            const host = document.getElementById('drawerMinistatusKernelPopup');
            if (!host) return false;
            const proximo = forcarEstado === null ? !this._painelKernelAberto : Boolean(forcarEstado);
            if (proximo && !this._ehFlutuante) {
                const okDest = await this.destacarParaFlutuante('kernel');
                if (okDest) return true;
            }
            this._painelKernelAberto = proximo;
            host.style.display = proximo ? 'flex' : 'none';
            const btnK = document.getElementById('btnMinistatusKernelPopup');
            if (btnK) btnK.classList.toggle('ativo', proximo);
            if (proximo) {
                this._garantirUiKernel(host);
                const jaTinhaBridge = Boolean(this._bridgeCli);
                this._conectarBridgeSePreciso();
                if (jaTinhaBridge && this._bridgeCli) this._bridgeCli.atualizarFlags({ visivel: true, forcarPush: true });
                else if (!this._bridgeCli) this._solicitarAtualizacaoKernel(false);
            } else if (this._bridgeCli) {
                this._bridgeCli.atualizarFlags({ visivel: false });
            }
            return proximo;
        }

        _garantirUiAutomate(host) {
            if (this._refsAuto && host.contains(this._refsAuto.box)) return this._refsAuto;
            while (host.firstChild) host.removeChild(host.firstChild);
            const box = mkEl('div', 'display:flex;flex-direction:column;gap:4px;margin-top:4px;padding-top:4px;border-top:1px dashed #334155;');
            const hdr = mkEl('div', 'display:flex;align-items:center;justify-content:space-between;gap:6px;');
            const tit = mkEl('strong', 'font-size:10.5px;color:#38bdf8;', '🏗️ Camadas da Linguagem & Contexto');
            const acs = mkEl('div', 'display:flex;gap:4px;');
            const btnRef = mkEl('button', 'padding:1px 6px;font-size:10px;border:1px solid #334155;border-radius:4px;background:#1e293b;color:#cbd5e1;cursor:pointer;', '↻');
            btnRef.type = 'button'; btnRef.title = 'Atualizar contexto da aba ativa';
            btnRef.addEventListener('click', () => this._atualizarCamadasAutomateInPlace(null, true));
            const btnX = mkEl('button', 'padding:0 5px;font-size:12px;border:none;background:transparent;color:#94a3b8;cursor:pointer;', '×');
            btnX.type = 'button'; btnX.title = 'Recolher camadas';
            btnX.addEventListener('click', () => this.alternarPainelAutomate(false));
            acs.append(btnRef, btnX); hdr.append(tit, acs); box.appendChild(hdr);

            const tbl = mkEl('table', 'width:100%;border-collapse:collapse;font-size:10px;background:#0f172a;border:1px solid #334155;border-radius:5px;overflow:hidden;');
            const tbody = document.createElement('tbody'); tbl.appendChild(tbody);
            const refs = [];
            [
                '⚡ Execução & Debug', '0. Especificação & Definição', '1. Análise Léxica & Sintática',
                '2. Validação Semântica & IR', '3. Contratos de Integração', '4. Execução de Fluxo',
                '5. Observação Reativa & Pipes', '6. Integração & Interface'
            ].forEach((lbl) => {
                const tr = mkEl('tr', 'border-bottom:1px solid #1e293b;');
                const tdL = mkEl('td', 'padding:2.5px 5px;font-weight:600;color:#e2e8f0;white-space:nowrap;', lbl);
                const tdV = mkEl('td', 'padding:2.5px 5px;color:#94a3b8;', '⚪ Verificando...');
                tr.append(tdL, tdV); tbody.appendChild(tr);
                refs.push(tdV);
            });
            box.appendChild(tbl);
            host.appendChild(box);
            this._refsAuto = { host, box, tit, refs };
            return this._refsAuto;
        }

        async _atualizarCamadasAutomateInPlace(snapDireto = null, forcar = false) {
            if (!this._painelAutoAberto || !this._refsAuto) return;
            let snap = snapDireto;
            if (!snap) {
                const aba = await this._obterAbaRealAtiva();
                if (aba && aba.id) {
                    const resp = await new Promise((res) => _enviarRuntime({ acao: 'AUTOMATE_MONITOR_OBTER_SNAPSHOT_ABA', tabId: aba.id, forcarConsulta: Boolean(forcar), _monitorInterno: true }, (r) => res(r || null)));
                    snap = (resp && resp.snapshot) || null;
                }
            }
            const cam = (snap && snap.camadas && typeof snap.camadas === 'object') ? snap.camadas : null;
            const qtdDisp = (snap && Array.isArray(snap.contextosDisponiveis)) ? snap.contextosDisponiveis.length : 0;
            const ctxId = (snap && snap.contextoId) || '';
            const temCtx = Boolean(ctxId || qtdDisp > 0);
            const titCtx = (snap && snap.resumoCamadasTitulo) || (ctxId || (qtdDisp > 0 ? `${qtdDisp} contexto(s)` : 'Sem contexto'));
            setTxt(this._refsAuto.tit, `🏗️ Camadas da Linguagem (${titCtx})`);
            let vals = null;
            if (cam) {
                vals = [
                    cam.execucaoDebug || '⚪ Sem contexto ativo', cam.c0Spec || '⚪ Sem contexto ativo',
                    cam.c1LexSint || '⚪ Sem contexto ativo na aba', cam.c2SemIr || '⚪ Sem contexto ativo na aba',
                    cam.c3Contratos || '⚪ Sem contexto ativo', cam.c4Execucao || '⚪ Sem contexto ativo na aba',
                    cam.c5ReativoPipes || '⚪ Sem contexto ativo na aba', cam.c6Interface || '✅ Sincronizada'
                ];
            } else {
                const errsP = (snap && Array.isArray(snap.errosParser)) ? snap.errosParser.length : 0;
                const avisP = (snap && Array.isArray(snap.avisosParser)) ? snap.avisosParser.length : 0;
                const vP = !temCtx ? '⚪ Sem contexto ativo na aba' : (errsP > 0 ? `❌ ${errsP} erro(s), ${avisP} aviso(s)` : (avisP > 0 ? `⚠️ ${avisP} aviso(s)` : '✅ Passou (0 erros)'));
                vals = [
                    !temCtx ? '⚪ Sem contexto ativo' : (snap.executando ? '🟢 Executando' : (snap.pausado ? '🟡 Pausado' : (qtdDisp > 1 ? `🟢 Pronto (${qtdDisp} compatíveis)` : '🟢 Pronto'))),
                    temCtx ? '✅ Válida' : '⚪ Sem contexto ativo', vP, vP,
                    temCtx ? '✅ Alinhados' : '⚪ Sem contexto ativo',
                    temCtx ? (snap.ultimoErro ? `❌ ${String(snap.ultimoErro).slice(0, 45)}` : '✅ Pronto (0 falhas)') : '⚪ Sem contexto ativo na aba',
                    temCtx ? '✅ Ativo' : '⚪ Sem contexto ativo na aba', temCtx ? '✅ Sincronizada' : '✅ Passivo (sem contexto na aba)'
                ];
            }
            vals.forEach((v, i) => { setTxt(this._refsAuto.refs[i], v); if (this._refsAuto.refs[i]) this._refsAuto.refs[i].title = String(v || ''); });
        }

        async alternarPainelAutomate(forcarEstado = null) {
            const host = document.getElementById('drawerMinistatusAutomatePopup');
            if (!host) return false;
            const proximo = forcarEstado === null ? !this._painelAutoAberto : Boolean(forcarEstado);
            if (proximo && !this._ehFlutuante) {
                const okDest = await this.destacarParaFlutuante('automate');
                if (okDest) return true;
            }
            this._painelAutoAberto = proximo;
            host.style.display = proximo ? 'flex' : 'none';
            const btnA = document.getElementById('btnMinistatusAutomatePopup');
            if (btnA) btnA.classList.toggle('ativo', proximo);
            if (proximo) {
                const grpA = document.getElementById('containerAutomatePje');
                if (grpA) grpA.classList.remove('colapsado');
                this._garantirUiAutomate(host);
                await this._atualizarCamadasAutomateInPlace();
            }
            return proximo;
        }

        inicializar() {
            const btnK = document.getElementById('btnMinistatusKernelPopup');
            if (btnK) btnK.addEventListener('click', (ev) => { ev.stopPropagation(); this.alternarPainelKernel(); });
            /* ADR-263: Destaque sem bordas acionado diretamente pelos ícones */
            const btnA = document.getElementById('btnMinistatusAutomatePopup');
            if (btnA) btnA.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.alternarPainelAutomate(); });
            this._solicitarAtualizacaoKernel(false);
            if (typeof window !== 'undefined' && !this._onPageHideRef) {
                this._onPageHideRef = () => this.destruir();
                window.addEventListener('pagehide', this._onPageHideRef, { once: true });
            }
            return true;
        }

        destruir() {
            this._destruido = true;
            if (this._onPageHideRef && typeof window !== 'undefined') { try { window.removeEventListener('pagehide', this._onPageHideRef); } catch (_) { } this._onPageHideRef = null; }
            if (this._bridgeCli) { try { this._bridgeCli.fechar(); } catch (_) { } this._bridgeCli = null; }
            return true;
        }
    }

    return JusGovPopupMinistatus;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ENG-14 / ADR-121) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'popup_ministatus';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _seq = 0;
        const _hash = (s) => { let h = 0x811c9dc5; const t = String(s || '').slice(0, 240); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _sinal = (ehAbort, msg, ctx) => {
            try {
                const texto = String((msg && msg.message) || msg || (ehAbort ? 'abort_popup_ministatus' : 'erro_popup_ministatus')).slice(0, 500);
                const eventHash = _hash(`${MOD_ID}|${ehAbort ? 'ABORT' : 'ERR'}|${texto}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seq}_${eventHash}`;
                return { ok: true, moduloId: MOD_ID, eventoUid, eventHash, ehAbort: Boolean(ehAbort), ctx: ctx || null };
            } catch (_) { return null; }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/cfg/popup-ministatus.js', reportarErro: (e, c) => _sinal(false, e, c), reportarAbort: (m, c) => _sinal(true, m, c) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));