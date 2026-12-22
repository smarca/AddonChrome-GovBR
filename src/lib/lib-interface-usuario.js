/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-interface-usuario.js
- Hash: 705214b1f943a97748c390532261a7d7
- Sign: 452a85daed789999969b9f795a29410fd3b3f90d80e56afb7a76aa0acc35c95d
- ============================================================================ */

/*
 * ARQUIVO: src/lib/lib-interface-usuario.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-interface-usuario.js
 * - Exportação: root.JusGovInterfaceUsuario
 * - Responsabilidade: Módulo único de interface com o usuário (notificações, alertas,
 *   prompts e coleta de dados) em raias assíncronas paralelas na raiz HTML, com
 *   validação de segurança via JusGovComunicador e retorno direto via ACK + fallback.
 */

(function (root) {
    'use strict';
    if (!root || (root.JusGovInterfaceUsuario && root.JusGovInterfaceUsuario._v1)) return;

    const TIPOS_INTERFACE = Object.freeze({
        info: { icone: 'ℹ', bg: '#0f172a', fg: '#e2e8f0', borda: '#3b82f6', duracaoMs: 4500, prio: 2, visual: true },
        sucesso: { icone: '✓', bg: '#064e3b', fg: '#a7f3d0', borda: '#10b981', duracaoMs: 4500, prio: 2, visual: true },
        aviso: { icone: '⚠', bg: '#78350f', fg: '#fde68a', borda: '#f59e0b', duracaoMs: 6500, prio: 1, visual: true },
        erro: { icone: '⚠', bg: '#7f1d1d', fg: '#fecaca', borda: '#ef4444', duracaoMs: 8500, prio: 0, visual: true },
        critico: { icone: '⛔', bg: '#450a0a', fg: '#fecaca', borda: '#dc2626', duracaoMs: 0, prio: 0, visual: true },
        status: { icone: '●', bg: '#1e293b', fg: '#cbd5e1', borda: '#64748b', duracaoMs: 3500, prio: 3, visual: true },
        progresso: { icone: '⏳', bg: '#1e1b4b', fg: '#c7d2fe', borda: '#6366f1', duracaoMs: 0, prio: 2, visual: true },
        banner: { icone: '📢', bg: '#172554', fg: '#bfdbfe', borda: '#2563eb', duracaoMs: 0, prio: 1, visual: true },
        dica: { icone: '💡', bg: '#1e293b', fg: '#fef08a', borda: '#eab308', duracaoMs: 5500, prio: 3, visual: true },
        confirmacao: { prompt: true }, alerta_modal: { prompt: true },
        prompt_texto: { prompt: true }, escolha_opcoes: { prompt: true }, formulario_rapido: { prompt: true },
        log_console: { visual: false }, badge: { visual: false }, telemetria: { visual: false }
    });

    let _seqUi = 0;
    const _historico = [];
    const _cardsAtivos = new Map();
    const _clientesCache = new Map();
    const _conc = root.JusGovConcorrenciaAssincrona || null;
    const _executor = (_conc && typeof _conc.ExecutorRaiasParalelas === 'function')
        ? new _conc.ExecutorRaiasParalelas({ budgetMs: 6 })
        : null;
    const _guardaUi = (_conc && typeof _conc.GuardaAntiLoopReentrancia === 'function')
        ? new _conc.GuardaAntiLoopReentrancia({ maxHops: 6, maxPorJanela: 24, janelaMs: 1000, cooldownMs: 1500 })
        : null;
    const _canalRetorno = (_conc && typeof _conc.CanalRetornoDiretoComAck === 'function')
        ? new _conc.CanalRetornoDiretoComAck()
        : null;

    const _hashLeve = (txt) => {
        let h = 2166136261;
        const s = String(txt || '');
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
        return h.toString(36);
    };

    const _formatarMicroDataHora = (ts) => {
        const com = root.JusGovComunicador;
        if (com && typeof com.formatarMicroDataHora === 'function') return com.formatarMicroDataHora(ts);
        const d = new Date(Number(ts) || Date.now());
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    };

    const _autorizar = (owner, acao) => {
        const com = root.JusGovComunicador;
        if (com && typeof com.validarAcessoModulo === 'function') return com.validarAcessoModulo(owner, acao);
        return { ok: false, bloqueadoSeguranca: true, erro: 'comunicador_ausente' };
    };

    const _obterCanalTransporte = () => {
        const com = root.JusGovComunicador;
        return (com && typeof com.obterCanal === 'function') ? com.obterCanal('interface_usuario') : null;
    };

    const _sanitizarTextoUi = (txt) => {
        return String(txt || '')
            .replace(/(?:src|docs|specs|util)\/[A-Za-z0-9_.\-\/]+/g, '[interno]')
            .replace(/\b(?:lib-[A-Za-z0-9_\-]+|mod-[A-Za-z0-9_\-]+|automate-[A-Za-z0-9_\-]+|xpath-[A-Za-z0-9_\-]+|copia-[A-Za-z0-9_\-]+|navegador-[A-Za-z0-9_\-]+|produt-[A-Za-z0-9_\-]+|input-[A-Za-z0-9_\-]+|colar-[A-Za-z0-9_\-]+|debug-[A-Za-z0-9_\-]+|options-[A-Za-z0-9_\-]+|popup-[A-Za-z0-9_\-]+|background|sidepanel|offscreen|onboarding|cfg-defaults|manifest)\.(?:js|json|html|css|md)\b/gi, '[módulo]')
            .replace(/\b(?:AUTOMATE|INTERFACE_USUARIO|COMUNICACAO_IDE|JUSGOV)_[A-Z0-9_]{3,}\b/g, '[evento]')
            .trim();
    };

    /* UI-09: Garante container na raiz HTML promovido para a Top Layer (Popover manual) acima de dialogos */
    const _garantirRoot = (id, css, usarTopLayer = false) => {
        if (typeof document === 'undefined' || !document.documentElement) return null;
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement('div');
            el.id = id;
            el.setAttribute('data-jusgov-ignore', 'true');
            if (usarTopLayer && typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype) {
                el.setAttribute('popover', 'manual');
            }
            el.style.cssText = css;
            document.documentElement.appendChild(el);
        }
        if (usarTopLayer && typeof el.showPopover === 'function') {
            try { if (!el.matches || !el.matches(':popover-open')) el.showPopover(); } catch (_) { }
        }
        return el;
    };
    const _renderizarNotificacao = (env) => {
        const cont = _garantirRoot(
            'jusgov-ui-notificacoes-root',
            'position:fixed !important;inset:auto 18px 14px auto !important;margin:0 !important;padding:0 !important;border:none !important;background:transparent !important;overflow:visible !important;z-index:2147483647 !important;display:flex;flex-direction:column;gap:6px;max-width:min(560px,calc(100vw - 36px));pointer-events:none;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;',
            true
        );
        if (!cont) return;

        const tipo = String(env.tipo || 'info').toLowerCase();
        const cfg = TIPOS_INTERFACE[tipo] || TIPOS_INTERFACE.info;
        const msgLimpa = _sanitizarTextoUi(env.mensagem);
        if (!msgLimpa) return;

        const chaveCoal = String(env.chaveProgresso || `${env.owner}|${tipo}|${msgLimpa}`);
        const existente = _cardsAtivos.get(chaveCoal);
        if (existente && existente.card && existente.card.parentNode) {
            existente.contagem++;
            existente.spanMicro.textContent = env.dataMicro;
            existente.spanTxt.textContent = `${cfg.icone} ${msgLimpa}` + (existente.contagem > 1 ? ` (×${existente.contagem})` : '');
            if (existente.spanPct && typeof env.percentual === 'number') {
                existente.spanPct.textContent = `${Math.max(0, Math.min(100, Math.round(env.percentual)))}%`;
            }
            if (existente.reagendar) existente.reagendar();
            return;
        }

        while (_cardsAtivos.size >= 5) {
            let alvo = null;
            for (const reg of _cardsAtivos.values()) {
                if (!reg.persistente && reg.prio >= 1) { alvo = reg; break; }
            }
            if (!alvo) {
                let maiorPrio = -1;
                for (const reg of _cardsAtivos.values()) {
                    if (reg.prio > maiorPrio) { maiorPrio = reg.prio; alvo = reg; }
                }
            }
            if (alvo && typeof alvo.fechar === 'function') alvo.fechar();
            else break;
        }

        const card = document.createElement('div');
        card.style.cssText = `pointer-events:auto;background:${cfg.bg};color:${cfg.fg};border:1px solid ${cfg.borda};border-radius:8px;padding:7px 10px;box-shadow:0 8px 24px rgba(2,6,23,0.55);font-size:11.5px;display:flex;align-items:center;gap:8px;line-height:1.35;`;

        const spanMicro = document.createElement('span');
        spanMicro.textContent = env.dataMicro;
        spanMicro.style.cssText = 'font-family:Consolas,monospace;font-size:10px;opacity:0.78;white-space:nowrap;flex-shrink:0;';

        const spanMod = document.createElement('span');
        spanMod.textContent = env.moduloNome || env.owner;
        spanMod.style.cssText = 'font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);white-space:nowrap;flex-shrink:0;';

        const spanTxt = document.createElement('span');
        spanTxt.textContent = `${cfg.icone} ${msgLimpa}`;
        spanTxt.style.cssText = 'flex:1;min-width:0;word-break:break-word;';

        let spanPct = null;
        if (tipo === 'progresso' && typeof env.percentual === 'number') {
            spanPct = document.createElement('span');
            spanPct.textContent = `${Math.max(0, Math.min(100, Math.round(env.percentual)))}%`;
            spanPct.style.cssText = 'font-family:Consolas,monospace;font-size:10.5px;font-weight:700;flex-shrink:0;';
        }

        const btnFechar = document.createElement('button');
        btnFechar.type = 'button'; btnFechar.textContent = '×'; btnFechar.title = 'Fechar';
        btnFechar.style.cssText = 'background:none;border:none;color:inherit;cursor:pointer;font-weight:700;font-size:14px;line-height:1;padding:0 2px;flex-shrink:0;';

        let timer = null;
        const fechar = () => {
            if (timer) { clearTimeout(timer); timer = null; }
            _cardsAtivos.delete(chaveCoal);
            if (card && card.parentNode) card.remove();
        };
        const dur = (typeof env.duracaoMs === 'number') ? env.duracaoMs : cfg.duracaoMs;
        const reagendar = () => {
            if (timer) { clearTimeout(timer); timer = null; }
            if (dur > 0) timer = setTimeout(fechar, dur);
        };

        btnFechar.addEventListener('click', (ev) => { ev.stopPropagation(); fechar(); });
        card.addEventListener('click', fechar);
        card.appendChild(spanMicro); card.appendChild(spanMod); card.appendChild(spanTxt);
        if (spanPct) card.appendChild(spanPct);
        card.appendChild(btnFechar);
        cont.appendChild(card);

        _cardsAtivos.set(chaveCoal, { card, spanMicro, spanTxt, spanPct, contagem: 1, reagendar, fechar, prio: cfg.prio, persistente: dur === 0 });
        reagendar();
    };

    const _enviarRespostaPrompt = async (ticket, res) => {
        if (!ticket || typeof ticket.responderComAckOuFallback !== 'function') return;
        await ticket.responderComAckOuFallback(res, (pacoteFallback) => {
            const corrId = String(pacoteFallback.correlationId || '');
            if (_canalRetorno && corrId && _canalRetorno.confirmarViaFallback(corrId, pacoteFallback.payload)) {
                return Promise.resolve({ ok: true, via: 'fallback_local_confirmado' });
            }
            const canal = _obterCanalTransporte();
            if (canal && typeof canal.enviarRuntime === 'function') {
                return canal.enviarRuntime({
                    acao: 'INTERFACE_USUARIO_RETORNO_FALLBACK',
                    correlationId: corrId, ownerDestino: pacoteFallback.ownerDestino, payload: pacoteFallback.payload
                });
            }
            return Promise.resolve({ ok: false, erro: 'sem_transporte_fallback' });
        });
    };

    const _renderizarPrompt = (pacote) => {
        const env = pacote.env, ticket = pacote.ticket;
        const cont = _garantirRoot(
            'jusgov-ui-prompts-root',
            'position:fixed;top:18px;right:18px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;max-width:min(420px,calc(100vw - 36px));pointer-events:none;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;'
        );
        if (!cont) return _enviarRespostaPrompt(ticket, { confirmado: false, cancelado: true, erro: 'sem_dom' });

        return new Promise((resolveRaia) => {
            const card = document.createElement('div');
            card.tabIndex = -1;
            card.style.cssText = 'pointer-events:auto;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;border-radius:10px;padding:12px 14px;box-shadow:0 12px 32px rgba(2,6,23,0.72);font-size:12px;display:flex;flex-direction:column;gap:10px;';

            const cab = document.createElement('div');
            cab.style.cssText = 'display:flex;align-items:center;gap:6px;';
            const sMicro = document.createElement('span');
            sMicro.textContent = env.dataMicro;
            sMicro.style.cssText = 'font-family:Consolas,monospace;font-size:10px;opacity:0.75;';
            const sMod = document.createElement('span');
            sMod.textContent = env.moduloNome || env.owner;
            sMod.style.cssText = 'font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:#1e3a8a;color:#bfdbfe;border:1px solid #3b82f6;';
            cab.appendChild(sMicro); cab.appendChild(sMod);
            card.appendChild(cab);

            const msgEl = document.createElement('div');
            msgEl.textContent = _sanitizarTextoUi(env.mensagem || 'Solicitação de interação');
            msgEl.style.cssText = 'line-height:1.4;color:#e2e8f0;word-break:break-word;';
            card.appendChild(msgEl);

            const tipo = String(env.tipo || 'confirmacao').toLowerCase();
            let inputPrincipal = null, selectPrincipal = null;
            const mapaCampos = {};

            if (tipo === 'prompt_texto') {
                inputPrincipal = document.createElement('input');
                inputPrincipal.type = env.tipoInput === 'numero' ? 'number' : 'text';
                inputPrincipal.value = env.valorInicial !== undefined ? String(env.valorInicial) : '';
                inputPrincipal.placeholder = _sanitizarTextoUi(env.placeholder || 'Digite aqui...');
                inputPrincipal.style.cssText = 'width:100%;box-sizing:border-box;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;font-size:12px;';
                card.appendChild(inputPrincipal);
            } else if (tipo === 'escolha_opcoes' && Array.isArray(env.opcoes)) {
                selectPrincipal = document.createElement('select');
                selectPrincipal.style.cssText = 'width:100%;box-sizing:border-box;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:6px 8px;font-size:12px;';
                env.opcoes.forEach((op) => {
                    const o = document.createElement('option');
                    const val = (op && typeof op === 'object') ? op.valor : op;
                    const rot = (op && typeof op === 'object') ? (op.rotulo || op.valor) : op;
                    o.value = String(val); o.textContent = _sanitizarTextoUi(String(rot));
                    selectPrincipal.appendChild(o);
                });
                card.appendChild(selectPrincipal);
            } else if (tipo === 'formulario_rapido' && Array.isArray(env.campos)) {
                env.campos.forEach((cp) => {
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
                    const lbl = document.createElement('label');
                    lbl.textContent = _sanitizarTextoUi(cp.rotulo || cp.chave);
                    lbl.style.cssText = 'font-size:11px;color:#cbd5e1;';
                    row.appendChild(lbl);
                    const inp = document.createElement('input');
                    inp.type = cp.tipo === 'numero' ? 'number' : (cp.tipo === 'booleano' ? 'checkbox' : 'text');
                    if (inp.type === 'checkbox') inp.checked = Boolean(cp.padrao);
                    else inp.value = cp.padrao !== undefined ? String(cp.padrao) : '';
                    if (inp.type !== 'checkbox') inp.style.cssText = 'width:100%;box-sizing:border-box;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:5px 8px;font-size:12px;';
                    row.appendChild(inp); card.appendChild(row);
                    mapaCampos[String(cp.chave)] = inp;
                });
            }

            const rod = document.createElement('div');
            rod.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;';
            let encerrado = false;

            const concluir = async (confirmado) => {
                if (encerrado) return;
                encerrado = true;
                card.removeEventListener('keydown', onKey);
                if (card.parentNode) card.remove();
                const res = { confirmado: Boolean(confirmado), cancelado: !confirmado, respondidoEmTs: Date.now() };
                if (confirmado) {
                    if (inputPrincipal) res.valor = inputPrincipal.value;
                    if (selectPrincipal) res.valor = selectPrincipal.value;
                    if (tipo === 'formulario_rapido') {
                        const dados = {};
                        Object.keys(mapaCampos).forEach((k) => { const el = mapaCampos[k]; dados[k] = el.type === 'checkbox' ? Boolean(el.checked) : el.value; });
                        res.dados = dados;
                    }
                }
                await _enviarRespostaPrompt(ticket, res);
                resolveRaia();
            };

            const onKey = (ev) => {
                if (!ev) return;
                if (ev.key === 'Escape') { ev.preventDefault(); concluir(false); }
                else if (ev.key === 'Enter' && tipo !== 'formulario_rapido') { ev.preventDefault(); concluir(true); }
            };
            card.addEventListener('keydown', onKey);

            if (tipo !== 'alerta_modal') {
                const bCan = document.createElement('button');
                bCan.type = 'button'; bCan.textContent = env.textoCancelar || 'Cancelar';
                bCan.style.cssText = 'background:#334155;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 10px;cursor:pointer;font-size:11.5px;';
                bCan.addEventListener('click', () => concluir(false));
                rod.appendChild(bCan);
            }
            const bOk = document.createElement('button');
            bOk.type = 'button'; bOk.textContent = env.textoOk || (tipo === 'alerta_modal' ? 'OK' : 'Confirmar');
            bOk.style.cssText = 'background:#0284c7;color:#ffffff;border:1px solid #38bdf8;border-radius:6px;padding:5px 12px;cursor:pointer;font-size:11.5px;font-weight:600;';
            bOk.addEventListener('click', () => concluir(true));
            rod.appendChild(bOk);
            card.appendChild(rod);
            cont.appendChild(card);

            const alvoFoco = inputPrincipal || selectPrincipal || bOk;
            try { alvoFoco.focus({ preventScroll: true }); } catch (_) { }
        });
    };

    if (_executor) {
        _executor.registrarRaia('notificacoes', (env) => _renderizarNotificacao(env), { concorrenciaMax: 3, maxTamanho: 200 });
        _executor.registrarRaia('prompts_usuario', (pacote) => _renderizarPrompt(pacote), { concorrenciaMax: 1, maxTamanho: 50 });
    }

    const notificar = (owner, opcoes = {}) => {
        const aut = _autorizar(owner, `ui:${String((opcoes && opcoes.tipo) || 'info')}`);
        if (!aut || !aut.ok) return { ok: false, bloqueadoSeguranca: true, erro: 'modulo_desconhecido' };
        const mod = aut.modulo;
        const tipo = String((opcoes && opcoes.tipo) || 'info').toLowerCase();
        const msgTxt = String((opcoes && (opcoes.mensagem || opcoes.texto)) || '').trim();
        if (tipo !== 'progresso' && _guardaUi && !_guardaUi.verificarDisjuntor(`ui:${mod.id}:${tipo}:${_hashLeve(msgTxt)}`).ok) {
            return { ok: false, bloqueadoLoop: true, erro: 'rajada_suprimida' };
        }
        const uid = `ui_${aut.ts.toString(36)}_${++_seqUi}`;
        const reg = Object.assign({}, opcoes, { eventoUid: uid, owner: mod.id, moduloNome: mod.nome, tipo, mensagem: msgTxt, ts: aut.ts, dataMicro: aut.dataMicro });
        _historico.push(reg);
        if (_historico.length > 100) _historico.shift();

        if ((tipo === 'erro' || tipo === 'critico') && root.JusGovInstanciaHealthCentral && typeof root.JusGovInstanciaHealthCentral.registrarErro === 'function') {
            if (!_guardaUi || _guardaUi.executarSemReentrancia('health_ui_err', () => true).executado) {
                try { root.JusGovInstanciaHealthCentral.registrarErro(mod.id, `ui_${tipo}`, msgTxt, { modulo: mod.id, moduloNome: mod.nome, dataMicro: aut.dataMicro }); } catch (_) { }
            }
        }
        const cfg = TIPOS_INTERFACE[tipo] || TIPOS_INTERFACE.info;
        if (!cfg.visual || !msgTxt) return { ok: true, eventoUid: uid, dataMicro: aut.dataMicro, moduloNome: mod.nome };

        if (typeof document !== 'undefined' && document.documentElement) {
            if (_executor) _executor.despachar('notificacoes', reg, { prioridade: cfg.prio, chaveCoalescencia: reg.chaveProgresso || `${mod.id}|${tipo}|${msgTxt}` });
            else _renderizarNotificacao(reg);
        } else if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function') {
            const canal = _obterCanalTransporte();
            if (canal) {
                try {
                    chrome.tabs.query({ active: true, currentWindow: true }, (abas) => {
                        if (abas && abas[0] && abas[0].id) canal.enviarAba(abas[0].id, { acao: 'INTERFACE_USUARIO_EXIBIR_REMOTO', payloadUi: reg });
                    });
                } catch (_) { }
            }
        }
        return { ok: true, eventoUid: uid, dataMicro: aut.dataMicro, moduloNome: mod.nome };
    };

    const solicitarDados = (owner, opcoes = {}) => {
        const aut = _autorizar(owner, `prompt:${String((opcoes && opcoes.tipo) || 'confirmacao')}`);
        if (!aut || !aut.ok) return Promise.resolve({ confirmado: false, cancelado: true, bloqueadoSeguranca: true });
        const mod = aut.modulo;
        const tipo = String((opcoes && opcoes.tipo) || 'confirmacao').toLowerCase();
        const uid = `prm_${aut.ts.toString(36)}_${++_seqUi}`;
        const reg = Object.assign({}, opcoes, { eventoUid: uid, owner: mod.id, moduloNome: mod.nome, tipo, ts: aut.ts, dataMicro: aut.dataMicro });
        const ticket = _canalRetorno
            ? _canalRetorno.criarTicket({ correlationId: uid, ownerRequisitante: mod.id, ttlMs: Number(opcoes.timeoutMs) || 120000, ackTimeoutMs: 150, entregadorDireto: opcoes.onEntregaDireta, signal: opcoes.signal })
            : { correlationId: uid, promise: Promise.resolve({ confirmado: false, cancelado: true }), responderComAckOuFallback: async () => { } };

        if (typeof document !== 'undefined' && document.documentElement) {
            if (_executor) _executor.despachar('prompts_usuario', { env: reg, ticket }, { prioridade: 0 });
            else _renderizarPrompt({ env: reg, ticket });
            return ticket.promise;
        }
        if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.query === 'function') {
            const canal = _obterCanalTransporte();
            if (canal) {
                try {
                    chrome.tabs.query({ active: true, currentWindow: true }, (abas) => {
                        if (abas && abas[0] && abas[0].id) canal.enviarAba(abas[0].id, { acao: 'INTERFACE_USUARIO_PROMPT_REMOTO', payloadPrompt: reg });
                        else if (_canalRetorno) _canalRetorno.confirmarViaFallback(uid, { confirmado: false, cancelado: true, erro: 'sem_guia_ativa' });
                    });
                    return ticket.promise;
                } catch (_) { }
            }
        }
        return Promise.resolve({ confirmado: false, cancelado: true, erro: 'sem_interface_disponivel' });
    };

    /* ARQ-93: Guarda idempotente e isolamento de topo (evita notificacoes/prompts duplicados em sub-iframes) */
    if (!root.__JUSGOV_UI_CENTRAL_LISTENER_REG__ && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
        root.__JUSGOV_UI_CENTRAL_LISTENER_REG__ = true;
        try {
            chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
                if (!msg || typeof msg !== 'object') return false;
                const com = root.JusGovComunicador;
                const ehTopoDom = (typeof window === 'undefined') || (window === window.top);
                if (msg.acao === 'INTERFACE_USUARIO_EXIBIR_REMOTO' && ehTopoDom && msg.payloadUi && typeof document !== 'undefined' && document.documentElement) {
                    if (com && typeof com.validarEnvelopeRecebido === 'function' && !com.validarEnvelopeRecebido(msg, sender).ok) return false;
                    notificar(msg.payloadUi.owner || msg.owner, msg.payloadUi);
                    sendResponse({ ok: true }); return false;
                }
                if (msg.acao === 'INTERFACE_USUARIO_PROMPT_REMOTO' && ehTopoDom && msg.payloadPrompt && typeof document !== 'undefined' && document.documentElement) {
                    if (com && typeof com.validarEnvelopeRecebido === 'function' && !com.validarEnvelopeRecebido(msg, sender).ok) return false;
                    if (_canalRetorno) {
                        const ticketRemoto = _canalRetorno.criarTicket({ correlationId: msg.payloadPrompt.eventoUid, ownerRequisitante: msg.payloadPrompt.owner, requisitanteRemoto: true });
                        if (_executor) _executor.despachar('prompts_usuario', { env: msg.payloadPrompt, ticket: ticketRemoto }, { prioridade: 0 });
                        else _renderizarPrompt({ env: msg.payloadPrompt, ticket: ticketRemoto });
                    }
                    sendResponse({ ok: true }); return false;
                }
                if (msg.acao === 'INTERFACE_USUARIO_RETORNO_FALLBACK' && msg.correlationId) {
                    if (com && typeof com.validarEnvelopeRecebido === 'function' && !com.validarEnvelopeRecebido(msg, sender).ok) return false;
                    if (_canalRetorno) _canalRetorno.confirmarViaFallback(msg.correlationId, msg.payload);
                    sendResponse({ ok: true }); return false;
                }
                if (msg.acao === 'INTERFACE_USUARIO_PULSO_STATUS') {
                    const qtdP = pulsarTodosIndicadores(msg.status || null, msg);
                    sendResponse({ ok: true, pulsados: qtdP }); return false;
                }
                return false;
            });
        } catch (_) { }
    }


    /* FEAT-169 / ADR-133: Paleta padronizada de status avancados & controlador bidirecional de indicadores */
    const PALETA_STATUS_AVANCADOS = Object.freeze({
        executando:   Object.freeze({ id: 'executando',   cor: '#14b8a6', sombra: 'rgba(20,184,166,0.82)',  rotulo: 'Em execução' }),
        silente:      Object.freeze({ id: 'silente',      cor: '#22c55e', sombra: 'rgba(34,197,94,0.80)',   rotulo: 'Silente (Eventos)' }),
        debug:        Object.freeze({ id: 'debug',        cor: '#a855f7', sombra: 'rgba(168,85,247,0.82)',  rotulo: 'Depurando' }),
        pausado:      Object.freeze({ id: 'pausado',      cor: '#f59e0b', sombra: 'rgba(245,158,11,0.80)',  rotulo: 'Pausado' }),
        aguardando:   Object.freeze({ id: 'aguardando',   cor: '#38bdf8', sombra: 'rgba(56,189,248,0.78)',  rotulo: 'Aguardando' }),
        sincronizando:Object.freeze({ id: 'sincronizando',cor: '#06b6d4', sombra: 'rgba(6,182,212,0.80)',   rotulo: 'Sincronizando' }),
        disponivel:   Object.freeze({ id: 'disponivel',   cor: '#3b82f6', sombra: 'rgba(59,130,246,0.78)',  rotulo: 'Disponível' }),
        conectado:    Object.freeze({ id: 'conectado',    cor: '#10b981', sombra: 'rgba(16,185,129,0.78)',  rotulo: 'Conectado' }),
        alerta:       Object.freeze({ id: 'alerta',       cor: '#eab308', sombra: 'rgba(234,179,8,0.80)',   rotulo: 'Atenção' }),
        erro:         Object.freeze({ id: 'erro',         cor: '#ef4444', sombra: 'rgba(239,68,68,0.85)',   rotulo: 'Erro' }),
        critico:      Object.freeze({ id: 'critico',      cor: '#dc2626', sombra: 'rgba(220,38,38,0.90)',   rotulo: 'Crítico' }),
        inativo:      Object.freeze({ id: 'inativo',      cor: '#64748b', sombra: 'rgba(100,116,139,0.55)', rotulo: 'Inativo' })
    });

    const _indicadoresStatus = new Map();
    const _ouvintesRefreshUi = new Map();
    let _seqIndicadorStatus = 0;

    const resolverEstiloStatusAvancado = (statusRaw = 'inativo') => {
        const k = String(statusRaw || 'inativo').trim().toLowerCase();
        if (PALETA_STATUS_AVANCADOS[k]) return PALETA_STATUS_AVANCADOS[k];
        if (k.includes('crit')) return PALETA_STATUS_AVANCADOS.critico;
        if (k.includes('err') || k.includes('falh')) return PALETA_STATUS_AVANCADOS.erro;
        if (k.includes('paus')) return PALETA_STATUS_AVANCADOS.pausado;
        if (k.includes('dbg') || k.includes('debug')) return PALETA_STATUS_AVANCADOS.debug;
        if (k.includes('silen')) return PALETA_STATUS_AVANCADOS.silente;
        if (k.includes('sync') || k.includes('sinc')) return PALETA_STATUS_AVANCADOS.sincronizando;
        if (k.includes('aguard') || k.includes('wait')) return PALETA_STATUS_AVANCADOS.aguardando;
        if (k.includes('exec') || k.includes('rod') || k.includes('run')) return PALETA_STATUS_AVANCADOS.executando;
        if (k.includes('disp') || k.includes('pront')) return PALETA_STATUS_AVANCADOS.disponivel;
        if (k.includes('warn') || k.includes('alert') || k.includes('aviso')) return PALETA_STATUS_AVANCADOS.alerta;
        if (k.includes('on') || k.includes('conect') || k.includes('ativ')) return PALETA_STATUS_AVANCADOS.conectado;
        return PALETA_STATUS_AVANCADOS.inativo;
    };

    const _inferirIdlePorStatus = (statusId) => {
        return ['disponivel', 'conectado', 'aguardando', 'inativo', 'pausado'].includes(String(statusId || '').toLowerCase());
    };

    const _aplicarVisualIndicador = (reg) => {
        if (!reg || !reg.el || !reg.el.style) return;
        const pal = resolverEstiloStatusAvancado(reg.status);
        const fasePlena = (reg.faseBrilho % 2) === 0;
        const ehRosquinha = (typeof reg.emIdle === 'boolean') ? reg.emIdle : _inferirIdlePorStatus(pal.id);
        reg.el.style.setProperty('box-sizing', 'border-box', 'important');
        reg.el.style.setProperty('border-radius', '999px', 'important');
        if (ehRosquinha) {
            /* ADR-134: Estado Idle/Ocioso -> Rosquinha (mesma bolinha com a cor do status, vazada no meio) */
            reg.el.style.setProperty('background', 'transparent', 'important');
            reg.el.style.setProperty('border', `2px solid ${pal.cor}`, 'important');
            reg.el.style.setProperty('box-shadow', fasePlena ? `0 0 6px ${pal.sombra}, inset 0 0 2px ${pal.sombra}` : `0 0 2px ${pal.sombra}`, 'important');
        } else {
            /* ADR-134: Trabalhando ativamente (nao-idle) -> Bolinha cheia */
            reg.el.style.setProperty('background', pal.cor, 'important');
            reg.el.style.setProperty('border', '1px solid rgba(15,23,42,0.55)', 'important');
            reg.el.style.setProperty('box-shadow', fasePlena ? `0 0 7px ${pal.sombra}` : `0 0 2px ${pal.sombra}`, 'important');
        }
        reg.el.style.setProperty('opacity', fasePlena ? '1' : '0.56', 'important');
        reg.el.style.setProperty('filter', fasePlena ? 'brightness(1.16)' : 'brightness(0.80)', 'important');
        reg.el.style.setProperty('transition', 'opacity 140ms ease, filter 140ms ease, background-color 180ms ease, border-color 180ms ease, box-shadow 140ms ease', 'important');
        try {
            reg.el.setAttribute('data-jusgov-status', pal.id);
            reg.el.setAttribute('data-jusgov-pulso', fasePlena ? 'pleno' : 'suave');
            reg.el.setAttribute('data-jusgov-idle', ehRosquinha ? 'true' : 'false');
            reg.el.setAttribute('data-jusgov-forma', ehRosquinha ? 'rosquinha' : 'solida');
        } catch (_) { }
    };

    const solicitarRefreshBidirecional = (origem = 'interface_usuario', detalhes = {}) => {
        const tsReq = Date.now();
        const origStr = String(origem || 'interface_usuario');
        _ouvintesRefreshUi.forEach((fn) => {
            try { fn({ origem: origStr, ts: tsReq, detalhes }); } catch (_) { }
        });
        const canal = _obterCanalTransporte();
        const msgRef = { acao: 'INTERFACE_USUARIO_REFRESH_BIDIRECIONAL', origem: origStr, ts: tsReq, detalhes: detalhes || {} };
        if (canal && typeof canal.enviarRuntime === 'function') {
            return new Promise((resolve) => {
                try {
                    canal.enviarRuntime(msgRef, (resp) => {
                        if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
                        pulsarTodosIndicadores(resp && resp.status ? resp.status : null, { origem: origStr, emIdle: (resp && typeof resp.emIdle === 'boolean') ? resp.emIdle : undefined });
                        resolve(resp || { ok: true });
                    });
                } catch (_) { resolve({ ok: false }); }
            });
        }
        return Promise.resolve({ ok: true, local: true });
    };

    const registrarOuvinteRefresh = (id, fn) => {
        const k = String(id || `ref_${++_seqIndicadorStatus}`);
        if (typeof fn === 'function') _ouvintesRefreshUi.set(k, fn);
        return () => _ouvintesRefreshUi.delete(k);
    };

    const vincularIndicadorStatus = (el, opcoes = {}) => {
        if (!el || el.nodeType !== 1) return null;
        const id = String(opcoes.id || el.id || `ind_${++_seqIndicadorStatus}`);
        const regAnt = _indicadoresStatus.get(id);
        const reg = {
            id,
            el,
            status: String(opcoes.status || (regAnt && regAnt.status) || 'conectado'),
            emIdle: (typeof opcoes.emIdle === 'boolean') ? opcoes.emIdle : (regAnt && typeof regAnt.emIdle === 'boolean' ? regAnt.emIdle : undefined),
            faseBrilho: regAnt ? regAnt.faseBrilho : 0,
            clicavel: opcoes.clicavel !== false,
            onRefresh: typeof opcoes.onRefresh === 'function' ? opcoes.onRefresh : null,
            origem: String(opcoes.origem || id)
        };
        _indicadoresStatus.set(id, reg);
        _aplicarVisualIndicador(reg);
        if (reg.clicavel && !el.__jusgovIndicadorClickBound) {
            el.__jusgovIndicadorClickBound = true;
            el.style.setProperty('cursor', 'pointer', 'important');
            el.addEventListener('click', (ev) => {
                try { ev.stopPropagation(); } catch (_) { }
                const rAt = _indicadoresStatus.get(id) || reg;
                rAt.faseBrilho = (rAt.faseBrilho + 1) % 2;
                _aplicarVisualIndicador(rAt);
                if (typeof rAt.onRefresh === 'function') {
                    try { rAt.onRefresh({ origem: rAt.origem, manual: true }); } catch (_) { }
                }
                solicitarRefreshBidirecional(rAt.origem, { indicadorId: id }).catch(() => { });
            });
        }
        return {
            id,
            el,
            atualizar: (novoStatus, pulsar = true, emIdleOpt = undefined) => atualizarIndicadorStatus(id, novoStatus, pulsar, emIdleOpt),
            pulsar: (novoStatus = null, emIdleOpt = undefined) => pulsarComunicacaoIndicador(id, novoStatus, emIdleOpt)
        };
    };

    const criarIndicadorStatus = (opcoes = {}) => {
        if (typeof document === 'undefined') return null;
        const tam = Math.max(6, Math.min(18, Number(opcoes.tamanhoPx || 8)));
        const sp = document.createElement('span');
        sp.className = String(opcoes.className || 'jg-status-dot-padrao');
        sp.style.cssText = [
            `display:inline-block !important`,
            `width:${tam}px !important`,
            `height:${tam}px !important`,
            `min-width:${tam}px !important`,
            `min-height:${tam}px !important`,
            'border-radius:999px !important',
            'border:1px solid rgba(15,23,42,0.55) !important',
            'flex-shrink:0 !important',
            'vertical-align:middle !important'
        ].join(';');
        if (opcoes.title) sp.title = String(opcoes.title);
        vincularIndicadorStatus(sp, opcoes);
        return sp;
    };

    const atualizarIndicadorStatus = (idOuEl, statusNovo, alternarBrilho = false, emIdleOpt = undefined) => {
        let reg = typeof idOuEl === 'string' ? _indicadoresStatus.get(idOuEl) : null;
        if (!reg && idOuEl && idOuEl.nodeType === 1) {
            for (const r of _indicadoresStatus.values()) { if (r.el === idOuEl) { reg = r; break; } }
        }
        if (!reg) return false;
        if (statusNovo) reg.status = String(statusNovo);
        if (typeof emIdleOpt === 'boolean') reg.emIdle = emIdleOpt;
        if (alternarBrilho) reg.faseBrilho = (reg.faseBrilho + 1) % 2;
        _aplicarVisualIndicador(reg);
        return true;
    };

    const pulsarComunicacaoIndicador = (idOuEl, statusOpcional = null, emIdleOpt = undefined) => {
        return atualizarIndicadorStatus(idOuEl, statusOpcional, true, emIdleOpt);
    };

    const pulsarTodosIndicadores = (statusOpcional = null, meta = null) => {
        let qtd = 0;
        const emIdleMeta = (meta && typeof meta.emIdle === 'boolean') ? meta.emIdle : undefined;
        _indicadoresStatus.forEach((reg, k) => {
            if (!reg || !reg.el || (reg.el.isConnected === false && typeof document !== 'undefined')) {
                _indicadoresStatus.delete(k);
                return;
            }
            if (statusOpcional) reg.status = String(statusOpcional);
            if (typeof emIdleMeta === 'boolean') reg.emIdle = emIdleMeta;
            reg.faseBrilho = (reg.faseBrilho + 1) % 2;
            _aplicarVisualIndicador(reg);
            qtd++;
        });
        return qtd;
    };

    const obterCliente = (idCanonico) => {
        const aut = _autorizar(idCanonico, 'obter_cliente_ui');
        if (!aut || !aut.ok) {
            const blq = () => Promise.resolve({ ok: false, bloqueadoSeguranca: true, erro: 'modulo_desconhecido' });
            return Object.freeze({ id: 'desconhecido', nome: 'Desconhecido', notificar: blq, solicitarDados: blq, info: blq, sucesso: blq, aviso: blq, erro: blq, critico: blq, status: blq, progresso: blq, confirmarAsync: blq, alertaAsync: blq, promptAsync: blq, escolherAsync: blq, formularioAsync: blq });
        }
        const id = aut.modulo.id;
        if (_clientesCache.has(id)) return _clientesCache.get(id);
        const cli = Object.freeze({
            id, nome: aut.modulo.nome,
            notificar: (op) => notificar(id, op),
            solicitarDados: (op) => solicitarDados(id, op),
            info: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'info', mensagem: m })),
            sucesso: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'sucesso', mensagem: m })),
            aviso: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'aviso', mensagem: m })),
            erro: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'erro', mensagem: m })),
            critico: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'critico', mensagem: m })),
            status: (m, op) => notificar(id, Object.assign({}, op, { tipo: 'status', mensagem: m })),
            progresso: (m, pct, op) => notificar(id, Object.assign({}, op, { tipo: 'progresso', mensagem: m, percentual: pct })),
            confirmarAsync: (m, op) => solicitarDados(id, Object.assign({}, op, { tipo: 'confirmacao', mensagem: m })),
            alertaAsync: (m, op) => solicitarDados(id, Object.assign({}, op, { tipo: 'alerta_modal', mensagem: m })),
            promptAsync: (m, op) => solicitarDados(id, Object.assign({}, op, { tipo: 'prompt_texto', mensagem: m })),
            escolherAsync: (m, opcoes, op) => solicitarDados(id, Object.assign({}, op, { tipo: 'escolha_opcoes', mensagem: m, opcoes })),
            formularioAsync: (m, campos, op) => solicitarDados(id, Object.assign({}, op, { tipo: 'formulario_rapido', mensagem: m, campos })),
            descolarEmJanela: (op) => root.JusGovInterfaceUsuario.descolarEmJanela(Object.assign({ origem: id }, op)),
            criarBotaoAcaoUi: (op) => root.JusGovInterfaceUsuario.criarBotaoAcaoUi(op)
        });
        _clientesCache.set(id, cli);
        return cli;
    };

    root.JusGovInterfaceUsuario = {
        _v1: true, TIPOS_INTERFACE, obterCliente, notificar, solicitarDados,
        info: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'info', mensagem: m })),
        sucesso: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'sucesso', mensagem: m })),
        aviso: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'aviso', mensagem: m })),
        erro: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'erro', mensagem: m })),
        critico: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'critico', mensagem: m })),
        status: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'status', mensagem: m })),
        progresso: (o, m, pct, op) => notificar(o, Object.assign({}, op, { tipo: 'progresso', mensagem: m, percentual: pct })),
        banner: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'banner', mensagem: m })),
        dica: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'dica', mensagem: m })),
        log: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'log_console', mensagem: m })),
        badge: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'badge', mensagem: m })),
        telemetria: (o, m, op) => notificar(o, Object.assign({}, op, { tipo: 'telemetria', mensagem: m })),
        confirmar: (o, m, fn, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'confirmacao', mensagem: m })).then((r) => { if (r && r.confirmado && typeof fn === 'function') fn(r); return r; }),
        alerta: (o, m, fn, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'alerta_modal', mensagem: m })).then((r) => { if (typeof fn === 'function') fn(r); return r; }),
        confirmarAsync: (o, m, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'confirmacao', mensagem: m })),
        alertaAsync: (o, m, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'alerta_modal', mensagem: m })),
        promptAsync: (o, m, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'prompt_texto', mensagem: m })),
        escolherAsync: (o, m, opcoes, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'escolha_opcoes', mensagem: m, opcoes })),
        formularioAsync: (o, m, campos, op) => solicitarDados(o, Object.assign({}, op, { tipo: 'formulario_rapido', mensagem: m, campos })),
        PALETA_STATUS_AVANCADOS,
        resolverEstiloStatusAvancado,
        criarIndicadorStatus,
        vincularIndicadorStatus,
        atualizarIndicadorStatus,
        pulsarComunicacaoIndicador,
        pulsarTodosIndicadores,
        solicitarRefreshBidirecional,
        registrarOuvinteRefresh,
        /* ENG-17: Centraliza descolar em nova janela popup para qualquer painel flutuante (reuso global por todos os modulos) */
        descolarEmJanela(opcoes = {}) {
            const chaveEstado = String(opcoes.chaveEstado || 'jusgovMinistatusDestaqueV1');
            const urlRelativa = String(opcoes.urlRelativa || 'src/cfg/ministatus.html');
            const estadoExtra = (opcoes.estadoExtra && typeof opcoes.estadoExtra === 'object') ? opcoes.estadoExtra : {};
            const largura = Number(opcoes.largura) || 490;
            const altura = Number(opcoes.altura) || 590;
            const urlAbs = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                ? chrome.runtime.getURL(urlRelativa)
                : urlRelativa;
            const estDesc = Object.assign({}, estadoExtra, { aberto: false, descolado: true, ts: Date.now() });
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({ [chaveEstado]: estDesc }).catch(() => { });
                }
            } catch (_) { }
            try {
                /* MV3: abre janela popup exclusivamente via Service Worker (chrome.windows.create), sem window.open em chrome-extension:// (evita ERR_BLOCKED_BY_CLIENT) */
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({ acao: 'MINISTATUS_DESCOLAR_JANELA', url: urlAbs, largura, altura }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                }
            } catch (_) { }
            if (typeof opcoes.onDescolarLocal === 'function') { try { opcoes.onDescolarLocal(); } catch (_) { } }
            return true;
        },
        /* Fabrica padronizada de botoes de acao de interface (ENG-17) */
        criarBotaoAcaoUi(opcoes = {}) {
            if (typeof document === 'undefined') return null;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `btn ${opcoes.classe || ''}`.trim();
            b.textContent = String(opcoes.texto || '');
            if (opcoes.titulo) b.title = String(opcoes.titulo);
            b.addEventListener('pointerdown', (e) => e.stopPropagation());
            b.addEventListener('click', (e) => { e.stopPropagation(); if (typeof opcoes.onClick === 'function') opcoes.onClick(e); });
            return b;
        },
        obterHistorico() { return _historico.slice(-50); },
        obterMetricas() { return { raias: _executor ? _executor.obterMetricas() : {}, canalRetorno: _canalRetorno ? _canalRetorno.obterMetricas() : null }; }
    };
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_interface_usuario";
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
            origem: "src/lib/lib-interface-usuario.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
