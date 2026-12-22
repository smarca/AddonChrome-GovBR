/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/compiler/linker-loader.js
- Hash: 051cdbf313581dfdf3b57a9942a6644d
- Sign: 57d5c7512519fe06cd8a598e4af40253c5ddae504efd54f50383078ee5d21406
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/compiler/linker-loader.js
 * - Classe Exportada: JusGovMarcaLinkerLoader (UMD/IIFE)
 * - Responsabilidade: Camada 2 do Compilador Marca - Linker/Loader modular com resolução topológica,
 *   detecção de ciclos, SHA-256 via Web Crypto API, parse de data sem overflow e destruir() ROOT-38.
 * - Referências: ADR-012, ADR-014, ADR-036, ADR-208, ARQ-25, ROOT-19, ROOT-22, ROOT-38.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JusGovMarcaLinkerLoader = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NULL_LINKER = Object.freeze({
        calcularSha256: async () => '',
        extrairManifestoPacote: (_t, id = 'pacote') => ({ id, dataModificacao: '', escopo: 'local', hashDeclarado: '', signDeclarado: '', dependencias: [] }),
        parsearData: () => 0,
        ligarPacotes: async () => ({ ok: true, ordemLigacao: [], erros: [], avisos: [] }),
        resolverDependencias: () => ({ ok: true, ordem: [], erros: [] }),
        destruir: () => true
    });

    class JusGovMarcaLinkerLoader {
        static get NULL_OBJECT() { return NULL_LINKER; }

        constructor() { this._modulosCarregados = new Map(); }

        async calcularSha256(conteudo) {
            const texto = String(conteudo || '');
            try {
                if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder === 'function') {
                    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
                    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
                }
            } catch (_) { }
            let h = 2166136261;
            for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
            return 'fnv1a_' + (h >>> 0).toString(16).padStart(8, '0');
        }

        extrairManifestoPacote(textoMd, idPadrao = 'pacote') {
            const txt = String(textoMd || '');
            const mData = txt.match(/^\s*(?:-\s*)?data\s*:\s*(\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2})/im);
            const mEsc = txt.match(/^\s*(?:-\s*)?escopo\s*:\s*(global|local|global_browser|guia_mestre)\b/im);
            const mHash = txt.match(/^[ \t]*(?:[\*\-][ \t]*)?Hash:[ \t]*([a-fA-F0-9]{8,64})/im);
            const mSign = txt.match(/^[ \t]*(?:[\*\-][ \t]*)?Sign:[ \t]*([a-fA-F0-9]{16,128})/im);
            const depsSet = new Set();
            const rxImp = /^\s*(?:-\s*)?(?:importar|import|dependeDe|herda)\s*:\s*([^\r\n]+)/gim;
            let m;
            while ((m = rxImp.exec(txt)) !== null) {
                m[1].split(/[,|]/).map((s) => s.trim()).filter((d) => d && !/^(?:https?:|\/\/|data:|blob:|ftp:)/i.test(d)).forEach((d) => depsSet.add(d));
            }
            /* ADR-225: Extrai também IMPORT ... FROM "./local.marca" de blocos ```marca */
            const rxImpCode = /^\s*IMPORT\s+(?:[\s\S]+?\s+FROM\s+)?["']([^"'\r\n]+)["']/gim;
            while ((m = rxImpCode.exec(txt)) !== null) {
                const depCod = String(m[1] || '').trim();
                if (depCod && !/^(?:https?:|\/\/|data:|blob:|ftp:)/i.test(depCod)) depsSet.add(depCod);
            }
            return {
                id: String(idPadrao || 'pacote').trim(),
                dataModificacao: mData ? mData[1].trim() : '',
                escopo: mEsc ? mEsc[1].toLowerCase() : 'local',
                hashDeclarado: mHash ? mHash[1].toLowerCase() : '',
                signDeclarado: mSign ? mSign[1].toLowerCase() : '',
                dependencias: Array.from(depsSet)
            };
        }

        /* ADR-208: Valida overflow de calendário (ex.: 31/02/2026 retorna 0) */
        parsearData(dataStr) {
            const m = String(dataStr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
            if (!m) return 0;
            const d = Number(m[1]), mo = Number(m[2]), a = Number(m[3]), h = Number(m[4]), mi = Number(m[5]), s = Number(m[6]);
            if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return 0;
            const dt = new Date(a, mo - 1, d, h, mi, s);
            if (dt.getFullYear() !== a || dt.getMonth() !== (mo - 1) || dt.getDate() !== d) return 0;
            return dt.getTime();
        }

        async ligarPacotes(pacotes = []) {
            const mapa = new Map(), erros = [], avisos = [];
            for (let i = 0; i < pacotes.length; i++) {
                const p = pacotes[i];
                if (!p || !p.id) continue;
                const idLimpo = String(p.id).trim();
                const manifesto = this.extrairManifestoPacote(p.conteudo, idLimpo);
                const sha256 = await this.calcularSha256(p.conteudo);
                const hlpInt = (typeof self !== 'undefined' && self.JusGovConfigHelpers) || (typeof window !== 'undefined' && window.JusGovConfigHelpers) || null;
                if (hlpInt && typeof hlpInt.verificarIntegridadeConteudo === 'function' && (manifesto.hashDeclarado || manifesto.signDeclarado)) {
                    const verInt = hlpInt.verificarIntegridadeConteudo(p.conteudo, idLimpo.endsWith('.json') ? 'json' : 'md');
                    if (!verInt.ok) avisos.push({ codigo: verInt.motivo === 'sign_invalido' ? 'LNK_SIGN_DIVERGENTE' : 'LNK_HASH_DIVERGENTE', pacote: idLimpo, mensagem: verInt.mensagem || `Integridade divergente em "${idLimpo}".` });
                } else if (manifesto.hashDeclarado && manifesto.hashDeclarado.length === 64 && !sha256.startsWith(manifesto.hashDeclarado)) {
                    avisos.push({ codigo: 'LNK_HASH_DIVERGENTE', pacote: idLimpo, mensagem: `Hash SHA-256 declarado (${manifesto.hashDeclarado.slice(0, 12)}) diverge do calculado (${sha256.slice(0, 12)}).` });
                }
                mapa.set(idLimpo, { id: idLimpo, manifesto, sha256, conteudo: p.conteudo });
            }

            const ordem = [], estadoCor = new Map();
            const visitar = (id, trilha) => {
                const cor = estadoCor.get(id) || 0;
                if (cor === 2) return;
                if (cor === 1) { erros.push({ codigo: 'LNK_DEPENDENCIA_CIRCULAR', pacote: id, mensagem: `Ciclo de dependência detectado: ${trilha.concat([id]).join(' -> ')}.` }); return; }
                const reg = mapa.get(id);
                if (!reg) { erros.push({ codigo: 'LNK_DEPENDENCIA_AUSENTE', pacote: id, mensagem: `Pacote dependente "${id}" não foi localizado pelo Linker.` }); return; }
                estadoCor.set(id, 1);
                reg.manifesto.dependencias.forEach((depId) => visitar(depId, trilha.concat([id])));
                estadoCor.set(id, 2);
                ordem.push(reg);
                this._modulosCarregados.set(id, reg);
            };
            mapa.forEach((_v, id) => visitar(id, []));

            return {
                ok: erros.length === 0,
                ordemLigacao: ordem.map((o) => ({ id: o.id, sha256: o.sha256, dataModificacao: o.manifesto.dataModificacao, escopo: o.manifesto.escopo, dependencias: o.manifesto.dependencias })),
                erros, avisos
            };
        }

        destruir() {
            this._modulosCarregados.clear();
            return true;
        }
    }

    return JusGovMarcaLinkerLoader;
}));
/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'linker_loader';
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
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/mod-automate/compiler/linker-loader.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
