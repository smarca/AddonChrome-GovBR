/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/pipeline-automatos.js
- Hash: 6ca3e0d1d2b13441685351ed6b520469
- Sign: 97842b2cc1239f5993939aaaf7c79cfd30436628b95b5e44e3db92c7da3e604b
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/pipeline-automatos.js
 * - Classe Exportada: JusGovMarcaExtratorAutomatos (self.JusGovMarcaExtratorAutomatos)
 * - Responsabilidade: Extração automática de Autômatos Finitos (FSM declarados em statecharts,
 *   chamadas fsm.define/fsm.transition no código e autômato estrutural inferido de rotinas/eventos/blocos,
 *   cobrindo LOOP_FOR e bloco finalmente de TRY_CATCH).
 * - Referências: ENG-00 (<= 500 L), ROOT-22, ROOT-38, ADR-035, ADR-242.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaExtratorAutomatos = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    class JusGovMarcaExtratorAutomatos {
        static get NULL_OBJECT() {
            return Object.freeze({ extrairAutomatosDoCodigo: () => [], destruir: () => true });
        }
        static extrairAutomatosDoCodigo(ctx, opcoes = {}) {
            const automatos = [];
            const cmds = Array.isArray(opcoes.comandos) ? opcoes.comandos : (Array.isArray(ctx && ctx.comandosInternos) ? ctx.comandosInternos : []);
            const eventos = Array.isArray(opcoes.eventos) ? opcoes.eventos : (Array.isArray(ctx && ctx.eventosContexto) ? ctx.eventosContexto : []);
            const ctxId = String((ctx && ctx.id) || 'contexto');

            /* A) Autômatos explícitos declarados no contexto (ctx.statecharts) ou em passos FSM_DEFINE/FSM_TRANSITION */
            if (Array.isArray(ctx && ctx.statecharts)) {
                ctx.statecharts.forEach((sc, idx) => {
                    if (!sc) return;
                    const estadosNomes = Object.keys(sc.estados || {});
                    const transicoes = [];
                    estadosNomes.forEach((est) => {
                        const onObj = (sc.estados[est] && sc.estados[est].on) || {};
                        Object.keys(onObj).forEach((evNm) => {
                            const alvo = typeof onObj[evNm] === 'string' ? onObj[evNm] : (onObj[evNm] && (onObj[evNm].target || onObj[evNm].destino));
                            if (alvo) transicoes.push({ de: est, evento: evNm, para: alvo, tipo: 'declarada' });
                        });
                    });
                    automatos.push({
                        id: sc.id || `fsm_decl_${idx + 1}`,
                        nome: sc.nome || sc.id || `Autômato #${idx + 1}`,
                        origem: 'declarado',
                        estadoInicial: sc.inicial || estadosNomes[0] || 'ocioso',
                        estados: estadosNomes.map((e) => ({ id: e, rotulo: e, tipo: e === (sc.inicial || estadosNomes[0]) ? 'inicial' : 'normal' })),
                        transicoes
                    });
                });
            }

            /* B) Autômatos extraídos de chamadas fsm.define / fsm.transition no código */
            const fsmPorCodigo = new Map();
            const varrerFsmPassos = (passos, rotNome) => {
                (Array.isArray(passos) ? passos : []).forEach((p) => {
                    if (!p || typeof p !== 'object') return;
                    const ac = String(p.acao || '').toUpperCase();
                    if (ac === 'FSM_DEFINE') {
                        const idM = String(p.maquinaId || 'fsm_codigo');
                        let def = {};
                        try { def = typeof p.definicao === 'string' ? JSON.parse(p.definicao) : (p.definicao || {}); } catch (_) { }
                        const ests = Object.keys(def.estados || {});
                        const trs = [];
                        ests.forEach((e) => {
                            const onE = (def.estados[e] && def.estados[e].on) || {};
                            Object.keys(onE).forEach((ev) => {
                                const dst = typeof onE[ev] === 'string' ? onE[ev] : (onE[ev] && (onE[ev].target || onE[ev].destino));
                                if (dst) trs.push({ de: e, evento: ev, para: dst, tipo: 'codigo' });
                            });
                        });
                        fsmPorCodigo.set(idM, {
                            id: idM, nome: `${idM} (código: ${rotNome})`, origem: 'codigo_fsm',
                            estadoInicial: def.inicial || ests[0] || 'inicial',
                            estados: ests.map((e) => ({ id: e, rotulo: e, tipo: e === def.inicial ? 'inicial' : 'normal' })),
                            transicoes: trs
                        });
                    } else if (ac === 'FSM_TRANSITION') {
                        const idM = String(p.maquinaId || 'fsm_codigo');
                        if (!fsmPorCodigo.has(idM)) {
                            fsmPorCodigo.set(idM, { id: idM, nome: `${idM} (transições em ${rotNome})`, origem: 'codigo_fsm', estadoInicial: 'ativo', estados: [{ id: 'ativo', rotulo: 'ativo', tipo: 'inicial' }], transicoes: [] });
                        }
                        fsmPorCodigo.get(idM).transicoes.push({ de: 'ativo', evento: String(p.evento || 'EVENTO'), para: 'proximo', tipo: 'codigo' });
                    }
                    ['entao', 'senao', 'passos', 'tentar', 'capturar', 'finalmente'].forEach((k) => { if (Array.isArray(p[k])) varrerFsmPassos(p[k], rotNome); });
                    if (Array.isArray(p.ramos)) p.ramos.forEach((r) => varrerFsmPassos(Array.isArray(r) ? r : (r && r.passos), rotNome));
                    if (Array.isArray(p.casos)) p.casos.forEach((cs) => varrerFsmPassos(cs && cs.passos, rotNome));
                });
            };
            cmds.forEach((c) => varrerFsmPassos(c && c.passos, (c && (c.nomePad || c.nome || c.id)) || 'rotina'));
            fsmPorCodigo.forEach((m) => automatos.push(m));

            /* C) Autômato Estrutural Principal INFERIDO AUTOMATICAMENTE do Fluxo de Eventos e Rotinas do Contexto */
            if (cmds.length > 0) {
                const estadosMap = new Map();
                const transicoes = [];
                const addEst = (id, rotulo, tipo = 'normal') => {
                    if (!id || estadosMap.has(id)) return;
                    estadosMap.set(id, { id, rotulo: rotulo || id, tipo });
                };
                addEst('OCIOSO', 'Ocioso / Aguardando', 'inicial');
                addEst('CONCLUIDO', 'Concluído', 'final');
                addEst('CONTINGENCIA_ERRO', 'Fallback / Erro', 'erro');

                const mapaCmdLow = new Map();
                cmds.forEach((c) => {
                    if (!c || !c.id) return;
                    mapaCmdLow.set(String(c.id).toLowerCase(), c.id);
                    if (c.nomePad) mapaCmdLow.set(String(c.nomePad).toLowerCase(), c.id);
                    const ehPrim = c.tipoRotina !== 'interna' && (c.gatilho !== 'manual' || String(c.id).toLowerCase() === 'main');
                    addEst(c.id, `${c.nomePad || c.nome || c.id}()`, ehPrim ? 'primario' : 'normal');
                    if (ehPrim) {
                        transicoes.push({ de: 'OCIOSO', evento: c.gatilho && c.gatilho !== 'manual' ? `gatilho:${c.gatilho}` : 'iniciar', para: c.id, tipo: 'entrada' });
                    }
                });

                eventos.forEach((ev) => {
                    if (!ev || !Array.isArray(ev.comandos)) return;
                    ev.comandos.forEach((cr) => {
                        const dst = mapaCmdLow.get(String(cr || '').replace(/\(\)\s*$/, '').trim().toLowerCase());
                        if (dst) transicoes.push({ de: 'OCIOSO', evento: `%${ev.nome || ev.id}`, para: dst, tipo: 'evento' });
                    });
                });

                const coletarTrans = (passos, origemId, ctxGuard = '') => {
                    (Array.isArray(passos) ? passos : []).forEach((p) => {
                        if (!p || typeof p !== 'object') return;
                        const ac = String(p.acao || '').toUpperCase();
                        if (ac === 'CALL_SUBFLOW' && p.subfluxo) {
                            const dst = mapaCmdLow.get(String(p.subfluxo).replace(/\(\)\s*$/, '').trim().toLowerCase());
                            if (dst && dst !== origemId) {
                                transicoes.push({ de: origemId, evento: ctxGuard ? `[${ctxGuard}] call` : 'call()', para: dst, tipo: 'subrotina' });
                            }
                        } else if (ac === 'PARALLEL') {
                            const idPar = `${origemId}::PARALELO`;
                            addEst(idPar, `⚡ Paralelo (${origemId})`, 'paralelo');
                            transicoes.push({ de: origemId, evento: `fork(${(p.ramos && p.ramos.length) || 0})`, para: idPar, tipo: 'paralelo' });
                            if (Array.isArray(p.ramos)) p.ramos.forEach((rm, ir) => coletarTrans(Array.isArray(rm) ? rm : (rm && rm.passos), idPar, `ramo#${ir + 1}`));
                        } else if (ac === 'FALLBACK_CHAIN' || p.fallback || ac === 'TRY_CATCH' || ac === 'ERROR_BLOCK') {
                            transicoes.push({ de: origemId, evento: ac === 'TRY_CATCH' || ac === 'ERROR_BLOCK' ? 'catch/erro' : 'fallback', para: 'CONTINGENCIA_ERRO', tipo: 'contingencia' });
                        } else if (ac === 'RETURN' || ac === 'STOP_FLOW') {
                            transicoes.push({ de: origemId, evento: ac === 'STOP_FLOW' ? 'stop()' : 'return', para: 'CONCLUIDO', tipo: 'saida' });
                        }
                        if (Array.isArray(p.entao)) coletarTrans(p.entao, origemId, 'if');
                        if (Array.isArray(p.senao)) coletarTrans(p.senao, origemId, 'else');
                        if (Array.isArray(p.passos)) coletarTrans(p.passos, origemId, (ac === 'LOOP_WHILE' || ac === 'LOOP_FOREACH' || ac === 'LOOP_FOR') ? 'loop' : ctxGuard);
                        if (Array.isArray(p.tentar)) coletarTrans(p.tentar, origemId, 'try');
                        if (Array.isArray(p.capturar)) coletarTrans(p.capturar, 'CONTINGENCIA_ERRO', 'catch');
                        if (Array.isArray(p.finalmente)) coletarTrans(p.finalmente, origemId, 'finally');
                        if (Array.isArray(p.casos)) p.casos.forEach((cs) => coletarTrans(cs && cs.passos, origemId, `case:${(cs && cs.valor) || 'default'}`));
                    });
                };

                cmds.forEach((c) => { if (c && c.id) coletarTrans(c.passos || [], c.id); });

                /* Deduplica transições mantendo o grafo enxuto e legível */
                const vistosT = new Set();
                const transUnicas = transicoes.filter((tr) => {
                    const k = `${tr.de}->${tr.evento}->${tr.para}`;
                    if (vistosT.has(k)) return false;
                    vistosT.add(k);
                    return true;
                });

                automatos.unshift({
                    id: `fsm_fluxo_${ctxId}`,
                    nome: `Autômato de Fluxo Extraído (${ctx.nome || ctxId})`,
                    origem: 'inferido_do_codigo',
                    estadoInicial: 'OCIOSO',
                    estados: Array.from(estadosMap.values()),
                    transicoes: transUnicas
                });
            }

            return automatos;
        }
        extrairAutomatosDoCodigo(ctx, opcoes = {}) {
            return JusGovMarcaExtratorAutomatos.extrairAutomatosDoCodigo(ctx, opcoes);
        }
        static destruir() { return true; }
        destruir() { return true; }
    }

    return JusGovMarcaExtratorAutomatos;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'pipeline_automatos';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/pipeline-automatos.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
