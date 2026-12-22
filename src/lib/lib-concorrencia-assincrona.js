/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-concorrencia-assincrona.js
- Hash: db4eb9c8c4ee95978b62b25c06cb498a
- Sign: 49d28f98f66dee0488d1011463aec9a307c51a5ff43f0c41eea844a4912b6ddc
- ============================================================================ */

/*
 * ARQUIVO: src/lib/lib-concorrencia-assincrona.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-concorrencia-assincrona.js
 * - Classes Exportadas:
 *     FilaPrioritariaComAging,
 *     GuardaAntiLoopReentrancia,
 *     ExecutorRaiasParalelas,
 *     CanalRetornoDiretoComAck
 * - Global: root.JusGovConcorrenciaAssincrona
 * - Responsabilidade: Primitivas reutilizáveis de concorrência assíncrona em raias paralelas,
 *   prevenção de starvation (aging + fair queuing), guarda anti-loop/reentrância/circuit-breaker
 *   e canal de retorno direto ao requisitante com confirmação ACK e fallback automático.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        const exp = fabrica();
        raiz.JusGovConcorrenciaAssincrona = exp;
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Fila prioritária com Aging e Weighted Fair Queuing para eliminar starvation.
     */
    class FilaPrioritariaComAging {
        constructor(opcoes = {}) {
            this.maxTamanho = Math.max(16, Number(opcoes.maxTamanho) || 256);
            this.agingIntervalMs = Math.max(100, Number(opcoes.agingIntervalMs) || 600);
            this.cotaJusticaAlta = Math.max(2, Number(opcoes.cotaJusticaAlta) || 4);
            this._itens = [];
            this._seq = 0;
            this._despachosAltaSeguidos = 0;
            this._stats = { enfileirados: 0, desenfileirados: 0, coalescidos: 0, descartadosBackpressure: 0 };
        }

        enfileirar(payload, opcoes = {}) {
            const agora = Date.now();
            const prio = Math.max(0, Math.min(4, Number.isFinite(opcoes.prioridade) ? Number(opcoes.prioridade) : 2));
            const chaveCoal = opcoes.chaveCoalescencia ? String(opcoes.chaveCoalescencia) : '';
            if (chaveCoal) {
                const existente = this._itens.find((it) => it.chaveCoalescencia === chaveCoal);
                if (existente) {
                    existente.payload = payload;
                    existente.prioridade = Math.min(existente.prioridade, prio);
                    this._stats.coalescidos++;
                    return { ok: true, coalescido: true, id: existente.id };
                }
            }
            if (this._itens.length >= this.maxTamanho) {
                let idxRem = -1;
                for (let i = this._itens.length - 1; i >= 0; i--) {
                    if (this._itens[i].prioridade >= 2) { idxRem = i; break; }
                }
                if (idxRem < 0) idxRem = this._itens.length - 1;
                this._itens.splice(idxRem, 1);
                this._stats.descartadosBackpressure++;
            }
            const item = {
                id: ++this._seq,
                payload,
                prioridade: prio,
                chaveCoalescencia: chaveCoal,
                inseridoEmTs: agora
            };
            this._itens.push(item);
            this._stats.enfileirados++;
            return { ok: true, coalescido: false, id: item.id };
        }

        desenfileirar() {
            if (this._itens.length === 0) return null;
            const agora = Date.now();
            let idxEscolhido = -1;

            // Weighted Fair Queuing: apos N itens de alta prioridade, cede 1 vez ao mais antigo de prioridade >= 2
            if (this._despachosAltaSeguidos >= this.cotaJusticaAlta) {
                let maisAntigoBaixa = Infinity;
                for (let i = 0; i < this._itens.length; i++) {
                    if (this._itens[i].prioridade >= 2 && this._itens[i].inseridoEmTs < maisAntigoBaixa) {
                        maisAntigoBaixa = this._itens[i].inseridoEmTs;
                        idxEscolhido = i;
                    }
                }
            }

            if (idxEscolhido < 0) {
                let melhorPrioEfetiva = Infinity;
                let melhorTs = Infinity;
                for (let i = 0; i < this._itens.length; i++) {
                    const it = this._itens[i];
                    const bonusAging = Math.floor(Math.max(0, agora - it.inseridoEmTs) / this.agingIntervalMs);
                    const prioEfetiva = Math.max(0, it.prioridade - bonusAging);
                    if (prioEfetiva < melhorPrioEfetiva || (prioEfetiva === melhorPrioEfetiva && it.inseridoEmTs < melhorTs)) {
                        melhorPrioEfetiva = prioEfetiva;
                        melhorTs = it.inseridoEmTs;
                        idxEscolhido = i;
                    }
                }
            }

            const escolhido = this._itens.splice(idxEscolhido, 1)[0];
            if (escolhido.prioridade <= 1) this._despachosAltaSeguidos++;
            else this._despachosAltaSeguidos = 0;
            this._stats.desenfileirados++;
            return escolhido;
        }

        get tamanho() { return this._itens.length; }
        obterMetricas() { return Object.assign({ tamanho: this._itens.length }, this._stats); }
    }

    /**
     * Guarda contra loops infinitos, ping-pong entre módulos, reentrância e tempestades de chamadas.
     */
    class GuardaAntiLoopReentrancia {
        constructor(opcoes = {}) {
            this.maxHops = Math.max(2, Number(opcoes.maxHops) || 6);
            this.maxPorJanela = Math.max(4, Number(opcoes.maxPorJanela) || 18);
            this.janelaMs = Math.max(200, Number(opcoes.janelaMs) || 1000);
            this.cooldownMs = Math.max(500, Number(opcoes.cooldownMs) || 2000);
            this._emVoo = new Set();
            this._janelas = new Map();
            this._suprimidos = 0;
        }

        verificarCadeiaCausal(meta = {}) {
            const hopCount = Number(meta.hopCount || 0);
            if (hopCount > this.maxHops) {
                this._suprimidos++;
                return { ok: false, motivo: 'max_hops_excedido' };
            }
            const aresta = `${String(meta.origem || '')}->${String(meta.destino || '')}:${String(meta.acao || '')}`;
            const trilha = Array.isArray(meta.trilha) ? meta.trilha : [];
            if (trilha.includes(aresta)) {
                this._suprimidos++;
                return { ok: false, motivo: 'ciclo_causal_detectado' };
            }
            return { ok: true, hopCount: hopCount + 1, trilha: trilha.concat(aresta).slice(-this.maxHops) };
        }

        verificarDisjuntor(chave) {
            const k = String(chave || 'padrao');
            const agora = Date.now();
            if (this._janelas.size > 128) {
                this._janelas.forEach((reg, rk) => { if ((agora - reg.inicioTs) > (this.janelaMs + this.cooldownMs)) this._janelas.delete(rk); });
            }
            let reg = this._janelas.get(k);
            if (!reg) {
                reg = { inicioTs: agora, contagem: 0, abertoAteTs: 0 };
                this._janelas.set(k, reg);
            }
            if (reg.abertoAteTs > agora) {
                this._suprimidos++;
                return { ok: false, motivo: 'circuit_breaker_aberto' };
            }
            if ((agora - reg.inicioTs) > this.janelaMs) {
                reg.inicioTs = agora;
                reg.contagem = 0;
            }
            reg.contagem++;
            if (reg.contagem > this.maxPorJanela) {
                reg.abertoAteTs = agora + this.cooldownMs;
                this._suprimidos++;
                return { ok: false, motivo: 'rajada_excedida' };
            }
            return { ok: true };
        }

        executarSemReentrancia(chave, fn) {
            const k = String(chave || 'global');
            if (this._emVoo.has(k)) {
                this._suprimidos++;
                return { executado: false, motivo: 'reentrancia_bloqueada' };
            }
            this._emVoo.add(k);
            try {
                return { executado: true, resultado: fn() };
            } finally {
                this._emVoo.delete(k);
            }
        }

        obterMetricas() { return { emVoo: this._emVoo.size, suprimidos: this._suprimidos }; }
    }

    /**
     * Executor de raias assíncronas paralelas e independentes com orçamento cooperativo de CPU.
     */
    class ExecutorRaiasParalelas {
        constructor(opcoes = {}) {
            this.budgetMs = Math.max(2, Number(opcoes.budgetMs) || 6);
            this._raias = new Map();
        }

        registrarRaia(nome, handler, opcoes = {}) {
            const k = String(nome || '').trim();
            if (!k || typeof handler !== 'function') return false;
            this._raias.set(k, {
                nome: k,
                handler,
                concorrenciaMax: Math.max(1, Number(opcoes.concorrenciaMax) || 1),
                ativas: 0,
                agendada: false,
                fila: new FilaPrioritariaComAging(opcoes)
            });
            return true;
        }

        despachar(nomeRaia, payload, opcoes = {}) {
            const raia = this._raias.get(String(nomeRaia || '').trim());
            if (!raia) return { ok: false, erro: 'raia_inexistente' };
            const res = raia.fila.enfileirar(payload, opcoes);
            this._agendarRaia(raia);
            return res;
        }

        _agendarRaia(raia) {
            if (raia.agendada || raia.ativas >= raia.concorrenciaMax || raia.fila.tamanho === 0) return;
            raia.agendada = true;
            const agendar = (typeof queueMicrotask === 'function') ? queueMicrotask : (fn) => setTimeout(fn, 0);
            agendar(() => {
                raia.agendada = false;
                this._processarRaia(raia);
            });
        }

        _processarRaia(raia) {
            const tInicio = Date.now();
            while (raia.ativas < raia.concorrenciaMax && raia.fila.tamanho > 0) {
                if ((Date.now() - tInicio) >= this.budgetMs) {
                    setTimeout(() => this._processarRaia(raia), 0);
                    return;
                }
                const item = raia.fila.desenfileirar();
                if (!item) break;
                raia.ativas++;
                try {
                    const ret = raia.handler(item.payload, item);
                    if (ret && typeof ret.then === 'function') {
                        ret.catch(() => { }).finally(() => {
                            raia.ativas = Math.max(0, raia.ativas - 1);
                            this._agendarRaia(raia);
                        });
                    } else {
                        raia.ativas = Math.max(0, raia.ativas - 1);
                    }
                } catch (_) {
                    raia.ativas = Math.max(0, raia.ativas - 1);
                }
            }
        }

        obterMetricas() {
            const out = {};
            this._raias.forEach((r, k) => { out[k] = Object.assign({ ativas: r.ativas }, r.fila.obterMetricas()); });
            return out;
        }
    }

    /**
     * Canal de retorno direto ao requisitante com confirmação ACK e fallback automático via Comunicador.
     */
    class CanalRetornoDiretoComAck {
        constructor() {
            this._tickets = new Map();
            this._mailboxRetida = new Map();
            this._stats = { criados: 0, entregasDiretasAck: 0, entregasFallbackComunicador: 0, entregasMailbox: 0, expirados: 0 };
        }

        _limparMailboxExpirada() {
            const agora = Date.now();
            this._mailboxRetida.forEach((reg, k) => {
                if (!reg || reg.expiraEmTs <= agora) this._mailboxRetida.delete(k);
            });
            while (this._mailboxRetida.size > 64) {
                const primeira = this._mailboxRetida.keys().next().value;
                if (primeira !== undefined) this._mailboxRetida.delete(primeira);
                else break;
            }
        }

        criarTicket(opcoes = {}) {
            const agora = Date.now();
            const correlationId = String(opcoes.correlationId || (`cor_${agora.toString(36)}_${((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36)))}`));
            const ownerRequisitante = String(opcoes.ownerRequisitante || 'desconhecido');
            const ttlMs = Math.max(1000, Number(opcoes.ttlMs) || 120000);
            const ackTimeoutMs = Math.max(20, Number(opcoes.ackTimeoutMs) || 150);
            const requisitanteRemoto = Boolean(opcoes.requisitanteRemoto);
            const entregadorDireto = typeof opcoes.entregadorDireto === 'function' ? opcoes.entregadorDireto : null;
            const signal = opcoes.signal || null;

            let resolverPromise;
            const promise = new Promise((resolve) => { resolverPromise = resolve; });

            const registro = {
                correlationId,
                ownerRequisitante,
                resolvido: false,
                criadoEmTs: agora,
                timerTtl: null
            };

            const finalizar = (payloadFinal, via) => {
                if (registro.resolvido) return false;
                registro.resolvido = true;
                if (registro.timerTtl) { clearTimeout(registro.timerTtl); registro.timerTtl = null; }
                this._tickets.delete(correlationId);
                resolverPromise(Object.assign({}, payloadFinal, { correlationId, viaEntrega: via }));
                return true;
            };

            const retido = this._mailboxRetida.get(correlationId);
            if (retido && retido.expiraEmTs > agora) {
                this._mailboxRetida.delete(correlationId);
                this._stats.entregasMailbox++;
                finalizar(retido.payload || {}, 'fallback_mailbox');
            } else {
                registro.timerTtl = setTimeout(() => {
                    if (!registro.resolvido) {
                        this._stats.expirados++;
                        finalizar({ confirmado: false, cancelado: true, timeout: true }, 'timeout');
                    }
                }, ttlMs);
                this._tickets.set(correlationId, registro);
            }

            const receberDireto = (payloadResposta) => {
                if (requisitanteRemoto) return { ack: false, correlationId, motivo: 'requisitante_remoto' };
                if (signal && signal.aborted) return { ack: false, correlationId, motivo: 'requisitante_abortado' };
                if (entregadorDireto) {
                    const rDir = entregadorDireto(payloadResposta);
                    if (rDir && rDir.ack === false) return { ack: false, correlationId, motivo: rDir.motivo || 'ack_recusado' };
                }
                const ok = finalizar(payloadResposta || {}, 'direto_ack');
                if (!ok) return { ack: false, correlationId, motivo: 'ja_resolvido' };
                return { ack: true, correlationId, recebidoEmTs: Date.now() };
            };

            const responderComAckOuFallback = async (payloadResposta, fnFallbackComunicador) => {
                let motivoFallback = 'ack_nao_confirmado';
                try {
                    /* ENG-00.1 / NAT-03: Executa ACK com timeout seguro e limpeza garantida de timer via JusGovInfraNativa */
                    const promAck = Promise.resolve().then(() => receberDireto(payloadResposta));
                    const infraCon = (typeof globalThis !== 'undefined' && globalThis.JusGovInfraNativa) || null;
                    let resAck;
                    if (infraCon && typeof infraCon.executarComTimeoutSeguro === 'function') {
                        resAck = await infraCon.executarComTimeoutSeguro(promAck, ackTimeoutMs, 'ack_timeout').catch(() => ({ ack: false, motivo: 'ack_timeout' }));
                    } else {
                        let tmAck = 0;
                        try {
                            resAck = await Promise.race([
                                promAck,
                                new Promise((res) => { tmAck = setTimeout(() => res({ ack: false, motivo: 'ack_timeout' }), ackTimeoutMs); })
                            ]);
                        } finally {
                            if (tmAck) clearTimeout(tmAck);
                        }
                    }
                    if (resAck && resAck.ack === true && resAck.correlationId === correlationId) {
                        this._stats.entregasDiretasAck++;
                        return { ok: true, via: 'direto_ack', correlationId };
                    }
                    if (resAck && resAck.motivo) motivoFallback = resAck.motivo;
                } catch (e) {
                    motivoFallback = String((e && e.message) || 'excecao_direto');
                }

                this._stats.entregasFallbackComunicador++;
                if (typeof fnFallbackComunicador === 'function') {
                    await fnFallbackComunicador({
                        correlationId,
                        ownerDestino: ownerRequisitante,
                        payload: payloadResposta,
                        motivoFallback
                    });
                }
                return { ok: true, via: 'fallback_comunicador', correlationId, motivoFallback };
            };

            registro.confirmarViaFallback = (payloadResposta) => finalizar(payloadResposta || {}, 'fallback_comunicador');
            this._stats.criados++;

            return { correlationId, ownerRequisitante, promise, receberDireto, responderComAckOuFallback };
        }

        confirmarViaFallback(correlationId, payloadResposta) {
            const corrId = String(correlationId || '');
            if (!corrId) return false;
            const reg = this._tickets.get(corrId);
            if (reg) return reg.confirmarViaFallback(payloadResposta);
            this._limparMailboxExpirada();
            this._mailboxRetida.set(corrId, { payload: payloadResposta || {}, expiraEmTs: Date.now() + 60000 });
            return false;
        }

        obterMetricas() { return Object.assign({ pendentes: this._tickets.size, mailboxRetida: this._mailboxRetida.size }, this._stats); }
    }

    return {
        FilaPrioritariaComAging,
        GuardaAntiLoopReentrancia,
        ExecutorRaiasParalelas,
        CanalRetornoDiretoComAck
    };
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_concorrencia_assincrona";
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
            origem: "src/lib/lib-concorrencia-assincrona.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
