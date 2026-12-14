/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-monitor-global.js
- Hash: fbcf5eacb5ee990a3b24db567fd0611a
- Sign: 388848f3d0c1e3bb0d1131f60fc8827305f8ae1bd33866e62e529bb03d7038d1
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-monitor-global.js
 * - Classe Exportada: JusGovAutomateMonitorGlobal (UMD/IIFE)
 * - Responsabilidade: Núcleo Mestre de Monitoramento Global Sempre Ativo.
 *   Centraliza estado de sessões ativas/dormindo, diagnósticos/erros do compilador
 *   e do runtime, saúde do Auto-Watchdog e publicação seletiva via Padrão Observador
 *   para Minipopup, Opções, Ministatus e Studio (com zero sobrecarga de CPU quando
 *   o Studio estiver fechado).
 * - Referências: ADR-012, ADR-013, ARQ-23, ARQ-28.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(
            require('./automate-barramento-observer.js'),
            require('./automate-watchdog.js'),
            require('./runtime/observabilidade-otel.js')
        );
    } else {
        root.JusGovAutomateMonitorGlobal = factory(
            root.JusGovAutomateBarramentoObserver,
            root.JusGovAutomateWatchdog,
            root.JusGovAutomateObservabilidade
        );
    }
}(typeof self !== 'undefined' ? self : this, function (ObserverCls, WatchdogCls, ObsCls) {
    'use strict';

    /**
     * Coordenador Mestre e Fonte Única de Verdade do módulo de automação.
     */
    /* ADR-116: Severidade padrão Linux syslogd (RFC 5424 — 8 níveis 0..7) */
    const SYSLOG_NIVEIS = Object.freeze([
        Object.freeze({ nivel: 0, sigla: 'EMERG', nome: 'emerg', rotuloPt: 'Emergência', cor: '#dc2626' }),
        Object.freeze({ nivel: 1, sigla: 'ALERT', nome: 'alert', rotuloPt: 'Alerta Crítico', cor: '#ea580c' }),
        Object.freeze({ nivel: 2, sigla: 'CRIT', nome: 'crit', rotuloPt: 'Crítico', cor: '#ef4444' }),
        Object.freeze({ nivel: 3, sigla: 'ERR', nome: 'err', rotuloPt: 'Erro', cor: '#f87171' }),
        Object.freeze({ nivel: 4, sigla: 'WARNING', nome: 'warning', rotuloPt: 'Aviso', cor: '#f59e0b' }),
        Object.freeze({ nivel: 5, sigla: 'NOTICE', nome: 'notice', rotuloPt: 'Notificação', cor: '#38bdf8' }),
        Object.freeze({ nivel: 6, sigla: 'INFO', nome: 'info', rotuloPt: 'Info', cor: '#10b981' }),
        Object.freeze({ nivel: 7, sigla: 'DEBUG', nome: 'debug', rotuloPt: 'Depuração', cor: '#94a3b8' })
    ]);

    const SYSLOG_TIPOS = Object.freeze({
        LOG_EMERG: 'emerg', EMERG: 'emerg',
        LOG_ALERT: 'alert', ALERT: 'alert',
        LOG_CRIT: 'crit', CRIT: 'crit',
        LOG_ERR: 'err', ERR: 'err',
        LOG_WARNING: 'warning', WARNING: 'warning',
        LOG_NOTICE: 'notice', NOTICE: 'notice',
        LOG_INFO: 'info', INFO: 'info',
        LOG_DEBUG: 'debug', DEBUG: 'debug'
    });

    const MAPA_ALIASES_SYSLOG = Object.freeze({
        '0': 0, emerg: 0, log_emerg: 0, emergency: 0, emergencia: 0, panic: 0, fatal: 0,
        '1': 1, alert: 1, log_alert: 1, alerta_critico: 1,
        '2': 2, crit: 2, log_crit: 2, critical: 2, critico: 2,
        '3': 3, err: 3, log_err: 3, error: 3, erro: 3,
        '4': 4, warning: 4, log_warning: 4, warn: 4, aviso: 4, alerta: 4,
        '5': 5, notice: 5, log_notice: 5, notificacao: 5,
        '6': 6, info: 6, log_info: 6, informativo: 6, ok: 6, success: 6, sucesso: 6,
        '7': 7, debug: 7, log_debug: 7, depuracao: 7, trace: 7
    });

    function normalizarSeveridadeSyslog(sevRaw) {
        if (sevRaw && typeof sevRaw === 'object') {
            if (typeof sevRaw.nivel === 'number') return normalizarSeveridadeSyslog(sevRaw.nivel);
            if (typeof sevRaw.nome === 'string') return normalizarSeveridadeSyslog(sevRaw.nome);
            if (typeof sevRaw.sigla === 'string') return normalizarSeveridadeSyslog(sevRaw.sigla);
        }
        if (typeof sevRaw === 'number' && Number.isFinite(sevRaw)) {
            return SYSLOG_NIVEIS[Math.max(0, Math.min(7, Math.floor(sevRaw)))];
        }
        const s = String(sevRaw || 'err').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (Object.prototype.hasOwnProperty.call(MAPA_ALIASES_SYSLOG, s)) {
            return SYSLOG_NIVEIS[MAPA_ALIASES_SYSLOG[s]];
        }
        return SYSLOG_NIVEIS[3];
    }

    const CATALOGO_MODULOS_SISTEMA = Object.freeze([
        /* 1. Observadores, Monitores & Supervisores */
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

    function _classificarSeBugProprio(diag = {}) {
        if (diag.ehBugProprio === true || diag.categoriaErro === 'bug_proprio') return true;
        if (diag.ehBugProprio === false || diag.categoriaErro === 'erro_funcional') return false;
        const cod = String(diag.codigo || '').toUpperCase();
        const msg = String(diag.mensagem || '');
        if (/^(?:CONTRATO_|PERMISSAO_|WDT_TIMEOUT|WATCHDOG_TRAVADO|WDT_PARALELO_FECHAMENTO|SELETOR_|TIMEOUT_|REDE_)/.test(cod)) {
            return false;
        }
        if (/BUG_INTERNO|EXCEPTION|UNCAUGHT|STACK_OVERFLOW/i.test(cod)) return true;
        if (/\b(?:TypeError|ReferenceError|RangeError|SyntaxError|Maximum call stack|Cannot read properties of)\b/.test(msg)) return true;
        return false;
    }

    function _mapearOrigemParaModuloId(origemRaw = '') {
        const o = String(origemRaw || '').trim().toLowerCase();
        if (!o) return 'monitor_global';
        if (CATALOGO_MODULOS_SISTEMA.some((m) => m.id === o)) return o;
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

    class JusGovAutomateMonitorGlobal {
        static get SYSLOG() { return SYSLOG_TIPOS; }
        static get SYSLOG_NIVEIS() { return SYSLOG_NIVEIS; }
        static normalizarSeveridade(sev) { return normalizarSeveridadeSyslog(sev); }
        static get NULL_OBJECT() {
            return Object.freeze({ registrarDiagnostico: () => null, registrarResultadoExecucao: () => null, registrarAlertaAutoCura: () => null, publicarEstadoSessao: () => null, publicarResultadoCompilacao: () => null, obterResumoSaude: () => ({ ts: 0, estado: null, errosRecentes: [] }) });
        }
        constructor(opcoes = {}) {
            this.observer = opcoes.observer || (typeof ObserverCls === 'function' ? new ObserverCls() : null);
            this.watchdog = opcoes.watchdog || (typeof WatchdogCls === 'function' ? new WatchdogCls({ observer: this.observer }) : null);
            if (this.watchdog && this.observer && typeof this.watchdog.definirObserver === 'function') {
                this.watchdog.definirObserver(this.observer);
            }
            this.observabilidade = opcoes.observabilidade || (typeof ObsCls === 'function' ? new ObsCls() : null);
            this._ultimoEstado = { executando: [], dormindo: [], totalExecutando: 0, totalDormindo: 0, ts: 0 };
            this._ultimoAstPorContexto = new Map();
            this._codigosSilenciados = new Set();
            this._dedupRecente = new Map();
            this._profundidadeDiag = 0;
            this._saudeModulos = new Map();
            CATALOGO_MODULOS_SISTEMA.forEach((m) => {
                this._saudeModulos.set(m.id, {
                    id: m.id, nome: m.nome, grupo: m.grupo, arquivo: m.arquivo,
                    funcional: true, rodando: false, ultimoHeartbeatTs: 0,
                    totalBugsProprios: 0, ultimoBugProprioTs: 0, ultimoBugProprioMsg: '',
                    totalErrosFuncionais: 0, ultimoErroFuncionalTs: 0, ultimoErroFuncionalMsg: ''
                });
            });
            this._inicializado = false;
        }

        /**
         * Inicializa e hidrata o Monitoramento Global e seu Auto-Watchdog.
         */
        async inicializar() {
            if (this._inicializado) return true;
            this._inicializado = true;
            if (this.watchdog && typeof this.watchdog.hidratarDeSessao === 'function') {
                await this.watchdog.hidratarDeSessao();
            }
            return true;
        }

        /**
         * Conecta uma porta Chrome MV3 aplicando assinatura seletiva conforme o perfil do consumidor.
         */
        conectarConsumidorPorta(port, perfil = 'popup', filtro = null) {
            if (!this.observer) return null;
            const id = this.observer.registrarPorta(port, perfil, filtro);
            if (this.watchdog) this.watchdog.alimentar('monitor_core', { origem: 'porta:' + perfil });
            return id;
        }

        /**
         * Publica novo snapshot consolidado de sessões ativas e dormindo no tópico 'estado'.
         */
        publicarEstadoSessoes(estadoConsolidado) {
            const snap = Object.assign({
                executando: [],
                dormindo: [],
                totalExecutando: 0,
                totalDormindo: 0,
                ts: Date.now()
            }, estadoConsolidado || {});
            snap.totalExecutando = Array.isArray(snap.executando) ? snap.executando.length : 0;
            snap.totalDormindo = Array.isArray(snap.dormindo) ? snap.dormindo.length : 0;
            this._ultimoEstado = snap;

            if (this.watchdog) {
                this.watchdog.alimentar('monitor_core', { origem: 'publicar_estado' });
                snap.executando.forEach((s) => {
                    if (!s || !s.chave) return;
                    this.watchdog.alimentar(`sessao:${s.chave}`, {
                        tipo: 'worker_sessao',
                        contextoId: s.contextoId || '',
                        tabId: Number(s.tabOrigemId || 0),
                        status: s.estado === 'pausada' ? 'pausado' : 'ativo'
                    });
                });
            }

            if (this.observer) {
                this.observer.publicar('estado', snap);
            }
            return snap;
        }

        /**
         * Registra heartbeat explícito de um worker/aba em execução no Auto-Watchdog.
         */
        registrarHeartbeatWorker(chaveWorker, meta = {}) {
            if (!this.watchdog) return null;
            this.watchdog.alimentar('monitor_core', { origem: 'heartbeat_worker' });
            return this.watchdog.alimentar(chaveWorker, Object.assign({ tipo: 'worker_aba' }, meta));
        }

        /**
         * Remove worker encerrado do Watchdog para evitar falso positivo de timeout.
         */
        encerrarSupervisaoWorker(chaveWorker) {
            if (this.watchdog) this.watchdog.removerAlvo(chaveWorker);
        }

        /**
         * Ingere erro ou aviso estruturado (Lexer, Parser, Semântico, Watchdog ou Runtime)
         * e publica no barramento para Opções, Studio e histórico de depuração.
         */
        registrarDiagnostico(diag = {}) {
            if (this._profundidadeDiag >= 4) return null;
            this._profundidadeDiag++;
            try { return this._registrarDiagnosticoInterno(diag); } catch (_) { return null; } finally { this._profundidadeDiag = Math.max(0, this._profundidadeDiag - 1); }
        }

        _registrarDiagnosticoInterno(diag = {}) {
            const sevObj = normalizarSeveridadeSyslog(diag.syslogNivel !== undefined ? diag.syslogNivel : diag.severidade);
            const codigo = String(diag.codigo || 'ERR_GENERICO');
            /* Permite silenciar apenas códigos não-críticos (syslog >= 3 e nunca ROOT-00) */
            if (sevObj.nivel >= 3 && !codigo.includes('ROOT00') && this._codigosSilenciados.has(codigo)) {
                return null;
            }
            const agora = Date.now();
            const ctxId = String(diag.contextoId || '');
            const msgBruta = String(diag.mensagem || 'Falha não especificada');
            const msg = msgBruta.length > 1200 ? (msgBruta.slice(0, 1200) + '...') : msgBruta;
            const ehBugProprio = _classificarSeBugProprio(diag);
            const modIdAlvo = _mapearOrigemParaModuloId(diag.moduloId || diag.origem);
            this.registrarEventoModulo(modIdAlvo, {
                ehBugProprio,
                ehErroFuncional: !ehBugProprio && (sevInfo.nivel <= 4),
                mensagem: msg,
                ts: Date.now()
            });
            const chaveDedup = `${codigo}|${ctxId}|${msg}`;
            const ant = this._dedupRecente.get(chaveDedup);
            if (ant && (agora - ant.ts) <= 1500) {
                ant.ocorrencias = (ant.ocorrencias || 1) + 1;
                ant.ts = agora;
                return ant;
            }
            const registro = {
                ts: agora,
                origem: String(diag.origem || 'runtime'),
                fase: String(diag.fase || 'execucao'),
                severidade: sevObj.nome,
                syslogNivel: sevObj.nivel,
                syslogSigla: sevObj.sigla,
                syslogRotulo: sevObj.rotuloPt,
                codigo,
                mensagem: msg,
                ocorrencias: 1,
                arquivo: String(diag.arquivo || ''),
                linha: Number(diag.linha || 0),
                coluna: Number(diag.coluna || 0),
                contextoId: ctxId,
                tabId: Number(diag.tabId || 0),
                stack: Array.isArray(diag.stack) ? diag.stack.slice(0, 20) : []
            };
            this._dedupRecente.set(chaveDedup, registro);
            if (this._dedupRecente.size > 120) {
                const primK = this._dedupRecente.keys().next().value;
                if (primK) this._dedupRecente.delete(primK);
            }
            if (this.observer) {
                this.observer.publicar('erros', registro);
                if (this.observer.possuiAssinantes('debug')) {
                    this.observer.publicar('debug', { tipo: 'diagnostico', registro });
                }
            }
            return registro;
        }

        silenciarCodigo(codigo, silenciar = true) {
            const c = String(codigo || '').trim();
            if (!c || c.includes('ROOT00')) return false;
            if (silenciar) this._codigosSilenciados.add(c);
            else this._codigosSilenciados.delete(c);
            return true;
        }

        limparSilenciados() {
            this.#codigosSilenciados.clear();
            return true;
        }

        limparFila(topico = 'erros') {
            if (!this.observer) return false;
            if (topico === 'todas') {
                this.observer.limparFila('erros');
                this.observer.limparFila('telemetria');
                this._dedupRecente.clear();
                return true;
            }
            if (topico === 'erros') this._dedupRecente.clear();
            return this.observer.limparFila(topico);
        }

        resetarCircuitBreaker(contextoId = '') {
            if (!this.observabilidade || typeof this.observabilidade.resetarCircuitBreaker !== 'function') return false;
            return this.observabilidade.resetarCircuitBreaker(contextoId);
        }

        /**
         * Publica telemetria fina de passo/evento SOMENTE quando há consumidor ativo (ex.: Studio ou Ministatus),
         * garantindo zero consumo extra de CPU durante o runtime puro.
         */
        publicarTelemetriaSeAssinado(evento) {
            if (!this.observer || !this.observer.possuiAssinantes('telemetria')) return false;
            this.observer.publicar('telemetria', evento);
            return true;
        }

        /**
         * Registra saída de compilação da Camada 1 (tokens, AST, tabela de símbolos e diagnósticos)
         * e distribui para assinantes do Studio.
         */
        publicarResultadoCompilacao(contextoId, resumoCompilacao) {
            const id = String(contextoId || 'padrao');
            const payload = Object.assign({ contextoId: id, ts: Date.now() }, resumoCompilacao || {});
            this._ultimoAstPorContexto.set(id, payload);
            if (this.observer) {
                this.observer.publicar('ast', payload);
                const erros = Array.isArray(payload.erros) ? payload.erros : [];
                erros.slice(0, 15).forEach((e) => {
                    this.registrarDiagnostico({
                        origem: 'compilador_camada1',
                        fase: e.fase || 'sintatico',
                        severidade: 'erro',
                        codigo: e.codigo || 'COMP_ERRO',
                        mensagem: e.mensagem || '',
                        arquivo: payload.arquivo || (id + '.md'),
                        linha: Number(e.linha || 0),
                        coluna: Number(e.coluna || 0),
                        contextoId: id
                    });
                });
            }
            return payload;
        }

        /**
         * Executa ciclo periódico do Auto-Watchdog e retorna relatório de saúde unificado.
         */
        async executarCicloWatchdog(callbacks = {}) {
            if (!this.watchdog) return null;
            return await this.watchdog.verificarVivacidade(callbacks);
        }

        /**
         * Retorna painel consolidado de saúde do Monitoramento Global, Watchdog, Observer e últimos erros.
         */
        /**
         * Registra resultado estruturado de execução na Observabilidade (SLA/P50/P95/Circuit Breaker/IndexedDB)
         * e notifica assinantes de telemetria quando houver consumidores conectados.
         */
        registrarResultadoExecucao(res = {}) {
            if (!this.observabilidade) return null;
            const reg = this.observabilidade.registrarResultadoExecucao(res);
            this.publicarTelemetriaSeAssinado({ tipo: 'resultado_execucao', registro: reg });
            return reg;
        }

        /**
         * Registra recuperação de seletor via Auto-Cura Semântica (Self-Healing) para exibição no Studio/Opções.
         */
        registrarAlertaAutoCura(alerta = {}) {
            if (!this.observabilidade) return null;
            const reg = this.observabilidade.registrarAlertaAutoCura(alerta);
            this.registrarDiagnostico({
                origem: 'self_healing',
                fase: 'localizacao',
                severidade: 'aviso',
                codigo: 'SH_SELETOR_CURADO',
                mensagem: `Seletor "${reg.seletorOriginal}" recuperado via auto-cura (nota ${reg.pontuacao}); sugestão: ${reg.seletorSugerido}`,
                contextoId: reg.contextoId
            });
            return reg;
        }

        exportarResultadosCsv() {
            return this.observabilidade ? this.observabilidade.exportarResultadosCsv() : '';
        }

        registrarEventoModulo(moduloId, dados = {}) {
            try {
                const id = _mapearOrigemParaModuloId(moduloId);
                let reg = this._saudeModulos.get(id);
                if (!reg) {
                    reg = {
                        id, nome: id, grupo: 'Outros', arquivo: '',
                        funcional: true, rodando: false, ultimoHeartbeatTs: 0,
                        totalBugsProprios: 0, ultimoBugProprioTs: 0, ultimoBugProprioMsg: '',
                        totalErrosFuncionais: 0, ultimoErroFuncionalTs: 0, ultimoErroFuncionalMsg: ''
                    };
                    this._saudeModulos.set(id, reg);
                }
                const ts = Number(dados.ts || Date.now());
                if (typeof dados.funcional === 'boolean') reg.funcional = dados.funcional;
                if (typeof dados.rodando === 'boolean') reg.rodando = dados.rodando;
                if (dados.heartbeat) reg.ultimoHeartbeatTs = ts;
                if (dados.ehBugProprio) {
                    reg.totalBugsProprios++;
                    reg.ultimoBugProprioTs = ts;
                    reg.ultimoBugProprioMsg = String(dados.mensagem || 'Bug interno registrado').slice(0, 400);
                } else if (dados.ehErroFuncional) {
                    reg.totalErrosFuncionais++;
                    reg.ultimoErroFuncionalTs = ts;
                    reg.ultimoErroFuncionalMsg = String(dados.mensagem || '').slice(0, 400);
                }
                return reg;
            } catch (_) {
                return null;
            }
        }

        obterInventarioModulosOnline(snapshotExterno = {}) {
            const lista = [];
            this._saudeModulos.forEach((reg, id) => {
                const ext = (snapshotExterno && snapshotExterno[id]) || {};
                const funcional = typeof ext.funcional === 'boolean' ? ext.funcional : reg.funcional;
                const rodando = typeof ext.rodando === 'boolean' ? ext.rodando : reg.rodando;
                lista.push({
                    id: reg.id,
                    nome: reg.nome,
                    grupo: reg.grupo,
                    arquivo: reg.arquivo,
                    funcional,
                    rodando,
                    ultimoHeartbeatTs: Math.max(Number(reg.ultimoHeartbeatTs || 0), Number(ext.ultimoHeartbeatTs || 0)),
                    totalBugsProprios: reg.totalBugsProprios,
                    ultimoBugProprioTs: reg.ultimoBugProprioTs,
                    ultimoBugProprioMsg: reg.ultimoBugProprioMsg,
                    totalErrosFuncionais: reg.totalErrosFuncionais,
                    ultimoErroFuncionalTs: reg.ultimoErroFuncionalTs,
                    ultimoErroFuncionalMsg: reg.ultimoErroFuncionalMsg
                });
            });
            return lista;
        }

        obterResumoSaude() {
            const contagemPorSeveridade = { emerg: 0, alert: 0, crit: 0, err: 0, warning: 0, notice: 0, info: 0, debug: 0 };
            const filaErros = (this._observer && typeof this._observer.obterFila === 'function') ? this._observer.obterFila('erros') : [];
            (Array.isArray(filaErros) ? filaErros : []).forEach((it) => {
                const nm = normalizarSeveridadeSyslog(it && (it.syslogNivel !== undefined ? it.syslogNivel : it.severidade)).nome;
                if (Object.prototype.hasOwnProperty.call(contagemPorSeveridade, nm)) contagemPorSeveridade[nm]++;
            });
            return {
                contagemPorSeveridade,
                ts: Date.now(),
                estado: this._ultimoEstado,
                watchdog: this.watchdog ? this.watchdog.obterResumoSaude() : null,
                observer: this.observer ? this.observer.obterEstatisticasConexoes() : null,
                observabilidade: this.observabilidade ? this.observabilidade.obterResumoMetricas() : null,
                codigosSilenciados: Array.from(this._codigosSilenciados),
                syslogNiveis: SYSLOG_NIVEIS,
                errosRecentes: this.observer ? this.observer.obterSnapshot('erros').slice(-40) : []
            };
        }
    }

    return JusGovAutomateMonitorGlobal;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_monitor_global";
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
            origem: "src/mod-automate/automate-monitor-global.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
