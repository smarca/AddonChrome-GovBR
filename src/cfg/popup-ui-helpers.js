/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/popup-ui-helpers.js
- Hash: 8eba3018327118c912222f34ba7a04b4
- Sign: ebf33fc9af539c7ae48d2151cb204e4875d4ccd59152eadb28c206ff65ba91a6
- ============================================================================ */

/*
 * MÓDULO: Popup - Helpers de UI (Indicadores SVG, Grupos Colapsáveis e Seletor de Perfis)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/popup-ui-helpers.js
 * - Exportado: window.JusGovPopupUiHelpers (aplicarIndicadorDiscreto, inicializarGruposColapsaveisPopup,
        marcarGrupoUsadoNaSessao, atualizarIconeBotaoBarraAutomatePopup, renderizarSeletorPerfisPopup)
 * - Regras / Seções: ENG-00, ARQ-10 (Seção 6.259)
 */

(function (raiz) {
    'use strict';
const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('popup');

    /* Rotina auxiliar: aplicar Indicador Discreto */
    function aplicarIndicadorDiscreto(el, operacional, textoTitle, modoAlerta = false) {
        if (!el) return;
        el.classList.remove('operacional', 'inoperacional', 'alerta');
        el.classList.add(operacional ? 'operacional' : (modoAlerta ? 'alerta' : 'inoperacional'));
        if (textoTitle) el.title = textoTitle;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 16 16');
        svg.setAttribute('width', '9');
        svg.setAttribute('height', '9');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.1');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        if (operacional) {
            p.setAttribute('d', 'M3.5 8.5 6.5 11.5 12.5 4.5');
        } else if (modoAlerta) {
            p.setAttribute('d', 'M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5');
        } else {
            p.setAttribute('d', 'M4 8h8');
        }
        svg.appendChild(p);
        el.replaceChildren(svg);
    }

    /* ADR-074: Persiste o uso real de um grupo colapsável no repositório centralizado de sessão do navegador */
    function salvarEstadoGrupoSessaoPopup(grupoId, expandido) {
        if (!grupoId) return;
        const apiSessao = (typeof window !== 'undefined' && window.JusGovSessaoTemporaria) || null;
        if (apiSessao && typeof apiSessao.definirChave === 'function') {
            apiSessao.definirChave('gruposPopup', String(grupoId), Boolean(expandido), typeof chrome !== 'undefined' ? chrome : null).catch(() => { });
        }
    }

    function marcarGrupoUsadoNaSessao(grupoOuId, expandido = true) {
        const grupo = (typeof grupoOuId === 'string') ? document.getElementById(grupoOuId) : grupoOuId;
        if (!grupo) return;
        const cabecalho = grupo.querySelector('.grupo-cabecalho');
        const exp = Boolean(expandido);
        grupo.classList.toggle('colapsado', !exp);
        if (cabecalho) cabecalho.setAttribute('aria-expanded', exp ? 'true' : 'false');
        grupo.dataset.fixado = exp ? '1' : '0';
        grupo.dataset.usadoSessao = exp ? '1' : '0';
        if (exp) delete grupo.dataset.usuarioFechou;
        else grupo.dataset.usuarioFechou = '1';
        if (grupo.id) salvarEstadoGrupoSessaoPopup(grupo.id, exp);
    }

    /* Rotina auxiliar: inicializar Grupos Colapsaveis Popup (inteligente: hover espia; uso real fixa na sessão) */
    function inicializarGruposColapsaveisPopup() {
        const grupos = document.querySelectorAll('.grupo-colapsavel');
        const aplicarMapaSessao = (mapaGrupos) => {
            if (!mapaGrupos || typeof mapaGrupos !== 'object') return;
            grupos.forEach((grupo) => {
                if (!grupo || !grupo.id || !Object.prototype.hasOwnProperty.call(mapaGrupos, grupo.id)) return;
                /* ADR-092 / BUG-169: Se o grupo Automação deu match na página atual, mantém sempre expandido ignorando colapso prévio da sessão */
                if (grupo.dataset && grupo.dataset.forcarExpandidoMatch === '1') return;
                const cabecalho = grupo.querySelector('.grupo-cabecalho');
                const exp = Boolean(mapaGrupos[grupo.id]);
                grupo.classList.toggle('colapsado', !exp);
                if (cabecalho) cabecalho.setAttribute('aria-expanded', exp ? 'true' : 'false');
                grupo.dataset.fixado = exp ? '1' : '0';
                grupo.dataset.usadoSessao = exp ? '1' : '0';
                if (exp) delete grupo.dataset.usuarioFechou;
                else grupo.dataset.usuarioFechou = '1';
            });
        };

        const apiSessao = (typeof window !== 'undefined' && window.JusGovSessaoTemporaria) || null;
        if (apiSessao && typeof apiSessao.obterSecao === 'function') {
            apiSessao.obterSecao('gruposPopup', {}, typeof chrome !== 'undefined' ? chrome : null)
                .then((mapa) => aplicarMapaSessao(mapa))
                .catch(() => { });
        }

        grupos.forEach((grupo) => {
            const cabecalho = grupo.querySelector('.grupo-cabecalho');
            const corpo = grupo.querySelector('.grupo-corpo');
            if (!cabecalho || cabecalho.dataset.autoColapsoInit === '1') return;
            cabecalho.dataset.autoColapsoInit = '1';
            let timerHover = 0;
            let timerFechar = 0;

            const definirExpandido = (expandido, fixar = false, persistirSessao = false) => {
                grupo.classList.toggle('colapsado', !expandido);
                cabecalho.setAttribute('aria-expanded', expandido ? 'true' : 'false');
                if (fixar) {
                    grupo.dataset.fixado = expandido ? '1' : '0';
                    if (expandido) delete grupo.dataset.usuarioFechou;
                    else grupo.dataset.usuarioFechou = '1';
                }
                if (persistirSessao && grupo.id) {
                    grupo.dataset.usadoSessao = expandido ? '1' : '0';
                    salvarEstadoGrupoSessaoPopup(grupo.id, expandido);
                }
            };

            /* Hover apenas espia o grupo temporariamente - NUNCA grava como usado na sessão */
            grupo.addEventListener('mouseenter', () => {
                if (timerFechar) { clearTimeout(timerFechar); timerFechar = 0; }
                if (!grupo.classList.contains('colapsado')) return;
                if (timerHover) clearTimeout(timerHover);
                timerHover = setTimeout(() => {
                    timerHover = 0;
                    definirExpandido(true, false, false);
                }, 280);
            });

            grupo.addEventListener('mouseleave', () => {
                if (timerHover) { clearTimeout(timerHover); timerHover = 0; }
                if (grupo.dataset.fixado === '1') return;
                if (timerFechar) clearTimeout(timerFechar);
                timerFechar = setTimeout(() => {
                    timerFechar = 0;
                    if (!grupo.matches(':hover') && grupo.dataset.fixado !== '1') {
                        definirExpandido(false, false, false);
                    }
                }, 160);
            });

            /* Uso real/prático dentro do grupo (clicar botão, mudar switch/select/input) fixa expandido durante toda a sessão! */
            if (corpo) {
                const registrarUsoPratico = (ev) => {
                    const alvo = ev && ev.target;
                    if (!alvo || typeof alvo.closest !== 'function') return;
                    if (alvo.closest('.btn-fechar-detalhe-tema')) return;
                    if (!alvo.closest('button, input, select, label, textarea, a')) return;
                    if (timerHover) { clearTimeout(timerHover); timerHover = 0; }
                    if (timerFechar) { clearTimeout(timerFechar); timerFechar = 0; }
                    definirExpandido(true, true, true);
                };
                corpo.addEventListener('click', registrarUsoPratico, true);
                corpo.addEventListener('change', registrarUsoPratico, true);
            }

            cabecalho.addEventListener('click', (ev) => {
                const alvoCab = ev && ev.target;
                /* ROOT-26: Cliques em botões/switch dentro de .grupo-acoes-expandido operam o controle e fixam expandido sem colapsar */
                if (alvoCab && typeof alvoCab.closest === 'function' && (alvoCab.closest('.grupo-acoes-expandido') || alvoCab.closest('#iconeStatusAutomate'))) {
                    if (alvoCab.closest('#iconeStatusAutomate')) { ev.stopPropagation(); return; }
                    ev.stopPropagation();
                    if (timerHover) { clearTimeout(timerHover); timerHover = 0; }
                    if (timerFechar) { clearTimeout(timerFechar); timerFechar = 0; }
                    definirExpandido(true, true, true);
                    return;
                }
                ev.stopPropagation();
                if (timerHover) { clearTimeout(timerHover); timerHover = 0; }
                if (timerFechar) { clearTimeout(timerFechar); timerFechar = 0; }
                const vaiExpandir = grupo.classList.contains('colapsado');
                definirExpandido(vaiExpandir, true, true);
            });

            cabecalho.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    const vaiExpandir = grupo.classList.contains('colapsado');
                    definirExpandido(vaiExpandir, true, true);
                }
            });
        });
    }

    /* Rotina auxiliar: atualizar Icone Botao Barra Automate Popup */
    function atualizarIconeBotaoBarraAutomatePopup(btnRestaurarBarraAutomatePopup, barraVisivel = true) {
        if (!btnRestaurarBarraAutomatePopup) return;
        const visivel = Boolean(barraVisivel);
        btnRestaurarBarraAutomatePopup.classList.toggle('ativo', visivel);
        btnRestaurarBarraAutomatePopup.title = visivel
            ? 'Barra visível nesta aba (clique para ocultar)'
            : 'Barra oculta nesta aba (clique para exibir)';
        btnRestaurarBarraAutomatePopup.setAttribute('aria-pressed', visivel ? 'true' : 'false');
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '13');
        svg.setAttribute('height', '13');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.1');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        if (visivel) {
            const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            p.setAttribute('d', 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z');
            const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            c.setAttribute('cx', '12');
            c.setAttribute('cy', '12');
            c.setAttribute('r', '3');
            svg.appendChild(p);
            svg.appendChild(c);
        } else {
            const p1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            p1.setAttribute('d', 'M17.94 17.94A10.9 10.9 0 0 1 12 18c-6.5 0-10-6-10-6a18.5 18.5 0 0 1 5.06-5.94');
            const p2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            p2.setAttribute('d', 'M9.9 4.24A10.9 10.9 0 0 1 12 4c6.5 0 10 6 10 6a18.5 18.5 0 0 1-2.16 3.19');
            const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            l.setAttribute('x1', '2');
            l.setAttribute('y1', '2');
            l.setAttribute('x2', '22');
            l.setAttribute('y2', '22');
            svg.appendChild(p1);
            svg.appendChild(p2);
            svg.appendChild(l);
        }
        btnRestaurarBarraAutomatePopup.replaceChildren(svg);
    }

    /* Rotina auxiliar: renderizar Seletor Perfis Popup */
    function renderizarSeletorPerfisPopup(selectPerfilPopup, listaPerfis, perfilAtivoId) {
        if (!selectPerfilPopup || !Array.isArray(listaPerfis) || listaPerfis.length === 0) return;
        const atual = String(perfilAtivoId || 'padrao');
        selectPerfilPopup.textContent = '';
        listaPerfis.forEach((perfil) => {
            if (!perfil || !perfil.id) return;
            const opt = document.createElement('option');
            opt.value = perfil.id;
            opt.textContent = perfil.nome || perfil.id;
            selectPerfilPopup.appendChild(opt);
        });
        selectPerfilPopup.value = atual;
        if (selectPerfilPopup.value !== atual && selectPerfilPopup.options.length > 0) {
            selectPerfilPopup.selectedIndex = 0;
        }
    }

        /* ADR-261: Cache local de produtividade para eliminar IPC ocioso a cada 1s (ZERO spam no Comunicador/Kernel) */
        let _cacheProdPop = null;
        function _ehFlutuanteAtual() {
            try {
                const ms = typeof window !== 'undefined' ? window.__JUSGOV_POPUP_MINISTATUS__ : null;
                return Boolean((ms && typeof ms.estaFlutuante === 'function' && ms.estaFlutuante()) || (typeof location !== 'undefined' && String(location.search || '').includes('flutuante=1')));
            } catch (_) { return false; }
        }
        function atualizarContadoresProdutividadePopup(rodapeProdutividadeOnline, instanciaProdutividadePopup, opcoes = {}) {
        if (!rodapeProdutividadeOnline || typeof chrome === 'undefined') return;
        const somenteLocal = Boolean(opcoes && opcoes.somenteLocal === true);
        const renderizar = (st, cfgObs = null, nuvemMeta = null, agoraSrv = null) => {
            if (!st) return;
            if (instanciaProdutividadePopup && typeof instanciaProdutividadePopup.renderizarResumoProdutividadeDom === 'function') {
                instanciaProdutividadePopup.renderizarResumoProdutividadeDom(rodapeProdutividadeOnline, st, cfgObs || {}, Number(agoraSrv || Date.now()), { nuvemMeta });
                return;
            }
            const corridoMin = Math.max(0, Math.floor(Number(st.corridoMinutos) || 0)) + Math.max(0, Math.floor(Number(nuvemMeta && nuvemMeta.outrosCorridoMin) || 0));
            const hh = String(Math.floor(corridoMin / 60)).padStart(2, '0');
            const mm = String(corridoMin % 60).padStart(2, '0');
            const txtNovo = corridoMin > 0 ? `👉 Corrido ${hh}h:${mm}m` : '';
            if (rodapeProdutividadeOnline.textContent !== txtNovo) rodapeProdutividadeOnline.textContent = txtNovo;
        };
        if (somenteLocal) {
            if (_cacheProdPop && _cacheProdPop.estado) {
                const delta = Math.max(0, Date.now() - _cacheProdPop.recebidoEm);
                renderizar(_cacheProdPop.estado, _cacheProdPop.config, _cacheProdPop.nuvemMeta, _cacheProdPop.agoraSrv + delta);
            }
            return;
        }
        if (chrome.runtime && chrome.runtime.sendMessage) {
            _comEnviarRuntime({ acao: 'OBTER_STATUS_TRABALHO' }, (resp) => {
                if (!chrome.runtime.lastError && resp && resp.ok && resp.estado) {
                    _cacheProdPop = { estado: resp.estado, config: resp.config || null, nuvemMeta: resp.nuvemMeta || null, agoraSrv: Number(resp.agoraServidor || Date.now()), recebidoEm: Date.now() };
                    renderizar(resp.estado, resp.config || null, resp.nuvemMeta || null, resp.agoraServidor || null);
                    return;
                }
                if (chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get(['jusgovTrabalhoEstado', 'jusgovProdNuvemMeta'], (dados) => {
                        if (!chrome.runtime.lastError && dados && dados.jusgovTrabalhoEstado) {
                            _cacheProdPop = { estado: dados.jusgovTrabalhoEstado, config: null, nuvemMeta: dados.jusgovProdNuvemMeta || null, agoraSrv: Date.now(), recebidoEm: Date.now() };
                            renderizar(dados.jusgovTrabalhoEstado, null, dados.jusgovProdNuvemMeta || null);
                        }
                    });
                }
            });
        } else if (chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(['jusgovTrabalhoEstado', 'jusgovProdNuvemMeta'], (dados) => {
                if (!chrome.runtime.lastError && dados && dados.jusgovTrabalhoEstado) {
                    _cacheProdPop = { estado: dados.jusgovTrabalhoEstado, config: null, nuvemMeta: dados.jusgovProdNuvemMeta || null, agoraSrv: Date.now(), recebidoEm: Date.now() };
                    renderizar(dados.jusgovTrabalhoEstado, null, dados.jusgovProdNuvemMeta || null);
                }
            });
        }
    }

    /* Rotina auxiliar: enviar Comando Automate Para Aba Ativa (compatível com Ministatus flutuante sem fechar janela) */
    function enviarComandoAutomateParaAbaAtiva(atualizarIconeFn, acaoAutomate, fecharPopup = false, aoResponder = null) {
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;
        const ehFlut = _ehFlutuanteAtual();
        const fecharSeNativo = () => { if (fecharPopup && !ehFlut) window.close(); };
        const executarComTab = (tabId) => {
            if (!tabId) return;
            _comEnviarAba(tabId, { acao: acaoAutomate }, (resp) => {
                if (chrome.runtime && chrome.runtime.lastError && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({
                        acao: 'AUTOMATE_GARANTIR_INJECAO_ABA',
                        tabId,
                        ativo: true,
                        restaurarBarra: acaoAutomate !== 'AUTOMATE_PARAR',
                        expandirBarra: acaoAutomate === 'AUTOMATE_ALTERNAR_BARRA' || acaoAutomate === 'AUTOMATE_ABRIR_CFG'
                    }, () => {
                        _comEnviarAba(tabId, { acao: acaoAutomate }, (respRetry) => { if (chrome.runtime) void chrome.runtime.lastError;
                            if (typeof aoResponder === 'function') aoResponder(respRetry);
                            fecharSeNativo();
                        });
                    });
                    return;
                }
                if (typeof aoResponder === 'function') aoResponder(resp);
                fecharSeNativo();
            });
        };
        if (ehFlut) {
            const ms = typeof window !== 'undefined' ? window.__JUSGOV_POPUP_MINISTATUS__ : null;
            const tAlvo = (ms && typeof ms.obterTabIdAlvo === 'function' && ms.obterTabIdAlvo()) || 0;
            if (tAlvo > 0) { executarComTab(tAlvo); return; }
            chrome.tabs.query({ active: true, windowType: 'normal' }, (ts) => { if (chrome.runtime) void chrome.runtime.lastError; executarComTab(ts && ts[0] && ts[0].id); });
            return;
        }
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => executarComTab(tabs && tabs[0] && tabs[0].id));
    }

    raiz.JusGovPopupUiHelpers = Object.freeze({
        atualizarContadoresProdutividadePopup,
        enviarComandoAutomateParaAbaAtiva,
        aplicarIndicadorDiscreto,
        inicializarGruposColapsaveisPopup,
        atualizarIconeBotaoBarraAutomatePopup,
        renderizarSeletorPerfisPopup
    });
})(typeof self !== 'undefined' ? self : this);

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "popup_ui_helpers";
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
            origem: "src/cfg/popup-ui-helpers.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
