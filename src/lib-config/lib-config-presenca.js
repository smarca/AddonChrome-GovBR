/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Configurações & Perfis
- Origem: src/lib-config/lib-config-presenca.js
- Hash: 16303e7fe8075446b7854e913825d345
- Sign: 697f0816c5a94828b26e2b37bbd811bc96dc6e978212fe49dc561481ef825ef3
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib-config/lib-config-presenca.js
 * - Classe Exportada: LibConfigPresenca (self.JusGovLibConfigPresenca / window.JusGovLibConfigPresenca) extends BaseModulo
 * - Responsabilidade: Controle passivo em nuvem (fora dos perfis, apagavel apenas pela lixeira total)
 *   dos navegadores que utilizam o addon, com UID local fixo, perfil ativo do addon em uso,
 *   espelho local para comparacao sem forcar sync, reacao passiva a storage.onChanged e limpeza
 *   automatica de registros de outros navegadores com mais de 1 ano (365 dias). Zero permissoes extras.
 * - Regras / Secoes: FEAT-170, ADR-135, ADR-117 (gating condicional), ENG-00, ENG-14.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovLibConfigPresenca = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(n) { this._nome = n || 'LibConfigPresenca'; }
            inicializar() { return true; }
            destruir() { return true; }
        };

    const CHAVE_SYNC_PRESENCA = 'jusgovPresencaNavegadoresCloud';
    const CHAVE_LOCAL_UID = 'jusgovPresencaUidLocal';
    const CHAVE_LOCAL_ESPELHO = 'jusgovPresencaNavegadoresLocal';
    const CHAVE_LOCAL_APELIDO = 'jusgovPresencaApelidoLocal';
    const CHAVE_LOCAL_EVENTOS = 'jusgovPresencaEventosRecentesLocal';

    const RETENCAO_OUTROS_MS = 365 * 24 * 60 * 60 * 1000; /* 1 ano */
    const INTERVALO_ATUALIZACAO_PASSIVA_MS = 30 * 60 * 1000; /* 30 min sem forcar sync */
    const MAX_NAVEGADORES_SYNC = 25;
    const LIMITE_BYTES_SYNC_SEGURO = 7200;

    /* Rotina auxiliar: gerar uid fixo local */
    function gerarUidFixoLocal() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return 'brw_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
            }
        } catch (_) { }
        const rnd = Math.floor(Math.random() * 1e12).toString(36);
        return 'brw_' + Date.now().toString(36) + '_' + rnd.slice(0, 8);
    }

    /* Coletar Ambiente Leve Seguro no escopo do modulo */
    function coletarAmbienteLeveSeguro() {
        let plataforma = 'Desconhecido';
        let tz = '';
        let versaoAddon = '';
        try {
            if (typeof navigator !== 'undefined') {
                if (navigator.userAgentData && navigator.userAgentData.platform) {
                    plataforma = String(navigator.userAgentData.platform).slice(0, 36);
                } else if (navigator.platform) {
                    plataforma = String(navigator.platform).slice(0, 36);
                } else if (navigator.userAgent) {
                    const ua = String(navigator.userAgent);
                    if (/Windows/i.test(ua)) plataforma = 'Windows';
                    else if (/Mac OS|Macintosh/i.test(ua)) plataforma = 'macOS';
                    else if (/Linux/i.test(ua)) plataforma = 'Linux';
                    else if (/CrOS/i.test(ua)) plataforma = 'ChromeOS';
                }
            }
        } catch (_) { }
        try {
            if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
                tz = String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').slice(0, 48);
            }
        } catch (_) { }
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
                versaoAddon = String((chrome.runtime.getManifest() || {}).version || '').slice(0, 24);
            }
        } catch (_) { }
        return { plataforma, tz, versaoAddon };
    }

    /* ADR-117: Coleta estritamente condicional caso build futuro possua permissoes extras (nunca exige novas permissoes) */
    async function coletarExtrasCondicionais(apiChrome) {
        const extras = {};
        if (!apiChrome) return extras;
        try {
            if (apiChrome.identity && typeof apiChrome.identity.getProfileUserInfo === 'function') {
                const infoId = await new Promise((res) => {
                    try {
                        apiChrome.identity.getProfileUserInfo({ accountStatus: 'ANY' }, (u) => {
                            if (apiChrome.runtime) void apiChrome.runtime.lastError;
                            res(u || null);
                        });
                    } catch (_) { res(null); }
                });
                if (infoId && infoId.email) extras.usuarioEmail = String(infoId.email).slice(0, 80);
            }
        } catch (_) { }
        try {
            if (apiChrome.enterprise && apiChrome.enterprise.deviceAttributes && typeof apiChrome.enterprise.deviceAttributes.getDeviceHostname === 'function') {
                const hostCorp = await new Promise((res) => {
                    try {
                        apiChrome.enterprise.deviceAttributes.getDeviceHostname((h) => {
                            if (apiChrome.runtime) void apiChrome.runtime.lastError;
                            res(h || '');
                        });
                    } catch (_) { res(''); }
                });
                if (hostCorp) extras.maquinaCorp = String(hostCorp).slice(0, 64);
            }
        } catch (_) { }
        return extras;
    }

    /* Rotina auxiliar: normalizar mapa registros */
    function normalizarMapaRegistros(bruto) {
        const out = {};
        if (!bruto || typeof bruto !== 'object') return out;
        const src = (bruto.registros && typeof bruto.registros === 'object') ? bruto.registros : bruto;
        Object.keys(src).forEach((uid) => {
            if (!uid || uid === 'versao' || uid === 'atualizadoEmTs') return;
            const it = src[uid];
            if (!it || typeof it !== 'object') return;
            out[uid] = {
                uid: String(it.uid || uid).slice(0, 40),
                apelido: String(it.apelido || '').slice(0, 48),
                perfilId: String(it.perfilId || 'padrao').slice(0, 48),
                perfilNome: String(it.perfilNome || it.perfilId || 'Padrão').slice(0, 48),
                plataforma: String(it.plataforma || '').slice(0, 36),
                tz: String(it.tz || '').slice(0, 48),
                versaoAddon: String(it.versaoAddon || '').slice(0, 24),
                primeiroRegistroTs: Number(it.primeiroRegistroTs || it.atualizadoEmTs || 0) || 0,
                atualizadoEmTs: Number(it.atualizadoEmTs || 0) || 0,
                ...(it.usuarioEmail ? { usuarioEmail: String(it.usuarioEmail).slice(0, 80) } : {}),
                ...(it.maquinaCorp ? { maquinaCorp: String(it.maquinaCorp).slice(0, 64) } : {})
            };
        });
        return out;
    }

    /* AUD-36: Normaliza mapa de exclusoes manuais (tombstones) com poda automatica apos retencao */
    function normalizarMapaRemovidos(bruto, agoraTs = Date.now(), retencaoMs = RETENCAO_OUTROS_MS) {
        const out = {};
        if (!bruto || typeof bruto !== 'object') return out;
        const src = (bruto.removidos && typeof bruto.removidos === 'object') ? bruto.removidos : {};
        Object.keys(src).forEach((uid) => {
            const ts = Number(src[uid] || 0);
            if (uid && ts > 0 && Math.max(0, agoraTs - ts) <= retencaoMs) out[uid] = ts;
        });
        return out;
    }

    /* Rotina auxiliar: compactar payload para sync preservando tombstones de exclusoes manuais */
    function compactarPayloadParaSync(registrosObj, uidProprio, removidosObj = {}) {
        const lista = Object.values(registrosObj || {}).filter((r) => r && r.uid);
        lista.sort((a, b) => {
            if (a.uid === uidProprio) return -1;
            if (b.uid === uidProprio) return 1;
            return (Number(b.atualizadoEmTs) || 0) - (Number(a.atualizadoEmTs) || 0);
        });
        const mantidos = lista.slice(0, MAX_NAVEGADORES_SYNC);
        const remLimpo = {};
        Object.keys(removidosObj || {}).slice(-30).forEach((k) => {
            const tsR = Number(removidosObj[k] || 0);
            if (k && tsR > 0) remLimpo[k] = tsR;
        });
        const buildObj = (arr) => {
            const regs = {};
            arr.forEach((r) => { regs[r.uid] = r; });
            return Object.keys(remLimpo).length > 0 ? { versao: 1, registros: regs, removidos: remLimpo } : { versao: 1, registros: regs };
        };
        let payload = buildObj(mantidos);
        while (mantidos.length > 1 && JSON.stringify(payload).length > LIMITE_BYTES_SYNC_SEGURO) {
            mantidos.pop();
            payload = buildObj(mantidos);
        }
        return payload;
    }

    /* Classe principal: LibConfigPresenca (FEAT-170 / ADR-135) */
    class LibConfigPresenca extends Base {
        constructor() {
            super('LibConfigPresenca');
            this._processandoSync = false;
        }

        /* Getter CHAVES: retorna o valor atual de chaves */
        static get CHAVES() {
            return Object.freeze({
                SYNC_PRESENCA: CHAVE_SYNC_PRESENCA,
                LOCAL_UID: CHAVE_LOCAL_UID,
                LOCAL_ESPELHO: CHAVE_LOCAL_ESPELHO,
                LOCAL_APELIDO: CHAVE_LOCAL_APELIDO,
                LOCAL_EVENTOS: CHAVE_LOCAL_EVENTOS
            });
        }

        /* Getter RETENCAO_OUTROS_MS: retorna o valor atual de retencao outros ms */
        static get RETENCAO_OUTROS_MS() {
            return RETENCAO_OUTROS_MS;
        }

        /* Obter Ou Criar Uid Local no escopo do modulo */
        async obterOuCriarUidLocal(chromeApi = null) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.storage || !api.storage.local) return gerarUidFixoLocal();
            const loc = await api.storage.local.get([CHAVE_LOCAL_UID]).catch(() => ({}));
            if (loc && typeof loc[CHAVE_LOCAL_UID] === 'string' && loc[CHAVE_LOCAL_UID].trim()) {
                return loc[CHAVE_LOCAL_UID].trim();
            }
            const novoUid = gerarUidFixoLocal();
            await api.storage.local.set({ [CHAVE_LOCAL_UID]: novoUid }).catch(() => { });
            return novoUid;
        }

        /* Obter Perfil Ativo Atual no escopo do modulo */
        async obterPerfilAtivoAtual(chromeApi = null, perfilOverride = null) {
            if (perfilOverride && (perfilOverride.perfilId || perfilOverride.id)) {
                const pid = String(perfilOverride.perfilId || perfilOverride.id || 'padrao');
                return { perfilId: pid, perfilNome: String(perfilOverride.perfilNome || perfilOverride.nome || pid) };
            }
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            let perfilId = 'padrao';
            let perfilNome = 'Padrão';
            try {
                if (api && api.storage) {
                    const [loc, syn] = await Promise.all([
                        api.storage.local ? api.storage.local.get(['perfilAtivoId']).catch(() => ({})) : Promise.resolve({}),
                        api.storage.sync ? api.storage.sync.get(['listaPerfis', 'jusgovSyncPerfilBaseTopLevel']).catch(() => ({})) : Promise.resolve({})
                    ]);
                    if (loc && typeof loc.perfilAtivoId === 'string' && loc.perfilAtivoId.trim()) {
                        perfilId = loc.perfilAtivoId.trim();
                    } else if (syn && typeof syn.jusgovSyncPerfilBaseTopLevel === 'string' && syn.jusgovSyncPerfilBaseTopLevel.trim()) {
                        perfilId = syn.jusgovSyncPerfilBaseTopLevel.trim();
                    }
                    const lista = (syn && Array.isArray(syn.listaPerfis)) ? syn.listaPerfis : [];
                    const enc = lista.find((p) => p && p.id === perfilId);
                    if (enc && enc.nome) perfilNome = String(enc.nome);
                    else perfilNome = perfilId === 'padrao' ? 'Padrão' : perfilId;
                }
            } catch (_) { }
            return { perfilId, perfilNome };
        }

        /* AUD-36: Mescla registros locais e nuvem respeitando tombstones de exclusoes manuais (impede ressurreicao) */
        analisarEMesclarMapas(mapaLocalBruto, mapaCloudBruto, uidProprio, agoraTs = Date.now(), retencaoMs = RETENCAO_OUTROS_MS) {
            const locMap = normalizarMapaRegistros(mapaLocalBruto);
            const cldMap = normalizarMapaRegistros(mapaCloudBruto);
            const remLoc = normalizarMapaRemovidos(mapaLocalBruto, agoraTs, retencaoMs);
            const remCld = normalizarMapaRemovidos(mapaCloudBruto, agoraTs, retencaoMs);
            const removidosManual = Object.assign({}, remLoc);
            Object.keys(remCld).forEach((kR) => {
                removidosManual[kR] = Math.max(Number(removidosManual[kR] || 0), Number(remCld[kR] || 0));
            });
            const mesclado = {};
            const removidosAntigos = [];
            const eventosDetectados = [];

            const todasChaves = new Set([...Object.keys(locMap), ...Object.keys(cldMap)]);
            todasChaves.forEach((uid) => {
                const rLoc = locMap[uid] || null;
                const rCld = cldMap[uid] || null;
                const maisRecente = (rCld && (!rLoc || rCld.atualizadoEmTs >= rLoc.atualizadoEmTs))
                    ? Object.assign({}, rLoc || {}, rCld)
                    : Object.assign({}, rCld || {}, rLoc);
                const tsDelManual = Number(removidosManual[uid] || 0);
                if (tsDelManual > 0 && tsDelManual >= Number(maisRecente.atualizadoEmTs || 0)) {
                    return;
                }
                if (rLoc && rCld && rLoc.primeiroRegistroTs > 0 && rCld.primeiroRegistroTs > 0) {
                    maisRecente.primeiroRegistroTs = Math.min(rLoc.primeiroRegistroTs, rCld.primeiroRegistroTs);
                }

                if (uid !== uidProprio) {
                    const idadeMs = Math.max(0, agoraTs - Number(maisRecente.atualizadoEmTs || 0));
                    if (maisRecente.atualizadoEmTs > 0 && idadeMs > retencaoMs) {
                        removidosAntigos.push(uid);
                        return;
                    }
                    if (!rLoc && rCld) {
                        eventosDetectados.push({ tipo: 'novo_navegador', uid, perfilId: rCld.perfilId, perfilNome: rCld.perfilNome, ts: agoraTs });
                    } else if (rLoc && rCld && rCld.atualizadoEmTs > rLoc.atualizadoEmTs) {
                        const intervaloAusenciaMs = Math.max(0, rCld.atualizadoEmTs - rLoc.atualizadoEmTs);
                        eventosDetectados.push({ tipo: 'retorno_navegador', uid, perfilId: rCld.perfilId, perfilNome: rCld.perfilNome, ausenciaMs: intervaloAusenciaMs, ts: agoraTs });
                    }
                }
                mesclado[uid] = maisRecente;
            });

            const outros = Object.values(mesclado)
                .filter((r) => r && r.uid !== uidProprio)
                .sort((a, b) => (Number(b.atualizadoEmTs) || 0) - (Number(a.atualizadoEmTs) || 0));

            return { uidProprio, proprio: mesclado[uidProprio] || null, outros, registros: mesclado, removidosManual, removidosAntigos, eventosDetectados };
        }

        /* Atualizar Presenca Local Passiva mantendo consistencia do estado */
        async atualizarPresencaLocalPassiva(chromeApi = null, opcoes = {}) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.storage || !api.storage.local) return { ok: false, motivo: 'storage_indisponivel' };

            const agora = Number(opcoes.agoraTs || Date.now());
            const uidProprio = await this.obterOuCriarUidLocal(api);
            const perfil = await this.obterPerfilAtivoAtual(api, opcoes.perfil || null);
            const amb = coletarAmbienteLeveSeguro();
            const extras = await coletarExtrasCondicionais(api);

            const [locRes, syncRes] = await Promise.all([
                api.storage.local.get([CHAVE_LOCAL_ESPELHO, CHAVE_LOCAL_APELIDO, CHAVE_LOCAL_EVENTOS]).catch(() => ({})),
                (api.storage.sync && typeof api.storage.sync.get === 'function')
                    ? api.storage.sync.get([CHAVE_SYNC_PRESENCA]).catch(() => ({}))
                    : Promise.resolve({})
            ]);

            const apelidoLocal = (typeof opcoes.apelido === 'string')
                ? opcoes.apelido.trim().slice(0, 48)
                : String((locRes && locRes[CHAVE_LOCAL_APELIDO]) || '').trim().slice(0, 48);

            const analise = this.analisarEMesclarMapas(
                locRes && locRes[CHAVE_LOCAL_ESPELHO],
                syncRes && syncRes[CHAVE_SYNC_PRESENCA],
                uidProprio,
                agora,
                opcoes.retencaoMs || RETENCAO_OUTROS_MS
            );

            const propAnt = analise.proprio;
            const mudouPerfilOuApelido = Boolean(
                !propAnt ||
                propAnt.perfilId !== perfil.perfilId ||
                propAnt.perfilNome !== perfil.perfilNome ||
                propAnt.apelido !== apelidoLocal ||
                propAnt.versaoAddon !== amb.versaoAddon
            );
            const passouIntervalo = !propAnt || (agora - Number(propAnt.atualizadoEmTs || 0)) >= Number(opcoes.intervaloMs || INTERVALO_ATUALIZACAO_PASSIVA_MS);
            const precisaGravarCloud = Boolean(opcoes.forcarGravacao || mudouPerfilOuApelido || passouIntervalo || analise.removidosAntigos.length > 0);

            const novoProprio = Object.assign({
                uid: uidProprio,
                apelido: apelidoLocal,
                perfilId: perfil.perfilId,
                perfilNome: perfil.perfilNome,
                plataforma: amb.plataforma,
                tz: amb.tz,
                versaoAddon: amb.versaoAddon,
                primeiroRegistroTs: (propAnt && propAnt.primeiroRegistroTs > 0) ? propAnt.primeiroRegistroTs : agora,
                atualizadoEmTs: agora
            }, extras);

            analise.registros[uidProprio] = novoProprio;
            analise.proprio = novoProprio;

            const payloadCompacto = compactarPayloadParaSync(analise.registros, uidProprio, analise.removidosManual);
            const eventosAnt = Array.isArray(locRes && locRes[CHAVE_LOCAL_EVENTOS]) ? locRes[CHAVE_LOCAL_EVENTOS] : [];
            const eventosNovos = eventosAnt.concat(analise.eventosDetectados).slice(-30);

            const localUpdate = { [CHAVE_LOCAL_ESPELHO]: payloadCompacto, [CHAVE_LOCAL_EVENTOS]: eventosNovos };
            if (typeof opcoes.apelido === 'string') localUpdate[CHAVE_LOCAL_APELIDO] = apelidoLocal;
            await api.storage.local.set(localUpdate).catch(() => { });

            let gravouCloud = false;
            if (precisaGravarCloud && api.storage.sync && typeof api.storage.sync.set === 'function') {
                this._processandoSync = true;
                try {
                    await api.storage.sync.set({ [CHAVE_SYNC_PRESENCA]: payloadCompacto });
                    gravouCloud = true;
                } catch (_) {
                } finally {
                    this._processandoSync = false;
                }
            }

            if (typeof this.registrarTrabalho === 'function') {
                this.registrarTrabalho(gravouCloud ? 'presenca_nuvem_atualizada' : 'presenca_local_verificada');
            }

            return {
                ok: true,
                uidProprio,
                proprio: novoProprio,
                outros: analise.outros,
                removidosAntigos: analise.removidosAntigos,
                eventosDetectados: analise.eventosDetectados,
                gravouCloud
            };
        }

        /* Executa rotina operacional: processar sincronizacao recebida */
        async processarSincronizacaoRecebida(novoValorCloud, chromeApi = null, opcoes = {}) {
            if (this._processandoSync) return { ok: true, ignoradoProprioWrite: true };
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.storage || !api.storage.local) return { ok: false };

            const agora = Number(opcoes.agoraTs || Date.now());
            const uidProprio = await this.obterOuCriarUidLocal(api);
            const locRes = await api.storage.local.get([CHAVE_LOCAL_ESPELHO, CHAVE_LOCAL_EVENTOS]).catch(() => ({}));
            const analise = this.analisarEMesclarMapas(
                locRes && locRes[CHAVE_LOCAL_ESPELHO],
                novoValorCloud,
                uidProprio,
                agora,
                opcoes.retencaoMs || RETENCAO_OUTROS_MS
            );

            const payloadCompacto = compactarPayloadParaSync(analise.registros, uidProprio, analise.removidosManual);
            const eventosAnt = Array.isArray(locRes && locRes[CHAVE_LOCAL_EVENTOS]) ? locRes[CHAVE_LOCAL_EVENTOS] : [];
            const eventosNovos = eventosAnt.concat(analise.eventosDetectados).slice(-30);

            await api.storage.local.set({ [CHAVE_LOCAL_ESPELHO]: payloadCompacto, [CHAVE_LOCAL_EVENTOS]: eventosNovos }).catch(() => { });

            if (analise.removidosAntigos.length > 0 && api.storage.sync && typeof api.storage.sync.set === 'function') {
                this._processandoSync = true;
                try {
                    await api.storage.sync.set({ [CHAVE_SYNC_PRESENCA]: payloadCompacto });
                } catch (_) {
                } finally {
                    this._processandoSync = false;
                }
            }

            if (typeof this.registrarTrabalho === 'function') {
                this.registrarTrabalho('presenca_sync_recebida', `outros=${analise.outros.length}`);
            }

            return { ok: true, uidProprio, proprio: analise.proprio, outros: analise.outros, removidosAntigos: analise.removidosAntigos, eventosDetectados: analise.eventosDetectados };
        }

        /* Obter Resumo Presenca no escopo do modulo */
        async obterResumoPresenca(chromeApi = null) {
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.storage || !api.storage.local) return { ok: false, uidProprio: '', proprio: null, outros: [], eventosRecentes: [] };
            const uidProprio = await this.obterOuCriarUidLocal(api);
            const [locRes, syncRes] = await Promise.all([
                api.storage.local.get([CHAVE_LOCAL_ESPELHO, CHAVE_LOCAL_APELIDO, CHAVE_LOCAL_EVENTOS]).catch(() => ({})),
                (api.storage.sync && typeof api.storage.sync.get === 'function')
                    ? api.storage.sync.get([CHAVE_SYNC_PRESENCA]).catch(() => ({}))
                    : Promise.resolve({})
            ]);
            const analise = this.analisarEMesclarMapas(
                locRes && locRes[CHAVE_LOCAL_ESPELHO],
                syncRes && syncRes[CHAVE_SYNC_PRESENCA],
                uidProprio,
                Date.now(),
                RETENCAO_OUTROS_MS
            );
            return {
                ok: true,
                uidProprio,
                apelidoLocal: String((locRes && locRes[CHAVE_LOCAL_APELIDO]) || ''),
                proprio: analise.proprio,
                outros: analise.outros,
                eventosRecentes: Array.isArray(locRes && locRes[CHAVE_LOCAL_EVENTOS]) ? locRes[CHAVE_LOCAL_EVENTOS].slice(-15) : []
            };
        }

        /* Atualiza o apelido deste navegador e grava imediatamente no espelho local e na nuvem */
        async definirApelidoLocal(novoApelido, chromeApi = null) {
            return await this.atualizarPresencaLocalPassiva(chromeApi, { apelido: String(novoApelido || '').trim().slice(0, 48), forcarGravacao: true });
        }

        /* AUD-04 / FEAT-170: Remove manualmente um navegador do registro de presenca (acionado exclusivamente pela lixeira) */
        async removerNavegador(uidAlvo, chromeApi = null) {
            const uidLimpo = String(uidAlvo || '').trim();
            if (!uidLimpo) return { ok: false, motivo: 'uid_invalido' };
            const api = chromeApi || (typeof chrome !== 'undefined' ? chrome : null);
            if (!api || !api.storage || !api.storage.local) return { ok: false, motivo: 'storage_indisponivel' };

            const uidProprio = await this.obterOuCriarUidLocal(api);
            const [locRes, syncRes] = await Promise.all([
                api.storage.local.get([CHAVE_LOCAL_ESPELHO]).catch(() => ({})),
                (api.storage.sync && typeof api.storage.sync.get === 'function')
                    ? api.storage.sync.get([CHAVE_SYNC_PRESENCA]).catch(() => ({}))
                    : Promise.resolve({})
            ]);
            const analise = this.analisarEMesclarMapas(
                locRes && locRes[CHAVE_LOCAL_ESPELHO],
                syncRes && syncRes[CHAVE_SYNC_PRESENCA],
                uidProprio,
                Date.now(),
                RETENCAO_OUTROS_MS
            );
            const existia = Object.prototype.hasOwnProperty.call(analise.registros, uidLimpo);
            delete analise.registros[uidLimpo];
            /* AUD-36: Registra tombstone com timestamp atual para impedir ressurreicao por outros navegadores */
            const remAtual = Object.assign({}, analise.removidosManual || {});
            remAtual[uidLimpo] = Date.now();
            const payloadCompacto = compactarPayloadParaSync(analise.registros, uidProprio, remAtual);

            const localUpdate = { [CHAVE_LOCAL_ESPELHO]: payloadCompacto };
            if (uidLimpo === uidProprio) localUpdate[CHAVE_LOCAL_APELIDO] = '';
            await api.storage.local.set(localUpdate).catch(() => { });

            if (api.storage.sync && typeof api.storage.sync.set === 'function') {
                this._processandoSync = true;
                try {
                    await api.storage.sync.set({ [CHAVE_SYNC_PRESENCA]: payloadCompacto });
                } catch (_) {
                } finally {
                    this._processandoSync = false;
                }
            }
            if (typeof this.registrarTrabalho === 'function') {
                this.registrarTrabalho('presenca_navegador_removido', `uid=${uidLimpo}`);
            }
            return { ok: true, removido: existia, uidRemovido: uidLimpo };
        }
    }

    return LibConfigPresenca;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_config_presenca";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || 'BUG_INTERNO_MODULO'),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg, motivo: msg, eventHash, eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib-config/lib-config-presenca.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
