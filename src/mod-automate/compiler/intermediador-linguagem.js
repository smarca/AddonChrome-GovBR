/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/intermediador-linguagem.js
- Hash: 82043ea490bcb4a770342a9677b4cc71
- Sign: ed5e5ff8e70a87fae749ee79366a306f219f782e96415d488d5b1f385fb69bcf
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/intermediador-linguagem.js
 * - Classe Exportada: JusGovMarcaIntermediadorLinguagem (self.JusGovMarcaIntermediadorLinguagem / self.JusGovAutomateLanguageBridge) extends BaseModulo
 * - Responsabilidade: Intermediador reutilizável desacoplado entre Editor (Studio / Fluxograma / Importador),
 *   Definições Externas de Linguagens (.json / .md), Tradutores Multi-Dialeto (15 sub-linguagens),
 *   Validador Estático Pré-Execução (Tipo + Sintaxe + Gramática) e Pipeline Compilador/Runtime.
 * - Referências: ADR-050, ROOT-22 (Safe-Delete / NULL_OBJECT), TB-17, TB-18, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        const Cls = factory(root);
        root.JusGovMarcaIntermediadorLinguagem = Cls;
        root.JusGovAutomateLanguageBridge = Cls;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseModuloFallback {
            constructor(nome) { this._nome = nome || 'IntermediadorLinguagem'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    /* Definição mínima embutida de contingência (ROOT-22: opera mesmo se definicao-linguagem-marca.json for deletado) */
    const DEFINICAO_MARCA_FALLBACK = Object.freeze({
        id: 'marca',
        nome: 'Marca (English Typed Multi-Paradigm Pseudo-Language)',
        versao: '0.0.0-dev',
        idiomaPalavrasChave: 'en',
        fenceCanonica: 'marca',
        sigilos: { variavel: '$', objeto: '@', janela: '#', evento: '%', rotinaSufixo: '()' },
        tiposCanonicos: ['auto', 'any', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabRef', 'error'],
        subLinguagensSuportadas: [
            { id: 'marca', rotulo: 'Marca (Canônica / Inglês)' },
            { id: 'python', rotulo: 'Python' },
            { id: 'javascript', rotulo: 'JavaScript' },
            { id: 'typescript', rotulo: 'TypeScript' },
            { id: 'vbscript', rotulo: 'VBScript / VBA' },
            { id: 'c', rotulo: 'C (ANSI C)' },
            { id: 'cpp', rotulo: 'C++' },
            { id: 'pascal', rotulo: 'Pascal' },
            { id: 'pascal_oo', rotulo: 'Pascal OO / Delphi' },
            { id: 'csharp', rotulo: 'C#' },
            { id: 'java', rotulo: 'Java' },
            { id: 'power_automate', rotulo: 'Power Automate (PAD/Robin)' },
            { id: 'css', rotulo: 'CSS' },
            { id: 'md', rotulo: 'Markdown (.md)' },
            { id: 'json', rotulo: 'JSON' }
        ],
        assinaturasStdLib: {}
    });

    class JusGovMarcaIntermediadorLinguagem extends Base {
        static get NULL_OBJECT() {
            return Object.freeze({
                linguagemAtivaId: 'marca',
                listarLinguagensRegistradas: () => [DEFINICAO_MARCA_FALLBACK],
                obterDefinicaoAtiva: () => DEFINICAO_MARCA_FALLBACK,
                importarParaMarca: (src) => ({ ok: true, dialetoOrigem: 'marca', codigoMarca: String(src || ''), avisos: [] }),
                validarAntesDeExecutar: () => ({ valido: true, erros: [], avisos: [] }),
                formatarParaEditor: (src) => String(src || '')
            });
        }

        constructor(opcoes = {}) {
            super('JusGovMarcaIntermediadorLinguagem');
            this._definicoes = new Map();
            this._definicoes.set('marca', JSON.parse(JSON.stringify(DEFINICAO_MARCA_FALLBACK)));
            this.linguagemAtivaId = String((opcoes && opcoes.linguagemId) || 'marca').toLowerCase();
            this._carregadoExterno = false;
        }

        /**
         * Registra uma definição de linguagem externa a partir de objeto JSON ou texto Markdown (.md)
         * contendo bloco ```json ou metadados YAML/bullet, habilitando suporte multi-linguagem plugável.
         */
        registrarDefinicaoLinguagem(fonteJsonOuMd) {
            if (!fonteJsonOuMd) return { ok: false, erro: 'Definição vazia.' };
            let defObj = null;
            if (typeof fonteJsonOuMd === 'object') {
                defObj = fonteJsonOuMd;
            } else if (typeof fonteJsonOuMd === 'string') {
                const txt = fonteJsonOuMd.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '').trim();
                const mBlocoJson = txt.match(/```json\s*\n([\s\S]*?)```/i);
                const corpoJson = mBlocoJson ? mBlocoJson[1].trim() : txt;
                try {
                    defObj = JSON.parse(corpoJson);
                } catch (_) {
                    /* Parser tolerante de cabeçalho Markdown declarativo (- id: ..., - nome: ..., - fenceCanonica: ...) */
                    const idM = txt.match(/^\s*-\s*id\s*:\s*([A-Za-z0-9_-]+)/im);
                    if (idM) {
                        const nmM = txt.match(/^\s*-\s*nome\s*:\s*(.+)$/im);
                        const fnM = txt.match(/^\s*-\s*fenceCanonica\s*:\s*([A-Za-z0-9_-]+)/im);
                        defObj = Object.assign({}, DEFINICAO_MARCA_FALLBACK, {
                            id: idM[1].trim().toLowerCase(),
                            nome: nmM ? nmM[1].trim() : idM[1].trim(),
                            fenceCanonica: fnM ? fnM[1].trim().toLowerCase() : idM[1].trim().toLowerCase()
                        });
                    }
                }
            }
            if (!defObj || !defObj.id) {
                return { ok: false, erro: 'Definição de linguagem inválida ou sem campo "id".' };
            }
            const idNorm = String(defObj.id).trim().toLowerCase();
            const mesclada = Object.assign({}, DEFINICAO_MARCA_FALLBACK, defObj, { id: idNorm });
            this._definicoes.set(idNorm, mesclada);
            return { ok: true, id: idNorm, definicao: mesclada };
        }

        /**
         * Carrega definição oficial (.json) via Service Worker com failback seguro para a definição embutida (ROOT-22).
         */
        async carregarDefinicaoViaBackground(nomeArquivo = 'definicao-linguagem-marca.json') {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const resp = await new Promise((resolve) => {
                        chrome.runtime.sendMessage({ acao: 'OBTER_ARQUIVO_JSON_ESTATICO', arquivo: nomeArquivo }, (r) => {
                            resolve((chrome.runtime && chrome.runtime.lastError) ? null : r);
                        });
                    });
                    if (resp && resp.ok && resp.dados) {
                        const reg = this.registrarDefinicaoLinguagem(resp.dados);
                        if (reg.ok) this._carregadoExterno = true;
                        return reg;
                    }
                } catch (_) { }
            }
            return { ok: true, id: this.linguagemAtivaId, definicao: this.obterDefinicaoAtiva(), fallbackEmbutido: true };
        }

        listarLinguagensRegistradas() {
            return Array.from(this._definicoes.values());
        }

        definirLinguagemAtiva(id) {
            const k = String(id || '').trim().toLowerCase();
            if (!this._definicoes.has(k)) return false;
            this.linguagemAtivaId = k;
            return true;
        }

        obterDefinicaoAtiva() {
            return this._definicoes.get(this.linguagemAtivaId) || this._definicoes.get('marca') || DEFINICAO_MARCA_FALLBACK;
        }

        /**
         * Intermediador de Importação: aceita código em qualquer uma das 15 sub-linguagens
         * (Python, JS, TS, VBScript, C, C++, Pascal, Pascal OO, C#, Java, Power Automate, CSS, MD, JSON, Marca)
         * e converte para Marca canônica em inglês, preservando flexibilidade opcional na importação.
         */
        importarParaMarca(codigoFonte, opcoes = {}) {
            const bruto = String(codigoFonte || '');
            const dica = String((opcoes && (opcoes.dialeto || opcoes.dicaFence)) || '').trim().toLowerCase();
            const modoAdaptavel = (opcoes && opcoes.modoAdaptavel !== undefined) ? Boolean(opcoes.modoAdaptavel) : true;
            const NormCls = (root && root.JusGovMarcaNormalizadorSintaxe) || null;
            const avisos = [];

            if (!NormCls) {
                return { ok: true, dialetoOrigem: dica || 'marca', codigoMarca: bruto, avisos: ['Normalizador indisponível (modo pass-through Safe-Delete).'] };
            }

            const normRes = NormCls.normalizarLinhasParaCompilador(bruto.split(/\r?\n/), dica);
            const dialetoOrigem = normRes.dialeto || 'marca';
            const linhasNorm = Array.isArray(normRes.linhas) ? normRes.linhas : bruto.split(/\r?\n/);

            const formatado = (typeof NormCls.formatarBlocoParaMarca === 'function')
                ? NormCls.formatarBlocoParaMarca(linhasNorm.join('\n'), opcoes)
                : linhasNorm.join('\n');

            if (dialetoOrigem !== 'marca' && modoAdaptavel) {
                avisos.push(`Código importado do dialeto "${dialetoOrigem}" adaptado automaticamente para Marca canônica (en).`);
            }
            return {
                ok: true,
                dialetoOrigem,
                linguagemDestino: this.linguagemAtivaId,
                codigoMarca: formatado,
                linhasCompilaveis: linhasNorm,
                avisos
            };
        }

        /**
         * Intermediador de Validação Pré-Execução: executa Lexer -> Parser -> Análise Semântica ->
         * Verificador Estático de Tipos (usando assinaturas da definição carregada) -> Auditor Profundo,
         * capturando erros de tipo, sintaxe e gramática ANTES da execução.
         */
        validarAntesDeExecutar(codigoFonte, opcoes = {}) {
            const defAtiva = this.obterDefinicaoAtiva();
            const modoEstrito = (opcoes && opcoes.modoEstrito !== undefined) ? Boolean(opcoes.modoEstrito) : true;
            const dicaDialeto = String((opcoes && opcoes.dialeto) || '').trim().toLowerCase();

            /* Quando em modo adaptável (importação), normaliza primeiro o dialeto estrangeiro para Marca */
            let fonteAnalisar = String(codigoFonte || '');
            let dialetoDetectado = dicaDialeto || 'marca';
            const avisosImport = [];
            if (opcoes && opcoes.adaptarDialeto !== false) {
                const NormCls = (root && root.JusGovMarcaNormalizadorSintaxe) || null;
                if (NormCls) {
                    dialetoDetectado = NormCls.detectarDialeto(fonteAnalisar, dicaDialeto);
                    if (dialetoDetectado !== 'marca') {
                        const imp = this.importarParaMarca(fonteAnalisar, { dialeto: dialetoDetectado, modoAdaptavel: true, variaveisLocais: opcoes.variaveisLocais });
                        fonteAnalisar = imp.codigoMarca;
                        avisosImport.push(...(imp.avisos || []));
                    }
                }
            }

            const SemCls = (root && root.JusGovMarcaSemantico) || null;
            const AudCls = (root && root.JusGovMarcaAuditorParserProfundo) || null;
            let resC1 = { valido: true, totalTokens: 0, ast: null, resumoAst: { totalNos: 0 }, erros: [], avisos: [] };

            if (typeof SemCls === 'function') {
                const sem = new SemCls();
                resC1 = sem.executarPipelineCamada1(fonteAnalisar, {
                    markdown: Boolean(opcoes && opcoes.markdown),
                    arquivo: (opcoes && opcoes.arquivo) || 'script.marca',
                    objetosDeclarados: opcoes && opcoes.objetosDeclarados,
                    variaveisDomSomenteLeitura: opcoes && opcoes.variaveisDomSomenteLeitura,
                    tiposVariaveis: opcoes && opcoes.tiposVariaveis,
                    tipoRetornoEsperado: opcoes && opcoes.tipoRetornoEsperado,
                    assinaturasStdLib: (defAtiva && defAtiva.assinaturasStdLib) || null,
                    modoEstrito
                });
            }

            const errosAud = [];
            if (typeof AudCls === 'function' && !(opcoes && opcoes.markdown)) {
                const aud = new AudCls();
                const repAud = aud.auditarBlocoRotina(fonteAnalisar, {
                    alvoId: (opcoes && opcoes.rotinaId) || 'rotina',
                    dialeto: 'marca'
                });
                if (repAud && Array.isArray(repAud.erros)) errosAud.push(...repAud.erros);
            }

            /* ADR-115: Portão de Segurança ROOT-00 + Delimitadores na porta de execução do Intermediador */
            const errosContratoExec = [];
            const linhasF = fonteAnalisar.split(/\r?\n/);
            linhasF.forEach((lnF, ixL) => {
                const sL = lnF.trim();
                if (!sL || sL.startsWith('//') || sL.startsWith('/*') || sL.startsWith('*')) return;
                if (/(?<!\w)eval\s*\(|new\s+Function\s*\(|javascript\s*:/i.test(sL)) {
                    errosContratoExec.push({ severidade: 'erro', fase: 'contrato_seguranca', codigo: 'CONTRATO_ROOT00', linha: ixL + 1, mensagem: 'Bloqueado por ROOT-00 (CSP MV3): eval(), new Function() ou javascript: proibidos.' });
                }
            });
            /* ADR-117: Portão dinâmico de permissões do manifest.json na porta de execução */
            const PipeSyncIl = (typeof self !== 'undefined' && self.JusGovMarcaPipeEngine) || (typeof window !== 'undefined' && window.JusGovMarcaPipeEngine) || null;
            if (PipeSyncIl && typeof PipeSyncIl.operacaoPermitidaNoManifest === 'function') {
                linhasF.forEach((lnF, ixL) => {
                    const sL = lnF.trim();
                    if (!sL || sL.startsWith('//') || sL.startsWith('/*') || sL.startsWith('*')) return;
                    const toks = sL.match(/\b[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]*\b/g) || [];
                    toks.forEach((tk) => {
                        const gIl = PipeSyncIl.operacaoPermitidaNoManifest(tk);
                        if (!gIl.permitida) {
                            errosContratoExec.push({
                                severidade: 'erro',
                                fase: 'contrato_permissao',
                                codigo: 'CONTRATO_PERMISSAO_MANIFEST',
                                linha: ixL + 1,
                                mensagem: `Função "${tk}" desabilitada dinamicamente: permissão "${gIl.faltantes.join(', ')}" ausente no manifest.json.`
                            });
                        }
                    });
                });
            }
            const errosTotais = [...(resC1.erros || []), ...errosAud, ...errosContratoExec];
            const avisosTotais = [
                ...avisosImport.map((m) => ({ severidade: 'aviso', fase: 'intermediador', codigo: 'DIALETO_ADAPTADO', linha: 1, mensagem: m })),
                ...(resC1.avisos || [])
            ];

            return {
                valido: errosTotais.length === 0,
                elegivelRuntime: errosTotais.length === 0,
                linguagem: defAtiva.id,
                dialetoDetectado,
                codigoNormalizado: fonteAnalisar,
                totalTokens: resC1.totalTokens || 0,
                ast: resC1.ast || null,
                resumoAst: resC1.resumoAst || { totalNos: 0 },
                erros: errosTotais,
                avisos: avisosTotais
            };
        }

        /**
         * Intermediador de Saída para o Editor do Studio: formata passos ou código sempre
         * no padrão oficial Marca (em inglês, com sigilos canônicos e zero ${...}).
         */
        formatarParaEditor(passosOuCodigo, meta = {}) {
            const NormCls = (root && root.JusGovMarcaNormalizadorSintaxe) || null;
            const ParserMdCls = (root && root.JusGovAutomateParserMd) || null;
            let codigoBase = '';
            if (Array.isArray(passosOuCodigo)) {
                if (typeof ParserMdCls === 'function') {
                    const pMd = new ParserMdCls();
                    codigoBase = (typeof pMd.serializarPassosParaMarca === 'function'
                        ? pMd.serializarPassosParaMarca(passosOuCodigo, 0, meta)
                        : pMd.serializarPassosParaJg(passosOuCodigo, 0)).join('\n');
                }
            } else {
                codigoBase = String(passosOuCodigo || '');
            }
            if (NormCls && typeof NormCls.formatarBlocoParaMarca === 'function') {
                return NormCls.formatarBlocoParaMarca(codigoBase, meta);
            }
            return codigoBase;
        }
    }

    return JusGovMarcaIntermediadorLinguagem;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH — ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "intermediador_linguagem";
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
            origem: "src/mod-automate/compiler/intermediador-linguagem.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
