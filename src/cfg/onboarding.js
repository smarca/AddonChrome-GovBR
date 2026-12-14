/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/onboarding.js
- Hash: 08f9105eee5d16b31fb637eb49a77305
- Sign: 336521c7d905ada9fd03f70799a0d7a52a742c9adbdc4d0fa6dab99756a70b0d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/onboarding.js
 *
 * FINALIDADE: Tela dedicada de seleção inicial de perfil na 1ª instalação (FEAT-80)
 */

/* Inicialização do módulo onboarding.js */
(function () {
    'use strict';
const _comEnviarRuntime = (msg, cb) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarRuntime === 'function') return com.enviarRuntime('ui_onboarding', msg, cb);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_onboarding', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    return (typeof cb === 'function') ? chrome.runtime.sendMessage(env, cb) : chrome.runtime.sendMessage(env);
};
const _comEnviarAba = (tabId, msg, a3, a4) => {
    const com = (typeof globalThis !== 'undefined' && globalThis.JusGovComunicacaoUi) || null;
    if (com && typeof com.enviarAba === 'function') return com.enviarAba('ui_onboarding', tabId, msg, a3, a4);
    const env = (msg && typeof msg === 'object') ? Object.assign({}, msg, { owner: msg.owner || 'ui_onboarding', dataMensagemIso: msg.dataMensagemIso || new Date().toISOString(), viaComunicacao: true }) : msg;
    if (a4 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3, a4);
    if (a3 !== undefined) return chrome.tabs.sendMessage(tabId, env, a3);
    return chrome.tabs.sendMessage(tabId, env);
};

    const DESCRICOES_PERFIS = {
        trabalho: {
            cor: '#10b981',
            bg: 'rgba(16, 185, 129, 0.16)',
            path: 'M3 5.2h10v7.6H3zM5.8 3.2h4.4v2H5.8z',
            desc: 'Ativa Estilos e Temas Personalizados, cabeçalhos id/pg, validação matemática, marcadores de cópia e todo o pacote Produtividade & Pomodoro.'
        },
        casa: {
            cor: '#38bdf8',
            bg: 'rgba(56, 189, 248, 0.16)',
            path: 'M2.5 8 8 3l5.5 5v5.2H9.6V9.6H6.4v3.6H2.5z',
            desc: 'Modo focado na lista de sites jurídicos para não interferir no uso pessoal, com Pomodoro discreto e lembretes de pausa/água.'
        },
        estudo: {
            cor: '#a78bfa',
            bg: 'rgba(167, 139, 250, 0.16)',
            path: 'M2.5 4.2 8 2l5.5 2.2L8 6.4zM4 7v4.2c0 1.4 1.8 2.4 4 2.4s4-1 4-2.4V7l-4 1.6z',
            desc: 'Cópia limpa em texto puro para resumos/fichamentos, atalho F1 com IA Gemini e ciclos Pomodoro de 50 min.'
        },
        leitura: {
            cor: '#f59e0b',
            bg: 'rgba(245, 158, 11, 0.16)',
            path: 'M2.5 3.5h4.8c.5 0 .7.3.7.8v8.4c-.6-.4-1.3-.6-2-.6H2.5zM13.5 3.5H8.7c-.5 0-.7.3-.7.8v8.4c.6-.4 1.3-.6 2-.6h3.5z',
            desc: 'Leitura fluida sem distrações visuais na página, selo discreto apenas no ícone e auxílio F1 sob demanda.'
        },
        reuniao: {
            cor: '#f43f5e',
            bg: 'rgba(244, 63, 94, 0.16)',
            path: 'M2.5 3.5h11v7.2h-11zM6 12.8h4M8 10.7v2.1',
            desc: 'Modo silencioso para compartilhamento de tela, audiências e reuniões: zero popups, sem sons e sem interferência em abas.'
        }
    };

    const criarIconePerfilSvg = (meta) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '18');
        svg.setAttribute('height', '18');
        svg.setAttribute('viewBox', '0 0 16 16');
        svg.setAttribute('fill', 'none');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', meta.path);
        p.setAttribute('stroke', meta.cor);
        p.setAttribute('stroke-width', '1.4');
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(p);
        return svg;
    };

    const concluirOnboarding = async (perfil, cardEl, gradeEl, statusEl) => {
        const cards = gradeEl.querySelectorAll('.card-perfil');
        cards.forEach((c) => { c.disabled = true; });
        cardEl.classList.add('selecionado');
        statusEl.textContent = `Aplicando perfil "${perfil.nome}"...`;

        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                await chrome.storage.local.set({ jusgovOnboardingConcluido: true });
            }
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                await new Promise((resolve) => {
                    _comEnviarRuntime({ acao: 'ALTERNAR_PERFIL', perfilId: perfil.id, exibirMiniTip: false }, () => resolve());
                });
            }
        } catch (_) { }

        statusEl.textContent = `Perfil "${perfil.nome}" configurado! Abrindo seu navegador...`;
        setTimeout(() => {
            try {
                if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.getCurrent === 'function') {
                    chrome.tabs.getCurrent((tab) => {
                        if (tab && tab.id) {
                            chrome.tabs.remove(tab.id).catch(() => { window.close(); });
                        } else {
                            window.close();
                        }
                    });
                    return;
                }
            } catch (_) { }
            window.close();
        }, 550);
    };

    const inicializar = async () => {
        const gradeEl = document.getElementById('gradePerfisOnboarding');
        const statusEl = document.getElementById('statusOnboarding');
        if (!gradeEl || !statusEl) return;

        let perfis = [
            { id: 'trabalho', nome: 'Trabalho', predefinido: true },
            { id: 'casa', nome: 'Casa', predefinido: true },
            { id: 'estudo', nome: 'Estudo', predefinido: true },
            { id: 'leitura', nome: 'Leitura / Pesquisa', predefinido: true },
            { id: 'reuniao', nome: 'Apresentação / Reunião', predefinido: true }
        ];

        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                const resp = await new Promise((resolve) => {
                    _comEnviarRuntime({ acao: 'OBTER_PERFIS' }, (r) => resolve(r || null));
                });
                if (resp && resp.ok && Array.isArray(resp.listaPerfis)) {
                    const filtrados = resp.listaPerfis.filter(p => p && p.predefinido === true && p.id !== 'padrao');
                    if (filtrados.length > 0) {
                        perfis = filtrados;
                    }
                }
            }
        } catch (_) { }

        gradeEl.replaceChildren();
        perfis.forEach((perfil) => {
            const meta = DESCRICOES_PERFIS[perfil.id] || DESCRICOES_PERFIS.trabalho;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'card-perfil';
            btn.setAttribute('data-perfil-id', perfil.id);

            const topo = document.createElement('div');
            topo.className = 'card-topo';

            const iconeBox = document.createElement('span');
            iconeBox.className = 'card-icone';
            iconeBox.style.background = meta.bg;
            iconeBox.appendChild(criarIconePerfilSvg(meta));

            const titulo = document.createElement('span');
            titulo.textContent = perfil.nome;

            topo.appendChild(iconeBox);
            topo.appendChild(titulo);

            const desc = document.createElement('p');
            desc.className = 'card-desc';
            desc.textContent = meta.desc;

            btn.appendChild(topo);
            btn.appendChild(desc);
            btn.addEventListener('click', () => concluirOnboarding(perfil, btn, gradeEl, statusEl));
            gradeEl.appendChild(btn);
        });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inicializar);
    } else {
        inicializar();
    }
})();
/* Encerramento do módulo onboarding.js */

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "onboarding";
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
            origem: "src/cfg/onboarding.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
