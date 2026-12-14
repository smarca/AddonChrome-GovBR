/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Central de Saúde Online — Ativo/Passivo & Watchdog do Watchdog)
- Origem: src/mod-automate/automate-health-central.js
- Hash: 1ab50c61b5d32a36f027a419fb5be140
- Sign: 732679cecc4f71ed580dc8f845a8e3b98b053d6145c0966d1b47e6547890c261
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-health-central.js
 * - Classe Exportada: JusGovHealthCentral (self.JusGovHealthCentral)
 * - Responsabilidade: Módulo centralizado de saúde (`Health`) que opera em modo PASSIVO (recebendo
 *   heartbeats, bugs próprios e erros funcionais de todos os 39 módulos) e ATIVO (sondando módulos em
 *   lotes multi-paralelos via `Promise.allSettled`), reportando descobertas ao Watchdog Paralelo e
 *   atuando como **Watchdog do Watchdog** (mantendo `watchdog_primario` e `watchdog_paralelo` sempre
 *   ativos, com lock anti-concorrência, backoff anti-tempestade e proteção contra stack overflow).
 * - Referências: ROOT-00 (CWS MV3), ROOT-22 (NULL_OBJECT), ADR-116, ADR-119, ADR-120.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovHealthCentral = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const CHAVE_STORAGE = 'jusgovHealthCentralEstadoV1';
    const LOTE_SONDA_PARALELA = 10;
    const TIMEOUT_SONDA_MS = 4000;
    const TIMEOUT_RECUP_WDT_MS = 6000;
    const JANELA_BACKOFF_MS = 60000;
    const MAX_RECUP_WDT_JANELA = 4;

    const CATALOGO_39_MODULOS = Object.freeze([
        /* 1. Observadores, Monitores, Saúde & Supervisores */
        { id: 'health_central', nome: 'Central de Saúde (Health)', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-health-central.js' },
        { id: 'monitor_global', nome: 'Monitor Global (Central)', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-monitor-global.js' },
        { id: 'observer_barramento', nome: 'Barramento Observer', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-barramento-observer.js' },
        { id: 'watchdog_primario', nome: 'Watchdog Primário', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-watchdog.js' },
        { id: 'watchdog_paralelo', nome: 'Watchdog Paralelo', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-watchdog-paralelo.js' },
        { id: 'central_mensagens', nome: 'Central de Mensagens', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-studio-intellisense.js' },
        { id: 'observador_interface', nome: 'Observador de Interface (DOM)', grupo: 'Observadores', arquivo: 'src/mod-automate/runtime/observador-objetos-reativo.js' },
        { id: 'observador_rede_rota', nome: 'Observador de Rede e Rota', grupo: 'Observadores', arquivo: 'src/mod-automate/runtime/observador-rede-rota-main.js' },
        { id: 'observabilidade_otel', nome: 'Observabilidade (OTel/SLA)', grupo: 'Observadores', arquivo: 'src/mod-automate/runtime/observabilidade-otel.js' },
        { id: 'copia_monitor_dom', nome: 'Monitor de DOM da Cópia', grupo: 'Observadores', arquivo: 'src/mod-copia/copia-monitor-dom.js' },
        { id: 'monitor_painel_ui', nome: 'Painel UI do Monitor', grupo: 'Observadores', arquivo: 'src/mod-automate/automate-monitor-painel-ui.js' },
        /* 2. Infraestrutura, Concorrência & Resiliência */
        { id: 'offscreen_host', nome: 'Host Offscreen Unificado', grupo: 'Infraestrutura', arquivo: 'src/lib/lib-offscreen.js' },
        { id: 'coordenador_paralelo', nome: 'Coordenador Mestre-Escravo', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/coordenador-paralelo-mestre-escravo.js' },
        { id: 'orquestrador_isolates', nome: 'Orquestrador de Isolates', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/orquestrador-isolates.js' },
        { id: 'barramento_protocolo', nome: 'Barramento de Protocolo', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/barramento-protocolo.js' },
        { id: 'sincronizacao_web', nome: 'Sincronização Web', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/sincronizacao-web.js' },
        { id: 'signals_reativos', nome: 'Signals Reativos', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/signals-reativos.js' },
        { id: 'self_healing_locators', nome: 'Auto-Cura de Seletores', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/self-healing-locators.js' },
        { id: 'web_resilient_engine', nome: 'Motor Web Resiliente', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/web-resilient-engine.js' },
        { id: 'nucleo_failback_ci', nome: 'Núcleo Failback & CI', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/nucleo-failback-ci.js' },
        { id: 'replay_debugger', nome: 'Replay Debugger / Time-Travel', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/replay-debugger.js' },
        { id: 'automatos_statechart', nome: 'Autômatos (Statecharts/FSM)', grupo: 'Infraestrutura', arquivo: 'src/mod-automate/runtime/automatos-statechart.js' },
        /* 3. Motores de Compilação, Execução & Ponte MV3 */
        { id: 'pipeline_compilacao', nome: 'Pipeline de Compilação', grupo: 'Motores', arquivo: 'src/mod-automate/compiler/pipeline-linguagem.js' },
        { id: 'motor_fluxo', nome: 'Motor de Fluxo Declarativo', grupo: 'Motores', arquivo: 'src/mod-automate/automate-motor-fluxo.js' },
        { id: 'interpretador_ast', nome: 'Interpretador AST Nativo', grupo: 'Motores', arquivo: 'src/mod-automate/runtime/interpretador-ast.js' },
        { id: 'pipe_engine', nome: 'Pipe Engine (592 Funções)', grupo: 'Motores', arquivo: 'src/mod-automate/runtime/pipe-engine.js' },
        { id: 'pipe_mv3_bridge', nome: 'Ponte MV3 (Bridge)', grupo: 'Motores', arquivo: 'src/mod-automate/runtime/pipe-mv3-bridge.js' },
        { id: 'ponte_wit_webidl', nome: 'Ponte WIT / WebIDL', grupo: 'Motores', arquivo: 'src/mod-automate/runtime/ponte-wit-webidl.js' },
        /* 4. Núcleo & Módulos Funcionais */
        { id: 'lib_config', nome: 'Configuração & Perfis', grupo: 'Módulos', arquivo: 'src/lib-config/lib-config.js' },
        { id: 'lib_ui_tela', nome: 'Serviço UI Top-Layer', grupo: 'Módulos', arquivo: 'src/lib/lib-ui-tela.js' },
        { id: 'mod_copia', nome: 'Seleção/Cópia Inteligente', grupo: 'Módulos', arquivo: 'src/mod-copia/mod-copia.js' },
        { id: 'mod_colar', nome: 'Módulo Colar', grupo: 'Módulos', arquivo: 'src/mod-colar/mod-colar.js' },
        { id: 'mod_produt', nome: 'Produtividade / Pomodoro', grupo: 'Módulos', arquivo: 'src/mod-produt/mod-produt.js' },
        { id: 'mod_navegador', nome: 'Gestão de Navegador/Abas', grupo: 'Módulos', arquivo: 'src/mod-navegador/mod-navegador.js' },
        { id: 'mod_anti_ampulheta', nome: 'Anti-Ampulheta Judicial', grupo: 'Módulos', arquivo: 'src/mod-anti-ampulheta/mod-anti-ampulheta.js' },
        { id: 'mod_xpath', nome: 'Inspetor XPath', grupo: 'Módulos', arquivo: 'src/mod-XPath/mod-xpath.js' },
        { id: 'mod_input', nome: 'Input (Mouse/Atalhos)', grupo: 'Módulos', arquivo: 'src/mod-input/mod-input.js' },
        { id: 'mod_fullscreen', nome: 'Tela Cheia (Fullscreen)', grupo: 'Módulos', arquivo: 'src/mod-fullscreen/mod-fullscreen.js' },
        { id: 'mod_manut', nome: 'Manutenção & Cookies', grupo: 'Módulos', arquivo: 'src/mod-manut/mod-manut.js' }
    ]);

    function _comTimeout(fnOuProm, ms, rotulo = 'health_timeout') {
        return Promise.race([
            Promise.resolve().then(() => (typeof fnOuProm === 'function' ? fnOuProm() : fnOuProm)),
            new Promise((_, rej) => setTimeout(() => rej(new Error(rotulo)), Math.max(200, Number(ms) || TIMEOUT_SONDA_MS)))
        ]);
    }

    function _classificarSeBugProprio(dados = {}) {
        if (dados.ehBugProprio === true || dados.categoriaErro === 'bug_proprio') return true;
        if (dados.ehBugProprio === false || dados.categoriaErro === 'erro_funcional') return false;
        const cod = String(dados.codigo || '').toUpperCase();
        const msg = String(dados.mensagem || '');
        if (/^(?:CONTRATO_|PERMISSAO_|WDT_TIMEOUT|WATCHDOG_TRAVADO|WDT_PARALELO_FECHAMENTO|SELETOR_|TIMEOUT_|REDE_)/.test(cod)) return false;
        if (/BUG_INTERNO|EXCEPTION|UNCAUGHT|STACK_OVERFLOW/i.test(cod)) return true;
        if (/\b(?:TypeError|ReferenceError|RangeError|SyntaxError|Maximum call stack|Cannot read properties of)\b/.test(msg)) return true;
        return false;
    }

    function _normalizarIdModulo(origemRaw = '') {
        const o = String(origemRaw || '').trim().toLowerCase();
        if (!o) return 'health_central';
        if (CATALOGO_39_MODULOS.some((m) => m.id === o)) return o;
        if (o.includes('health')) return 'health_central';
        if (o.includes('watchdog_paralelo')) return 'watchdog_paralelo';
        if (o.includes('watchdog')) return 'watchdog_primario';
        if (o.includes('observer') || o.includes('barramento')) return 'observer_barramento';
        if (o.includes('intellisense') || o.includes('central')) return 'central_mensagens';
        if (o.includes('offscreen')) return 'offscreen_host';
        if (o.includes('interface') || o.includes('reativo')) return 'observador_interface';
        if (o.includes('pipe_mv3') || o.includes('bridge')) return 'pipe_mv3_bridge';
        if (o.includes('pipe')) return 'pipe_engine';
        if (o.includes('ast') || o.includes('interpretador')) return 'interpretador_ast';
        if (o.includes('compil') || o.includes('parser') || o.includes('lexer')) return 'pipeline_compilacao';
        if (o.includes('fluxo') || o.includes('motor')) return 'motor_fluxo';
        if (o.includes('pomodoro') || o.includes('produt')) return 'mod_produt';
        if (o.includes('copia')) return 'mod_copia';
        if (o.includes('colar')) return 'mod_colar';
        if (o.includes('navegador')) return 'mod_navegador';
        if (o.includes('xpath')) return 'mod_xpath';
        return 'monitor_global';
    }

    const NULL_HEALTH_CENTRAL = Object.freeze({
        inicializar: async () => false,
        vincularDependencias: () => false,
        registrarSondaAtiva: () => false,
        receberRelatoPassivo: () => null,
        executarSondagemParalela: async () => ({ estado: 'inativo', modulos: [] }),
        supervisionarWatchdogs: async () => ({ ok: false }),
        obterInventarioModulos: () => [],
        obterResumo: () => ({ estado: 'inativo', totalModulos: 0, totalFuncionais: 0, totalRodando: 0, totalComBugProprio: 0 })
    });

    class JusGovHealthCentral {
        static get NULL_OBJECT() {
            return NULL_HEALTH_CENTRAL;
        }

        static get CATALOGO() {
            return CATALOGO_39_MODULOS;
        }

        constructor(opcoes = {}) {
            this._monitorGlobal = opcoes.monitorGlobal || null;
            this._watchdogParalelo = opcoes.watchdogParalelo || null;
            this._observer = opcoes.observer || null;
            this._recuperadoresWatchdog = { primario: null, paralelo: null, observer: null, monitor: null, interfaceUi: null };
            this._sondasAtivas = new Map();
            this._modulos = new Map();
            this._cicloEmAndamento = false;
            this._supervisaoWdtEmAndamento = false;
            this._profundidadeRelato = 0;
            this._totalCiclosAtivos = 0;
            this._totalRelatosPassivos = 0;
            this._totalRecuperacoesWatchdog = 0;
            this._recupsWdtJanela = [];
            this._ultimoCicloTs = 0;
            this._inicializado = false;
            this._uidsRecebidosHealth = new Map();

            CATALOGO_39_MODULOS.forEach((m) => {
                this._modulos.set(m.id, {
                    id: m.id,
                    nome: m.nome,
                    grupo: m.grupo,
                    arquivo: m.arquivo,
                    funcional: true,
                    rodando: m.id === 'health_central',
                    ultimoHeartbeatTs: m.id === 'health_central' ? Date.now() : 0,
                    ultimaSondaTs: 0,
                    totalBugsProprios: 0,
                    ultimoBugProprioTs: 0,
                    ultimoBugProprioMsg: '',
                    totalErrosFuncionais: 0,
                    ultimoErroFuncionalTs: 0,
                    ultimoErroFuncionalMsg: ''
                });
            });
        }

        vincularDependencias({ monitorGlobal, watchdogParalelo, observer, recuperarWatchdogPrimario, recuperarWatchdogParalelo, recuperarObserver, recuperarMonitorGlobal } = {}) {
            try {
                if (monitorGlobal) this._monitorGlobal = monitorGlobal;
                if (watchdogParalelo) this._watchdogParalelo = watchdogParalelo;
                if (observer) this._observer = observer;
                else if (this._monitorGlobal && this._monitorGlobal.observer) this._observer = this._monitorGlobal.observer;
                if (typeof recuperarWatchdogPrimario === 'function') this._recuperadoresWatchdog.primario = recuperarWatchdogPrimario;
                if (typeof recuperarWatchdogParalelo === 'function') this._recuperadoresWatchdog.paralelo = recuperarWatchdogParalelo;
                if (typeof recuperarObserver === 'function') this._recuperadoresWatchdog.observer = recuperarObserver;
                if (typeof recuperarMonitorGlobal === 'function') this._recuperadoresWatchdog.monitor = recuperarMonitorGlobal;
                if (this._observer && typeof this._observer.registrarReceptorModulo === 'function') {
                    this._observer.registrarReceptorModulo('health_central', (env) => {
                        if (!env || !env.payload) return;
                        if (env.eventoUid && this._uidsRecebidosHealth.has(env.eventoUid)) return;
                        if (env.eventoUid) {
                            this._uidsRecebidosHealth.set(env.eventoUid, Date.now());
                            if (this._uidsRecebidosHealth.size > 300) {
                                const k0 = this._uidsRecebidosHealth.keys().next().value;
                                if (k0) this._uidsRecebidosHealth.delete(k0);
                            }
                        }
                        this.receberRelatoPassivo(env.payload.moduloId || env.origem, Object.assign({ eventoUid: env.eventoUid, eventHash: env.eventHash }, env.payload));
                    });
                }
                return true;
            } catch (_) {
                return false;
            }
        }

        async inicializar() {
            if (this._inicializado) return true;
            this._inicializado = true;
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session && typeof chrome.storage.session.get === 'function') {
                    const st = await chrome.storage.session.get([CHAVE_STORAGE]).catch(() => ({}));
                    const salvo = st && st[CHAVE_STORAGE];
                    if (salvo && salvo.bugs && typeof salvo.bugs === 'object') {
                        Object.keys(salvo.bugs).forEach((id) => {
                            const reg = this._modulos.get(id);
                            const b = salvo.bugs[id];
                            if (reg && b) {
                                reg.totalBugsProprios = Number(b.totalBugsProprios || 0);
                                reg.ultimoBugProprioTs = Number(b.ultimoBugProprioTs || 0);
                                reg.ultimoBugProprioMsg = String(b.ultimoBugProprioMsg || '');
                                reg.totalErrosFuncionais = Number(b.totalErrosFuncionais || 0);
                                reg.ultimoErroFuncionalTs = Number(b.ultimoErroFuncionalTs || 0);
                                reg.ultimoErroFuncionalMsg = String(b.ultimoErroFuncionalMsg || '');
                            }
                        });
                    }
                }
            } catch (_) { }
            return true;
        }

        _persistirSeguro() {
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session && typeof chrome.storage.session.set === 'function') {
                    const bugs = {};
                    this._modulos.forEach((r, id) => {
                        if (r.totalBugsProprios > 0 || r.totalErrosFuncionais > 0) {
                            bugs[id] = {
                                totalBugsProprios: r.totalBugsProprios,
                                ultimoBugProprioTs: r.ultimoBugProprioTs,
                                ultimoBugProprioMsg: r.ultimoBugProprioMsg,
                                totalErrosFuncionais: r.totalErrosFuncionais,
                                ultimoErroFuncionalTs: r.ultimoErroFuncionalTs,
                                ultimoErroFuncionalMsg: r.ultimoErroFuncionalMsg
                            };
                        }
                    });
                    chrome.storage.session.set({ [CHAVE_STORAGE]: { bugs, ts: Date.now() } }).catch(() => { });
                }
            } catch (_) { }
        }

        /**
         * Registra uma sonda ativa (pull) para um módulo específico.
         */
        registrarSondaAtiva(moduloId, fnSonda) {
            try {
                const id = _normalizarIdModulo(moduloId);
                if (typeof fnSonda !== 'function') return false;
                this._sondasAtivas.set(id, fnSonda);
                return true;
            } catch (_) {
                return false;
            }
        }

        /**
         * Recebe relatos PASSIVOS (push) de qualquer módulo (heartbeat, bug próprio, erro funcional).
         * Protegido contra reentrância/stackoverflow e informa automaticamente o Watchdog Paralelo.
         */
        receberRelatoPassivo(moduloIdRaw, dados = {}) {
            if (this._profundidadeRelato >= 4) return null;
            this._profundidadeRelato++;
            try {
                const id = _normalizarIdModulo(moduloIdRaw || dados.moduloId || dados.origem);
                let reg = this._modulos.get(id);
                if (!reg) {
                    reg = {
                        id, nome: id, grupo: 'Outros', arquivo: '',
                        funcional: true, rodando: false, ultimoHeartbeatTs: 0, ultimaSondaTs: 0,
                        totalBugsProprios: 0, ultimoBugProprioTs: 0, ultimoBugProprioMsg: '',
                        totalErrosFuncionais: 0, ultimoErroFuncionalTs: 0, ultimoErroFuncionalMsg: ''
                    };
                    this._modulos.set(id, reg);
                }
                const ts = Number(dados.ts || Date.now());
                this._totalRelatosPassivos++;
                if (typeof dados.funcional === 'boolean') reg.funcional = dados.funcional;
                if (typeof dados.rodando === 'boolean') reg.rodando = dados.rodando;
                if (dados.heartbeat || dados.rodando) reg.ultimoHeartbeatTs = ts;

                const ehBug = _classificarSeBugProprio(dados);
                if (ehBug) {
                    reg.totalBugsProprios++;
                    reg.ultimoBugProprioTs = ts;
                    reg.ultimoBugProprioMsg = String(dados.mensagem || 'Bug interno no módulo').slice(0, 400);
                    this._persistirSeguro();
                    /* ADR-123: Informa descoberta ao Watchdog Paralelo (via principal direta + via secundária no módulo de comunicação) */
                    if (dados.origem !== 'watchdog_paralelo') {
                        const evUidH = dados.eventoUid || `hc_${Date.now().toString(36)}_${id}`;
                        let okDireto = false;
                        try {
                            if (this._watchdogParalelo && typeof this._watchdogParalelo.registrarFechamentoIndevido === 'function') {
                                const rW = this._watchdogParalelo.registrarFechamentoIndevido(id, `bug_proprio_detectado: ${reg.ultimoBugProprioMsg}`, { categoria: reg.grupo, recuperado: false, eventoUid: evUidH });
                                okDireto = Boolean(rW);
                            }
                        } catch (_) { okDireto = false; }
                        if (!okDireto && this._observer && typeof this._observer.enviarComunicacao === 'function') {
                            this._observer.enviarComunicacao({
                                origem: 'health_central',
                                destino: 'watchdog_paralelo',
                                acao: 'registrar_fechamento_indevido',
                                eventoUid: evUidH,
                                payload: { id, motivo: `bug_proprio_detectado: ${reg.ultimoBugProprioMsg}`, categoria: reg.grupo }
                            });
                        }
                    }
                } else if (dados.ehErroFuncional || (dados.mensagem && !dados.heartbeat && dados.ehBugProprio !== true)) {
                    reg.totalErrosFuncionais++;
                    reg.ultimoErroFuncionalTs = ts;
                    reg.ultimoErroFuncionalMsg = String(dados.mensagem || '').slice(0, 400);
                    this._persistirSeguro();
                }
                return reg;
            } catch (_) {
                return null;
            } finally {
                this._profundidadeRelato = Math.max(0, this._profundidadeRelato - 1);
            }
        }

        /**
         * Watchdog do Watchdog: verifica ativamente `watchdog_primario` e `watchdog_paralelo`,
         * reativando-os caso tenham caído, com proteção de backoff contra loop de reinicialização.
         */
        async supervisionarWatchdogs() {
            if (this._supervisaoWdtEmAndamento) return { ok: true, puladoPorLock: true };
            this._supervisaoWdtEmAndamento = true;
            try {
                const agora = Date.now();
                this._recupsWdtJanela = this._recupsWdtJanela.filter((t) => (agora - t) < JANELA_BACKOFF_MS);
                const podeRecup = this._recupsWdtJanela.length < MAX_RECUP_WDT_JANELA;
                let recuperados = 0;

                const checarWdt = async (idWdt, vivoAtual, fnRecup) => {
                    const regW = this._modulos.get(idWdt);
                    if (regW) {
                        regW.ultimaSondaTs = agora;
                        regW.funcional = Boolean(vivoAtual);
                        regW.rodando = Boolean(vivoAtual);
                        if (vivoAtual) regW.ultimoHeartbeatTs = agora;
                    }
                    if (!vivoAtual && podeRecup && typeof fnRecup === 'function') {
                        this._recupsWdtJanela.push(agora);
                        try {
                            const okR = await _comTimeout(() => fnRecup(), TIMEOUT_RECUP_WDT_MS, 'recup_wdt_timeout');
                            if (okR) {
                                recuperados++;
                                this._totalRecuperacoesWatchdog++;
                                if (regW) { regW.funcional = true; regW.rodando = true; regW.ultimoHeartbeatTs = Date.now(); }
                            }
                        } catch (eR) {
                            this.receberRelatoPassivo(idWdt, { ehBugProprio: true, codigo: 'BUG_INTERNO_WDT_RECUP', mensagem: String((eR && eR.message) || eR) });
                        }
                    }
                };

                await Promise.allSettled([
                    checarWdt('watchdog_primario', Boolean(this._monitorGlobal && this._monitorGlobal.watchdog), this._recuperadoresWatchdog.primario),
                    checarWdt('watchdog_paralelo', Boolean(this._watchdogParalelo), this._recuperadoresWatchdog.paralelo)
                ]);

                return { ok: true, recuperados, totalRecuperacoesWatchdog: this._totalRecuperacoesWatchdog };
            } catch (_) {
                return { ok: false };
            } finally {
                this._supervisaoWdtEmAndamento = false;
            }
        }

        /**
         * Executa sondagem ATIVA multi-paralela em lotes (`Promise.allSettled`) de todos os módulos
         * registrados, supervisiona os Watchdogs e publica o estado consolidado no Observer.
         */
        /**
         * ADR-121: Watchdog Duplo para Comunicação e Observação (`observer_barramento`, `monitor_global`,
         * `central_mensagens`, `observador_interface`, `barramento_protocolo`), coordenado por lock +
         * `recoveryHash` compartilhado (`self.__jusgovRecoveryLocks`) para evitar colisão com o Watchdog Paralelo.
         */
        async supervisionarComunicacaoEObservacao() {
            const agora = Date.now();
            const locksGlob = (root && (root.__jusgovRecoveryLocks || (root.__jusgovRecoveryLocks = new Map()))) || null;
            const checarAlvoCom = async (idAlvo, vivoAtual, fnRecup) => {
                const reg = this._modulos.get(idAlvo);
                if (reg) {
                    reg.ultimaSondaTs = agora;
                    reg.funcional = Boolean(vivoAtual);
                    reg.rodando = Boolean(vivoAtual);
                    if (vivoAtual) reg.ultimoHeartbeatTs = agora;
                }
                if (!vivoAtual && typeof fnRecup === 'function') {
                    const lockEx = locksGlob && locksGlob.get(idAlvo);
                    if (lockEx && (agora - lockEx.ts) < 10000) return { id: idAlvo, puladoPorLockDuplo: true };
                    const recHash = `${idAlvo}:${Math.floor(agora / 15000)}`;
                    if (locksGlob) locksGlob.set(idAlvo, { ts: agora, recHash, dono: 'health_central' });
                    try {
                        const okR = await _comTimeout(() => fnRecup(), TIMEOUT_RECUP_WDT_MS, `recup_${idAlvo}_timeout`);
                        if (okR) {
                            this._totalRecuperacoesWatchdog++;
                            if (reg) { reg.funcional = true; reg.rodando = true; reg.ultimoHeartbeatTs = Date.now(); }
                        }
                        return { id: idAlvo, recuperado: Boolean(okR), recHash };
                    } catch (eC) {
                        this.receberRelatoPassivo(idAlvo, { ehBugProprio: true, codigo: 'BUG_INTERNO_COM_RECUP', mensagem: String((eC && eC.message) || eC) });
                        return { id: idAlvo, recuperado: false };
                    } finally {
                        try { if (locksGlob) locksGlob.delete(idAlvo); } catch (_) { }
                    }
                }
                return { id: idAlvo, ok: Boolean(vivoAtual) };
            };

            const resLista = await Promise.allSettled([
                checarAlvoCom('monitor_global', Boolean(this._monitorGlobal), this._recuperadoresWatchdog.monitor),
                checarAlvoCom('observer_barramento', Boolean(this._observer || (this._monitorGlobal && this._monitorGlobal.observer)), this._recuperadoresWatchdog.observer)
            ]);
            return { ok: true, verificados: resLista.length };
        }

        async executarSondagemParalela(snapshotExterno = {}) {
            if (this._cicloEmAndamento) return this.obterResumo();
            this._cicloEmAndamento = true;
            try {
                const agora = Date.now();
                this._ultimoCicloTs = agora;
                this._totalCiclosAtivos++;
                const regSelf = this._modulos.get('health_central');
                if (regSelf) { regSelf.funcional = true; regSelf.rodando = true; regSelf.ultimoHeartbeatTs = agora; regSelf.ultimaSondaTs = agora; }

                /* 1) Watchdog do Watchdog + Watchdog Duplo de Comunicação e Observação (em paralelo) */
                await Promise.allSettled([this.supervisionarWatchdogs(), this.supervisionarComunicacaoEObservacao()]);

                /* 2) Aplica snapshot externo (ex.: Service Worker) */
                if (snapshotExterno && typeof snapshotExterno === 'object') {
                    Object.keys(snapshotExterno).forEach((id) => {
                        const reg = this._modulos.get(id);
                        const ext = snapshotExterno[id];
                        if (reg && ext) {
                            if (typeof ext.funcional === 'boolean') reg.funcional = ext.funcional;
                            if (typeof ext.rodando === 'boolean') reg.rodando = ext.rodando;
                            if (ext.ultimoHeartbeatTs) reg.ultimoHeartbeatTs = Math.max(reg.ultimoHeartbeatTs, Number(ext.ultimoHeartbeatTs));
                            reg.ultimaSondaTs = agora;
                        }
                    });
                }

                /* 3) Executa sondas ativas registradas em lotes multi-paralelos */
                const entradas = Array.from(this._sondasAtivas.entries());
                for (let i = 0; i < entradas.length; i += LOTE_SONDA_PARALELA) {
                    const lote = entradas.slice(i, i + LOTE_SONDA_PARALELA);
                    await Promise.allSettled(lote.map(async ([id, fnSonda]) => {
                        const reg = this._modulos.get(id);
                        try {
                            const r = await _comTimeout(() => fnSonda(), TIMEOUT_SONDA_MS, `sonda_${id}_timeout`);
                            if (reg) {
                                reg.ultimaSondaTs = Date.now();
                                if (typeof r === 'boolean') { reg.funcional = r; reg.rodando = r; }
                                else if (r && typeof r === 'object') {
                                    if (typeof r.funcional === 'boolean') reg.funcional = r.funcional;
                                    if (typeof r.rodando === 'boolean') reg.rodando = r.rodando;
                                    if (r.rodando) reg.ultimoHeartbeatTs = Date.now();
                                }
                            }
                            if (reg && !reg.funcional && this._watchdogParalelo && typeof this._watchdogParalelo.registrarFechamentoIndevido === 'function') {
                                this._watchdogParalelo.registrarFechamentoIndevido(id, 'sonda_health_inativo', { categoria: reg.grupo });
                            }
                        } catch (eS) {
                            this.receberRelatoPassivo(id, { ehBugProprio: true, codigo: 'BUG_INTERNO_SONDA', mensagem: String((eS && eS.message) || eS) });
                        }
                    }));
                }

                /* 4) Alimenta Watchdog Paralelo informando que o Health Central está vivo */
                try {
                    if (this._watchdogParalelo && typeof this._watchdogParalelo.alimentarProcesso === 'function') {
                        this._watchdogParalelo.alimentarProcesso('health_central', { categoria: 'nucleo' });
                    }
                } catch (_) { }

                const resumo = this.obterResumo();
                try {
                    if (this._observer && typeof this._observer.publicar === 'function') {
                        this._observer.publicar('telemetria', { origem: 'health_central', resumoHealth: resumo });
                    }
                } catch (_) { }
                return resumo;
            } catch (_) {
                return this.obterResumo();
            } finally {
                this._cicloEmAndamento = false;
            }
        }

        obterInventarioModulos() {
            return Array.from(this._modulos.values()).map((r) => Object.assign({}, r));
        }

        _formatarDataHoraLocal(ts) {
            const n = Number(ts || 0);
            if (!Number.isFinite(n) || n <= 0) return '';
            const d = new Date(n);
            const p2 = (v) => String(v).padStart(2, '0');
            return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
        }

        /* Status publico datado+hora do Health sobre erros atuais e historicos (ARQ-131) */
        _garantirEstadoTriade() {
            if (!this._triade) {
                this._triade = {
                    self: 'health',
                    prioridade: 1,
                    modo: 'ativo+passivo',
                    pares: {
                        watchdog: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' },
                        comunicador: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' }
                    }
                };
            }
            return this._triade;
        }

        receberSinalTriade(origem, payload = {}) {
            const tr = this._garantirEstadoTriade();
            const k = String(origem || '').toLowerCase();
            if (tr.pares[k]) {
                tr.pares[k].ultimoPassivoTs = Date.now();
                tr.pares[k].ok = payload.ok !== false;
                tr.pares[k].ultimoTipo = String(payload.tipo || 'sinal');
            }
            return { ok: true, self: 'health', prioridade: 1 };
        }

        executarSondaAtivaTriade(forcar = false) {
            const JANELA_PASSIVA_OK_MS = 15000;
            const tr = this._garantirEstadoTriade();
            const g = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window);
            const agora = Date.now();
            const wdt = g.JusGovInstanciaWatchdogParalelo;
            if (!forcar && tr.pares.watchdog.ok && (agora - tr.pares.watchdog.ultimoPassivoTs) < JANELA_PASSIVA_OK_MS) {
                tr.sondasPoupadas = (tr.sondasPoupadas || 0) + 1;
            } else
            if (wdt && typeof wdt.receberSinalTriade === 'function') {
                wdt.receberSinalTriade('health', { tipo: 'ping_ativo', prioridade: 1, ok: true });
                tr.pares.watchdog.ultimoAtivoTs = agora;
                tr.pares.watchdog.ok = true;
            } else if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'AUTOMATE_WATCHDOG_STATUS_PUBLICO', origemTriade: 'health' }, (r) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    tr.pares.watchdog.ultimoAtivoTs = Date.now();
                    tr.pares.watchdog.ok = Boolean(r);
                });
            }
            const com = g.JusGovComunicacaoUi;
            if (com && typeof com.receberSinalTriade === 'function') {
                com.receberSinalTriade('health', { tipo: 'ping_ativo', prioridade: 1, ok: true });
                tr.pares.comunicador.ultimoAtivoTs = agora;
                tr.pares.comunicador.ok = true;
            }
            return this.obterStatusTriade();
        }

        obterStatusTriade() {
            return this._garantirEstadoTriade();
        }

        obterStatusPublicoErros() {
            const agora = Date.now();
            if (this._cacheStatusPubErr && (agora - (this._cacheStatusPubErrTs || 0)) < 2000) return this._cacheStatusPubErr;
            const lista = this.obterInventarioModulos();
            let totalErrosAtivos = 0;
            let totalErrosHistoricos = 0;
            let ultimoErroTs = 0;
            let ultimoErroResumo = '';
            const modulosComErro = [];
            lista.forEach((m) => {
                const bugs = Number(m.totalBugsProprios || 0);
                const funcs = Number(m.totalErrosFuncionais || 0);
                const erroAtivo = !m.funcional || Boolean(m.ultimoErroMsg && bugs > 0);
                if (erroAtivo) totalErrosAtivos++;
                totalErrosHistoricos += bugs + funcs;
                const tsM = Number(m.ultimoErroTs || m.ultimaSondaTs || 0);
                if ((bugs > 0 || funcs > 0 || !m.funcional) && tsM >= ultimoErroTs) {
                    ultimoErroTs = tsM || agora;
                    ultimoErroResumo = String(m.ultimoErroMsg || m.id || 'erro');
                }
                if (bugs > 0 || funcs > 0 || !m.funcional) {
                    modulosComErro.push({
                        id: m.id,
                        totalBugsProprios: bugs,
                        totalErrosFuncionais: funcs,
                        ultimoErroMsg: String(m.ultimoErroMsg || ''),
                        ultimoErroFmt: this._formatarDataHoraLocal(tsM),
                        ultimoErroIso: tsM > 0 ? new Date(tsM).toISOString() : ''
                    });
                }
            });
            this._cacheStatusPubErrTs = agora;
            this._cacheStatusPubErr = {
                haErrosAtivos: totalErrosAtivos > 0,
                triade: this.obterStatusTriade(),
                houveErros: totalErrosHistoricos > 0 || Number(this._totalRelatosPassivos || 0) > 0,
                totalErrosAtivos,
                totalErrosHistoricos,
                ultimoErroTs,
                ultimoErroIso: ultimoErroTs > 0 ? new Date(ultimoErroTs).toISOString() : '',
                ultimoErroFmt: this._formatarDataHoraLocal(ultimoErroTs),
                ultimoErroResumo,
                verificadoEmTs: agora,
                verificadoEmIso: new Date(agora).toISOString(),
                verificadoEmFmt: this._formatarDataHoraLocal(agora),
                modulosComErro
            };
            return this._cacheStatusPubErr;
        }

        obterResumo() {
            const lista = this.obterInventarioModulos();
            const totalFuncionais = lista.filter((m) => m.funcional).length;
            const totalRodando = lista.filter((m) => m.rodando).length;
            const totalComBugProprio = lista.filter((m) => m.totalBugsProprios > 0).length;
            return {
                estado: totalComBugProprio > 0 ? 'atencao' : 'saudavel',
                totalModulos: lista.length,
                totalFuncionais,
                totalRodando,
                totalComBugProprio,
                totalCiclosAtivos: this._totalCiclosAtivos,
                totalRelatosPassivos: this._totalRelatosPassivos,
                totalRecuperacoesWatchdog: this._totalRecuperacoesWatchdog,
                ultimoCicloTs: this._ultimoCicloTs,
                verificadoEmFmt: this._formatarDataHoraLocal(Date.now()),
                statusPublicoErros: this.obterStatusPublicoErros()
            };
        }
    }

    return JusGovHealthCentral;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_health_central";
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
            origem: "src/mod-automate/automate-health-central.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
