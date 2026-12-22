/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Núcleo
- Origem: src/cfg/editor_demo_helpers.js
- Hash: 7098257884d7efba9fd935190f7854a2
- Sign: eaac3a74c7f3bd5c99bb8eb4e38e7809ae5abc1ec01553d65ed28ca83eadd1f6
- ============================================================================ */

/*
 * MÓDULO: Sandbox Demo - Conversores HTML <-> Markdown e Utilitários de Formatação
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/editor_demo_helpers.js
 * - Exportado: window.JusGovEditorDemoHelpers (formatarDataHoraAtual, escapeHtml, converterHtmlParaMarkdown, converterMarkdownParaHtml)
 * - Regras / Seções: ENG-00, ARQ-10 (Seção 6.259)
 */

(function (raiz) {
    'use strict';

    function formatarDataHoraAtual() {
        const agora = new Date();
        const dia = String(agora.getDate()).padStart(2, '0');
        const mes = String(agora.getMonth() + 1).padStart(2, '0');
        const ano = agora.getFullYear();
        const hor = String(agora.getHours()).padStart(2, '0');
        const min = String(agora.getMinutes()).padStart(2, '0');
        const seg = String(agora.getSeconds()).padStart(2, '0');
        return `${dia}/${mes}/${ano} ${hor}:${min}:${seg}`;
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /* Passo 2: Conversores bidirecionais HTML <-> Markdown nativos */
    function converterHtmlParaMarkdown(html) {
        if (!html) return '';
        let md = html;

        /* Conversao de quebras e paragrafos */
        md = md.replace(/<br\s*\/?>/gi, '\n');
        md = md.replace(/<\/p>\s*<p>/gi, '\n\n');
        md = md.replace(/<\/?p>/gi, '');

        /* Estilos inline */
        md = md.replace(/<(?:b|strong)>(.*?)<\/(?:b|strong)>/gi, '**$1**');
        md = md.replace(/<(?:i|em)>(.*?)<\/(?:i|em)>/gi, '*$1*');
        md = md.replace(/<(?:s|strike|del)>(.*?)<\/(?:s|strike|del)>/gi, '~~$1~~');
        md = md.replace(/<u>(.*?)<\/u>/gi, '<u>$1</u>');
        md = md.replace(/<code>(.*?)<\/code>/gi, '`$1`');
        md = md.replace(/<pre>(?:<code>)?([\s\S]*?)(?:<\/code>)?<\/pre>/gi, '```\n$1\n```');

        /* Cabecalhos e blocos */
        md = md.replace(/<h1>(.*?)<\/h1>/gi, '# $1\n\n');
        md = md.replace(/<h2>(.*?)<\/h2>/gi, '## $1\n\n');
        md = md.replace(/<h3>(.*?)<\/h3>/gi, '### $1\n\n');
        md = md.replace(/<blockquote>(.*?)<\/blockquote>/gi, '> $1\n\n');
        md = md.replace(/<li>(.*?)<\/li>/gi, '- $1\n');
        md = md.replace(/<\/?(?:ul|ol)>/gi, '\n');
        md = md.replace(/<hr\s*\/?>/gi, '\n---\n');

        /* Limpeza de tags residuais via DOM */
        const tmp = document.createElement('div');
        tmp.innerHTML = md;
        return (tmp.textContent || tmp.innerText || '').trim();
    }

    function converterMarkdownParaHtml(md) {
        if (!md) return '<p><br></p>';
        const linhas = md.split(/\r?\n/);
        const partesHtml = [];

        for (let i = 0; i < linhas.length; i++) {
            let l = linhas[i];
            if (l.startsWith('# ')) {
                partesHtml.push('<h1>' + escapeHtml(l.substring(2)) + '</h1>');
            } else if (l.startsWith('## ')) {
                partesHtml.push('<h2>' + escapeHtml(l.substring(3)) + '</h2>');
            } else if (l.startsWith('### ')) {
                partesHtml.push('<h3>' + escapeHtml(l.substring(4)) + '</h3>');
            } else if (l.startsWith('> ')) {
                partesHtml.push('<blockquote>' + escapeHtml(l.substring(2)) + '</blockquote>');
            } else if (l.startsWith('- ') || l.startsWith('* ')) {
                partesHtml.push('<ul><li>' + escapeHtml(l.substring(2)) + '</li></ul>');
            } else if (/^\d+\.\s/.test(l)) {
                partesHtml.push('<ol><li>' + escapeHtml(l.replace(/^\d+\.\s/, '')) + '</li></ol>');
            } else if (l.trim() === '---') {
                partesHtml.push('<hr>');
            } else if (l.trim() === '') {
                partesHtml.push('<p><br></p>');
            } else {
                let fmt = escapeHtml(l);
                fmt = fmt.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
                fmt = fmt.replace(/\*(.*?)\*/g, '<i>$1</i>');
                fmt = fmt.replace(/~~(.*?)~~/g, '<s>$1</s>');
                fmt = fmt.replace(/`(.*?)`/g, '<code>$1</code>');
                partesHtml.push('<p>' + fmt + '</p>');
            }
        }

        return partesHtml.join('');
    }


    raiz.JusGovEditorDemoHelpers = Object.freeze({
        formatarDataHoraAtual,
        escapeHtml,
        converterHtmlParaMarkdown,
        converterMarkdownParaHtml
    });
})(typeof self !== 'undefined' ? self : this);

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "editor_demo_helpers";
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
            origem: "src/cfg/editor_demo_helpers.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
