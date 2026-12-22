/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Configuração e Perfis
- Origem: src/lib-config/lib-config-helpers.js
- Hash: 61dd3299267e78a5580dbdd129b5382b
- Sign: bf943f6c4413286330bd9c8f4f3db370f3cff3f1b4cedeadc3c25f65b49ecedf
- ============================================================================ */

/*
 * MÓDULO: Biblioteca Core - Constantes, Hash FNV-1a e Helpers de Configuração
 *
 * @MAPA-IA:
 * - Arquivo: src/lib-config/lib-config-helpers.js
 * - Exportado: self.JusGovConfigHelpers (CHAVE_PERFIL_ATIVO, CHAVE_LISTA_PERFIS, PREFIXO_CHAVE_PERFIL_CFG, CHAVE_CONFIG_SYNC_PENDENTE, CHAVE_SYNC_PERFIL_BASE_TOP, LIMITE_BYTES_ITEM_SYNC, JANELA_DUPLO_CLIQUE_ICONE_MS, CHAVES_CONFIGURACAO_SINCRONIZAVEL, SET_CHAVES_SYNC, obterDefaultsModulo, lerJsonDeResposta, formatarNomeArquivoExportacao, clonarValorSimples, valoresIguaisConfig, ENUNS_CONFIGURACAO_VALIDOS, LIMITES_NUMERICOS_CONFIGURACAO, normalizarConteudoParaIntegridade, calcularHashPayloadExportacao, calcularAssinaturaSign, gerarCabecalhoPadraoArquivo, extrairCabecalhoComentarioExportacao, verificarIntegridadeConteudo, obterPerfilExecucaoManifesto, ehModoDesenvolvimento, ehModoUsuario, ehAddonVersaoBeta, normalizarTextoComparacao) | ADR-026 (Hash + Sign HMAC-SHA256)
 * - Regras / Seções: ENG-00, ARQ-10 (Seção 6.259)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovConfigHelpers = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const CHAVE_PERFIL_ATIVO = 'perfilAtivoId';
    const CHAVE_LISTA_PERFIS = 'listaPerfis';
    const PREFIXO_CHAVE_PERFIL_CFG = 'perfilCfg_';
    const CHAVE_CONFIG_SYNC_PENDENTE = 'jusgovConfigSyncPendente';
    const CHAVE_SYNC_PERFIL_BASE_TOP = 'jusgovSyncPerfilBaseTopLevel';
    const LIMITE_BYTES_ITEM_SYNC = 8000;
    const JANELA_DUPLO_CLIQUE_ICONE_MS = 260;

    /* Lista canonica de chaves sincronizaveis (perfilAtivoId permanece estritamente local por dispositivo - ARQ-07 / FEAT-48) */
    const CHAVES_CONFIGURACAO_SINCRONIZAVEL = Object.freeze([
        'urlsTurbo', 'urlsTurboExcecoes', 'urlsAmpuletas', 'modoTurbo', 'ativoAmpuletas',
        'manterFormatacaoBasica', 'nivelFiltroFormatacao', 'padronizarFonteCopiaAtivo',
        'fontePadraoCopia', 'tamanhoFontePadraoCopia', 'selecaoEditavelAtiva',
        'modoPlaceholdersMinutasHtml', 'placeholdersMinutasHtmlAtivo', 'colagemBotaoDireitoAtiva',
        'capturaBotoesMouse4e5Ativa', 'colarBotaoMeioAtivo', 'navegacaoTecladoCamposAtiva',
        'bloquearNovasJanelas', 'preservarJanelasAutenticacao', 'abaEmPrimeiroPlano', 'abaEmSegundoPlano',
        'reutilizarAbasAbertas', 'reutilizarAbasFocoPrimeiroPlano', 'protegerGuiasModificadas',
        'reutilizarAbasAcaoConteudo', 'monitorarUrlOriginalAbertura', 'monitorarUrlAtualPagina',
        'criterioOrdenacaoGuias', 'sentidoOrdenacaoGuias', 'ordenarGuiasFixadas',
        'fecharHierarquiaEmCascata', 'descarteGuiasInativasAtivo',
        'tempoInatividadeDescarteMinutos', 'validacaoMatematicaAtiva', 'tempoConferenciaDocumentosMs',
        'modoExibicaoValidacao', 'posicaoAvisosValidacao', 'tempoFlashBorderMs', 'corFlashBorder', 'tipoContornoFlashBorder',
        'marcadorConteudoColadoAtivo', 'presetMarcadorColado', 'corContornoMarcadorColado',
        'corFundoMarcadorColado', 'opacidadeFundoMarcadorColado', 'estiloBadgeMarcadorColado',
        'tipoContornoMarcadorColado', 'minimoCaracteresInterface', 'converterCabecalhoPjeAtivo',
        'atalhoF1GeminiAtivo', 'modoShiftCnj', 'incluirSeparadorFinalAcumulador', 'separadorTabelas',
        'promptF1Gemini', 'tempoExibicaoAlertaMs', 'separadorAcumulador', 'regrasMapeamentoElementos',
        'autoLimpezaCacheCookiesAtiva', 'autoLimpezaIdade', 'tempoTrabalhoCorridoAtivo',
        'tempoTrabalhoCorridoHoras', 'tempoTrabalhoAtivoAtivo', 'tempoTrabalhoAtivoHoras',
        'pomodoroAtivo', 'pomodoroProporcao', 'pomodoroFocoMinutos', 'pomodoroCiclos',
        'pomodoroPausasAutomaticas', 'pomodoroModoAviso', 'pomodoroEstiloMinipopup',
        'pomodoroBeepConclusaoAtivo', 'pomodoroBeepIntensidade',
        'automatePjeAtivo',
        'alternarAbasRecentesCtrlTabAtiva', 'caixaEntradaRapidaAtiva',
        'agruparGuiasAutomatico', 'modoRetirarSelecao',
        'listaPerfis'
    ]);
    const SET_CHAVES_SYNC = new Set(CHAVES_CONFIGURACAO_SINCRONIZAVEL);

    /* Rotina auxiliar: obter Defaults Modulo */
    function obterDefaultsModulo() {
        if (typeof self !== 'undefined' && self.JusGovCfgDefaults) return self.JusGovCfgDefaults;
        if (typeof window !== 'undefined' && window.JusGovCfgDefaults) return window.JusGovCfgDefaults;
        if (typeof globalThis !== 'undefined' && globalThis.JusGovCfgDefaults) return globalThis.JusGovCfgDefaults;
        if (typeof require === 'function') {
            try { return require('../cfg/cfg-defaults.js'); } catch (_) { }
        }
        return null;
    }

    /* Rotina auxiliar: ler Json De Resposta */
    async function lerJsonDeResposta(resp) {
        if (!resp || !resp.ok) return null;
        const txt = await resp.text();
        const def = obterDefaultsModulo();
        if (def && typeof def.parsearJsonComComentarios === 'function') {
            return def.parsearJsonComComentarios(txt);
        }
        const limpo = String(txt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
        return limpo ? JSON.parse(limpo) : null;
    }

    /* Rotina auxiliar: formatar Nome Arquivo Exportacao */
    function formatarNomeArquivoExportacao(dataRef = null) {
        const dt = (dataRef instanceof Date && !Number.isNaN(dataRef.getTime())) ? dataRef : new Date();
        const p2 = (n) => String(n).padStart(2, '0');
        const aa = String(dt.getFullYear()).slice(-2);
        const mm = p2(dt.getMonth() + 1);
        const dd = p2(dt.getDate());
        const hh = p2(dt.getHours());
        const mi = p2(dt.getMinutes());
        return `JusGovBR-${aa}${mm}${dd}_${hh}${mi}.json`;
    }

    /* Rotina auxiliar: clonar Valor Simples */
    function clonarValorSimples(valor) {
        if (Array.isArray(valor)) return valor.map((item) => clonarValorSimples(item));
        if (valor && typeof valor === 'object') {
            const out = {};
            const ks = Object.keys(valor);
            for (let i = 0; i < ks.length; i++) {
                out[ks[i]] = clonarValorSimples(valor[ks[i]]);
            }
            return out;
        }
        return valor;
    }

    /* Rotina auxiliar: valores Iguais Config */
    function valoresIguaisConfig(a, b) {
        if (a === b) return true;
        if (Array.isArray(a) || Array.isArray(b)) {
            if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
            for (let i = 0; i < a.length; i++) {
                if (!valoresIguaisConfig(a[i], b[i])) return false;
            }
            return true;
        }
        if (a && b && typeof a === 'object' && typeof b === 'object') {
            try {
                return JSON.stringify(a) === JSON.stringify(b);
            } catch (_) {
                return false;
            }
        }
        return false;
    }

    const ENUNS_CONFIGURACAO_VALIDOS = Object.freeze({
        modoTurbo: Object.freeze(['global', 'url', 'desligado']),
        comportamentoCliqueIcone: Object.freeze(['popup', 'alternar']),
        nivelFiltroFormatacao: Object.freeze(['sem_filtro', 'texto_puro', 'basico', 'intermediario', 'avancado', 'estendido', 'extendido']),
        modoPlaceholdersMinutasHtml: Object.freeze(['desabilitado', 'placeholders', 'marcacao_amarela']),
        reutilizarAbasAcaoConteudo: Object.freeze(['manter', 'recarregar', 'recarregar_se_modificada', 'recarregar_se_nao_modificada', 'fechar', 'recarregar_silencioso']),
        criterioOrdenacaoGuias: Object.freeze(['nenhum', 'hierarquia_arvore', 'url', 'dominio', 'dominio_titulo', 'dominio_criacao', 'dominio_acesso', 'titulo', 'tempo_acesso', 'ordem_criacao', 'agrupar_dominio']),
        sentidoOrdenacaoGuias: Object.freeze(['esq_dir', 'dir_esq']),
        modoExibicaoValidacao: Object.freeze(['sempre', 'apenas_erros', 'erros']),
        posicaoAvisosValidacao: Object.freeze(['acima', 'abaixo']),
        presetMarcadorColado: Object.freeze(['verde_forense', 'azul_institucional', 'ambar_atencao', 'violeta_sutil', 'personalizado']),
        estiloBadgeMarcadorColado: Object.freeze(['sobrescrito', 'subscrito', 'inline', 'ponto', 'bolinha', 'etiqueta', 'pill', 'oculto', 'nenhum']),
        tipoContornoMarcadorColado: Object.freeze(['solido', 'tracejado', 'pontilhado', 'ondulado', 'taxado', 'sem_borda']),
        modoRetirarSelecao: Object.freeze(['nenhuma', 'com_flash', 'sempre', 'total', 'total_exceto_arrasto', 'interface']),
        modoShiftCnj: Object.freeze(['desligado', '20digitos', 'semZeros', 'completo']),
        autoLimpezaIdade: Object.freeze(['12h', '1d', '3d', '7d', '15d', '30d']),
        pomodoroModoAviso: Object.freeze(['modal', 'badge', 'barra_descanso', 'barra_sempre', 'badge_e_barra_descanso', 'completo']),
        pomodoroEstiloMinipopup: Object.freeze(['micro', 'compacto', 'normal', 'expandido']),
        pomodoroBeepIntensidade: Object.freeze(['suave', 'moderado', 'grave'])
    });

    const LIMITES_NUMERICOS_CONFIGURACAO = Object.freeze({
        tempoInatividadeDescarteMinutos: Object.freeze({ min: 1, max: 1440 }),
        tempoConferenciaDocumentosMs: Object.freeze({ min: -1, max: 60000 }),
        tempoExibicaoAlertaMs: Object.freeze({ min: -1, max: 60000 }),
        tempoFlashBorderMs: Object.freeze({ min: -1, max: 60000 }),
        opacidadeFundoMarcadorColado: Object.freeze({ min: 0, max: 1 }),
        minimoCaracteresInterface: Object.freeze({ min: 0, max: 500 }),
        tempoTrabalhoCorridoHoras: Object.freeze({ min: 1, max: 24 }),
        tempoTrabalhoAtivoHoras: Object.freeze({ min: 1, max: 24 }),
        pomodoroProporcao: Object.freeze({ min: 1, max: 20 }),
        pomodoroFocoMinutos: Object.freeze({ min: 25, max: 180 }),
        pomodoroCiclos: Object.freeze({ min: 2, max: 10 })
    });

    const CHAVE_SIGN_PADRAO = 'smarca@gmail.com';
    const NOME_ADDON_PADRAO = 'JusGovBR - Seleção/Cópia Inteligente';

    /* Rotina auxiliar: normalizar Conteudo Para Integridade */
    function normalizarConteudoParaIntegridade(textoBruto, tipoHint = '') {
        const tipo = String(tipoHint || '').trim().toLowerCase().replace(/^\./, '');
        const raw = String(textoBruto || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        const linhas = raw.split('\n');
        const saida = [];
        let emBloco = null;
        const fimPorTipo = { '/*': '*/', '<!--': '-->', '<#': '#>' };

        const removerBlocosLinha = (linha) => {
            let cur = linha;
            let res = '';
            let i = 0;
            let aspa = null;
            let esc = false;
            while (i < cur.length) {
                if (emBloco) {
                    const fTok = fimPorTipo[emBloco];
                    const idxFim = cur.indexOf(fTok, i);
                    if (idxFim < 0) return res;
                    i = idxFim + fTok.length;
                    emBloco = null;
                    continue;
                }
                const ch = cur[i];
                if (aspa) {
                    res += ch;
                    if (esc) { esc = false; i++; continue; }
                    if (ch === '\\') { esc = true; i++; continue; }
                    if (ch === aspa) aspa = null;
                    i++;
                    continue;
                }
                if (ch === '"' || ch === "'") {
                    aspa = ch;
                    res += ch;
                    i++;
                    continue;
                }
                if (cur[i] === '/' && cur[i + 1] === '*') {
                    emBloco = '/*';
                    i += 2;
                    continue;
                }
                if (cur.startsWith('<!--', i)) {
                    emBloco = '<!--';
                    i += 4;
                    continue;
                }
                if (cur[i] === '<' && cur[i + 1] === '#') {
                    emBloco = '<#';
                    i += 2;
                    continue;
                }
                res += ch;
                i++;
            }
            return res;
        };

        for (let k = 0; k < linhas.length; k++) {
            const filtrada = removerBlocosLinha(linhas[k]);
            const aparadaFim = filtrada.replace(/[ \t]+$/g, '');
            const trimada = aparadaFim.trim();
            if (!trimada) continue;
            if (trimada.startsWith('//')) continue;
            if ((tipo === 'ps1' || tipo === 'sh') && trimada.startsWith('#')) continue;
            saida.push(aparadaFim);
        }
        return saida.join('\n');
    }

    /* Rotina auxiliar: calcular Hash Payload Exportacao */
    function calcularHashPayloadExportacao(texto, tipoHint = '') {
        const str = normalizarConteudoParaIntegridade(texto, tipoHint);
        let h1 = 0xcbf29ce484222325n;
        let h2 = 0x100000001b3n;
        const M = 0xffffffffffffffffn;
        for (let i = 0; i < str.length; i++) {
            const c = BigInt(str.charCodeAt(i));
            h1 = ((h1 ^ c) * 0x100000001b3n) & M;
            h2 = ((h2 + c + BigInt(i + 1)) * 0x9e3779b97f4a7c15n) & M;
            h1 = ((h1 << 13n) | (h1 >> 51n)) & M;
            h2 = ((h2 << 17n) | (h2 >> 47n)) & M;
        }
        return h1.toString(16).padStart(16, '0') + h2.toString(16).padStart(16, '0');
    }

    const _SHA256_K = new Uint32Array([
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ]);

    /* Rotina auxiliar: utf8 Bytes */
    function _utf8Bytes(str) {
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(String(str || ''));
        const s = unescape(encodeURIComponent(String(str || '')));
        const out = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
        return out;
    }

    /* Rotina auxiliar: sha256 Bytes */
    function _sha256Bytes(msgBytes) {
        const len = msgBytes.length;
        const bitLenHi = Math.floor((len * 8) / 0x100000000);
        const bitLenLo = (len * 8) >>> 0;
        const padLen = (((len + 9 + 63) >> 6) << 6);
        const buf = new Uint8Array(padLen);
        buf.set(msgBytes, 0);
        buf[len] = 0x80;
        const dv = new DataView(buf.buffer);
        dv.setUint32(padLen - 8, bitLenHi, false);
        dv.setUint32(padLen - 4, bitLenLo, false);

        let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
        let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        const w = new Uint32Array(64);
        const rotr = (x, n) => (x >>> n) | (x << (32 - n));

        for (let off = 0; off < padLen; off += 64) {
            for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
            for (let i = 16; i < 64; i++) {
                const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }
            let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
            for (let i = 0; i < 64; i++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ ((~e) & g);
                const t1 = (h + S1 + ch + _SHA256_K[i] + w[i]) >>> 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0;
                d = c; c = b; b = a; a = (t1 + t2) >>> 0;
            }
            h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
            h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
        }
        const out = new Uint8Array(32);
        const odv = new DataView(out.buffer);
        [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => odv.setUint32(idx * 4, val, false));
        return out;
    }

    /* Rotina auxiliar: hmac Sha256 Hex */
    function _hmacSha256Hex(chaveStr, msgStr) {
        let keyBytes = _utf8Bytes(chaveStr);
        if (keyBytes.length > 64) keyBytes = _sha256Bytes(keyBytes);
        const kBlock = new Uint8Array(64);
        kBlock.set(keyBytes, 0);
        const ipad = new Uint8Array(64);
        const opad = new Uint8Array(64);
        for (let i = 0; i < 64; i++) {
            ipad[i] = kBlock[i] ^ 0x36;
            opad[i] = kBlock[i] ^ 0x5c;
        }
        const mBytes = _utf8Bytes(msgStr);
        const inner = new Uint8Array(64 + mBytes.length);
        inner.set(ipad, 0);
        inner.set(mBytes, 64);
        const innerHash = _sha256Bytes(inner);
        const outer = new Uint8Array(96);
        outer.set(opad, 0);
        outer.set(innerHash, 64);
        const finalBytes = _sha256Bytes(outer);
        let hex = '';
        for (let i = 0; i < finalBytes.length; i++) hex += finalBytes[i].toString(16).padStart(2, '0');
        return hex;
    }

    /* Rotina auxiliar: calcular Assinatura Sign */
    function calcularAssinaturaSign(texto, tipoHint = '', chaveOpcional = '') {
        const norm = normalizarConteudoParaIntegridade(texto, tipoHint);
        const chave = String(chaveOpcional || CHAVE_SIGN_PADRAO);
        return _hmacSha256Hex(chave, norm);
    }

    /* Rotina auxiliar: gerar Cabecalho Padrao Arquivo */
    function gerarCabecalhoPadraoArquivo(opcoes = {}) {
        const tipo = String(opcoes.tipoComentario || opcoes.ext || 'js').trim().toLowerCase().replace(/^\./, '');
        const abre = (tipo === 'html' || tipo === 'md') ? '<!--' : (tipo === 'ps1' ? '<#' : '/*');
        const fecha = (tipo === 'html' || tipo === 'md') ? '-->' : (tipo === 'ps1' ? '#>' : '*/');
        const nomeAddon = String(opcoes.nomeAddon || NOME_ADDON_PADRAO);
        const autor = String(opcoes.autor || CHAVE_SIGN_PADRAO);
        const modulo = String(opcoes.modulo || 'Core');
        const origem = String(opcoes.origem || '');
        const hash = String(opcoes.hash || (opcoes.conteudo !== undefined ? calcularHashPayloadExportacao(opcoes.conteudo, tipo) : ''));
        const sign = String(opcoes.sign || (opcoes.conteudo !== undefined ? calcularAssinaturaSign(opcoes.conteudo, tipo) : ''));

        const linhas = [
            `${abre} ============================================================================`,
            `- Addon Chrome: ${nomeAddon}`,
            `- Autor/Contato: ${autor}`,
            `- Módulo: ${modulo}`,
            `- Origem: ${origem}`,
            `- Hash: ${hash}`,
            `- Sign: ${sign}`
        ];
        if (opcoes.escopo) linhas.push(`- Escopo: ${String(opcoes.escopo)}`);
        if (opcoes.versaoAddon) linhas.push(`- Versão do Addon: ${String(opcoes.versaoAddon)}`);
        if (opcoes.dataExportacao) linhas.push(`- Data da Exportação: ${String(opcoes.dataExportacao)}`);
        linhas.push(`- ============================================================================ ${fecha}`);
        return { cabecalho: linhas.join('\n'), hash, sign };
    }

    function extrairCabecalhoComentarioExportacao(textoBruto, tipoHint = '') {
        const bruto = String(textoBruto || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        const match = bruto.match(/^\s*(?:\/\*([\s\S]*?)\*\/|<!--([\s\S]*?)-->|<#([\s\S]*?)#>)/);
        if (!match) {
            return {
                temComentario: false,
                metadados: null,
                payloadTexto: bruto.trim(),
                conteudoParaHash: normalizarConteudoParaIntegridade(bruto, tipoHint)
            };
        }
        const blocoComentario = match[1] !== undefined ? match[1] : (match[2] !== undefined ? match[2] : (match[3] || ''));
        const restoSemComentarios = bruto.replace(/^\s*(?:\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|<#[\s\S]*?#>)\s*/, '').trim();
        const lerCampo = (padrao) => {
            const m = blocoComentario.match(padrao);
            return m && m[1] ? m[1].trim() : '';
        };
        const rxHash = /^[ \t]*(?:[*\-][ \t]*)?Hash:[ \t]*([0-9a-fA-F]+)[ \t]*$/gim;
        const rxSign = /^[ \t]*(?:[*\-][ \t]*)?Sign:[ \t]*([0-9a-fA-F]+)[ \t]*$/gim;
        const matchesHash = [...blocoComentario.matchAll(rxHash)];
        const matchesSign = [...blocoComentario.matchAll(rxSign)];
        const hashDeclarado = (matchesHash.length === 1 && matchesHash[0][1]) ? matchesHash[0][1].trim().toLowerCase() : '';
        const signDeclarado = (matchesSign.length === 1 && matchesSign[0][1]) ? matchesSign[0][1].trim().toLowerCase() : '';

        const metadados = {
            nomeAddon: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Addon(?:\s+Chrome)?:\s*(.+)$/im),
            autor: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Autor(?:\/Contato)?:\s*(.+)$/im),
            modulo: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?M[oó]dulo:\s*(.+)$/im),
            origem: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Origem:\s*(.+)$/im),
            escopo: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Escopo:\s*(.+)$/im),
            versaoAddon: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Vers[aã]o(?:\s+do\s+Addon)?:\s*(.+)$/im),
            dataExportacao: lerCampo(/^[ \t]*(?:[*\-][ \t]*)?Data(?:\s+da\s+Exporta[cç][aã]o)?:\s*(.+)$/im),
            hashDeclarado,
            signDeclarado,
            hashesDuplicados: matchesHash.length > 1,
            signsDuplicados: matchesSign.length > 1
        };
        return {
            temComentario: true,
            metadados,
            payloadTexto: restoSemComentarios,
            conteudoParaHash: normalizarConteudoParaIntegridade(bruto, tipoHint)
        };
    }

    function verificarIntegridadeConteudo(textoBruto, tipoHint = '') {
        const extraido = extrairCabecalhoComentarioExportacao(textoBruto, tipoHint);
        const meta = extraido.metadados || {};
        const temHash = Boolean(extraido.temComentario && meta.hashDeclarado);
        const temSign = Boolean(extraido.temComentario && meta.signDeclarado);

        if (extraido.temComentario && meta.hashesDuplicados) {
            return { ok: false, temCabecalho: true, temHash: true, temSign, hashValido: false, signValido: false, verificado: false, motivo: 'hash_invalido', mensagem: 'Múltiplas linhas de Hash no cabeçalho.', metadados: meta, payloadTexto: extraido.payloadTexto };
        }
        if (extraido.temComentario && meta.signsDuplicados) {
            return { ok: false, temCabecalho: true, temHash, temSign: true, hashValido: false, signValido: false, verificado: false, motivo: 'sign_invalido', mensagem: 'Múltiplas linhas de Sign no cabeçalho.', metadados: meta, payloadTexto: extraido.payloadTexto };
        }

        let hashValido = true;
        let signValido = true;
        if (temHash) {
            const hashCalc = calcularHashPayloadExportacao(textoBruto, tipoHint).toLowerCase();
            hashValido = (hashCalc === meta.hashDeclarado);
            if (!hashValido) {
                return { ok: false, temCabecalho: true, temHash: true, temSign, hashValido: false, signValido: false, verificado: false, motivo: 'hash_invalido', mensagem: 'Hash de integridade inválido: o arquivo foi alterado ou corrompido.', metadados: meta, payloadTexto: extraido.payloadTexto };
            }
        }
        if (temSign) {
            const signCalc = calcularAssinaturaSign(textoBruto, tipoHint).toLowerCase();
            signValido = (signCalc === meta.signDeclarado);
            if (!signValido) {
                return { ok: false, temCabecalho: true, temHash, temSign: true, hashValido, signValido: false, verificado: false, motivo: 'sign_invalido', mensagem: 'Assinatura (Sign) inválida: o arquivo foi alterado ou não é autêntico.', metadados: meta, payloadTexto: extraido.payloadTexto };
            }
        }

        return {
            ok: true,
            temCabecalho: extraido.temComentario,
            temHash,
            temSign,
            hashValido: temHash ? hashValido : null,
            signValido: temSign ? signValido : null,
            verificado: Boolean(temHash || temSign),
            motivo: (temHash || temSign) ? 'ok' : 'sem_assinatura',
            mensagem: (temHash || temSign) ? 'Integridade validada.' : 'Sem Hash ou Sign declarados.',
            metadados: meta,
            payloadTexto: extraido.payloadTexto
        };
    }

    /* ADR-039 / ROOT-20: Fonte única de classificação Modo Desenvolvimento vs. Modo Usuário (definida UNICAMENTE no manifest.json).
     * - Modo Usuário: Produção (sem sufixo) ou Pré-Release disponibilizado ao usuário (-rc, -pre-release, -prerelease, -preview, -candidate, -entrega).
     * - Modo Desenvolvimento: -beta, -alpha, -alfa, -dev, -canary, -nightly, -debug, -local, -wip, -snapshot, -exp, -lab. */
    function obterPerfilExecucaoManifesto(manifestOpcional = null) {
        try {
            const m = (manifestOpcional && typeof manifestOpcional === 'object')
                ? manifestOpcional
                : ((typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function')
                    ? (chrome.runtime.getManifest() || {})
                    : {});
            const verName = String(m.version_name || '').trim();
            const canalDecl = String(m.canal || m.channel || '').trim().toLowerCase();
            const rxPreRelease = /(?:^|[-._\s])(rc\d*|pre[-._]?release|prerelease|preview|candidate|entrega)(?:$|[-._\s\d])/i;
            const rxDev = /(?:^|[-._\s])(dev|alpha|alfa|beta|canary|nightly|debug|local|wip|snapshot|exp|lab)(?:$|[-._\s\d])/i;

            /* Pré-release disponibilizado ao usuário tem precedência como Modo Usuário (entrega antecipada) */
            if (rxPreRelease.test(canalDecl) || rxPreRelease.test(verName)) {
                return Object.freeze({
                    modo: 'usuario',
                    canal: 'pre-release',
                    ehDesenvolvimento: false,
                    ehUsuario: true,
                    ehPreRelease: true,
                    ehProducao: false,
                    versionName: verName
                });
            }
            const mDev = canalDecl.match(rxDev) || verName.match(rxDev);
            if (mDev) {
                return Object.freeze({
                    modo: 'desenvolvimento',
                    canal: String(mDev[1] || 'dev').toLowerCase(),
                    ehDesenvolvimento: true,
                    ehUsuario: false,
                    ehPreRelease: false,
                    ehProducao: false,
                    versionName: verName
                });
            }
            return Object.freeze({
                modo: 'usuario',
                canal: 'producao',
                ehDesenvolvimento: false,
                ehUsuario: true,
                ehPreRelease: false,
                ehProducao: true,
                versionName: verName
            });
        } catch (_) {
            return Object.freeze({
                modo: 'usuario',
                canal: 'producao',
                ehDesenvolvimento: false,
                ehUsuario: true,
                ehPreRelease: false,
                ehProducao: true,
                versionName: ''
            });
        }
    }

    function ehModoDesenvolvimento(manifestOpcional = null) {
        return obterPerfilExecucaoManifesto(manifestOpcional).ehDesenvolvimento;
    }

    function ehModoUsuario(manifestOpcional = null) {
        return obterPerfilExecucaoManifesto(manifestOpcional).ehUsuario;
    }

    /* Alias retrocompatível (ADR-037 -> ADR-039): reflete Modo Desenvolvimento definido no manifest.json */
    function ehAddonVersaoBeta(manifestOpcional = null) {
        return ehModoDesenvolvimento(manifestOpcional);
    }

    function normalizarTextoComparacao(str) {
        return String(str || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }


    return Object.freeze({ CHAVE_PERFIL_ATIVO, CHAVE_LISTA_PERFIS, PREFIXO_CHAVE_PERFIL_CFG, CHAVE_CONFIG_SYNC_PENDENTE, CHAVE_SYNC_PERFIL_BASE_TOP, LIMITE_BYTES_ITEM_SYNC, JANELA_DUPLO_CLIQUE_ICONE_MS, CHAVES_CONFIGURACAO_SINCRONIZAVEL, SET_CHAVES_SYNC, obterDefaultsModulo, lerJsonDeResposta, formatarNomeArquivoExportacao, clonarValorSimples, valoresIguaisConfig, ENUNS_CONFIGURACAO_VALIDOS, LIMITES_NUMERICOS_CONFIGURACAO, normalizarConteudoParaIntegridade, calcularHashPayloadExportacao, calcularAssinaturaSign, gerarCabecalhoPadraoArquivo, extrairCabecalhoComentarioExportacao, verificarIntegridadeConteudo, normalizarTextoComparacao });
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_config_helpers";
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
            origem: "src/lib-config/lib-config-helpers.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
