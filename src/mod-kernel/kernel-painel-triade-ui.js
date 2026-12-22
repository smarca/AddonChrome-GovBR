/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo do Sistema (mod-kernel)
- Origem: src/mod-kernel/kernel-painel-triade-ui.js
- Hash: 99f823ebcbfdd373bb177641bcf6d27c
- Sign: a76d150da34e48bf5fe491e7b711b55849106ca4af15ce5ab9313cf8fb51c6fa
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-kernel/kernel-painel-triade-ui.js
 * - Classe Exportada: JusGovKernelPainelTriadeUi (self.JusGovKernelPainelTriadeUi)
 * - Métodos Públicos: renderizarPainel(area, opcoes), destruir()
 * - Responsabilidade: Interface reutilizável unificada de "Módulos do Sistema, Memória & Tríade de Resiliência"
 *   operando em modo 100% PASSIVO (Push sob demanda via JusGovKernelUiBridgeClient - sem polling contínuo!).
 *   Pull ativo ocorre apenas na 1ª abertura ou por clique explícito do usuário nas bolinhas/botões.
 * - Referências: ADR-247..ADR-253, ENG-00 (<= 500 L), ROOT-00, ROOT-16, ROOT-22.
 */

(function (root, factory) {
    if (typeof define === 'function' && define.amd) { define([], () => factory(root)); }
    else if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { root.JusGovKernelPainelTriadeUi = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const NULL_PAINEL = Object.freeze({
        renderizarPainel: () => ({ el: null, destruir: () => true }),
        destruir: () => true
    });

    const _mkEl = (tag, css, txt) => {
        const e = document.createElement(tag);
        if (css) e.style.cssText = css;
        if (txt !== undefined && txt !== null) e.textContent = String(txt);
        return e;
    };

    const _mkBtn = (rotulo, bg, fg, onClick, titulo = '') => {
        const b = _mkEl('button', `padding:4px 9px;border:1px solid rgba(148,163,184,0.28);border-radius:5px;background:${bg};color:${fg};font-size:11px;font-weight:600;cursor:pointer;line-height:1.2;`, rotulo);
        b.type = 'button';
        if (titulo) b.title = titulo;
        if (typeof onClick === 'function') b.addEventListener('click', onClick);
        return b;
    };

    const _setTxt = (el, txt) => { const s = String(txt ?? ''); if (el && el.textContent !== s) el.textContent = s; };
    const _aplicarBolinha = (dot, cor, ativo, opts = {}) => {
        if (!dot) return;
        const semCor = Boolean(opts.semCor || cor === '#64748b' || !cor);
        const c = semCor ? '#64748b' : cor;
        const descC = semCor ? 'Cinza escuro (desativado / inativo)' : (c === '#ef4444' ? 'Vermelho (erro / falha ativa)' : (c === '#f59e0b' ? 'Amarelo (aviso / alerta)' : 'Verde (saudável / ativo)'));
        const novoTit = `${descC}${opts.motivo ? '\n' + opts.motivo : ''}\nClique para consulta ativa imediata`;
        const sigVis = `${c}|${ativo ? 1 : 0}|${semCor ? 1 : 0}`;
        if (dot.dataset && dot.dataset.sigDot !== sigVis) {
            dot.dataset.sigDot = sigVis;
            dot.style.cssText = 'width:10px;height:10px;border-radius:50%;display:inline-block;vertical-align:middle;margin-right:6px;flex-shrink:0;cursor:pointer;transition:opacity 140ms ease,filter 140ms ease,box-shadow 140ms ease;';
            if (semCor) { dot.style.background = 'transparent'; dot.style.border = '1.5px solid #64748b'; dot.style.opacity = '0.55'; }
            else if (ativo) { dot.style.background = c; dot.style.border = '1px solid rgba(15,23,42,0.55)'; dot.style.boxShadow = `0 0 6px ${c}`; dot.style.opacity = '1'; }
            else { dot.style.background = 'transparent'; dot.style.border = `2px solid ${c}`; dot.style.boxShadow = `0 0 4px ${c}, inset 0 0 2px ${c}`; dot.style.opacity = '0.95'; }
        }
        if (dot.title !== novoTit) dot.title = novoTit;
    };

    const _enviarSwAtivo = (ownerOrigem, acao, extras = null) => new Promise((resolve) => {
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') { resolve(null); return; }
        const com = root && root.JusGovComunicador;
        const fn = (com && typeof com.enviarRuntimeSegura === 'function') ? com.enviarRuntimeSegura : (_o, m, cb) => chrome.runtime.sendMessage(m, cb);
        try {
            fn(ownerOrigem || 'kernel', Object.assign({ acao, _monitorInterno: false }, extras || {}), (r) => {
                if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                resolve(r || null);
            });
        } catch (_) { resolve(null); }
    });

    class JusGovKernelPainelTriadeUi {
        static get NULL_OBJECT() { return NULL_PAINEL; }

        constructor(opcoes = {}) {
            this._owner = String(opcoes.owner || 'kernel');
            this._clientesBridge = [];
            this._subPaineis = [];
            this._filtros = { origem: '', destino: '', prioridade: '', tipo: '', painel: 'ocultar' };
        }

        destruir() {
            this._clientesBridge.forEach((cli) => { try { if (cli && typeof cli.fechar === 'function') cli.fechar(); } catch (_) { } });
            this._clientesBridge.length = 0;
            this._subPaineis.forEach((sp) => { try { if (sp && typeof sp.destruir === 'function') sp.destruir(); } catch (_) { } });
            this._subPaineis.length = 0;
            return true;
        }

        renderizarPainel(area, opcoes = {}) {
            if (!area) return { el: null, destruir: () => true };
            const opts = opcoes || {};
            const ownerHost = String(opts.owner || this._owner || 'kernel');
            const comUi = (root && root.JusGovComunicador) || null;
            const filtros = opts.filtrosPersistentes || this._filtros;
            if (!filtros.painel) filtros.painel = 'ocultar';
            const filtroMod = String(opts.filtroModulo || '');
            const badgeCab = opts.badgeCabecalhoEl || null;
            let recebendoPush = opts.emPlayInicial !== false;
            let desmontado = false;
            const refsMod = new Map(), kpis = {};

            const wrap = _mkEl('div', 'padding:12px 14px;display:flex;flex-direction:column;gap:10px;color:#e2e8f0;');

            const hdr = _mkEl('div', 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;');
            hdr.appendChild(_mkEl('h2', 'margin:0;font-size:14.5px;color:#f8fafc;', opts.titulo || '🛡️ Módulos do Sistema, Memória & Tríade de Resiliência'));
            const acoes = _mkEl('div', 'display:flex;gap:6px;flex-wrap:wrap;');

            const btnPush = _mkBtn(recebendoPush ? '📡 Push Passivo · Ativo' : '⏸ Push Pausado', recebendoPush ? '#065f46' : '#334155', '#f8fafc', () => {
                recebendoPush = !recebendoPush;
                if (typeof opts.aoAlternarPlay === 'function') opts.aoAlternarPlay(recebendoPush);
                btnPush.textContent = recebendoPush ? '📡 Push Passivo · Ativo' : '⏸ Push Pausado';
                btnPush.style.background = recebendoPush ? '#065f46' : '#334155';
                if (bridgeCli) bridgeCli.atualizarFlags({ visivel: recebendoPush, forcarPush: recebendoPush });
            }, 'Alterna recebimento passivo de atualizações (zero polling contínuo)');
            acoes.appendChild(btnPush);

            acoes.appendChild(_mkBtn('↻ Atualizar Agora', '#1e3a8a', '#dbeafe', async () => {
                if (desmontado) return;
                boxResp.textContent = 'Consultando estado ativo dos módulos...';
                const snap = bridgeCli ? await bridgeCli.solicitarAtivo('botao_atualizar_agora', { filtroPainel: filtros.painel }) : await _enviarSwAtivo(ownerHost, 'KERNEL_OBTER_TELEMETRIA_PAINEL', { filtroPainel: filtros.painel, _monitorInterno: true });
                if (!desmontado && snap) aplicarSnapshot(snap, 'consulta_ativa');
            }, 'Consulta ativa pontual sob demanda'));

            acoes.appendChild(_mkBtn('🔍 Verificar Disponibilidade', '#0369a1', '#f8fafc', async () => {
                if (desmontado) return;
                boxResp.textContent = 'Executando verificação redundante de disponibilidade...';
                const rV = await _enviarSwAtivo(ownerHost, 'AUTOMATE_TRIADE_VERIFICAR_REDUNDANCIA');
                if (desmontado) return;
                const snap = bridgeCli ? await bridgeCli.solicitarAtivo('pos_verificacao', { filtroPainel: filtros.painel }) : null;
                if (desmontado || !wrap.isConnected) return;
                if (snap) aplicarSnapshot(snap, 'verificacao_redundante');
                const totV = rV && rV.verificacao ? Number(rV.verificacao.totalVerificados || 0) : 0;
                boxResp.textContent = (rV && rV.ok) ? `Verificação concluída: ${totV} módulo(s) íntegros em instância única.` : `Verificação executada (${totV} módulo(s) checados).`;
            }));

            acoes.appendChild(_mkBtn('🧹 Otimizar Memória', '#312e81', '#e0e7ff', async () => {
                if (desmontado) return;
                boxResp.textContent = 'Otimizando caches e buffers de memória...';
                const rM = await _enviarSwAtivo(ownerHost, 'KERNEL_MEMORIA_OTIMIZAR', { agressivo: false });
                if (desmontado) return;
                if (comUi && typeof comUi.podarCachesMemoria === 'function') comUi.podarCachesMemoria({ agressivo: false });
                const snap = bridgeCli ? await bridgeCli.solicitarAtivo('pos_otimizacao', { filtroPainel: filtros.painel }) : null;
                if (desmontado || !wrap.isConnected) return;
                if (snap) aplicarSnapshot(snap, 'otimizacao_memoria');
                boxResp.textContent = `Memória otimizada às ${new Date().toLocaleTimeString('pt-BR')}: ${Number((rM && rM.itensRemovidos) || 0)} item(ns) podado(s).`;
            }, 'Executa poda segura de caches expirados no núcleo e nesta interface'));

            acoes.appendChild(_mkBtn('📥 Exportar Diagnóstico', '#1e293b', '#e2e8f0', async () => {
                if (desmontado) return;
                boxResp.textContent = 'Gerando pacote diagnóstico anonimizado...';
                const rD = await _enviarSwAtivo(ownerHost, 'KERNEL_EXPORTAR_DIAGNOSTICO', { anonimizar: true });
                if (desmontado) return;
                const diagCls = root && root.JusGovKernelDiagnostico;
                const dSing = root && root.JusGovInstanciaKernelDiagnostico;
                const dInst = dSing || (typeof diagCls === 'function' ? new diagCls({ registrarSingleton: false }) : null);
                const okBx = Boolean(dInst && typeof dInst.baixarJsonNoNavegador === 'function' && dInst.baixarJsonNoNavegador((rD && rD.pacote) || null));
                if (!dSing && dInst && typeof dInst.destruir === 'function') { if (okBx) setTimeout(() => { try { dInst.destruir(); } catch (_) { } }, 2000); else dInst.destruir(); }
                if (!desmontado && wrap.isConnected) boxResp.textContent = okBx ? `Diagnóstico anonimizado exportado às ${new Date().toLocaleTimeString('pt-BR')}.` : 'Pacote diagnóstico gerado.';
            }, 'Agrega e baixa pacote diagnóstico anonimizado sob demanda (0 RAM em repouso)'));

            if (filtroMod && typeof opts.aoMostrarTodos === 'function') {
                acoes.appendChild(_mkBtn('🔄 Mostrar Todos', '#334155', '#f8fafc', () => opts.aoMostrarTodos()));
            }
            hdr.appendChild(acoes);
            wrap.appendChild(hdr);

            const kpiBar = _mkEl('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;');
            const addKpi = (id, lbl, val, cor) => {
                const k = _mkEl('div', 'background:#0f172a;border:1px solid #334155;border-radius:6px;padding:7px 9px;');
                k.appendChild(_mkEl('div', 'font-size:10.5px;color:#94a3b8;', lbl));
                const v = _mkEl('div', `font-size:12px;font-weight:700;color:${cor};margin-top:2px;`, val);
                k.appendChild(v); kpiBar.appendChild(k); kpis[id] = v;
            };
            addKpi('triade', 'Tríade P1/P1/P2', 'Ativa · 0 pulso(s)', '#34d399');
            addKpi('transporte', 'Transporte', 'Direto: 0 · Mensagens: 0', '#60a5fa');
            addKpi('latencia', 'Latência Média', '0 ms', '#cbd5e1');
            addKpi('economia', 'Economia CPU', 'Push Passivo (0 polling)', '#a78bfa');
            addKpi('memoria', 'Memória (Kernel)', 'Saudável · 0 itens', '#38bdf8');
            addKpi('resiliencia', 'Resiliência & Instância', 'Instância única · 0 retomada(s)', '#34d399');
            wrap.appendChild(kpiBar);

            const boxResp = _mkEl('div', 'font-size:11px;color:#93c5fd;min-height:16px;padding:4px 8px;background:#0f172a;border:1px solid #334155;border-radius:6px;', 'Conectando ponte UI passiva sob demanda...');
            wrap.appendChild(boxResp);

            const modsDef = [
                { id: 'health', nome: '❤️ Health Central (P1)', arq: 'Vigilância Ativa + Passiva (expira erros >5m / 1m boot)' },
                { id: 'watchdog', nome: '🐕 Watchdog Paralelo (P1)', arq: 'Vigilância Ativa + Passiva + Cooldown 5s' },
                { id: 'comunicacao', nome: '📡 Comunicação (P2)', arq: 'Canal Direto + Mensagens Internas + Registro de Falhas' },
                { id: 'observer', nome: '👁️ Barramento & Ponte de Interface', arq: 'Atualização Passiva sob demanda (sem espera ativa)' },
                { id: 'monitor', nome: '📊 Monitor & Interfaces', arq: 'Coordenação de Sessões, Telemetria & Interfaces Registradas' },
                { id: 'memoria', nome: '🧠 Memória (Núcleo)', arq: 'Monitoramento de Consumo + Limpeza Segura de Caches' },
                { id: 'infra', nome: '⚙️ Serviços do Núcleo', arq: 'Armazenamento + Abas + Agendador + Permissões + Isolamento' }
            ];
            const listaMods = filtroMod ? modsDef.filter((m) => m.id === filtroMod) : modsDef;
            const tblM = _mkEl('table', 'width:100%;border-collapse:collapse;font-size:12px;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;');
            const trHm = _mkEl('tr', 'background:#1e293b;text-align:left;border-bottom:1px solid #334155;');
            ['Módulo', 'Arquitetura', 'Status Online', 'Detalhes / Telemetria'].forEach((c) => trHm.appendChild(_mkEl('th', 'padding:7px 10px;color:#94a3b8;font-weight:600;', c)));
            const theadM = document.createElement('thead'); theadM.appendChild(trHm); tblM.appendChild(theadM);
            const tbodyM = document.createElement('tbody');

            const consultarModuloAtivo = async (modId) => {
                if (desmontado) return;
                if (modId === 'health') await _enviarSwAtivo(ownerHost, 'AUTOMATE_HEALTH_SONDAR_AGORA');
                else if (modId === 'watchdog') await _enviarSwAtivo(ownerHost, 'AUTOMATE_WATCHDOG_PARALELO_VERIFICAR_AGORA');
                else if (modId === 'comunicacao' && comUi && typeof comUi.enviarPulsoOciosoTudoCerto === 'function') comUi.enviarPulsoOciosoTudoCerto(null);
                if (desmontado) return;
                const snap = bridgeCli ? await bridgeCli.solicitarAtivo(`clique_bolinha_${modId}`, { filtroPainel: filtros.painel }) : await _enviarSwAtivo(ownerHost, 'KERNEL_OBTER_TELEMETRIA_PAINEL', { filtroPainel: filtros.painel, _monitorInterno: true });
                if (!desmontado && snap) aplicarSnapshot(snap, `consulta_ativa:${modId}`);
            };

            listaMods.forEach((m) => {
                const tr = _mkEl('tr', 'border-bottom:1px solid #1e293b;');
                tr.appendChild(_mkEl('td', 'padding:7px 10px;font-weight:600;color:#f8fafc;', m.nome));
                tr.appendChild(_mkEl('td', 'padding:7px 10px;color:#cbd5e1;', m.arq));
                const tdSt = _mkEl('td', 'padding:7px 10px;color:#cbd5e1;display:flex;align-items:center;');
                const dot = document.createElement('span');
                const txtSt = _mkEl('span', '', 'Aguardando push...');
                const tdDet = _mkEl('td', 'padding:7px 10px;color:#cbd5e1;', 'Aguardando hidratação inicial...');
                const reg = { id: m.id, dot, txtSt, tdDet, cor: '#10b981', ativo: false, semCor: false, motivo: 'Online' };
                _aplicarBolinha(dot, '#10b981', false, { motivo: 'Clique para consulta ativa imediata' });
                const onRef = (ev) => { if (ev) { ev.preventDefault(); ev.stopPropagation(); } consultarModuloAtivo(m.id); };
                dot.addEventListener('click', onRef); dot.addEventListener('contextmenu', onRef);
                refsMod.set(m.id, reg); tdSt.append(dot, txtSt); tr.append(tdSt, tdDet); tbodyM.appendChild(tr);
            });
            tblM.appendChild(tbodyM);
            wrap.appendChild(tblM);

            const subTrf = (root && root.JusGovKernelPainelTrafegoUi && typeof root.JusGovKernelPainelTrafegoUi.montar === 'function')
                ? root.JusGovKernelPainelTrafegoUi.montar(wrap, {
                    filtros,
                    alertasExtras: opts.alertasExtras || [],
                    enviarSw: (ac, ex) => {
                        if (ac === 'AUTOMATE_COMUNICACAO_OBTER_TRAFEGO' && bridgeCli && ex && ex.filtroPainel) {
                            bridgeCli.atualizarFlags({ atributos: { filtroPainel: ex.filtroPainel }, forcarPush: true, filtroPainel: ex.filtroPainel });
                        }
                        return _enviarSwAtivo(ownerHost, ac, Object.assign({ _monitorInterno: true }, ex || {}));
                    },
                    aoLimparDlq: () => consultarModuloAtivo('comunicacao')
                })
                : { atualizarDados: () => {}, renderTrafego: () => {}, syncDlq: () => {}, destruir: () => true };
            this._subPaineis.push(subTrf);

            const aplicarSnapshot = (snap, origemTag = 'push_passivo') => {
                if (!snap || !wrap.isConnected) return;
                const hr = new Date(snap.ts || Date.now()).toLocaleTimeString('pt-BR');
                const cmL = (comUi && typeof comUi.obterMetricas === 'function') ? comUi.obterMetricas() : null;
                const trL = (comUi && typeof comUi.obterStatusTriade === 'function') ? comUi.obterStatusTriade() : null;
                const metSw = snap.comunicador || null;
                const triSw = snap.triade || null;
                const res = snap.resiliencia || null;
                const kS = snap.kernel || null;

                _setTxt(kpis.triade, `Ativa · ${Number((trL && trL.totalPulsosOciosos) || 0) + Number((triSw && triSw.totalPulsosOciosos) || 0)} pulso(s)`);
                _setTxt(kpis.transporte, `Direto: ${Number((cmL && cmL.totalMemoria) || 0) + Number((metSw && metSw.totalMemoria) || 0)} · Mensagens: ${Number((cmL && cmL.totalIpc) || 0) + Number((metSw && metSw.totalIpc) || 0)}`);
                const latMs = (cmL && cmL.latenciaMediaMs > 0) ? cmL.latenciaMediaMs : Number((metSw && metSw.latenciaMediaMs) || 0);
                _setTxt(kpis.latencia, `${latMs} ms`);
                const uib = kS && kS.uiBridge;
                _setTxt(kpis.economia, `Push Passivo · ${uib ? (uib.totalUisAbertas + ' UI(s) · ' + uib.totalPushes + ' push') : '0 polling'}`);
                const dM = (kS && kS.memoria) || (root && root.JusGovInstanciaKernelMemoria && root.JusGovInstanciaKernelMemoria.coletarDiagnostico()) || null;
                if (dM) {
                    const hTxt = dM.heapMb !== null ? `${dM.heapMb} MB (${dM.heapUsoPct}%)` : `${dM.totalItensCache || 0} itens cache`;
                    _setTxt(kpis.memoria, `${dM.nivel === 'critico' ? 'Crítico' : (dM.nivel === 'atencao' ? 'Atenção' : 'Saudável')} · ${hTxt}`);
                    const corM = dM.nivel === 'critico' ? '#f87171' : (dM.nivel === 'atencao' ? '#fbbf24' : '#34d399');
                    if (kpis.memoria.style.color !== corM) kpis.memoria.style.color = corM;
                }
                if (res && res.totais) {
                    const rt = res.totais, rec = Number(rt.recupInternas || 0) + Number(rt.recupExternas || 0), fal = Number(rt.falhasFechamento || 0);
                    const mFal = Object.values(res.modulos || {}).filter((m) => m && !m.somenteSonda && m.vivo === false).length;
                    if (res.ok && fal === 0) { _setTxt(kpis.resiliencia, `Instância única · ${rec} retomada(s) (${rt.recupInternas || 0} int/${rt.recupExternas || 0} ext)`); kpis.resiliencia.style.color = '#34d399'; }
                    else if (fal > 0 || mFal > 0) { _setTxt(kpis.resiliencia, `Erro · ${fal + mFal} falha(s) · ${rec} retomada(s)`); kpis.resiliencia.style.color = '#f87171'; }
                    else { _setTxt(kpis.resiliencia, `Aviso · ${rec} retomada(s)`); kpis.resiliencia.style.color = '#fbbf24'; }
                }

                const setRow = (id, cor, ativo, semCor, stTxt, detTxt, resKey) => {
                    const r = refsMod.get(id);
                    if (!r) return;
                    const rM = res && res.modulos && resKey ? res.modulos[resKey] : null;
                    const sufInst = rM ? ` · ${rM.vivo ? '1 instância' : 'em recuperação'}` : '';
                    r.cor = cor; r.ativo = ativo; r.semCor = semCor; r.motivo = stTxt;
                    _setTxt(r.txtSt, stTxt);
                    _setTxt(r.tdDet, detTxt + sufInst);
                    _aplicarBolinha(r.dot, cor, ativo, { semCor, motivo: stTxt });
                };

                const hp = snap.health;
                const eAt = hp ? Number(hp.totalErrosAtivos || 0) : 0, eHi = hp ? Number(hp.totalErrosHistoricos || 0) : 0;
                setRow('health', eAt > 0 ? '#ef4444' : (hp ? '#10b981' : '#64748b'), eAt > 0, !hp, hp ? `${eAt > 0 ? 'Com erros' : 'Passivo · Sem erros'} (${hp.ultimoErroFmt || hr})` : 'Inativo', hp ? `Erros ativos: ${eAt} | Histórico (<5m): ${eHi} · ${hr}` : `Sem resposta · ${hr}`, 'health_central');

                const wp = snap.watchdog;
                const atv = wp ? Number(wp.ativos || 0) : 0, tot = wp ? Number(wp.totalModulos || 0) : 0, ina = wp ? Number(wp.inativos || 0) : 0;
                setRow('watchdog', !wp ? '#64748b' : (ina > 0 ? '#f59e0b' : '#10b981'), Boolean(wp && atv > 0), !wp, wp ? `${atv}/${tot} ativos (${wp.atualizadoEmFmt || hr})` : 'Sob demanda', wp ? `Inativos: ${ina} · ${hr}` : `Sem resposta · ${hr}`, 'watchdog_paralelo');

                const dlqT = Number((cmL && cmL.dlqCount) || 0) + Number((metSw && metSw.dlqCount) || 0);
                const falAg = Number((cmL && cmL.falhasAtivasAgora) || 0) + Number((metSw && metSw.falhasAtivasAgora) || 0);
                const emFal = Boolean((cmL && cmL.emFalhaAtiva) || (metSw && metSw.emFalhaAtiva) || falAg > 0);
                const uTs = Math.max(Number((cmL && cmL.ultimoErroTs) || 0), Number((metSw && metSw.ultimoErroTs) || 0));
                const memC = Number((cmL && cmL.totalMemoria) || 0) + Number((metSw && metSw.totalMemoria) || 0);
                const ipcC = Number((cmL && cmL.totalIpc) || 0) + Number((metSw && metSw.totalIpc) || 0);
                setRow('comunicacao', emFal ? '#ef4444' : '#10b981', emFal || (Array.isArray(snap.trafego) && snap.trafego.length > 0), false, emFal ? `Falha ativa (${falAg} rec. · ${dlqT} hist.)` : (dlqT > 0 ? `Ativo · Estabilizado (${dlqT} <5m · ${uTs ? new Date(uTs).toLocaleTimeString('pt-BR') : ''})` : 'Ativo'), `Direto: ${memC} | Mensagens: ${ipcC} | Latência: ${latMs}ms | Histórico (<5m): ${dlqT} · ${hr}`, 'comunicador');

                const qtdUis = uib ? Number(uib.totalUisAbertas || 0) : 0;
                const qtdObs = (snap.saudeMonitor && snap.saudeMonitor.observer) ? Math.max(0, Number(snap.saudeMonitor.observer.totalPortas || 0) - qtdUis) : 0;
                const stObsTxt = qtdUis > 0 ? `Push ativo (${qtdUis} UI(s)${qtdObs > 0 ? ` · ${qtdObs} Obs` : ''})` : (qtdObs > 0 ? `Em memória (${qtdObs} porta(s))` : 'Passivo (em memória)');
                setRow('observer', '#10b981', (qtdUis + qtdObs) > 0, false, stObsTxt, `Associação on-demand · zero polling · ${hr}`, 'observer_barramento');

                const ex = Number(snap.executandoQtd || 0);
                const nomesUis = (uib && Array.isArray(uib.uis)) ? uib.uis.filter((u) => u && u.aberta).map((u) => u.nome).slice(0, 3) : [];
                const atvS = snap.atividade;
                const sufAtv = atvS ? ` · ${Number(atvS.totalTrabalhandoAtivo || 0)} ativo(s)/${Number(atvS.totalEmIdle || 0)} idle` : '';
                const detMon = `${qtdUis} interface(s) conectada(s)${nomesUis.length ? ' [' + nomesUis.join(', ') + ']' : ''} · ${ex} execução(ões)${sufAtv} · ${hr}`;
                setRow('monitor', '#10b981', ex > 0 || Number((atvS && atvS.totalTrabalhandoAtivo) || 0) > 0, false, ex > 0 ? `Online (${ex} exec.)` : 'Online (passivo)', detMon, 'monitor_global');

                const nivM = dM ? dM.nivel : 'inativo';
                setRow('memoria', nivM === 'critico' ? '#ef4444' : (nivM === 'atencao' ? '#f59e0b' : (dM ? '#10b981' : '#64748b')), Boolean(dM && nivM !== 'saudavel'), !dM, dM ? (nivM === 'critico' ? 'Pressão crítica' : (nivM === 'atencao' ? 'Atenção · Poda recomendada' : 'Saudável (passivo)')) : 'Inativo', dM ? `${dM.heapMb !== null ? `Heap: ${dM.heapMb}MB (${dM.heapUsoPct}%) | ` : ''}Caches: ${dM.totalItensCache} | Otimizações: ${dM.totalOtimizacoes} (${dM.totalItensPodados} podados) · ${hr}` : `Sob demanda · ${hr}`, 'kernel_memoria');

                const ab = kS && kS.contextoAbas, stg = kS && kS.storageSync, prm = kS && kS.permissoes, cln = kS && kS.resilienciaClone, sch = kS && kS.scheduler, ebs = kS && kS.eventBus, rtm = kS && kS.runtimeManager;
                const okI = Boolean(ab || stg || prm || cln || sch || ebs || rtm);
                const detInf = `${ab ? `Abas: ${ab.abasAbertas}${ab.sistemasDetectados ? ' (' + ab.sistemas.join(',') + ')' : ''}` : 'Abas: -'} | ${stg ? `Stg: ${stg.itensCache} (${stg.hitsCache} hits)` : 'Stg: -'} | ${rtm ? `Runtimes: ${rtm.singletonsAtivos}S+${rtm.paralelosAtivos}P` : 'Runtimes: -'} | ${sch ? `Sched: ${sch.totalTarefas} (${sch.totalExecucoes})` : 'Sched: -'} | ${ebs ? `Bus: ${ebs.totalEmitidos}` : 'Bus: 0'} · ${hr}`;
                setRow('infra', okI ? '#10b981' : '#64748b', Boolean(ab && ab.abasAbertas > 0), !okI, okI ? 'Ativo · Nativo' : 'Inativo', detInf, null);

                if (badgeCab) {
                    const okB = !(res && res.ok === false);
                    const mB = dM ? (dM.heapMb !== null ? ` · RAM ${dM.heapMb}MB` : ` · Cache ${dM.totalItensCache || 0}`) : '';
                    _setTxt(badgeCab, emFal ? `● Falha Com.${mB}` : (okB ? `● Núcleo OK${mB}` : `● Atenção${mB}`));
                    badgeCab.style.color = emFal ? '#ef4444' : (okB ? '#10b981' : '#f59e0b');
                }
                subTrf.atualizarDados(snap.trafego || [], metSw);
                subTrf.syncDlq();
                subTrf.renderTrafego();
                const rotOrigUi = origemTag === 'push_passivo' ? 'atualização passiva' : (origemTag.startsWith('evento:') ? 'evento ao vivo' : 'consulta direta');
                _setTxt(boxResp, `Atualizado via ${rotOrigUi} às ${hr} (modo passivo · sem atualização ociosa).`);
            };

            area.appendChild(wrap);
            let bridgeCli = null;
            const BridgeClientCls = root && root.JusGovKernelUiBridgeClient;
            if (typeof BridgeClientCls === 'function') {
                bridgeCli = new BridgeClientCls({
                    uiId: String(opts.uiId || `${ownerHost}_painel_kernel_${Date.now().toString(36)}`),
                    nome: String(opts.nomeUi || `Painel Kernel (${ownerHost})`),
                    atributos: { owner: ownerHost, filtroPainel: filtros.painel || 'ocultar', modo: 'completo' },
                    topicos: ['*'],
                    intervaloMinPushMs: 350,
                    sonda: { intervaloMs: 30000, timeoutMs: 3500, atributosEsperados: ['owner', 'modo'] },
                    aoReceberPush: (dados, pkt) => { if (dados) aplicarSnapshot(dados, (pkt && pkt.origemPush) || 'push_passivo'); },
                    aoSondarAtivo: () => ({ ativa: Boolean(wrap.isConnected), visivel: Boolean(wrap.isConnected && recebendoPush && !(typeof document !== 'undefined' && document.hidden) && (typeof wrap.offsetParent === 'undefined' || wrap.offsetParent !== null)), atributos: { filtroPainel: filtros.painel || 'ocultar' } })
                });
                this._clientesBridge.push(bridgeCli);
                if (!bridgeCli.abrir()) {
                    _enviarSwAtivo(ownerHost, 'KERNEL_OBTER_TELEMETRIA_PAINEL', { filtroPainel: filtros.painel, _monitorInterno: true }).then((s) => { if (!desmontado && s) aplicarSnapshot(s, 'hidratacao_fallback'); }).catch(() => { });
                }
            } else {
                _enviarSwAtivo(ownerHost, 'KERNEL_OBTER_TELEMETRIA_PAINEL', { filtroPainel: filtros.painel, _monitorInterno: true }).then((s) => { if (!desmontado && s) aplicarSnapshot(s, 'hidratacao_unica'); }).catch(() => { });
            }
            return { el: wrap, destruir: () => { desmontado = true; if (bridgeCli) { bridgeCli.fechar(); const ib = this._clientesBridge.indexOf(bridgeCli); if (ib >= 0) this._clientesBridge.splice(ib, 1); } if (subTrf && typeof subTrf.destruir === 'function') { subTrf.destruir(); const isb = this._subPaineis.indexOf(subTrf); if (isb >= 0) this._subPaineis.splice(isb, 1); } return true; } };
        }

    }

    return JusGovKernelPainelTriadeUi;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'kernel_painel_triade_ui';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-kernel/kernel-painel-triade-ui.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
