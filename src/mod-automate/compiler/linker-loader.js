/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/linker-loader.js
- Hash: 58e0a6c0ee7cd68a94aa44cd0b85498d
- Sign: fef978ca0017e46335169dcb2ab5509df0afc1faaeaf342f5667c9fda1cd628d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/linker-loader.js
 * - Classe Exportada: JusGovMarcaLinkerLoader (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador Marca — Linker / Loader modular.
 *   Resolve dependências entre pacotes .md/.json, detecta ciclos de importação,
 *   calcula assinatura criptográfica SHA-256 via Web Crypto API nativa (crypto.subtle)
 *   e avalia precedência cronológica (data: DD/MM/AAAA HH:MM:SS) para atualização limpa.
 * - Referências: ADR-012, ADR-014, ARQ-25, ROOT-19.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.JusGovMarcaLinkerLoader = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Resolvedor de pacotes, dependências, integridade criptográfica e versionamento por data.
     */
    class JusGovMarcaLinkerLoader {
        static get NULL_OBJECT() { return Object.freeze({ resolverDependencias: () => ({ ok: true, ordem: [], erros: [] }), vincularModulos: () => ({ ok: true, unidades: [] }) }); }
        constructor() {
            this._modulosCarregados = new Map();
        }

        /**
         * Calcula hash SHA-256 determinístico usando Web Crypto API nativa (fallback FNV-1a síncrono se indisponível).
         */
        async calcularSha256(conteudo) {
            const texto = String(conteudo || '');
            try {
                if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder === 'function') {
                    const bytes = new TextEncoder().encode(texto);
                    const digest = await crypto.subtle.digest('SHA-256', bytes);
                    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
                }
            } catch (_) { }
            /* Fallback determinístico leve para ambientes sem crypto.subtle */
            let h = 2166136261;
            for (let i = 0; i < texto.length; i++) {
                h ^= texto.charCodeAt(i);
                h = Math.imul(h, 16777619);
            }
            return 'fnv1a_' + (h >>> 0).toString(16).padStart(8, '0');
        }

        /**
         * Extrai metadados de cabeçalho de um pacote .md (data, escopo, hash declarado e imports).
         */
        extrairManifestoPacote(textoMd, idPadrao = 'pacote') {
            const txt = String(textoMd || '');
            const mData = txt.match(/^\s*(?:-\s*)?data\s*:\s*(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2})/im);
            const mEsc = txt.match(/^\s*(?:-\s*)?escopo\s*:\s*(global|local|global_browser|guia_mestre)\b/im);
            const mHash = txt.match(/^[ \t]*(?:[*\-][ \t]*)?Hash:[ \t]*([a-fA-F0-9]{8,64})/im);
            const mSign = txt.match(/^[ \t]*(?:[*\-][ \t]*)?Sign:[ \t]*([a-fA-F0-9]{16,128})/im);
            const dependencias = [];
            const rxImp = /^\s*(?:-\s*)?(?:importar|import|dependeDe)\s*:\s*([^\r\n]+)/gim;
            let m;
            while ((m = rxImp.exec(txt)) !== null) {
                m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((d) => dependencias.push(d));
            }
            return {
                id: idPadrao,
                dataModificacao: mData ? mData[1].trim() : '',
                escopo: mEsc ? mEsc[1].toLowerCase() : 'local',
                hashDeclarado: mHash ? mHash[1].toLowerCase() : '',
                signDeclarado: mSign ? mSign[1].toLowerCase() : '',
                dependencias
            };
        }

        /**
         * Converte data 'DD/MM/AAAA HH:MM:SS' em timestamp comparável.
         */
        parsearData(dataStr) {
            const m = String(dataStr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
            if (!m) return 0;
            return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])).getTime();
        }

        /**
         * Liga um conjunto de pacotes verificando ciclos de dependência, integridade de hashes e ordem topológica.
         * @param {Array<{ id: string, conteudo: string }>} pacotes
         */
        async ligarPacotes(pacotes = []) {
            const mapa = new Map();
            const erros = [];
            const avisos = [];

            for (let i = 0; i < pacotes.length; i++) {
                const p = pacotes[i];
                if (!p || !p.id) continue;
                const manifesto = this.extrairManifestoPacote(p.conteudo, p.id);
                const sha256 = await this.calcularSha256(p.conteudo);
                /* ADR-036: Reutiliza a mesma biblioteca única de integridade (Hash FNV-1a + Sign HMAC-SHA256) */
                const hlpInt = (typeof self !== 'undefined' && self.JusGovConfigHelpers) || (typeof window !== 'undefined' && window.JusGovConfigHelpers) || null;
                if (hlpInt && typeof hlpInt.verificarIntegridadeConteudo === 'function' && (manifesto.hashDeclarado || manifesto.signDeclarado)) {
                    const verInt = hlpInt.verificarIntegridadeConteudo(p.conteudo, p.id.endsWith('.json') ? 'json' : 'md');
                    if (!verInt.ok) {
                        avisos.push({
                            codigo: verInt.motivo === 'sign_invalido' ? 'LNK_SIGN_DIVERGENTE' : 'LNK_HASH_DIVERGENTE',
                            pacote: p.id,
                            mensagem: verInt.mensagem || `Integridade divergente em "${p.id}".`
                        });
                    }
                } else if (manifesto.hashDeclarado && manifesto.hashDeclarado.length === 64 && !sha256.startsWith(manifesto.hashDeclarado)) {
                    avisos.push({
                        codigo: 'LNK_HASH_DIVERGENTE',
                        pacote: p.id,
                        mensagem: `Hash SHA-256 declarado (${manifesto.hashDeclarado.slice(0, 12)}) diverge do calculado (${sha256.slice(0, 12)}).`
                    });
                }
                mapa.set(p.id, { id: p.id, manifesto, sha256, conteudo: p.conteudo });
            }

            /* Ordenação topológica com detecção de dependência circular */
            const ordem = [];
            const estadoCor = new Map(); // 1 = visitando, 2 = visitado

            const visitar = (id, trilha) => {
                const cor = estadoCor.get(id) || 0;
                if (cor === 2) return;
                if (cor === 1) {
                    erros.push({
                        codigo: 'LNK_DEPENDENCIA_CIRCULAR',
                        pacote: id,
                        mensagem: `Ciclo de dependência detectado: ${trilha.concat([id]).join(' -> ')}.`
                    });
                    return;
                }
                const reg = mapa.get(id);
                if (!reg) {
                    erros.push({
                        codigo: 'LNK_DEPENDENCIA_AUSENTE',
                        pacote: id,
                        mensagem: `Pacote dependente "${id}" não foi localizado pelo Linker.`
                    });
                    return;
                }
                estadoCor.set(id, 1);
                reg.manifesto.dependencias.forEach((depId) => visitar(depId, trilha.concat([id])));
                estadoCor.set(id, 2);
                ordem.push(reg);
                this._modulosCarregados.set(id, reg);
            };

            mapa.forEach((_v, id) => visitar(id, []));

            return {
                ok: erros.length === 0,
                ordemLigacao: ordem.map((o) => ({
                    id: o.id,
                    sha256: o.sha256,
                    dataModificacao: o.manifesto.dataModificacao,
                    escopo: o.manifesto.escopo,
                    dependencias: o.manifesto.dependencias
                })),
                erros,
                avisos
            };
        }
    }

    return JusGovMarcaLinkerLoader;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "linker_loader";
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
            origem: "src/mod-automate/compiler/linker-loader.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
