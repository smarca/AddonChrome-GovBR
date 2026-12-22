/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Auditoria e Testes (Debug)
- Origem: src/cfg/mod-debug/debug-integridade.js
- Hash: 14d3b60befa680353ea6b3cabbf55423
- Sign: b655d74e5dc25df157b157a5581c6ad73d947d8f9fd7076f575648f0f0333a23
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/cfg/mod-debug/debug-integridade.js
 * - Classe Exportada: DebugIntegridade (self.JusGovDebugIntegridade)
 * - Métodos Públicos: executarAsync(ctx, onProgresso)
 * - Responsabilidade: Checagem discreta de integridade (Hash FNV-1a 128-bit + Sign HMAC-SHA256)
 *   de todos os componentes do addon, sem exibir caminhos nem nomes de arquivos ao usuário
 *   (reportando exclusivamente o nome base sem diretório em caso de divergência).
 * - Dependências: self.JusGovConfigHelpers (verificarIntegridadeConteudo, gerarCabecalhoPadraoArquivo)
 * - Regras / Seções: ADR-026, ARQ-47
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovDebugIntegridade = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const REGISTRO_COMPONENTES_INTERNOS = Object.freeze([
        "src/cfg/MODULO.md",
        "src/cfg/background.js",
        "src/cfg/catalogo-elementos-sistemas.json",
        "src/cfg/cfg-defaults.js",
        "src/cfg/dados-forenses.json",
        "src/cfg/editor_demo.js",
        "src/cfg/editor_demo_helpers.js",
        "src/cfg/estilos-temas.json",
        "src/cfg/exemplos.js",
        "src/cfg/exemplos.json",
        "src/cfg/global.css",
        "src/cfg/interface.json",
        "src/cfg/lib-background.js",
        "src/cfg/mod-debug/debug-algoritmos.js",
        "src/cfg/mod-debug/debug-fuzzing.js",
        "src/cfg/mod-debug/debug-geradores.js",
        "src/cfg/mod-debug/debug-integridade.js",
        "src/cfg/mod-debug/debug-mascaras.js",
        "src/cfg/mod-debug/debug-selecao.js",
        "src/cfg/mod-debug/debug-verificadores.js",
        "src/cfg/mod-debug/mod-debug.js",
        "src/cfg/offscreen.html",
        "src/cfg/offscreen.js",
        "src/cfg/onboarding.css",
        "src/cfg/onboarding.html",
        "src/cfg/onboarding.js",
        "src/cfg/options-laboratorio.js",
        "src/cfg/options.css",
        "src/cfg/options.html",
        "src/cfg/options.js",
        "src/cfg/perfis.json",
        "src/cfg/popup-ui-helpers.js",
        "src/cfg/popup-ministatus.js",
        "src/cfg/ministatus-flutuante.js",
        "src/cfg/popup.css",
        "src/cfg/popup.html",
        "src/cfg/popup.js",
        "src/cfg/calendario-feriados.json",
        "src/cfg/regras-sistema.json",
        "src/cfg/sidepanel.css",
        "src/cfg/sidepanel.html",
        "src/cfg/sidepanel.js",
        "src/lib-config/MODULO.md",
        "src/lib-config/lib-config-exportacao.js",
        "src/lib-config/lib-config-helpers.js",
        "src/lib-config/lib-config-icone.js",
        "src/lib-config/lib-config-perfis.js",
        "src/lib-config/lib-config-presenca.js",
        "src/lib-config/lib-config.js",
        "src/lib-constantes/MODULO.md",
        "src/lib-constantes/lib-constantes-catalogo.js",
        "src/lib-constantes/lib-constantes.js",
        "src/lib-seletor/MODULO.md",
        "src/lib-seletor/lib-seletor-dialogo.js",
        "src/lib-seletor/lib-seletor-extratores.js",
        "src/lib-seletor/lib-seletor-composto.js",
        "src/lib-seletor/lib-seletor.js",
        "src/lib-verificadores/MODULO.md",
        "src/lib-verificadores/lib-verificadores-boletos.js",
        "src/lib-verificadores/lib-verificadores-docs.js",
        "src/lib-verificadores/lib-verificadores.js",
        "src/lib/MODULO.md",
        "src/lib/lib-base-modulo.js",
        "src/lib/lib-comunicador.js",
        "src/lib/lib-infra-nativa.js",
        "src/lib/lib-container-modulo.js",
        "src/lib/lib-nucleo-worker.js",
        "src/lib/lib-worker-nucleo-host.js",
        "src/lib/lib-concorrencia-assincrona.js",
        "src/lib/lib-block-addon.js",
        "src/lib/lib-escopo-url.js",
        "src/lib/lib-calendario-feriados.js",
        "src/lib/lib-valor-extenso.js",
        "src/lib/lib-geradores.js",
        "src/lib/lib-injecao.js",
        "src/lib/lib-interface-usuario.js",
        "src/lib/lib-montador-ui.js",
        "src/lib/lib-offscreen.js",
        "src/lib/lib-registro-modulos.js",
        "src/lib/lib-sessao-temp.js",
        "src/lib/lib-ui-ancorado.js",
        "src/lib/lib-ui-autoaprendizado.js",
        "src/lib/lib-ui-componentes.js",
        "src/lib/lib-ui-tela.js",
        "src/lib/lib-ui-sync-cliente.js",
        "src/lib/lib-ui-tema.js",
        "src/lib/lib-urls.js",
        "src/mod-XPath/MODULO.md",
        "src/mod-XPath/ajuda.html",
        "src/mod-XPath/mod-xpath.js",
        "src/mod-XPath/opcoes.html",
        "src/mod-XPath/options-estilos-temas.js",
        "src/mod-XPath/options-mapeamento.js",
        "src/mod-XPath/xpath-inspetor-ui.js",
        "src/mod-XPath/xpath-regras-inspetor.js",
        "src/mod-anti-ampulheta/MODULO.md",
        "src/mod-anti-ampulheta/creta-anti-ampulheta.css",
        "src/mod-anti-ampulheta/eproc-anti-ampulheta.css",
        "src/mod-anti-ampulheta/generico-anti-ampulheta.css",
        "src/mod-anti-ampulheta/mod-anti-ampulheta.js",
        "src/mod-anti-ampulheta/pdpj-stf-stj-anti-ampulheta.css",
        "src/mod-anti-ampulheta/pje-anti-ampulheta.css",
        "src/mod-anti-ampulheta/popup.html",
        "src/mod-anti-ampulheta/saj-anti-ampulheta.css",
        "src/mod-anti-ampulheta/seeu-projudi-anti-ampulheta.css",
        "src/mod-automate/MODULO.md",
        "src/mod-automate/automate-barra-status.js",

        "src/mod-automate/automate-contextos.js",
        "src/mod-automate/automate-dialogos.css",
        "src/mod-automate/automate-dialogos.js",
        "src/mod-kernel/kernel-inspetor-vars-ui.js",
        "src/mod-kernel/kernel-monitor-painel-ui.js",
        "src/mod-kernel/kernel-painel-trafego-ui.js",
        "src/mod-kernel/kernel-painel-triade-ui.js",
        "src/mod-automate/automate-parser-md.js",
        "src/mod-automate/automate-studio-arvore.js",
        "src/mod-automate/automate-studio-intellisense.js",
        "src/mod-automate/automate-studio-modais.js",
        "src/mod-automate/automate-studio-paineis.js",
        "src/mod-automate/automate-studio-pipeline.js",
        "src/mod-automate/automate-studio-timetravel.js",
        "src/mod-automate/automate-studio-visual.js",
        "src/mod-automate/automate-studio.css",
        "src/mod-automate/ajuda.html",
        "src/mod-automate/automate-studio.html",
        "src/mod-automate/automate-studio.js",

        "src/mod-automate/compiler/analisador-cfg-ssa.js",
        "src/mod-automate/compiler/ast.js",
        "src/mod-automate/compiler/ast-visual-adapter.js",
        "src/mod-automate/compiler/auditor-parser-profundo.js",
        "src/mod-automate/compiler/avaliador-jsts.js",
        "src/mod-automate/compiler/catalogo-ssot.json",
        "src/mod-automate/compiler/catalogo-funcoes-pipe.json",
        "src/mod-automate/compiler/diff-patcher.js",
        "src/mod-automate/compiler/ffi-bindings.js",
        "src/mod-automate/compiler/intermediador-linguagem.js",
        "src/mod-automate/compiler/ir-ast-normalizada.js",
        "src/mod-automate/compiler/lexer.js",
        "src/mod-automate/compiler/linker-loader.js",
        "src/mod-automate/compiler/normalizador-sintaxe.js",
        "src/mod-automate/compiler/tradutor-importacao.js",
        "src/mod-automate/compiler/otimizador.js",
        "src/mod-automate/compiler/parser.js",
        "src/mod-automate/compiler/gerador-spec-ia.js",
        "src/mod-automate/compiler/pipeline-automatos.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote1.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote2.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote3.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote4.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote5.js",
        "src/mod-automate/compiler/pipeline-autotestes-lote6.js",
        "src/mod-automate/compiler/pipeline-linguagem.js",
        "src/mod-automate/compiler/semantico.js",
        "src/mod-automate/compiler/tipos.js",
        "src/mod-automate/mod-automate.js",
        "src/mod-automate/opcoes.html",
        "src/mod-automate/pacotes/Base.md",
        "src/mod-automate/pacotes/1.md",
        "src/mod-automate/pacotes/2.md",
        "src/mod-automate/pacotes/3.md",
        "src/mod-automate/popup.html",
        "src/mod-automate/runtime/automatos-statechart.js",
        "src/mod-automate/runtime/barramento-protocolo.js",
        "src/mod-automate/runtime/browser-hal-driver.js",
        "src/mod-automate/runtime/browser-hal-acoes.js",
        "src/mod-automate/runtime/ui-injector.js",
        "src/mod-automate/runtime/storage-db-bridge.js",
        "src/mod-kernel/kernel-supervisor.js",
        "src/mod-kernel/kernel-supervisor-fachadas.js",
        "src/mod-kernel/kernel-memoria.js",
        "src/mod-kernel/kernel-storage-sync.js",
        "src/mod-kernel/kernel-contexto-abas.js",
        "src/mod-kernel/kernel-scheduler.js",
        "src/mod-kernel/kernel-permissoes.js",
        "src/mod-kernel/kernel-diagnostico.js",
        "src/mod-kernel/kernel-ui-bridge.js",
        "src/mod-kernel/kernel-resiliencia-clone.js",
        "src/mod-kernel/kernel-event-bus.js",
        "src/mod-kernel/kernel-runtime-manager.js",
        "src/mod-kernel/kernel-boot.js",
        "src/mod-kernel/mod-kernel.js",
        "src/mod-automate/runtime/automate-scheduler.js",
        "src/mod-automate/runtime/hal-frame-router-sw.js",
        "src/mod-automate/runtime/hal-tab-router-sw.js",
        "src/mod-automate/runtime/interpretador-ast.js",
        "src/mod-automate/runtime/nucleo-failback-ci.js",
        "src/mod-automate/runtime/observabilidade-otel.js",
        "src/mod-automate/runtime/observador-objetos-reativo.js",
        "src/mod-automate/runtime/observador-rede-rota-main.js",
        "src/mod-automate/runtime/paradigmas-reativo-funcional.js",
        "src/mod-automate/runtime/pipe-engine-async.js",
        "src/mod-automate/runtime/pipe-engine.js",
        "src/mod-automate/runtime/pipe-mv3-bridge.js",
        "src/mod-automate/runtime/ponte-wit-contexto.js",
        "src/mod-automate/runtime/ponte-wit-webidl.js",
        "src/mod-automate/runtime/replay-debugger.js",
        "src/mod-automate/runtime/self-healing-locators.js",
        "src/mod-automate/runtime/signals-reativos.js",
        "src/mod-automate/runtime/stdlib-ajuda-introspeccao.js",
        "src/mod-automate/runtime/stdlib-crypto-ambiente.js",
        "src/mod-automate/runtime/stdlib-crypto-nativo.js",
        "src/mod-automate/runtime/stdlib-matriz-engine.js",
        "src/mod-automate/runtime/web-dom-moderno.js",
        "src/mod-automate/specs/17_ESPECIFICACAO_LINGUAGEM_MARCA.md",
        "src/mod-automate/specs/18_ESPECIFICACAO_FORMATO_MD_MARCA.md",
        "src/mod-automate/specs/19_ESPECIFICACAO_FORMATO_JSON_MARCA.md",
        "src/mod-automate/specs/21_ESPECIFICACAO_FUNCOES_PIPE_COMPLETA.md",
        "src/mod-colar/MODULO.md",
        "src/mod-colar/colar-formatacao.js",
        "src/mod-colar/mod-colar.js",
        "src/mod-colar/opcoes.html",
        "src/mod-copia/MODULO.md",
        "src/mod-copia/ajuda.html",
        "src/mod-copia/copia-acumulador-tabela.js",
        "src/mod-copia/copia-acumulador.js",
        "src/mod-copia/copia-aviso-auditoria.js",
        "src/mod-copia/copia-aviso-flutuante.js",
        "src/mod-copia/copia-aviso-render.js",
        "src/mod-copia/copia-clipboard.js",
        "src/mod-copia/copia-comportamento-dom.js",
        "src/mod-copia/copia-comportamento-links.js",
        "src/mod-copia/copia-copiar-nativo.js",
        "src/mod-copia/copia-copiar.js",
        "src/mod-copia/copia-dom.js",
        "src/mod-copia/copia-estagio1.js",
        "src/mod-copia/copia-estagio2.js",
        "src/mod-copia/copia-estagio3.js",
        "src/mod-copia/copia-estagio4.js",
        "src/mod-copia/copia-estagio5.js",
        "src/mod-copia/copia-estagio6.js",
        "src/mod-copia/copia-filtros-html-basico.js",
        "src/mod-copia/copia-filtros-html-niveis.js",
        "src/mod-copia/copia-filtros-html.js",
        "src/mod-copia/copia-filtros.js",
        "src/mod-copia/copia-geometria.js",
        "src/mod-copia/copia-minutas.js",
        "src/mod-copia/copia-monitor-dom.js",
        "src/mod-copia/copia-politica-selecao.js",
        "src/mod-copia/copia-progressao.js",
        "src/mod-copia/copia-protecao-main.js",
        "src/mod-copia/copia-selecionar.js",
        "src/mod-copia/copia-synccfg.js",
        "src/mod-copia/copia-teclado.js",
        "src/mod-copia/copia-validadores.js",
        "src/mod-copia/copia-visual-flash.js",
        "src/mod-copia/copia-visual-marcadores.js",
        "src/mod-copia/copia-visual.js",
        "src/mod-copia/debug.html",
        "src/mod-copia/lib-copia-filtros-texto.js",
        "src/mod-copia/lib-copia-padroes.js",
        "src/mod-copia/mod-copia.js",
        "src/mod-copia/opcoes.html",
        "src/mod-copia/popup.html",
        "src/mod-fullscreen/MODULO.md",
        "src/mod-fullscreen/mod-fullscreen.js",
        "src/mod-fullscreen/opcoes.html",
        "src/mod-fullscreen/options-fullscreen.js",
        "src/mod-input/MODULO.md",
        "src/mod-input/input-atalho-f1.js",
        "src/mod-input/input-botao-meio.js",
        "src/mod-input/input-botoes-laterais.js",
        "src/mod-input/input-caixa-rapida.js",
        "src/mod-input/input-orquestrador-mouse.js",
        "src/mod-input/input-teclado-campos.js",
        "src/mod-input/mod-input.js",
        "src/mod-input/opcoes.html",
        "src/mod-manut/MODULO.md",
        "src/mod-manut/mod-manut.js",
        "src/mod-manut/opcoes.html",
        "src/mod-navegador/MODULO.md",
        "src/mod-navegador/mod-navegador.js",
        "src/mod-navegador/navegador-acoes-abas.js",
        "src/mod-navegador/navegador-anti-duplicacao.js",
        "src/mod-navegador/navegador-descarte.js",
        "src/mod-navegador/navegador-historico-abas.js",
        "src/mod-navegador/navegador-janela-unica.js",
        "src/mod-navegador/navegador-ordenacao-dominios.js",
        "src/mod-navegador/navegador-ordenacao-grupos.js",
        "src/mod-navegador/navegador-ordenacao.js",
        "src/mod-navegador/navegador-origens-aba.js",
        "src/mod-navegador/navegador-urls-normalizacao.js",
        "src/mod-navegador/opcoes.html",
        "src/mod-produt/MODULO.md",
        "src/mod-produt/lib-produt-bem-estar.js",
        "src/mod-produt/mod-produt.js",
        "src/mod-produt/opcoes.html",
        "src/mod-produt/options-pomodoro-inteligente.js",
        "src/mod-produt/produt-audio-offscreen.js",
        "src/mod-produt/produt-barra-backdrop.js",
        "src/mod-produt/produt-barra-geometria.js",
        "src/mod-produt/produt-barra-injecao.js",
        "src/mod-produt/produt-bem-estar-cards.js",
        "src/mod-produt/produt-estado-trabalho.js",
        "src/mod-produt/produt-estatisticas-inteligente.js",
        "src/mod-produt/produt-ipc.js",
        "src/mod-produt/produt-motor-ciclos.js",
        "src/mod-produt/produt-motor-descanso.js",
        "src/mod-produt/produt-motor-flexivel.js",
        "src/mod-produt/produt-planos-inteligente.js",
        "src/mod-produt/produt-resumo-ui.js",
        "src/mod-produt/produt-sync-nuvem.js",
        "src/mod/MODULO.md",
        "src/mod/mod-estilos-temas.js"
    ]);

    /* Extrai somente o nome base do arquivo sem expor diretórios internos */
    function extrairNomeBaseSemDiretorio(caminho) {
        const limpo = String(caminho || '').replace(/\\/g, '/');
        const idx = limpo.lastIndexOf('/');
        return idx >= 0 ? limpo.slice(idx + 1) : limpo;
    }

    /* Identifica a extensão do componente para aplicar a normalização de comentários correta */
    function extrairExtensao(caminho) {
        const m = String(caminho || '').match(/\.([a-z0-9]+)$/i);
        return m ? m[1].toLowerCase() : '';
    }

    class DebugIntegridade {
        /* Varre todos os componentes registrados validando cabeçalho padrão, Hash e Sign */
        async executarAsync(ctx = {}, onProgresso = null) {
            const registrar = (ctx && typeof ctx.registrar === 'function') ? ctx.registrar : (() => { });
            const helpers = (typeof self !== 'undefined' && self.JusGovConfigHelpers)
                ? self.JusGovConfigHelpers
                : ((typeof window !== 'undefined' && window.JusGovConfigHelpers) ? window.JusGovConfigHelpers : null);

            if (!helpers || typeof helpers.verificarIntegridadeConteudo !== 'function') {
                registrar(false, 'INTEGRIDADE', 'Motor de verificação de integridade indisponível.');
                return { ok: false, verificados: 0, falhas: [] };
            }

            const podeFetchExt = Boolean(
                typeof chrome !== 'undefined' &&
                chrome.runtime &&
                typeof chrome.runtime.getURL === 'function' &&
                typeof fetch === 'function' &&
                typeof location !== 'undefined' &&
                /^chrome-extension:|^moz-extension:|^edge-extension:/i.test(String(location.protocol || ''))
            );

            if (!podeFetchExt) {
                const amostra = '/* cabecalho */\n// comentario\n\nconst teste = 1;\n';
                const cab = helpers.gerarCabecalhoPadraoArquivo({ tipoComentario: 'js', modulo: 'Integridade', origem: 'autoteste', conteudo: amostra });
                const docOk = helpers.verificarIntegridadeConteudo(cab.cabecalho + '\n' + amostra, 'js');
                const docAlt = helpers.verificarIntegridadeConteudo(cab.cabecalho + '\nconst teste = 2;\n', 'js');
                const autoOk = Boolean(docOk.ok && docOk.verificado && docOk.temHash && docOk.temSign && !docAlt.ok);
                registrar(
                    autoOk,
                    'INTEGRIDADE',
                    autoOk
                        ? 'Verificação do motor de integridade (Hash + Sign) aprovada.'
                        : 'Falha no autoteste interno de integridade.'
                );
                return { ok: autoOk, verificados: 1, falhas: autoOk ? [] : [{ nomeBase: 'autoteste', motivo: 'erro_interno' }] };
            }

            const total = REGISTRO_COMPONENTES_INTERNOS.length;
            const falhas = [];
            let verificados = 0;

            for (let i = 0; i < total; i++) {
                const rel = REGISTRO_COMPONENTES_INTERNOS[i];
                const nomeBase = extrairNomeBaseSemDiretorio(rel);
                const ext = extrairExtensao(rel);
                if (typeof onProgresso === 'function' && (i % 20 === 0 || i === total - 1)) {
                    onProgresso(Math.round(((i + 1) / Math.max(1, total)) * 100), 'Verificando integridade dos componentes...');
                }
                try {
                    const url = chrome.runtime.getURL(rel);
                    const resp = await fetch(url, { cache: 'no-store' });
                    if (!resp || !resp.ok) {
                        /* ROOT-22 / ADR-051: Pacotes de exemplo (.md/.json em pacotes/) são opcionais (Safe-Delete) */
                        if (/^src\/mod-automate\/pacotes\//i.test(rel)) continue;
                        falhas.push({ nomeBase, motivo: 'inacessível' });
                        continue;
                    }
                    const texto = await resp.text();
                    verificados++;
                    const verif = helpers.verificarIntegridadeConteudo(texto, ext);
                    if (!verif.temCabecalho || !verif.temHash || !verif.temSign) {
                        falhas.push({ nomeBase, motivo: 'sem cabeçalho/Hash/Sign' });
                    } else if (!verif.ok) {
                        falhas.push({ nomeBase, motivo: verif.motivo === 'sign_invalido' ? 'Sign inválido' : 'Hash inválido' });
                    }
                } catch (_) {
                    falhas.push({ nomeBase, motivo: 'erro de leitura' });
                }
            }

            if (falhas.length === 0) {
                registrar(
                    true,
                    'INTEGRIDADE',
                    `Checagem de integridade aprovada: todos os ${verificados} componentes validados (Hash e Sign íntegros).`
                );
            } else {
                const listaBases = falhas.map((f) => `${f.nomeBase} (${f.motivo})`).join(', ');
                registrar(
                    false,
                    'INTEGRIDADE',
                    `Divergência de integridade em ${falhas.length} componente(s).`,
                    { detalhe: `Arquivo(s) com erro: ${listaBases}` }
                );
            }
            return { ok: falhas.length === 0, verificados, falhas };
        }
    }

    Object.freeze(DebugIntegridade.prototype);
    return Object.freeze(DebugIntegridade);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "debug_integridade";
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
            origem: "src/cfg/mod-debug/debug-integridade.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
