/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Núcleo Base (Offscreen Unificado Modular)
- Origem: src/cfg/offscreen.js
- Hash: a5a0a4771655910aff46416e2d0b169b
- Sign: 3d836757734fa87507928e0e230dd804b3dca10cdb12a0e449d6921c3a8be06d
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/offscreen.js
 * - Classe Exportada: JusGovOffscreenHost (self.JusGovOffscreenHost)
 * - Responsabilidade: Roteador interno do Offscreen Document unificado com carregamento
 *   preguiçoso (lazy-loading) de submódulos locais empacotados:
 *   - 'pomodoro': carrega `../mod-produt/produt-audio-offscreen.js` (beeps PC Speaker);
 *   - 'automate': carrega compilador/motor CSP-safe (`ast.js`, `lexer.js`, `parser.js`,
 *     `ir-ast-normalizada.js`, `otimizador.js`, `signals-reativos.js`, `replay-debugger.js`,
 *     `interpretador-ast.js`) para execução isolada em segundo plano sem `eval` e sem `'unsafe-eval'`.
 * - Referências: ROOT-00 (Prioridade -99), ROOT-22 (Safe-Delete), ADR-059, ARQ-90.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.JusGovOffscreenHost = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('offscreen');

    const SCRIPTS_POR_MODULO = Object.freeze({
        pomodoro: [
            '../mod-produt/produt-audio-offscreen.js'
        ],
        supervisao: [
            '../mod-kernel/kernel-supervisor.js',
            '../mod-kernel/kernel-supervisor-fachadas.js',
            '../mod-kernel/kernel-memoria.js',
            '../mod-kernel/kernel-resiliencia-clone.js',
            '../mod-kernel/mod-kernel.js'
        ],

        automate: [
            '../mod-automate/compiler/lexer.js',
            '../mod-automate/compiler/ast.js',
                '../mod-automate/compiler/ast-visual-adapter.js',
            '../mod-automate/compiler/parser.js',
            '../mod-automate/compiler/normalizador-sintaxe.js',
  '../mod-automate/compiler/tradutor-importacao.js',
            '../mod-automate/compiler/otimizador.js',
            '../mod-automate/compiler/tipos.js',
            '../mod-automate/compiler/semantico.js',
            '../mod-automate/compiler/ir-ast-normalizada.js',
            '../mod-automate/compiler/analisador-cfg-ssa.js',
            '../mod-automate/runtime/signals-reativos.js',
            '../mod-automate/runtime/stdlib-crypto-nativo.js',
            '../mod-automate/runtime/stdlib-matriz-engine.js',
            '../mod-automate/runtime/stdlib-ajuda-introspeccao.js',
            '../mod-automate/runtime/stdlib-crypto-ambiente.js',
            '../mod-automate/runtime/pipe-engine.js',
            '../mod-automate/runtime/pipe-engine-async.js',
            '../mod-automate/runtime/barramento-protocolo.js',
            '../mod-automate/runtime/ponte-wit-contexto.js',
            '../lib/lib-calendario-feriados.js',
            '../lib/lib-valor-extenso.js',
            '../mod-automate/runtime/storage-db-bridge.js',
            '../mod-automate/runtime/ponte-wit-webidl.js',
            '../mod-automate/runtime/automatos-statechart.js',
            '../mod-automate/runtime/pipe-mv3-bridge.js',
            '../mod-automate/automate-parser-md.js',
            '../mod-automate/automate-contextos.js',
            '../mod-automate/runtime/replay-debugger.js',
            '../mod-automate/runtime/automate-scheduler.js',
            '../mod-automate/runtime/interpretador-ast.js'
        ]
    });

    /* Classe JusGovOffscreenHost: encapsula a logica e o estado de jus gov offscreen host */
    class JusGovOffscreenHost {
        #carregados = new Set();
        #promessasCarga = new Map();
        #scriptsInjetados = new Set();
        #iniciadoEm = Date.now();
        #tarefasExecutadas = 0;
        #emAndamento = 0;
        #totalErros = 0;
        #workerNucleoHost = null;
        #schedulerAutomate = null;

        /* Rotina auxiliar: carregar script local */
        _carregarScriptLocal(caminhoRel) {
            if (this.#scriptsInjetados.has(caminhoRel)) return Promise.resolve(true);
            if (typeof document === 'undefined' || !document.head) return Promise.resolve(false);
            return new Promise((resolve) => {
                const sc = document.createElement('script');
                sc.src = caminhoRel;
                sc.async = false;
                sc.onload = () => { this.#scriptsInjetados.add(caminhoRel); resolve(true); };
                sc.onerror = () => resolve(false); /* ROOT-22 Safe-Delete: módulo ausente não trava outros */
                document.head.appendChild(sc);
            });
        }

        /* Obter Ou Iniciar Worker Nucleo no escopo do modulo */
        _obterOuIniciarWorkerNucleo() {
            if (!this.#workerNucleoHost && root && typeof root.JusGovWorkerNucleoHost === 'function') {
                this.#workerNucleoHost = new root.JusGovWorkerNucleoHost();
                this.#workerNucleoHost.iniciar();
            }
            return this.#workerNucleoHost;
        }

        /* Rotina auxiliar: garantir modulo carregado */
        async garantirModuloCarregado(moduloId) {
            const id = String(moduloId || '').trim().toLowerCase();
            if (!id || !Object.prototype.hasOwnProperty.call(SCRIPTS_POR_MODULO, id)) {
                return { ok: false, motivo: 'modulo_desconhecido' };
            }
            if (this.#carregados.has(id)) return { ok: true, jaCarregado: true };
            if (this.#promessasCarga.has(id)) return await this.#promessasCarga.get(id);

            const prom = (async () => {
                const lista = SCRIPTS_POR_MODULO[id];
                let okTodos = true;
                for (let i = 0; i < lista.length; i++) {
                    const ok = await this._carregarScriptLocal(lista[i]);
                    if (!ok) okTodos = false;
                }
                if (okTodos) this.#carregados.add(id);
                return { ok: okTodos, carregados: lista.length };
            })();
            this.#promessasCarga.set(id, prom);
            try {
                return await prom;
            } finally {
                this.#promessasCarga.delete(id);
            }
        }

        /* Executa rotina operacional: executar automate isolado */
        async executarAutomateIsolado(msg) {
            const carga = await this.garantirModuloCarregado('automate');
            if (!carga.ok) return { ok: false, erro: 'Módulo automate indisponível no Offscreen (Safe-Delete).' };
            const InterpCls = root && root.JusGovMarcaInterpretadorAst;
            const IrCls = root && root.JusGovMarcaIrAstNormalizada;
            const ParserCls = root && root.JusGovMarcaParser;
            if (typeof InterpCls !== 'function') return { ok: false, erro: 'Interpretador AST indisponível.' };

            let unidade = msg.unidadeIrAst || null;
            const NormCls = root && root.JusGovMarcaNormalizadorSintaxe;
            const dialetoOff = String(msg.dialeto || 'marca').toLowerCase();
            if (!unidade && msg.codigoFonte && typeof IrCls === 'function' && typeof ParserCls === 'function') {
                const fonteOff = String(msg.codigoFonte);
                const codNormOff = NormCls ? NormCls.normalizarLinhasParaCompilador(fonteOff.split(/\r?\n/), dialetoOff).linhas.join('\n') : fonteOff;
                const pr = new ParserCls().analisarCodigo(codNormOff, { arquivo: msg.arquivo || 'offscreen.marca' });
                if (pr && pr.erros && pr.erros.length > 0) return { ok: false, erro: pr.erros[0].mensagem, erros: pr.erros };
                unidade = new IrCls().construirUnidadeNormalizada(pr.ast, { arquivo: msg.arquivo || 'offscreen.marca' });
            }
            if (!unidade) return { ok: false, erro: 'Unidade AST/IR ou código ausente.' };

            const modo = String(msg.modoExecucao || 'modo1_interpretado');
            const motor = new InterpCls({ modoExecucao: modo, limitePassosSeguranca: Number(msg.maxPassos || 25000) });
            const estado = Object.assign({}, msg.estado || {});
            const res = await motor.executarUnidade(unidade, {
                contextoId: msg.contextoId || 'offscreen_isolado',
                modoExecucao: modo,
                variaveisContexto: estado,
                constantes: msg.constantes || {},
                variaveisFuncao: msg.variaveisFuncao || [],
                variaveisLocais: msg.variaveisLocais || [],
                maxGas: Number(msg.maxGas || 0),
                maxTempoMs: msg.maxTempoMs !== undefined ? Number(msg.maxTempoMs) : 5000,
                capturarTrilha: Boolean(msg.capturarTrilha)
            });
            return Object.assign({ offscreenIsolado: true, estadoAtualizado: res.variaveis || estado }, res);
        }

        /* Executa rotina operacional: processar mensagem */
        async processarMensagem(msg) {
            if (!msg || typeof msg !== 'object') return null;
            this.#emAndamento++;
            this.#tarefasExecutadas++;
            try { return await this._processarMensagemInterno(msg); } catch (eP) { this.#totalErros++; throw eP; } finally { this.#emAndamento = Math.max(0, this.#emAndamento - 1); }
        }

        /* Executa rotina operacional: processar mensagem interno */
        async _processarMensagemInterno(msg) {
            if (msg.acao === 'OFFSCREEN_PING') {
                const wkH = this._obterOuIniciarWorkerNucleo();
                return {
                    ok: true,
                    modulosCarregados: Array.from(this.#carregados),
                    uptimeMs: Math.max(0, Date.now() - this.#iniciadoEm),
                    tarefasExecutadas: this.#tarefasExecutadas,
                    emAndamento: this.#emAndamento,
                    totalErros: this.#totalErros,
                    nucleoWorkerReal: Boolean(wkH && wkH.emThreadWorkerReal)
                };
            }
            /* ADR-138: Web Worker Obrigatorio do Nucleo (Comunicacao, UI, Watchdog, Health, Monitor, Dockers, Sincronismo + Keepalive) */
            if (msg.acao === 'OFFSCREEN_NUCLEO_WORKER_STATUS') {
                const wkH = this._obterOuIniciarWorkerNucleo();
                if (!wkH) return { ok: false, erro: 'WorkerNucleoHost indisponivel no Offscreen' };
                return await wkH.obterStatus();
            }
            if (msg.acao === 'OFFSCREEN_NUCLEO_WORKER_EXEC') {
                const wkH = this._obterOuIniciarWorkerNucleo();
                if (!wkH) return { ok: false, erro: 'WorkerNucleoHost indisponivel no Offscreen' };
                const plW = msg.payload || {};
                const modAlvo = plW.moduloId || msg.dockerId || '';
                if (modAlvo && typeof wkH.enviarParaWorkerDinamico === 'function') {
                    return await wkH.enviarParaWorkerDinamico(modAlvo, msg.tipoComando || 'STATUS', plW, { timeoutMs: msg.timeoutMs || 6000 });
                }
                return await wkH.enviarComando(msg.tipoComando || 'STATUS', plW, { timeoutMs: msg.timeoutMs || 6000 });
            }
            if (msg.acao === 'OFFSCREEN_NUCLEO_WORKER_ESCALAR') {
                const wkH = this._obterOuIniciarWorkerNucleo();
                if (!wkH || typeof wkH.escalarWorkerDinamico !== 'function') return { ok: false, erro: 'WorkerNucleoHost indisponivel' };
                return wkH.escalarWorkerDinamico(msg.dockerId || 'modulo', { ehNucleo: Boolean(msg.ehNucleo), ttlMs: Number(msg.ttlMs || 30000) });
            }
            if (msg.acao === 'OFFSCREEN_KEEPALIVE_AVALIAR') {
                const wkH = this._obterOuIniciarWorkerNucleo();
                if (!wkH) return { ok: false, erro: 'WorkerNucleoHost indisponivel' };
                return await wkH.enviarComando('KEEPALIVE_AVALIAR', msg.payload || {});
            }
            /* ADR-122 / ROOT-41: Segunda Via (Espelho Offscreen) direto no Supervisor Unificado */
            if (msg.acao === 'OFFSCREEN_SUPERVISAO_SYNC') {
                try {
                    const cargaSup = await this.garantirModuloCarregado('supervisao');
                    const SupCls = root && root.JusGovAutomateSupervisor;
                    if (!this._instSupOff && typeof SupCls === 'function') {
                        this._instSupOff = (typeof SupCls.obterGlobal === 'function') ? SupCls.obterGlobal() : new SupCls();
                    }
                    if (msg.snapshotSw && this._instSupOff && typeof this._instSupOff.receberRelatoPassivo === 'function') {
                        Object.keys(msg.snapshotSw).forEach((idM) => {
                            try { this._instSupOff.receberRelatoPassivo(idM, msg.snapshotSw[idM]); } catch (_) { }
                        });
                    }
                    if (this._instSupOff && typeof this._instSupOff.alimentarProcesso === 'function') {
                        this._instSupOff.alimentarProcesso('service_worker_principal', { nome: 'Service Worker (Via 1)', categoria: 'nucleo', nuncaFechar: true });
                    }
                    let workerSync = null;
                    try {
                        const wkSup = this._obterOuIniciarWorkerNucleo();
                        if (wkSup) workerSync = await wkSup.enviarComando('MONITOR_SYNC_ROOT', { snapshotSw: msg.snapshotSw || {} });
                    } catch (_) { }
                    const resumoSup = this._instSupOff && typeof this._instSupOff.obterResumo === 'function' ? this._instSupOff.obterResumo() : null;
                    return {
                        ok: true,
                        via: 'offscreen_segunda_via',
                        cargaOk: Boolean(cargaSup && cargaSup.ok),
                        nucleoWorkerSync: workerSync,
                        healthEspelho: resumoSup,
                        watchdogEspelho: resumoSup && resumoSup.watchdogParalelo ? resumoSup.watchdogParalelo : null,
                        observerEspelho: resumoSup && resumoSup.observer ? resumoSup.observer : null
                    };
                } catch (errSup) {
                    /* Failback isolado: erro na supervisão espelho nunca derruba Pomodoro, Clipboard ou Automate */
                    return { ok: false, via: 'offscreen_segunda_via', erro: String((errSup && errSup.message) || errSup) };
                }
            }
            if (msg.acao === 'OFFSCREEN_TOCAR_BEEP_POMODORO') {
                const carga = await this.garantirModuloCarregado('pomodoro');
                if (!carga.ok) return { ok: false, erro: 'Módulo pomodoro indisponível.' };
                const ClsAudio = root && root.JusGovProdutAudioPcSpeaker;
                if (typeof ClsAudio === 'function') {
                    if (!this._instAudio) this._instAudio = new ClsAudio();
                    const ok = this._instAudio.tocarPadrao(msg.intensidade || 'suave', msg.padraoAlarme || 'BEEP_CURTO');
                    return { ok: Boolean(ok) };
                }
                return { ok: false, erro: 'Sintetizador indisponível.' };
            }
            if (msg.acao === 'OFFSCREEN_AUTOMATE_EXECUTAR_AST') {
                return await this.executarAutomateIsolado(msg);
            }
            if (typeof msg.acao === 'string' && msg.acao.startsWith('OFFSCREEN_AUTOMATE_')) {
                const carga = await this.garantirModuloCarregado('automate');
                if (!carga.ok) return { ok: false, erro: 'Módulo automate indisponível no Offscreen (Safe-Delete).' };
                if (!this.#schedulerAutomate && root && typeof root.JusGovAutomateScheduler === 'function') {
                    this.#schedulerAutomate = new root.JusGovAutomateScheduler({
                        enviarSw: (pay) => new Promise((res) => { try { _comEnviarRuntime(pay, (r) => res(r || { ok: false })); } catch (_) { res({ ok: false }); } })
                    });
                }
                if (!this.#schedulerAutomate) return { ok: false, erro: 'AutomateScheduler indisponível no Offscreen.' };
                return await this.#schedulerAutomate.tratarMensagemCoordenador(msg);
            }
            /* ADR-109 / BUG-183: Gravação silenciosa na área de transferência no contexto privilegiado da extensão (imune à Permissions-Policy da página) */
            if (msg.acao === 'OFFSCREEN_COPIAR_CLIPBOARD') {
                try {
                    const txtOff = String(msg.texto ?? '');
                    const htmlOff = String(msg.html ?? '');
                    const extrasOff = (msg.extras && typeof msg.extras === 'object') ? msg.extras : {};
                    if (htmlOff) {
                        let copiouEv = false;
                        const onCopy = (ev) => {
                            if (ev && ev.clipboardData) {
                                ev.clipboardData.setData('text/html', htmlOff);
                                ev.clipboardData.setData('text/plain', txtOff);
                                Object.keys(extrasOff).forEach((m) => { try { if (extrasOff[m]) ev.clipboardData.setData(m, extrasOff[m]); } catch (_) { } });
                                ev.preventDefault();
                                copiouEv = true;
                            }
                        };
                        document.addEventListener('copy', onCopy, { capture: true, once: true });
                        let okCmd = false;
                        try { okCmd = Boolean(document.execCommand('copy')); } finally { document.removeEventListener('copy', onCopy, { capture: true }); }
                        if (okCmd || copiouEv) return { ok: true, via: 'offscreen_html' };
                    }
                    const ta = document.createElement('textarea');
                    ta.value = txtOff;
                    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
                    /* CYC-07: Monta textarea temporaria na raiz HTML */
                    (document.documentElement || document.body).appendChild(ta);
                    ta.focus();
                    ta.select();
                    let okTxt = false;
                    try { okTxt = Boolean(document.execCommand('copy')); } finally { ta.remove(); }
                    return { ok: okTxt, via: 'offscreen_texto' };
                } catch (errClip) {
                    return { ok: false, erro: String((errClip && errClip.message) || errClip) };
                }
            }
            /* ADR-115: Tarefas Offscreen sob demanda do Pipe Engine (DOMParser, XML, Canvas/Crop, PDF fallback BT..ET, Áudio, TTS e Worker isolado) */
            if (msg.acao === 'OFFSCREEN_PIPE_TASK') {
                const tipoT = String(msg.taskType || '').trim().toLowerCase();
                const pl = (msg.payload && typeof msg.payload === 'object') ? msg.payload : { value: msg.payload };
                try {
                    if (tipoT === 'parse_html_text') {
                        const docH = new DOMParser().parseFromString(String(pl.html ?? pl.value ?? ''), 'text/html');
                        if (pl.selector) { const elS = docH.querySelector(pl.selector); return elS ? elS.textContent.trim() : null; }
                        return (docH.body && docH.body.textContent ? docH.body.textContent : '').replace(/\s+/g, ' ').trim();
                    }
                    if (tipoT === 'parse_xml') {
                        const docX = new DOMParser().parseFromString(String(pl.xml ?? pl.value ?? ''), 'application/xml');
                        if (docX.querySelector('parsererror')) throw new Error('XML inválido.');
                        const toJ = (no) => {
                            if (no.nodeType === 3) return no.nodeValue.trim();
                            const o = {};
                            if (no.attributes && no.attributes.length) { o['@attributes'] = {}; for (let i = 0; i < no.attributes.length; i++) o['@attributes'][no.attributes[i].name] = no.attributes[i].value; }
                            const chs = Array.from(no.childNodes).filter((n) => n.nodeType !== 3 || n.nodeValue.trim() !== '');
                            if (chs.length === 1 && chs[0].nodeType === 3) return Object.keys(o).length ? Object.assign(o, { '#text': chs[0].nodeValue.trim() }) : chs[0].nodeValue.trim();
                            chs.forEach((c) => { const k = c.nodeName, v = toJ(c); if (o[k] !== undefined) { if (!Array.isArray(o[k])) o[k] = [o[k]]; o[k].push(v); } else o[k] = v; });
                            return o;
                        };
                        return docX.documentElement ? { [docX.documentElement.nodeName]: toJ(docX.documentElement) } : {};
                    }
                    if (tipoT === 'process_image' || tipoT === 'crop_screenshot') {
                        const cv = document.getElementById('offscreen-canvas') || document.createElement('canvas');
                        const ctxC = cv.getContext('2d', { willReadFrequently: true });
                        const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = String(pl.dataUrl || pl.value || ''); });
                        if (tipoT === 'crop_screenshot' && pl.rect) {
                            const dpr = window.devicePixelRatio || 1;
                            const sx = Math.max(0, Math.round(pl.rect.x * dpr)), sy = Math.max(0, Math.round(pl.rect.y * dpr));
                            const sw = Math.max(1, Math.round(pl.rect.width * dpr)), sh = Math.max(1, Math.round(pl.rect.height * dpr));
                            cv.width = sw; cv.height = sh;
                            ctxC.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
                            const outCrop = cv.toDataURL('image/png');
                            cv.width = 0; cv.height = 0;
                            return outCrop;
                        }
                        let w = img.width, h = img.height;
                        if (pl.maxWidth && w > pl.maxWidth) { const r = pl.maxWidth / w; w = Math.round(w * r); h = Math.round(h * r); }
                        cv.width = w; cv.height = h;
                        ctxC.filter = pl.grayscale ? 'grayscale(100%) contrast(140%)' : 'none';
                        ctxC.drawImage(img, 0, 0, w, h);
                        const outImg = cv.toDataURL(pl.mimeType || 'image/jpeg', pl.quality || 0.9);
                        cv.width = 0; cv.height = 0;
                        return outImg;
                    }
                    if (tipoT === 'parse_pdf') {
                        const b64 = String(pl.base64 ?? pl.value ?? '');
                        const clean = b64.includes(',') ? b64.split(',')[1] : b64;
                        const bin = atob(clean), bytes = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                        if (typeof window !== 'undefined' && window.pdfjsLib && typeof window.pdfjsLib.getDocument === 'function') {
                            const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
                            const pgs = [];
                            for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i); const ct = await pg.getTextContent(); pgs.push(ct.items.map((it) => it.str).join(' ')); }
                            return pgs.join(pl.pageSeparator || '\n--- PÁGINA ---\n');
                        }
                        const latin = new TextDecoder('latin1').decode(bytes);
                        const blocos = [];
                        let mBt; const rxBt = /BT([\s\S]*?)ET/g;
                        while ((mBt = rxBt.exec(latin)) !== null) {
                            let mTj; const rxTj = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
                            while ((mTj = rxTj.exec(mBt[1])) !== null) blocos.push(mTj[1].replace(/\\([()\\])/g, '$1'));
                        }
                        if (blocos.length > 0) return blocos.join(' ').replace(/\s+/g, ' ').trim();
                        throw new Error('PDF comprimido/FlateDecode: empacote pdf.min.js localmente no offscreen.html para extração completa.');
                    }
                    if (tipoT === 'play_beep') {
                        const ACtx = window.AudioContext || window.webkitAudioContext;
                        const ac = new ACtx(), osc = ac.createOscillator(), g = ac.createGain();
                        osc.type = pl.type || 'sine'; osc.frequency.value = Number(pl.frequency || 880); g.gain.value = 0.15;
                        osc.connect(g); g.connect(ac.destination); osc.start();
                        await new Promise((r) => setTimeout(r, Number(pl.durationMs || 250)));
                        osc.stop(); await ac.close().catch(() => { }); return true;
                    }
                    if (tipoT === 'speak_text') {
                        if (!('speechSynthesis' in window)) return false;
                        return await new Promise((res) => { const u = new SpeechSynthesisUtterance(String(pl.text ?? pl.value ?? '')); u.lang = pl.lang || 'pt-BR'; u.rate = Number(pl.rate || 1); u.onend = () => res(true); u.onerror = () => res(false); window.speechSynthesis.speak(u); });
                    }
                    if (tipoT === 'eval_pipe_isolated') {
                        await this.garantirModuloCarregado('automate');
                        const PA = root && root.JusGovMarcaPipeAsync;
                        if (!PA || typeof PA.avaliarPipelineAsync !== 'function') throw new Error('JusGovMarcaPipeAsync indisponível no Offscreen.');
                        return await PA.avaliarPipelineAsync(String(pl.expr || ''), pl.input, { variaveis: pl.vars || {} });
                    }
                    return { ok: false, erro: 'Tarefa offscreen desconhecida: ' + tipoT };
                } catch (errT) {
                    return { ok: false, erro: String((errT && errT.message) || errT) };
                }
            }
            if (msg.destinoOffscreen) {
                return { ok: false, erro: `Acao offscreen nao reconhecida: ${String(msg.acao || 'vazia')}` };
            }
            return null;
        }
    }

    const hostInst = new JusGovOffscreenHost();
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
            if (!msg || (!msg.destinoOffscreen && msg.acao !== 'OFFSCREEN_TOCAR_BEEP_POMODORO' && !(typeof msg.acao === 'string' && msg.acao.startsWith('OFFSCREEN_AUTOMATE_')) && msg.acao !== 'OFFSCREEN_COPIAR_CLIPBOARD' && msg.acao !== 'OFFSCREEN_PIPE_TASK' && msg.acao !== 'OFFSCREEN_PING' && msg.acao !== 'OFFSCREEN_SUPERVISAO_SYNC' && msg.acao !== 'OFFSCREEN_NUCLEO_WORKER_STATUS' && msg.acao !== 'OFFSCREEN_NUCLEO_WORKER_EXEC' && msg.acao !== 'OFFSCREEN_KEEPALIVE_AVALIAR' && msg.acao !== 'OFFSCREEN_NUCLEO_WORKER_ESCALAR')) {
                return false;
            }
            hostInst.processarMensagem(msg)
                .then((r) => { try { sendResponse(r !== null ? r : { ok: false, erro: 'sem_handler_offscreen' }); } catch (_) { } })
                .catch((e) => { try { sendResponse({ ok: false, erro: String((e && e.message) || e) }); } catch (_) { } });
            return true;
        });
    }

    return JusGovOffscreenHost;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "offscreen";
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
            origem: "src/cfg/offscreen.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
