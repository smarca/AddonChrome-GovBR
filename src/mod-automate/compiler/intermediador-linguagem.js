/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/intermediador-linguagem.js
- Hash: 0a5830a4b4df13e0535f6a4f199005e0
- Sign: 2eee4a7c8cd2c8b5b0c3e1e01b59367add7707ea61d237805528476befb64466
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/intermediador-linguagem.js
 * - Classe Exportada: JusGovMarcaIntermediadorLinguagem (self.JusGovMarcaIntermediadorLinguagem / self.JusGovAutomateLanguageBridge) extends BaseModulo
 * - Responsabilidade: Intermediador desacoplado entre Editor (Studio), Definição Canônica Marca (.json),
 *   Normalização ROOT-40 e Validação Estática Pré-Execução (Camada 1 + Auditor Profundo + ROOT-00).
 * - Referências: ADR-050, ROOT-22, ROOT-40, ADR-205, TB-17, TB-18, TB-20.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(root); }
    else { const Cls = factory(root); root.JusGovMarcaIntermediadorLinguagem = Cls; root.JusGovAutomateLanguageBridge = Cls; }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const Base = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseModuloFallback { constructor(nome) { this._nome = nome || 'IntermediadorLinguagem'; } inicializar() { return true; } destruir() { return true; } };

    const DEFINICAO_MARCA_FALLBACK = Object.freeze({
        id: 'marca',
        nome: 'Marca v2.5 (Algoritmo Condensado + Pascal BEGIN..END + C++ Multi-Param + Operadores Estendidos/Negados + .has/web.* + LOCAL/GLOBAL/SHARED + Layers)',
        operadoresNegados: ['!~', '!~=', '!*=', '!^', '!^=', '!$=', '!~/'],
        versao: '26.1218.198',
        sintaxeCanonica: 'marca_v2_5_pascal_cpp_multiparam',
        idiomaPalavrasChave: 'en',
        fenceCanonica: 'marca',
        sigilos: { variavel: '$_', local: '$__', global: '$$_', constante: '&_', objeto: '@_', dialogo: '@@_', janela: '#_', tabela: '##_', evento: '%_', rotinaSufixo: '()' },
        tiposCanonicos: ['auto', 'any', 'void', 'string', 'number', 'boolean', 'date', 'list', 'record', 'table', 'tabRef', 'error'],
        subLinguagensSuportadas: [{ id: 'marca', rotulo: 'Marca (Canônica Única - ROOT-40)' }],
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
            this._definicoes.set('marca', structuredClone(DEFINICAO_MARCA_FALLBACK));
            this.linguagemAtivaId = String((opcoes && opcoes.linguagemId) || 'marca').toLowerCase();
            this._carregadoExterno = false;
        }

        registrarDefinicaoLinguagem(fonteJsonOuMd) {
            if (!fonteJsonOuMd) return { ok: false, erro: 'Definição vazia.' };
            let defObj = null;
            if (typeof fonteJsonOuMd === 'object') {
                defObj = fonteJsonOuMd;
            } else if (typeof fonteJsonOuMd === 'string') {
                const txt = fonteJsonOuMd.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '').trim();
                const mBlocoJson = txt.match(/```json\s*\n([\s\S]*?)```/i);
                try { defObj = JSON.parse(mBlocoJson ? mBlocoJson[1].trim() : txt); } catch (_) { }
            }
            if (!defObj || !defObj.id) return { ok: false, erro: 'Definição de linguagem inválida ou sem campo "id".' };
            const idNorm = String(defObj.id).trim().toLowerCase();
            const mesclada = Object.assign({}, DEFINICAO_MARCA_FALLBACK, defObj, { id: idNorm });
            this._definicoes.set(idNorm, mesclada);
            return { ok: true, id: idNorm, definicao: mesclada };
        }

        async carregarDefinicaoViaBackground(nomeArquivo = 'catalogo-ssot.json') {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                try {
                    const enviar = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    const resp = await new Promise((resolve) => enviar('automate', { acao: 'OBTER_JSON_ESTATICO', arquivo: nomeArquivo }, (r) => resolve((chrome.runtime && chrome.runtime.lastError) ? null : r)));
                    const defPayload = (resp && resp.ok && resp.dados) ? (resp.dados.linguagem || resp.dados) : null;
                    if (defPayload) {
                        const reg = this.registrarDefinicaoLinguagem(defPayload);
                        if (reg.ok) this._carregadoExterno = true;
                        return reg;
                    }
                } catch (_) { }
            }
            return { ok: true, id: this.linguagemAtivaId, definicao: this.obterDefinicaoAtiva(), fallbackEmbutido: true };
        }

        listarLinguagensRegistradas() { return Array.from(this._definicoes.values()); }
        definirLinguagemAtiva(id) { const k = String(id || '').trim().toLowerCase(); if (!this._definicoes.has(k)) return false; this.linguagemAtivaId = k; return true; }
        obterDefinicaoAtiva() { return this._definicoes.get(this.linguagemAtivaId) || this._definicoes.get('marca') || DEFINICAO_MARCA_FALLBACK; }

        importarParaMarca(codigoFonte, opcoes = {}) {
            const bruto = String(codigoFonte || '');
            const PmdCls = (root && root.JusGovAutomateParserMd) || null;
            const NormCls = (root && root.JusGovMarcaNormalizadorSintaxe) || null;
            let codigoMarca = bruto, dialetoOrigem = 'marca';
            const avisos = [];
            if (NormCls) {
                const dica = String((opcoes && (opcoes.dialeto || opcoes.dicaFence)) || '');
                dialetoOrigem = (typeof NormCls.detectarDialeto === 'function') ? (NormCls.detectarDialeto(bruto, dica) || 'marca') : 'marca';
                if (dialetoOrigem !== 'marca') {
                    const normRes = NormCls.normalizarLinhasParaCompilador(bruto.split(/\r?\n/), dialetoOrigem);
                    const linhasNorm = Array.isArray(normRes.linhas) ? normRes.linhas : bruto.split(/\r?\n/);
                    codigoMarca = (typeof NormCls.formatarBlocoParaMarca === 'function') ? NormCls.formatarBlocoParaMarca(linhasNorm.join('\n'), opcoes) : linhasNorm.join('\n');
                }
                if (typeof NormCls.converterParaMarcaCondensada === 'function') {
                    codigoMarca = NormCls.converterParaMarcaCondensada(codigoMarca);
                }
            }
            if (PmdCls && typeof PmdCls.normalizarChamadasParaFormaObjeto === 'function') {
                codigoMarca = PmdCls.normalizarChamadasParaFormaObjeto(codigoMarca);
            }
            if (dialetoOrigem !== 'marca') avisos.push(`Código importado de "${dialetoOrigem}" normalizado para Marca canônica (ROOT-40).`);
            return { ok: true, dialetoOrigem, linguagemDestino: this.linguagemAtivaId, codigoMarca, linhasCompilaveis: codigoMarca.split('\n'), avisos };
        }

        validarAntesDeExecutar(codigoFonte, opcoes = {}) {
            const defAtiva = this.obterDefinicaoAtiva();
            let fonteAnalisar = String(codigoFonte || ''), dialetoDetectado = 'marca';
            const avisosImport = [];
            if (opcoes && opcoes.adaptarDialeto !== false) {
                const imp = this.importarParaMarca(fonteAnalisar, opcoes);
                fonteAnalisar = imp.codigoMarca; dialetoDetectado = imp.dialetoOrigem; avisosImport.push(...(imp.avisos || []));
            }
            const SemCls = (root && root.JusGovMarcaSemantico) || null;
            const AudCls = (root && root.JusGovMarcaAuditorParserProfundo) || null;
            let resC1 = { valido: true, totalTokens: 0, ast: null, resumoAst: { totalNos: 0 }, erros: [], avisos: [] };
            if (typeof SemCls === 'function') {
                resC1 = new SemCls().executarPipelineCamada1(fonteAnalisar, {
                    markdown: Boolean(opcoes && opcoes.markdown), arquivo: (opcoes && opcoes.arquivo) || 'script.marca',
                    objetosDeclarados: opcoes && opcoes.objetosDeclarados, variaveisDomSomenteLeitura: opcoes && opcoes.variaveisDomSomenteLeitura,
                    tiposVariaveis: opcoes && opcoes.tiposVariaveis, tipoRetornoEsperado: opcoes && opcoes.tipoRetornoEsperado,
                    assinaturasStdLib: (defAtiva && defAtiva.assinaturasStdLib) || null
                });
            }
            const errosAud = [];
            if (typeof AudCls === 'function' && !(opcoes && opcoes.markdown)) {
                const repAud = new AudCls().auditarBlocoRotina(fonteAnalisar, { alvoId: (opcoes && opcoes.rotinaId) || 'rotina', dialeto: 'marca' });
                if (repAud && Array.isArray(repAud.erros)) errosAud.push(...repAud.erros);
            }
            const errosContratoExec = [];
            fonteAnalisar.split(/\r?\n/).forEach((lnF, ixL) => {
                const sL = lnF.trim();
                if (!sL || /^\/\/(?:[ \t]|$)/.test(sL) || /^#(?:[ \t]|$)/.test(sL) || /^REM(?:[ \t]|$)/i.test(sL) || sL.startsWith('/*') || sL.startsWith('*')) return;
                if (/(?<!\w)eval\s*\(|new\s+Function\s*\(|javascript\s*:/i.test(sL)) {
                    errosContratoExec.push({ severidade: 'erro', fase: 'contrato_seguranca', codigo: 'CONTRATO_ROOT00', linha: ixL + 1, mensagem: 'Bloqueado por ROOT-00 (CSP MV3): eval(), new Function() ou javascript: proibidos.' });
                }
            });
            const errosTotais = [...(resC1.erros || []), ...errosAud, ...errosContratoExec];
            const avisosTotais = [...avisosImport.map((m) => ({ severidade: 'aviso', fase: 'intermediador', codigo: 'DIALETO_ADAPTADO', linha: 1, mensagem: m })), ...(resC1.avisos || [])];
            return { valido: errosTotais.length === 0, elegivelRuntime: errosTotais.length === 0, linguagem: defAtiva.id, dialetoDetectado, codigoNormalizado: fonteAnalisar, totalTokens: resC1.totalTokens || 0, ast: resC1.ast || null, resumoAst: resC1.resumoAst || { totalNos: 0 }, erros: errosTotais, avisos: avisosTotais };
        }

        formatarParaEditor(passosOuCodigo, meta = {}) {
            const PmdCls = (root && root.JusGovAutomateParserMd) || null;
            let codigoBase = Array.isArray(passosOuCodigo) && typeof PmdCls === 'function' ? new PmdCls().serializarPassosParaMarca(passosOuCodigo, 0, meta).join('\n') : String(passosOuCodigo || '');
            if (PmdCls && typeof PmdCls.normalizarChamadasParaFormaObjeto === 'function') codigoBase = PmdCls.normalizarChamadasParaFormaObjeto(codigoBase);
            return codigoBase;
        }
    }

    return JusGovMarcaIntermediadorLinguagem;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'intermediador_linguagem';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/intermediador-linguagem.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
