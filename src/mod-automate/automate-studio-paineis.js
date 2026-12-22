/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Automação de Tarefas (Beta)
- Origem: src/mod-automate/automate-studio-paineis.js
- Hash: c745db0cfa5146c0b9242a72799fbed5
- Sign: eb90ee33bc6e46332e589f983a837e38b1734167bdb7699e5cd6c56016732022
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/mod-automate/automate-studio-paineis.js
 * - Classe Exportada: JusGovStudioPaineis (window.JusGovStudioPaineis)
 * - Métodos Públicos: _wsConfiguracoesContexto, _wsParametrosIniciais, _wsDialogos,
 *   _wsRaizContexto, _wsSubtelas, _wsEventos
 * - Responsabilidade: Desacoplar do núcleo automate-studio.js os painéis administrativos
 *   de estrutura do contexto (Configurações, Parâmetros Iniciais, Diálogos, Visão Raiz,
 *   Subtelas/Janelas e Eventos Reativos).
 * - Regras / Seções: ADR-028, ADR-031, ARQ-51 (Modularização 1b - ~1.260 linhas extraídas)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovStudioPaineis = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
const { enviarRuntime: _comEnviarRuntime, enviarAba: _comEnviarAba } = globalThis.JusGovComunicador.obterCanal('studio');

    /* Helper DOM integrado ao tradutor de tokens de tema claro/escuro do Studio */
    function dom(tag, estilos, texto) {
        const e = document.createElement(tag);
        if (estilos) {
            const estNorm = (typeof window !== 'undefined' && window.JusGovLibUiTema && typeof window.JusGovLibUiTema.traduzirEstiloInlineStudio === 'function')
                ? window.JusGovLibUiTema.traduzirEstiloInlineStudio(estilos)
                : estilos;
            Object.assign(e.style, estNorm);
        }
        if (texto !== undefined && texto !== null) e.textContent = String(texto);
        return e;
    }

    /* Clonagem segura de objetos de rascunho */
    function clonar(v) {
        return ((typeof JusGovBaseModulo !== 'undefined' && JusGovBaseModulo.clonarSeguro) ? JusGovBaseModulo.clonarSeguro : (v) => structuredClone(v))(v);
    }

    const NULL_STUDIO_PAINEIS = Object.freeze({
        destruir: () => true
    });

    /* Classe dedicada aos painéis de estrutura, configuração, telas, diálogos e eventos do Studio */
    class JusGovStudioPaineis {
        static get NULL_OBJECT() { return NULL_STUDIO_PAINEIS; }

        constructor(hostIde) {
            this.ide = hostIde;
        }

        _wsConfiguracoesContexto(area, ctx) {
            const ide = this.ide;
            const ctxHabAtual = ctx.habilitado !== false;
            const permParalelo = ctx.permitirExecucoesParalelas === true;
            const sempreAtivoAtual = ctx.sempreAtivo === true;
            const salvarCampoCtx = async (patch, msg) => {
                Object.assign(ctx, patch);
                const idxCu = ide.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
                if (idxCu >= 0) Object.assign(ide.contextosUsuario[idxCu], patch);
                else ide.contextosUsuario.push(Object.assign({ id: ctx.id }, patch));
                await ide.persistirTudo(msg);
            };

            const box = dom('div', { display: 'flex', flexDirection: 'column', gap: '10px' });
            box.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, '⚙️ Configurações do Contexto: ' + (ctx.nome || ctx.id)));

            // 1. Estado & Execuções Paralelas
            const cardEst = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' });
            const grpToggles = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' });
            grpToggles.appendChild(ide._btnIde(ctxHabAtual ? '✅ Contexto Habilitado' : '⛔ Contexto Desabilitado', ctxHabAtual ? '#065f46' : '#475569', ctxHabAtual ? '#6ee7b7' : '#e2e8f0', () => {
                const novoHab = !ctxHabAtual;
                if (!novoHab && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    _comEnviarRuntime({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: ctx.id, escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                }
                salvarCampoCtx({ habilitado: novoHab }, 'Contexto "' + (ctx.nome || ctx.id) + '" ' + (novoHab ? 'habilitado.' : 'desabilitado.'));
            }));
            const temLayersCtx = Array.isArray(ctx.subAutomacoes) && ctx.subAutomacoes.length > 0;
            if (!temLayersCtx) {
                /* Contexto sem Layers: mantem configuracoes operacionais de partida/escopo/ciclo/concorrencia aqui */
                grpToggles.appendChild(ide._btnIde(permParalelo ? '⚡ Múltiplas Execuções Paralelas: SIM' : '🔒 Execução Única (Sem Paralelismo)', permParalelo ? '#0369a1' : '#334155', '#ffffff', () => {
                    salvarCampoCtx({ permitirExecucoesParalelas: !permParalelo }, 'Execuções paralelas ' + (!permParalelo ? 'permitidas' : 'desativadas') + ' para "' + (ctx.nome || ctx.id) + '".');
                }));
                grpToggles.appendChild(ide._btnIde(sempreAtivoAtual ? '♾️ Sempre Ativo: SIM (Contínuo)' : '1️⃣ Sempre Ativo: NÃO', sempreAtivoAtual ? '#0d9488' : '#334155', '#ffffff', () => {
                    salvarCampoCtx({ sempreAtivo: !sempreAtivoAtual }, 'Modo Sempre Ativo ' + (!sempreAtivoAtual ? 'ativado' : 'desativado') + ' para "' + (ctx.nome || ctx.id) + '".');
                }));
                const cicloMainAtual = ctx.cicloMain === 'unica_vez' ? 'unica_vez' : 'loop_reativo';
                grpToggles.appendChild(ide._btnIde(
                    cicloMainAtual === 'loop_reativo' ? '🔄 Ciclo Main: Contínuo Reativo (Padrão · Zero-CPU)' : '1️⃣ Ciclo Main: Execução Única (1x)',
                    cicloMainAtual === 'loop_reativo' ? '#0f766e' : '#334155', '#ffffff', () => {
                        const proxCm = cicloMainAtual === 'loop_reativo' ? 'unica_vez' : 'loop_reativo';
                        salvarCampoCtx({ cicloMain: proxCm }, 'Ciclo do main() alterado para ' + (proxCm === 'loop_reativo' ? 'Contínuo Reativo (Zero-CPU).' : 'Execução Única (1x).'));
                    }
                ));
                const escAtual = ctx.escopoExecucao === 'global_browser' ? 'global_browser' : (ctx.escopoExecucao === 'apenas_principal' ? 'apenas_principal' : 'guia_mestre');
                const rotEsc = escAtual === 'guia_mestre'
                    ? '📑 Guias: Guia atual e suas filhas (Padrão)'
                    : (escAtual === 'apenas_principal' ? '🎯 Guias: Apenas Guia Principal' : '🌐 Guias: Global (Todas as guias)');
                const corEsc = escAtual === 'guia_mestre' ? '#0f766e' : (escAtual === 'apenas_principal' ? '#7c3aed' : '#4f46e5');
                grpToggles.appendChild(ide._btnIde(rotEsc, corEsc, '#ffffff', () => {
                    const prox = escAtual === 'guia_mestre' ? 'apenas_principal' : (escAtual === 'apenas_principal' ? 'global_browser' : 'guia_mestre');
                    const descP = prox === 'guia_mestre' ? 'Guia atual e suas filhas.' : (prox === 'apenas_principal' ? 'Apenas Guia Principal.' : 'Global (Todas as guias).');
                    salvarCampoCtx({ escopoExecucao: prox }, 'Escopo do contexto alterado para ' + descP);
                }));
                const partAtual = ctx.modoPartida === 'manual_guia' ? 'manual_guia' : 'auto_url';
                grpToggles.appendChild(ide._btnIde(partAtual === 'auto_url' ? '⚡ Partida: Automático ao abrir o site (Padrão)' : '✋ Partida: Manual (guia atual e filhas)', partAtual === 'auto_url' ? '#b45309' : '#1e3a8a', '#ffffff', () => {
                    const proxP = partAtual === 'auto_url' ? 'manual_guia' : 'auto_url';
                    salvarCampoCtx({ modoPartida: proxP }, 'Modo de partida do contexto alterado para ' + (proxP === 'auto_url' ? 'Automático ao abrir o site.' : 'Manual (guia atual e filhas).'));
                }));
            } else {
                /* Contexto com Layers: partida (auto-iniciar), escopo, ciclo e concorrencia pertencem a cada Layer */
                const avisoMig = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '5px 9px', borderRadius: '6px', background: '#0b172a', border: '1px solid #0d9488', color: '#99f6e4', fontSize: '11px' });
                avisoMig.appendChild(dom('span', null, '🧩 Auto Iniciar, Escopo de Guias, Ciclo Main e Concorrência são definidos individualmente em cada Layer (' + ctx.subAutomacoes.length + ').'));
                avisoMig.appendChild(ide._btnIde('🧩 Abrir Layers', '#0f766e', '#ffffff', () => ide.navegarPara({ tipo: 'layers', itemId: (ctx.subAutomacoes[0] && ctx.subAutomacoes[0].id) || null })));
                grpToggles.appendChild(avisoMig);
            }
            const motorAtual = ctx.modoMotorVm === 'declarativo' ? 'declarativo' : 'modo1_interpretado';
            const rotMotor = motorAtual === 'modo1_interpretado' ? '⚡ Motor: Único AST (Padrão)' : '📋 Motor: Declarativo (Fallback)';
            grpToggles.appendChild(ide._btnIde(rotMotor, motorAtual === 'modo1_interpretado' ? '#0e7490' : '#475569', '#ffffff', () => {
                const proxM = motorAtual === 'modo1_interpretado' ? 'declarativo' : 'modo1_interpretado';
                salvarCampoCtx({ modoMotorVm: proxM }, 'Motor de execução do contexto alterado para ' + proxM + '.');
            }));
            const idiomaAtualCtx = ctx.idiomaCodigo === 'en_US' ? 'en_US' : 'pt_BR';
            grpToggles.appendChild(ide._btnIde(idiomaAtualCtx === 'en_US' ? '🇺🇸 Comandos: Inglês (en_US)' : '🇧🇷 Comandos: Português (pt_BR)', '#1e293b', '#e2e8f0', () => {
                const proxI = idiomaAtualCtx === 'en_US' ? 'pt_BR' : 'en_US';
                ide.idiomaCodigoAutomate = proxI;
                salvarCampoCtx({ idiomaCodigo: proxI }, 'Idioma de comandos do contexto alterado para ' + proxI + '.');
            }));
            const autoCuraCtx = ctx.autoCuraAtiva !== false;
            grpToggles.appendChild(ide._btnIde(autoCuraCtx ? '🩹 Auto-Cura: ATIVA' : '🩹 Auto-Cura: DESATIVADA', autoCuraCtx ? '#065f46' : '#475569', '#ffffff', () => {
                salvarCampoCtx({ autoCuraAtiva: !autoCuraCtx }, 'Auto-Cura do contexto ' + (!autoCuraCtx ? 'ativada.' : 'desativada.'));
            }));
            cardEst.appendChild(grpToggles);
            const lblInstrCtx = dom('label', { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', fontSize: '11.5px', fontWeight: '700', color: '#cbd5e1' }, 'Instruções:');
            const txtInstrCtx = dom('textarea', { width: '100%', minHeight: '72px', padding: '6px 8px', borderRadius: '5px', border: '1px solid #334155', background: '#020617', color: '#e2e8f0', fontSize: '11px', lineHeight: '1.4', resize: 'vertical', boxSizing: 'border-box' });
            txtInstrCtx.placeholder = 'Descreva em detalhes o que este contexto faz na prática e a metodologia de implementação...';
            txtInstrCtx.value = String(ctx.instrucoes || '');
            txtInstrCtx.addEventListener('change', () => {
                salvarCampoCtx({ instrucoes: txtInstrCtx.value }, 'Instruções do contexto atualizadas.');
            });
            lblInstrCtx.appendChild(txtInstrCtx);
            cardEst.appendChild(lblInstrCtx);
            box.appendChild(cardEst);

            // 2. Propriedades / URLs Base
            const cardProps = dom('div', { background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', overflow: 'hidden' });
            cardProps.appendChild(ide._renderizarPainelPropriedadesContexto(ctx));
            box.appendChild(cardProps);

            // 3. Ferramentas e Atalhos do Contexto
            const cardFerr = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '8px' });
            cardFerr.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '🛠️ Ferramentas & Criação Rápida'));
            const linFerr = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px' });
            linFerr.appendChild(ide._btnIde('🔎 Procurar Global', ide.painelBuscaGlobalAberto ? '#b45309' : '#0f766e', '#ffffff', () => { ide.painelBuscaGlobalAberto = !ide.painelBuscaGlobalAberto; ide.renderizar(); }));
            linFerr.appendChild(ide._btnIde('🧭 Mapeamento XPath/CSS', '#1e3a8a', '#bfdbfe', () => ide.abrirMapeamentoManualAvancado(ctx)));
            linFerr.appendChild(ide._btnIde('🎯 Captura Avançada (Guias/Índices)', '#0f766e', '#ccfbf1', () => ide._abrirModalCapturaAvancadaGuia(ctx)));
            linFerr.appendChild(ide._btnIde('+ Objeto DOM', '#0369a1', '#ffffff', () => ide._iniciarNovoObjeto(ctx)));
            linFerr.appendChild(ide._btnIde('+ Comando / Evento', '#2563eb', '#ffffff', () => ide._iniciarNovoComando(ctx)));
            linFerr.appendChild(ide._btnIde('🤖 Modelo IA (.md)', '#4c1d95', '#e9d5ff', () => ide.abrirModalPromptIaExterna(ctx, null)));
            linFerr.appendChild(ide._btnIde('✅ Validar Estática Marca', '#065f46', '#d1fae5', () => {
                const objsV = ide.obterObjetosContexto(ctx);
                const pacV = ide._obterPacoteVariaveisContexto(ctx);
                const errosV = [], avisosV = [];
                (pacV.vinculosDom || []).forEach((v) => { if (v && v.objeto && v.objeto !== '__page__' && !objsV[v.objeto]) errosV.push('Vínculo ide.' + v.variavel + ' -> @' + v.objeto + ' inexistente'); });
                Object.keys(objsV).forEach((idO) => { if (ide.normalizarSeletores(objsV[idO]).length === 0) avisosV.push('Objeto @' + idO + ' sem seletores'); });
                ide.avisoTexto = errosV.length ? ('Validação Marca: ' + errosV.length + ' erro(s) - ' + errosV.slice(0, 3).join('; ')) : ('Validação Marca OK (' + Object.keys(objsV).length + ' objetos, ' + (pacV.vinculosDom || []).length + ' vínculos' + (avisosV.length ? ', ' + avisosV.length + ' aviso(s)' : '') + ').');
                ide.avisoTipo = errosV.length ? 'erro' : 'ok';
                ide.renderizar();
            }));
            cardFerr.appendChild(linFerr);
            box.appendChild(cardFerr);

            // 4. Exportação, Importação (Substituir / Anexar Diff ⬆+) e Exclusão
            const cardIo = dom('div', { padding: '10px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '8px' });
            cardIo.appendChild(dom('strong', { color: '#fbbf24', fontSize: '12px' }, '📦 Exportação, Importação (com Hash) & Manutenção'));
            const linIo = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' });
            const bExpInt = ide._btnIde('⬇ Exportar Contexto', '#1e293b', '#cbd5e1', () => ide.exportarJson(ctx));
            bExpInt.title = 'Exporta este contexto (.md ou .json) com Hash de integridade';
            linIo.appendChild(bExpInt);
            const bImpInt = ide._btnIde('⬆ Sobrescrever Tudo', '#7f1d1d', '#fecaca', () => { if (window.confirm('Substituir TODO o conteúdo deste contexto pelo arquivo importado?')) ide.importarJson(ctx, false); });
            bImpInt.title = 'Substitui o conteúdo deste contexto (mantendo o nome/UID atual)';
            linIo.appendChild(bImpInt);
            const bImpDiff = ide._btnIde('⬆+ Importar Parcial / Diff', '#0e7490', '#ffffff', () => ide.importarJson(ctx, true));
            bImpDiff.title = 'Anexa ao contexto atual: sobrescreve itens de mesmo ID, adiciona novos e mantém os demais';
            linIo.appendChild(bImpDiff);
            linIo.appendChild(ide._btnIde('⧉ Duplicar Contexto', '#1e3a8a', '#bfdbfe', () => ide._duplicarContexto(ctx)));
            if (!ctxHabAtual) linIo.appendChild(ide._btnIde('🗑️ Excluir Contexto', '#7f1d1d', '#fecaca', () => ide.excluirContexto(ctx)));
            cardIo.appendChild(linIo);
            box.appendChild(cardIo);

            area.appendChild(box);
            return area;
        }

        _wsParametrosIniciais(area, ctx) {
            const ide = this.ide;
            if (!ctx.parametrosInicializacao || typeof ctx.parametrosInicializacao !== 'object') {
                const telasInit = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
                const primeiroDlgId = Object.keys(telasInit)[0] || '';
                ctx.parametrosInicializacao = { dialogoInicialId: primeiroDlgId, modoPadrao: 'Perguntar', minimizarAoIniciar: true, variaveisIniciais: {} };
            }
            const p = ctx.parametrosInicializacao;
            if (!p.variaveisIniciais || typeof p.variaveisIniciais !== 'object') p.variaveisIniciais = {};
            const telas = (ctx && ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
            const idsTelas = Object.keys(telas);

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, '⚙️ Parâmetros de Inicialização do Contexto'));
            topo.appendChild(ide._btnIde('💾 Salvar Parâmetros', '#059669', '#ffffff', () => ide._salvarParametrosIniciaisContexto(ctx, p)));
            area.appendChild(topo);

            const box = dom('div', { background: '#0f172a', border: '1px solid #334155', borderTop: '3px solid #38bdf8', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px' });

            const g1 = dom('div', { display: 'grid', gridTemplateColumns: '1.3fr 1fr auto', gap: '8px', alignItems: 'end' });
            const opDlgs = [{ valor: '', rotulo: '-- Nenhum (Não exibir botão ⚙ no Popup) --' }].concat(
                idsTelas.map((idD) => ({ valor: idD, rotulo: (telas[idD].titulo || idD) + ' [' + idD + ']' }))
            );
            const sDlg = ide._selectIde('Tela / Diálogo de Configuração Inicial', opDlgs, p.dialogoInicialId || '');
            sDlg.select.addEventListener('change', () => { p.dialogoInicialId = sDlg.select.value; });

            const sModo = ide._selectIde('Modo Padrão ao dar Play', [
                { valor: 'Silente', rotulo: 'Silente (Automático)' },
                { valor: 'Automatizar', rotulo: 'Automatizar (Com confirmação)' },
                { valor: 'Perguntar', rotulo: 'Perguntar ao iniciar (abrir diálogo)' }
            ], p.modoPadrao || 'Perguntar');
            sModo.select.addEventListener('change', () => { p.modoPadrao = sModo.select.value; });

            const btnCriarCfg = ide._btnIde('+ Criar Diálogo Inicial', '#0284c7', '#ffffff', async () => {
                if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
                const idDlgNovo = 'dialogo_inicial';
                if (!ctx.telasDialogo[idDlgNovo]) {
                    ctx.telasDialogo[idDlgNovo] = {
                        id: idDlgNovo,
                        titulo: 'Parâmetros Iniciais - ' + (ctx.nome || ctx.id),
                        compacta: true,
                        botoes: ['Automatizar', 'Silente', 'Cancel'],
                        campos: [{ variavel: 'OpcaoInicial', tipo: 'text', rotulo: 'Opção Inicial', opcoes: [], grupo: 'Geral' }]
                    };
                }
                p.dialogoInicialId = idDlgNovo;
                await ide._salvarTelasDialogoContexto(ctx, 'Diálogo inicial criado!');
                await ide._salvarParametrosIniciaisContexto(ctx, p, 'Diálogo inicial vinculado aos parâmetros de inicialização.');
            });
            g1.appendChild(sDlg.wrap); g1.appendChild(sModo.wrap); g1.appendChild(btnCriarCfg);
            box.appendChild(g1);

            const chkWrap = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#cbd5e1', fontSize: '11.5px', cursor: 'pointer' });
            const chkMin = document.createElement('input');
            chkMin.type = 'checkbox';
            chkMin.checked = p.minimizarAoIniciar !== false;
            chkMin.addEventListener('change', () => { p.minimizarAoIniciar = chkMin.checked; });
            chkWrap.appendChild(chkMin);
            chkWrap.appendChild(document.createTextNode('Minimizar barra flutuante automaticamente ao iniciar Play'));
            box.appendChild(chkWrap);

            // Tabela de Variáveis / Parâmetros Iniciais
            const secVars = dom('div', { borderTop: '1px dashed #334155', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' });
            const cabVars = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' });
            cabVars.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '📌 Variáveis de Inicialização (carregadas ao iniciar este contexto)'));
            cabVars.appendChild(ide._btnIde('+ Parâmetro', '#2563eb', '#ffffff', () => {
                ide.rascunhoNovoParamInit = { chave: '', valor: '' };
                ide.renderizar();
            }));
            secVars.appendChild(cabVars);

            if (ide.rascunhoNovoParamInit) {
                const rn = ide.rascunhoNovoParamInit;
                const fr = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1.5fr auto', gap: '6px', alignItems: 'end', padding: '6px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '5px' });
                const iCh = ide._inputIde('Nome da Variável (ex: Limite)', rn.chave);
                const iVl = ide._inputIde('Valor Inicial', rn.valor);
                const br = dom('div', { display: 'flex', gap: '4px' });
                br.appendChild(ide._btnIde('Adicionar', '#059669', '#ffffff', async () => {
                    const k = iCh.input.value.trim().replace(/^(?:this\.|\$\$_?|\$__?|&_)/, '').replace(/\s+/g, '_');
                    if (!k) return;
                    p.variaveisIniciais[k] = iVl.input.value;
                    ide.rascunhoNovoParamInit = null;
                    await ide._salvarParametrosIniciaisContexto(ctx, p, 'Parâmetro "' + k + '" adicionado.');
                }));
                br.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoNovoParamInit = null; ide.renderizar(); }));
                fr.appendChild(iCh.wrap); fr.appendChild(iVl.wrap); fr.appendChild(br);
                secVars.appendChild(fr);
            }

            const chavesP = Object.keys(p.variaveisIniciais);
            if (chavesP.length === 0) {
                secVars.appendChild(dom('div', { fontSize: '11px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum parâmetro inicial cadastrado.'));
            } else {
                if (!Array.isArray(p.variaveisIniciaisDesabilitadas)) p.variaveisIniciaisDesabilitadas = [];
                chavesP.forEach((k) => {
                    const desabP = p.variaveisIniciaisDesabilitadas.includes(k);
                    const rowP = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1.6fr auto', gap: '6px', alignItems: 'center', padding: '4px 8px', background: '#020617', border: '1px solid #1e293b', borderRadius: '4px', opacity: desabP ? '0.5' : '1' });
                    rowP.appendChild(dom('strong', { color: '#93c5fd', fontFamily: 'Consolas, monospace', fontSize: '11px' }, k));
                    const inpV = document.createElement('input');
                    inpV.type = 'text';
                    inpV.value = String(p.variaveisIniciais[k] ?? '');
                    Object.assign(inpV.style, { padding: '3px 6px', borderRadius: '4px', background: '#0f172a', color: '#a7f3d0', border: '1px solid #334155', fontSize: '11px', fontFamily: 'Consolas, monospace' });
                    if (typeof window !== 'undefined' && window.JusGovAutomateStudioIntellisense) {
                        window.JusGovAutomateStudioIntellisense.anexarContratoCampo(inpV, 'expressao_marca');
                    }
                    inpV.addEventListener('input', () => { p.variaveisIniciais[k] = inpV.value; });
                    rowP.appendChild(inpV);
                    rowP.appendChild(ide._criarGrupoAcoesEntidadePadrao({
                        desabilitado: desabP,
                        tipEditar: 'Editar valor do parâmetro',
                        onEditar: () => { inpV.focus(); inpV.select(); },
                        tipDesabilitar: 'Desabilitar variável de inicialização',
                        tipHabilitar: 'Habilitar variável de inicialização',
                        onAlternar: async () => {
                            if (p.variaveisIniciaisDesabilitadas.includes(k)) p.variaveisIniciaisDesabilitadas = p.variaveisIniciaisDesabilitadas.filter((x) => x !== k);
                            else p.variaveisIniciaisDesabilitadas.push(k);
                            await ide._salvarParametrosIniciaisContexto(ctx, p, 'Parâmetro "' + k + '" ' + (p.variaveisIniciaisDesabilitadas.includes(k) ? 'desabilitado.' : 'habilitado.'));
                        },
                        tipExcluir: 'Excluir parâmetro desabilitado',
                        onExcluir: async () => {
                            if (!desabP) return;
                            delete p.variaveisIniciais[k];
                            p.variaveisIniciaisDesabilitadas = p.variaveisIniciaisDesabilitadas.filter((x) => x !== k);
                            await ide._salvarParametrosIniciaisContexto(ctx, p, 'Parâmetro "' + k + '" excluído.');
                        }
                    }));
                    secVars.appendChild(rowP);
                });
            }

            box.appendChild(secVars);
            area.appendChild(box);
            return area;
        }

        _wsDialogos(area, ctx) {
            const ide = this.ide;
            if (!ctx.telasDialogo || typeof ctx.telasDialogo !== 'object') ctx.telasDialogo = {};
            const telas = ctx.telasDialogo;
            const idsTelas = Object.keys(telas);
            const chamados = ide._coletarDialogosChamadosRotinas(ctx);

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '13px' }, `💬 Diálogos do Contexto (${idsTelas.length} declarados · ${chamados.length} chamadas em execução)`));
            const grpTopo = dom('div', { display: 'flex', gap: '6px' });
            grpTopo.appendChild(ide._btnIde('+ Novo Diálogo', '#db2777', '#ffffff', async () => {
                const novoId = 'dlg_' + Date.now().toString(36).slice(-4);
                telas[novoId] = {
                    id: novoId,
                    titulo: 'Novo Diálogo (' + novoId + ')',
                    compacta: true,
                    botoes: ['OK', 'Cancel'],
                    campos: [{ variavel: 'Opcao', tipo: 'text', rotulo: 'Valor', opcoes: [], grupo: 'Geral' }]
                };
                ide.dialogoSelecionadoId = novoId;
                await ide._salvarTelasDialogoContexto(ctx, 'Diálogo "' + novoId + '" criado.');
            }));
            topo.appendChild(grpTopo);
            area.appendChild(topo);

            // 0) Grade Padronizada Compartilhada de Diálogos (@@_UID) com Chamadores, ⛔/⚠, Campos, Botões e Descrição (ADR-107 / UX-91)
            if (idsTelas.length > 0 && typeof ide._renderizarGradeEntidadesPadronizada === 'function') {
                const audDlgCtx = (typeof ide.obterAuditoriaParserContexto === 'function') ? ide.obterAuditoriaParserContexto(ctx, false) : null;
                const linhasDlg = idsTelas.map((idT) => {
                    const def = telas[idT] || {};
                    const chamEste = chamados.filter((ch) => ch && String(ch.telaId || ch.id || '').replace(/^@@_?/, '').toLowerCase() === idT.toLowerCase());
                    const diagD = ide._obterDiagnosticoItemAuditoria(audDlgCtx, 'dialogo', idT);
                    const chHD = 'dlg:' + idT;
                    const grpHD = ide._criarParHierarquiaGenerico(chHD, chamEste.length, (Array.isArray(def.campos) ? def.campos.length : 0), `Chamado em ${chamEste.length} rotina(s)`, `${Array.isArray(def.campos) ? def.campos.length : 0} campo(s)`);
                    const acimaD = ide._hierarquiaExpandidaPadrao && ide._hierarquiaExpandidaPadrao[chHD + ':p']
                        ? ide._criarPainelRefsHierarquia('pai', 'Chamado em', chamEste.map((ch) => ({ rotulo: '⚡ ' + String(ch.comandoId || ch.rotina || '').replace(/\(\)\s*$/, '') + '()', cor: '#f472b6', onClick: ch.comandoId ? (() => ide.abrirItemEmAba('editor_comando', ch.comandoId, ch.comandoId + '()')) : null })))
                        : null;
                    const abaixoD = ide._hierarquiaExpandidaPadrao && ide._hierarquiaExpandidaPadrao[chHD + ':f']
                        ? ide._criarPainelRefsHierarquia('filho', 'Variáveis / Campos', (Array.isArray(def.campos) ? def.campos : []).map((cp) => ({ rotulo: '$_' + String(cp.variavel || '').replace(/^\$_?/, '') + ' (' + (cp.tipo || 'text') + ')', cor: '#fbcfe8' })))
                        : null;
                    const desabDlg = Boolean(def.desabilitado);
                    const acsD = ide._criarGrupoAcoesEntidadePadrao({
                        desabilitado: desabDlg,
                        extrasAntes: [ide._microBtn('⧉', 'Duplicar diálogo', false, (eD) => { eD.stopPropagation(); ide._duplicarDialogoComoBase(ctx, idT); }, '#cbd5e1')],
                        tipEditar: 'Selecionar / Editar diálogo',
                        onEditar: () => { ide.dialogoSelecionadoId = idT; ide.renderizar(); },
                        tipDesabilitar: 'Desabilitar diálogo',
                        tipHabilitar: 'Habilitar diálogo',
                        onAlternar: async () => {
                            def.desabilitado = !desabDlg;
                            await ide._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" ${def.desabilitado ? 'desabilitado' : 'habilitado'}.`);
                        },
                        tipExcluir: 'Excluir diálogo desabilitado',
                        onExcluir: async () => {
                            if (!desabDlg) return;
                            delete telas[idT];
                            if (ide.dialogoSelecionadoId === idT) ide.dialogoSelecionadoId = '';
                            await ide._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" excluído.`);
                        }
                    });
                    return {
                        chave: idT,
                        bg: ide.dialogoSelecionadoId === idT ? '#2e1065' : '#0f172a',
                        borda: ide.dialogoSelecionadoId === idT ? '#ec4899' : '#334155',
                        bordaEsq: desabDlg ? '#64748b' : '#ec4899',
                        opacidade: desabDlg ? '0.52' : '1',
                        diag: diagD,
                        acimaEl: acimaD,
                        abaixoEl: abaixoD,
                        onClick: () => { ide.dialogoSelecionadoId = idT; ide.renderizar(); },
                        celulas: {
                            hier: grpHD,
                            diag: ide._criarBotaoDiagnosticoSimbolo(diagD, () => { ide.dialogoSelecionadoId = idT; ide.renderizar(); }),
                            uid: dom('strong', { color: '#fbcfe8', fontFamily: 'Consolas, monospace' }, '@@_' + idT),
                            campos: ide._pill((Array.isArray(def.campos) ? def.campos.length : 0) + ' campos', '#020617', '#f9a8d4'),
                            botoes: ide._pill(Array.isArray(def.botoes) ? def.botoes.join(' | ') : 'OK', '#020617', '#93c5fd'),
                            descricao: def.titulo || '',
                            acoes: acsD
                        }
                    };
                });
                area.appendChild(ide._renderizarGradeEntidadesPadronizada({
                    itens: linhasDlg,
                    mostrarCabecalho: true,
                    marginBottom: '10px',
                    colunas: [
                        { id: 'hier', titulo: 'Pai / Filho', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'uid', titulo: 'UID @@_', minCh: 14, maxCh: 28, obrigatoria: true },
                        { id: 'campos', titulo: 'Campos', largura: '84px', obrigatoria: true },
                        { id: 'botoes', titulo: 'Botões', minCh: 12, maxCh: 26, obrigatoria: true },
                        { id: 'descricao', titulo: 'Título / Descrição', prioridadeBaixa: true, minPx: 90, peso: 1 },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }

            // 1) Formulários & Diálogos Declarados (Editáveis)
            const secDecl = dom('div', { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' });
            secDecl.appendChild(dom('div', { color: '#f472b6', fontWeight: '700', fontSize: '11.5px' }, '📋 Diálogos Declarados (Configuração, Variáveis Alteradas e Botões de Retorno)'));

            if (idsTelas.length === 0) {
                secDecl.appendChild(dom('div', { color: '#64748b', fontSize: '11.5px', fontStyle: 'italic' }, 'Nenhum diálogo declarado neste contexto. Clique em "+ Novo Diálogo".'));
            } else {
                const idsExibir = (ide.dialogoSelecionadoId && telas[ide.dialogoSelecionadoId])
                    ? [ide.dialogoSelecionadoId].concat(idsTelas.filter((k) => k !== ide.dialogoSelecionadoId))
                    : idsTelas;
                idsExibir.forEach((idT) => {
                    const def = telas[idT];
                    const destacado = ide.dialogoSelecionadoId === idT;
                    const card = dom('div', {
                        background: '#0f172a',
                        border: '1px solid ' + (destacado ? '#ec4899' : '#334155'),
                        borderLeft: '3px solid #ec4899',
                        borderRadius: '6px',
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px'
                    });

                    const cab = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
                    cab.appendChild(dom('strong', { color: '#fbcfe8', fontSize: '12px', fontFamily: 'Consolas, monospace' }, `💬 ${idT} - ${def.titulo || idT}`));
                    const acs = dom('div', { display: 'flex', gap: '5px' });
                    acs.appendChild(ide._btnIde('▶ Testar Diálogo', '#0284c7', '#ffffff', async () => {
                        const DlgCls = (typeof window !== 'undefined' && window.JusGovAutomateDialogos) ? window.JusGovAutomateDialogos : null;
                        if (!DlgCls) {
                            ide.avisoTexto = 'Módulo de diálogos não carregado nesta página.';
                            ide.avisoTipo = 'erro'; ide.renderizar(); return;
                        }
                        const dlgInst = new DlgCls();
                        const pacDlg = ide._obterPacoteVariaveisContexto(ctx);
                        const valsInit = Object.assign({}, pacDlg.escalares || {});
                        const resTeste = await dlgInst.exibirFormularioDeclarativoCompacto(def, valsInit);
                        ide.avisoTexto = 'Teste Diálogo "' + idT + '" -> Botão: ' + (resTeste && resTeste.button ? resTeste.button : 'Cancel') + ' | Valores: ' + JSON.stringify((resTeste && resTeste.values) || {}).slice(0, 140);
                        ide.avisoTipo = 'ok';
                        ide.renderizar();
                    }));
                    const desabCardD = Boolean(def.desabilitado);
                    acs.appendChild(ide._btnIde('⧉ Duplicar', '#334155', '#e2e8f0', () => ide._duplicarDialogoComoBase(ctx, idT)));
                    acs.appendChild(ide._btnIde('💾 Salvar', '#059669', '#ffffff', () => ide._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" salvo.`)));
                    acs.appendChild(ide._btnIde(desabCardD ? '▶ Habilitar' : '⏸ Desabilitar', desabCardD ? '#065f46' : '#78350f', desabCardD ? '#d1fae5' : '#fde68a', async () => {
                        def.desabilitado = !desabCardD;
                        await ide._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" ${def.desabilitado ? 'desabilitado' : 'habilitado'}.`);
                    }));
                    if (desabCardD) {
                        acs.appendChild(ide._btnIde('🗑️ Excluir', '#7f1d1d', '#fecaca', async () => {
                            if (!def.desabilitado) return;
                            delete telas[idT];
                            if (ide.dialogoSelecionadoId === idT) ide.dialogoSelecionadoId = '';
                            await ide._salvarTelasDialogoContexto(ctx, `Diálogo "${idT}" excluído.`);
                        }));
                    }
                    cab.appendChild(acs);
                    card.appendChild(cab);

                    const gridMeta = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '6px', alignItems: 'end' });
                    const fTit = ide._inputIde('Título exibido', def.titulo || '');
                    fTit.input.addEventListener('input', () => { def.titulo = fTit.input.value; });
                    const fBtns = ide._inputIde('Botões / Valores Retornados (separados por | )', Array.isArray(def.botoes) ? def.botoes.join(' | ') : 'OK | Cancel');
                    fBtns.input.addEventListener('input', () => {
                        def.botoes = fBtns.input.value.split('|').map((s) => s.trim()).filter(Boolean);
                    });
                    const lblComp = dom('label', { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#cbd5e1', paddingBottom: '5px', cursor: 'pointer' });
                    const chkComp = document.createElement('input');
                    chkComp.type = 'checkbox';
                    chkComp.checked = def.compacta !== false;
                    chkComp.addEventListener('change', () => { def.compacta = chkComp.checked; });
                    lblComp.append(chkComp, document.createTextNode('Compacto'));
                    gridMeta.append(fTit.wrap, fBtns.wrap, lblComp);
                    card.appendChild(gridMeta);

                    // Campos e Variáveis Alteradas
                    const boxCampos = dom('div', { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' });
                    const cabCp = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' });
                    cabCp.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontWeight: '700' }, `Variáveis Alteradas / Campos (${(def.campos || []).length}):`));
                    cabCp.appendChild(ide._microBtn('+ Campo', 'Adicionar campo vinculado a variável', false, () => {
                        if (!Array.isArray(def.campos)) def.campos = [];
                        def.campos.push({ variavel: 'NovoCampo', tipo: 'text', rotulo: 'Novo Campo', opcoes: [], grupo: 'Geral' });
                        ide.renderizar();
                    }, '#34d399'));
                    boxCampos.appendChild(cabCp);

                    (Array.isArray(def.campos) ? def.campos : []).forEach((cp, idxCp) => {
                        const rowCp = dom('div', { display: 'grid', gridTemplateColumns: '150px 85px 1fr 1fr 90px auto', gap: '4px', alignItems: 'center' });
                        const mkInp = (val, ph, onCh, mono = false) => {
                            const i = document.createElement('input');
                            i.type = 'text'; i.value = val || ''; i.placeholder = ph;
                            Object.assign(i.style, { padding: '3px 6px', borderRadius: '4px', background: '#020617', color: mono ? '#a3e635' : '#e2e8f0', border: '1px solid #334155', fontSize: '10.5px', fontFamily: mono ? 'Consolas, monospace' : 'inherit' });
                            i.addEventListener('input', () => onCh(i.value));
                            return i;
                        };
                        const sTp = document.createElement('select');
                        Object.assign(sTp.style, { padding: '3px 4px', borderRadius: '4px', background: '#020617', color: '#38bdf8', border: '1px solid #334155', fontSize: '10.5px' });
                        ['text', 'number', 'textarea', 'date', 'checkbox', 'toggle', 'slider', 'select', 'radio', 'multiselect'].forEach((tOp) => {
                            const o = dom('option', null, tOp); o.value = tOp;
                            if ((cp.tipo || 'text') === tOp) o.selected = true;
                            sTp.appendChild(o);
                        });
                        sTp.addEventListener('change', () => { cp.tipo = sTp.value; });
                        rowCp.append(
                            mkInp(cp.variavel, 'Variavel', (v) => { cp.variavel = v.trim(); }, true),
                            sTp,
                            mkInp(cp.rotulo, 'Rótulo', (v) => { cp.rotulo = v; }),
                            mkInp(Array.isArray(cp.opcoes) ? cp.opcoes.join(', ') : '', 'Opções (vírgula) ou escala slider (0..100:5)', (v) => { cp.opcoes = v.split(',').map((s) => s.trim()).filter(Boolean); }),
                            mkInp(cp.grupo, 'Grupo', (v) => { cp.grupo = v; }),
                            ide._microBtn('×', 'Remover campo', false, () => { def.campos.splice(idxCp, 1); ide.renderizar(); }, '#fca5a5')
                        );
                        boxCampos.appendChild(rowCp);
                    });
                    card.appendChild(boxCampos);
                    secDecl.appendChild(card);
                });
            }
            area.appendChild(secDecl);

            // 2) Chamadas de Diálogos Durante a Execução (em todas as rotinas)
            const secCham = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px' });
            secCham.appendChild(dom('div', { color: '#fbbf24', fontWeight: '700', fontSize: '11.5px' }, `⚡ Diálogos Exibidos Durante a Execução nas Rotinas (${chamados.length})`));
            if (chamados.length === 0) {
                secCham.appendChild(dom('div', { color: '#64748b', fontSize: '11.5px', fontStyle: 'italic' }, 'Nenhuma chamada dialog.* encontrada nas rotinas deste contexto.'));
            } else {
                const hdr = dom('div', { display: 'grid', gridTemplateColumns: '150px 110px 1fr 1fr 165px', gap: '6px', padding: '4px 8px', background: '#1e293b', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700', color: '#94a3b8' });
                ['Rotina', 'Tipo', 'Diálogo / Título', 'Variáveis Alteradas', 'Retorno / Botões'].forEach((tH) => hdr.appendChild(dom('span', null, tH)));
                secCham.appendChild(hdr);
                chamados.forEach((ch) => {
                    const row = dom('div', { display: 'grid', gridTemplateColumns: '150px 110px 1fr 1fr 165px', gap: '6px', padding: '5px 8px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '4px', fontSize: '11px', alignItems: 'center' });
                    const lkRot = dom('span', { color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.comandoNome);
                    lkRot.title = 'Abrir rotina ' + ch.comandoId;
                    lkRot.addEventListener('click', () => ide.abrirItemEmAba('editor_comando', ch.comandoId, ch.comandoNome));
                    const tagTp = dom('span', { color: '#f472b6', fontFamily: 'Consolas, monospace', fontSize: '10px' }, ch.acao);
                    const titEl = dom('span', { color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.titulo + (ch.telaId ? ' [' + ch.telaId + ']' : ''));
                    titEl.title = ch.mensagem ? `${ch.titulo}\n${ch.mensagem}` : ch.titulo;
                    const varsEl = dom('span', { color: '#a3e635', fontFamily: 'Consolas, monospace', fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, ch.variaveisAlteradas.length > 0 ? ch.variaveisAlteradas.join(', ') : '-');
                    varsEl.title = ch.variaveisAlteradas.join(', ');
                    const retTxt = (ch.botaoDestino ? (ch.botaoDestino + ' ← ') : '') + ch.botoes;
                    const retEl = dom('span', { color: '#38bdf8', fontFamily: 'Consolas, monospace', fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, retTxt);
                    retEl.title = retTxt;
                    row.append(lkRot, tagTp, titEl, varsEl, retEl);
                    secCham.appendChild(row);
                });
            }
            area.appendChild(secCham);
            return area;
        }

        _wsRaizContexto(area, ctx) {
            const ide = this.ide;
            /* ADR-033: Removida a perspectiva redundante "Grade Condensada de Pastas" (já coberta 100% na árvore lateral).
             * A visão raiz do contexto exibe diretamente o Mapa Arquitetural Visual. */
            if (ide.motorVisual && typeof ide.motorVisual.renderizarMapaVisualContexto === 'function') {
                area.appendChild(ide.motorVisual.renderizarMapaVisualContexto(ctx));
                return area;
            }
            area.appendChild(dom('div', {
                padding: '12px', background: '#0f172a', border: '1px solid #334155',
                borderRadius: '6px', color: '#94a3b8', fontSize: '12px'
            }, 'Mapa Arquitetural Visual indisponível. Utilize a árvore lateral para navegar pelas Telas, Objetos, Variáveis, Eventos e Comandos.'));
            return area;
        }

        _wsSubtelas(area, ctx) {
            const ide = this.ide;
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const todosCmds = ide.obterComandosContexto(ctx);
            const objsCtx = ide.obterObjetosContexto(ctx);
            const ampliado = ide.subtelasAmpliado !== false;
            const classificarRota = (rt) => {
                const s = String(rt || '').trim();
                if (s === '*' || s === '/*') return { rotulo: '🌐 Todas da URL Base (*)', cor: '#34d399', bg: '#064e3b' };
                if (/^https?:\/\//i.test(s)) {
                    const bases = Array.isArray(ctx && ctx.urlsBase) ? ctx.urlsBase : [];
                    const naBase = bases.some((b) => {
                        const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                        return bl && s.toLowerCase().startsWith(bl);
                    });
                    return naBase
                        ? { rotulo: '🌐 URL Base', cor: '#38bdf8', bg: '#0c4a6e' }
                        : { rotulo: '🌐 URL Externa', cor: '#fbbf24', bg: '#451a03' };
                }
                return { rotulo: '📍 Rota na URL Base', cor: '#38bdf8', bg: '#0c4a6e' };
            };
            const montarPreviewRotas = (valorStr) => {
                const wrapPrev = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', alignItems: 'center' });
                const itens = String(valorStr || '').split('|').map((x) => x.trim()).filter(Boolean);
                if (itens.length === 0) {
                    wrapPrev.appendChild(dom('span', { fontSize: '10px', color: '#fca5a5' }, '⚠ Informe ao menos uma rota (ex.: * ou /caminho/* ou https://externa/*)'));
                    return wrapPrev;
                }
                itens.forEach((rt) => {
                    const cl = classificarRota(rt);
                    wrapPrev.appendChild(ide._pill(cl.rotulo + ': ' + rt, cl.bg, cl.cor));
                });
                return wrapPrev;
            };
            const mapaNomesSt = new Map(subtelas.map((s) => [s.id, s.nome || s.id]));
            const opcoesPais = [{ valor: '', rotulo: '-- Nenhuma (Tela Raiz) --' }].concat(
                subtelas.map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))
            );

            const col = ide.motorVisual && typeof ide.motorVisual._criarColunaVisual === 'function'
                ? ide.motorVisual._criarColunaVisual(
                    '🌐 1. Subtelas, Subframes, Regiões & Estados Declarativos',
                    '#38bdf8',
                    [{ texto: subtelas.length + ' rotas', cor: '#38bdf8' }],
                    () => {
                        ide.rascunhoNovaSubtela = ide.rascunhoNovaSubtela ? null : { nome: '', tipoContainer: 'janela', paiSubtelaId: '', seletorFrame: '', rotas: '*' };
                        if (ide.rascunhoNovaSubtela) ide.consultarSugestoesOnlineSubtela(ctx, 'janela', '', true);
                        ide.renderizar();
                    },
                    'Adicionar nova Tela, Subtela ou Rota',
                    () => { ide.subtelasAmpliado = !ampliado; ide.renderizar(); },
                    ampliado
                )
                : { wrap: area, corpo: area };
/* Botão Online unificado no cabeçalho superior do Studio (ADR-017) */
            if (col.wrap !== area) area.appendChild(col.wrap);

            if (ide.rascunhoNovaSubtela) {
                const r = ide.rascunhoNovaSubtela;
                const tipoAt = r.tipoContainer || 'janela';
                const paiAt = r.paiSubtelaId || '';
                const sugKey = ctx.id + '::' + tipoAt + '::' + paiAt;
                const sug = (ide.sugestoesOnlineCache && ide.sugestoesOnlineCache[sugKey]) || null;
                const fb = dom('div', { padding: '8px', marginBottom: '4px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                const linha1 = dom('div', { display: 'grid', gridTemplateColumns: '1.1fr 1fr 0.9fr 1.8fr auto', gap: '6px', alignItems: 'end' });
                const iNm = ide._inputIde('UID (único, sem espaços)', r.nome || '');
                const sPai = ide._selectIde('Subtela Pai (opcional)', opcoesPais, paiAt);
                const sTp = ide._selectIde('Tipo', [{ valor: 'janela', rotulo: 'Janela / Guia' }, { valor: 'iframe', rotulo: 'Subframe (iframe)' }], tipoAt);
                const iRt = ide._inputIde('Rota / URL (*, /rota/* ou https://...)', r.rotas || '*');
                const dlId = 'dlSugNovaSubWs';
                iRt.input.setAttribute('list', dlId);
                const dlSug = document.createElement('datalist'); dlSug.id = dlId;
                if (sug && Array.isArray(sug.itens)) {
                    sug.itens.forEach((it) => {
                        const op = document.createElement('option');
                        op.value = it.valor;
                        op.label = it.rotulo;
                        dlSug.appendChild(op);
                    });
                }
                iRt.wrap.appendChild(dlSug);
                iNm.input.addEventListener('input', () => { r.nome = iNm.input.value; });
                iRt.input.addEventListener('input', () => { r.rotas = iRt.input.value; });
                sPai.select.addEventListener('change', () => {
                    r.paiSubtelaId = sPai.select.value;
                    ide.consultarSugestoesOnlineSubtela(ctx, r.tipoContainer || 'janela', r.paiSubtelaId, true);
                });
                sTp.select.addEventListener('change', () => {
                    r.tipoContainer = sTp.select.value;
                    ide.consultarSugestoesOnlineSubtela(ctx, r.tipoContainer, r.paiSubtelaId || '', true);
                    ide.renderizar();
                });
                const bs = dom('div', { display: 'flex', gap: '4px' });
                bs.appendChild(ide._btnIde('Salvar', '#059669', '#ffffff', async () => {
                    const uidSub = ide._aplicarPrefixoUid(iNm.input.value, 'Win_');
                    const rotasVal = iRt.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                    if (!uidSub || rotasVal.length === 0) {
                        ide.avisoTexto = 'Informe um UID válido (sem espaços) e ao menos uma rota.';
                        ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    if (subtelas.some((s) => s.id === uidSub)) {
                        ide.avisoTexto = 'UID "' + uidSub + '" já existe nesta tela!';
                        ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    const nova = {
                        id: uidSub,
                        nome: uidSub,
                        tipoContainer: sTp.select.value || 'janela',
                        paiSubtelaId: sPai.select.value || undefined,
                        rotas: rotasVal
                    };
                    if (nova.tipoContainer === 'iframe' && r.seletorFrame && String(r.seletorFrame).trim()) {
                        nova.seletorFrame = String(r.seletorFrame).trim();
                    }
                    if (!nova.paiSubtelaId) delete nova.paiSubtelaId;
                    const idxCu = ide.contextosUsuario.findIndex((x) => x.id === ctx.id);
                    const subAtualizadas = clonar(subtelas).concat([nova]);
                    if (idxCu >= 0) ide.contextosUsuario[idxCu].subtelas = subAtualizadas;
                    else ide.contextosUsuario.push({ id: ctx.id, subtelas: subAtualizadas });
                    ide.rascunhoNovaSubtela = null;
                    await ide.persistirTudo('Subtela "' + nova.nome + '" adicionada ao contexto.');
                }));
                bs.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoNovaSubtela = null; ide.renderizar(); }));
                linha1.appendChild(iNm.wrap); linha1.appendChild(sPai.wrap); linha1.appendChild(sTp.wrap); linha1.appendChild(iRt.wrap); linha1.appendChild(bs);
                fb.appendChild(linha1);
                if ((sug && Array.isArray(sug.itens) && sug.itens.length > 0) || tipoAt === 'iframe') {
                    const linha2 = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'end' });
                    if (sug && Array.isArray(sug.itens) && sug.itens.length > 0) {
                        const opsSug = [{ valor: '', rotulo: tipoAt === 'iframe' ? '⚡ Selecionar frame aberto (' + sug.itens.length + ')...' : '⚡ Selecionar guia aberta (' + sug.itens.length + ')...' }].concat(sug.itens);
                        const sSug = ide._selectIde('Sugestões online (ou digite manualmente acima)', opsSug, '');
                        sSug.wrap.style.flex = '1.4';
                        sSug.select.addEventListener('change', () => {
                            const valSel = sSug.select.value;
                            if (!valSel) return;
                            iRt.input.value = valSel;
                            r.rotas = ide._truncarUrlAteInterrogacao(valSel);
                            sSug.select.value = '';
                            iRt.input.focus();
                            if (typeof iRt.input.setSelectionRange === 'function') {
                                try { iRt.input.setSelectionRange(valSel.length, valSel.length); } catch (_) { }
                            }
                        });
                        linha2.appendChild(sSug.wrap);
                    }
                    if (tipoAt === 'iframe') {
                        const iFrm = ide._inputIde('Seletor do iframe (CSS, opcional, ex: iframe#meuFrame)', r.seletorFrame || '');
                        iFrm.wrap.style.flex = '1';
                        iFrm.input.addEventListener('input', () => { r.seletorFrame = iFrm.input.value; });
                        linha2.appendChild(iFrm.wrap);
                    }
                    fb.appendChild(linha2);
                }
                col.corpo.appendChild(fb);
            }

            const salvarSubtelasCtx = async (novasSubtelas, msg) => {
                const idxCu = ide.contextosUsuario.findIndex((x) => x.id === ctx.id);
                if (idxCu >= 0) ide.contextosUsuario[idxCu].subtelas = novasSubtelas;
                else ide.contextosUsuario.push({ id: ctx.id, subtelas: novasSubtelas });
                await ide.persistirTudo(msg);
            };

            const idsSubSetWs = new Set(subtelas.map((s) => s.id));
            const objsRaizWs = Object.keys(objsCtx).sort().filter((id) => {
                const sid = String((objsCtx[id] && objsCtx[id].subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetWs.has(sid);
            });
            const cmdsRaizWs = todosCmds.filter((c) => {
                const sid = String((c && c.subtelaId) || '');
                return !sid || sid === '__contexto__' || !idsSubSetWs.has(sid);
            });
            const filtroTelaAt = String((ide.visaoAtual && ide.visaoAtual.filtroSubtela) || 'TODAS');
            const focadoNoContexto = filtroTelaAt === '__contexto__';
            const focadoEmSubtela = filtroTelaAt !== 'TODAS' && filtroTelaAt !== '__contexto__';
            if (focadoNoContexto || focadoEmSubtela) {
                const barFiltroSt = dom('div', {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
                    padding: '5px 8px', marginBottom: '6px', background: '#0c2747', border: '1px solid #38bdf8', borderRadius: '6px', fontSize: '11px', color: '#e0f2fe'
                });
                const nomeAlvoSt = focadoNoContexto ? '#Contexto (Janela Principal)' : ('#' + (mapaNomesSt.get(filtroTelaAt) || filtroTelaAt));
                barFiltroSt.appendChild(dom('span', null, `🔎 Foco ativo na árvore: ${nomeAlvoSt}`));
                barFiltroSt.appendChild(ide._btnIde('✕ Ver Todas as Telas (' + subtelas.length + ')', '#1e293b', '#e2e8f0', () => {
                    ide.rascunhoEdicaoSubtela = null;
                    ide.navegarPara({ tipo: 'subtelas', filtroSubtela: 'TODAS', itemId: null });
                }));
                col.corpo.appendChild(barFiltroSt);
            }

            const cardRaizCtx = dom('div', {
                padding: '9px 11px', background: focadoNoContexto ? '#0c1f3a' : '#0f172a',
                border: (focadoNoContexto ? '2px' : '1px') + ' solid #38bdf8', borderRadius: '7px',
                display: focadoEmSubtela ? 'none' : 'flex', flexDirection: 'column', gap: '6px'
            });
            const topoRaizCtx = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
            const esqRaizCtx = dom('div', { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' });
            esqRaizCtx.appendChild(dom('strong', { color: '#38bdf8', fontSize: '12px' }, '🏛️ Contexto (Janela Principal)'));
            const pFluxRaizWs = ide._pill(cmdsRaizWs.length + ' fluxos', '#1e293b', '#a78bfa');
            pFluxRaizWs.style.cursor = 'pointer';
            pFluxRaizWs.title = 'Clique para ver os ' + cmdsRaizWs.length + ' fluxos associados ao Contexto (Janela Principal)';
            pFluxRaizWs.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'comandos', filtroSubtela: '__contexto__' }); });
            const pObjRaizWs = ide._pill(objsRaizWs.length + ' objetos', '#1e293b', '#fcd34d');
            pObjRaizWs.style.cursor = 'pointer';
            pObjRaizWs.title = 'Clique para ver os ' + objsRaizWs.length + ' objetos DOM associados ao Contexto (Janela Principal)';
            pObjRaizWs.addEventListener('click', (ev) => { ev.stopPropagation(); ide.navegarPara({ tipo: 'objetos', filtroSubtela: '__contexto__' }); });
            esqRaizCtx.appendChild(pFluxRaizWs);
            esqRaizCtx.appendChild(pObjRaizWs);
            topoRaizCtx.appendChild(esqRaizCtx);
            const acRaizCtx = dom('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
            acRaizCtx.appendChild(ide._microBtn('+Objeto', 'Criar novo objeto DOM diretamente no Contexto', false, () => ide._iniciarNovoObjeto(ctx, ''), '#34d399'));
            acRaizCtx.appendChild(ide._microBtn('+Comando', 'Criar novo comando associado ao Contexto', false, () => ide._iniciarNovoComando(ctx, 'manual'), '#a78bfa'));
            acRaizCtx.appendChild(ide._microBtn('+Subframe', 'Adicionar Subframe (iframe) na janela principal', false, () => {
                ide.rascunhoNovaSubtela = { nome: '', tipoContainer: 'iframe', paiSubtelaId: '', rotas: '*' };
                ide.renderizar();
            }, '#38bdf8'));
            acRaizCtx.appendChild(ide._microBtn('⚙️ Config', 'Abrir todas as Configurações do Contexto', false, () => ide.navegarPara({ tipo: 'configuracoes_ctx' }), '#fbbf24'));
            topoRaizCtx.appendChild(acRaizCtx);
            cardRaizCtx.appendChild(topoRaizCtx);
            if (Array.isArray(ctx.urlsBase) && ctx.urlsBase.length > 0) {
                const wrapUB = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px' });
                ctx.urlsBase.forEach((u) => wrapUB.appendChild(ide._pill('🌐 ' + u, '#020617', '#7dd3fc')));
                cardRaizCtx.appendChild(wrapUB);
            }
            if (cmdsRaizWs.length > 0 || objsRaizWs.length > 0) {
                const wrapItensRaiz = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', paddingTop: '4px', borderTop: '1px dashed #1e293b' });
                cmdsRaizWs.forEach((c) => {
                    const uidCr = String(c.id || c.nome || 'rotina').replace(/\(\)\s*$/, '');
                    const pC = ide._pill('⚡ ' + uidCr + '()', '#1e1b4b', '#c4b5fd');
                    pC.style.cursor = 'pointer';
                    pC.title = `${uidCr}()${c.nome && c.nome !== uidCr ? '\n' + c.nome : ''}`;
                    pC.addEventListener('click', () => ide.abrirItemEmAba('editor_comando', c.id, uidCr + '()'));
                    wrapItensRaiz.appendChild(pC);
                });
                objsRaizWs.forEach((idO) => {
                    const pO = ide._pill('@_' + String(idO).replace(/^@_?/, ''), '#020617', '#fde68a');
                    pO.style.cursor = 'pointer';
                    pO.title = 'Abrir objeto DOM "@' + idO + '"';
                    pO.addEventListener('click', () => ide.abrirItemEmAba('editor_objeto', idO, idO));
                    wrapItensRaiz.appendChild(pO);
                });
                cardRaizCtx.appendChild(wrapItensRaiz);
            }
            if (focadoNoContexto) {
                const boxEdCtx = dom('div', { padding: '7px 8px', background: '#020617', border: '1px solid #1d4ed8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                boxEdCtx.appendChild(dom('div', { fontSize: '10.5px', color: '#93c5fd', fontWeight: '700' },
                    `Resumo do Contexto: ${cmdsRaizWs.length} comando(s) e ${objsRaizWs.length} objeto(s) diretos · ${todosCmds.length} comandos e ${Object.keys(objsCtx).length} objetos no total (distribuídos em ${subtelas.length} tela(s)).`));
                const iUrlsCtx = ide._inputIde('URLs Base do Contexto (separadas por |)', Array.isArray(ctx.urlsBase) ? ctx.urlsBase.join(' | ') : '');
                const bSalvarCtxUrls = ide._btnIde('💾 Salvar URLs Base', '#059669', '#ffffff', async () => {
                    const novasU = iUrlsCtx.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                    ctx.urlsBase = novasU;
                    const idxCu = ide.contextosUsuario.findIndex((x) => x && x.id === ctx.id);
                    if (idxCu >= 0) ide.contextosUsuario[idxCu].urlsBase = novasU;
                    else ide.contextosUsuario.push({ id: ctx.id, urlsBase: novasU });
                    await ide.persistirTudo('URLs Base de #Contexto salvas com sucesso!');
                });
                const linEdCtx = dom('div', { display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px', alignItems: 'end' });
                linEdCtx.append(iUrlsCtx.wrap, bSalvarCtxUrls);
                boxEdCtx.appendChild(linEdCtx);
                cardRaizCtx.appendChild(boxEdCtx);
            }
            col.corpo.appendChild(cardRaizCtx);

            const ordenadasBrutas = ide.motorVisual.ordenarSubtelasHierarquia(subtelas);
            const ordenadas = focadoEmSubtela
                ? ordenadasBrutas.filter((item) => item && item.st && item.st.id === filtroTelaAt)
                : ordenadasBrutas;
            ordenadas.forEach(({ st, idxOriginal: idxSt, nivel }) => {
                const estadosSt = Array.isArray(st.estadosSubtela) ? st.estadosSubtela : [];
                const regioesSt = Array.isArray(st.subframesRegioes) ? st.subframesRegioes : [];
                const cmdsSt = todosCmds.filter((c) => c.subtelaId === st.id);
                const subsChamados = new Set();
                cmdsSt.forEach((c) => ide._extrairSubfluxosChamadosPassos(c.passos, subsChamados));

                const rotasSt = (Array.isArray(st.rotas) ? st.rotas : []).map((x) => String(x || '').trim()).filter(Boolean);
                const titsSt = (Array.isArray(st.titulos) ? st.titulos : (st.tituloPadrao ? [st.tituloPadrao] : [])).map((x) => String(x || '').trim()).filter(Boolean);
                const boxRotasSt = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', alignItems: 'center' });
                if (rotasSt.length > 0 && titsSt.length > 0) boxRotasSt.appendChild(ide._pill('⚡ Auto: URL + Título (Ambos)', '#1e293b', '#c084fc'));
                rotasSt.forEach((rt) => {
                    const cl = classificarRota(rt);
                    boxRotasSt.appendChild(ide._pill(cl.rotulo + ': ' + rt, cl.bg, cl.cor));
                });
                titsSt.forEach((tt) => {
                    const ehRx = /^\/.+\/[a-z]*$/i.test(tt) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(tt);
                    boxRotasSt.appendChild(ide._pill((ehRx ? '🔎 Título RegExp: ' : '🏷️ Título: ') + tt, '#3b0764', '#e9d5ff'));
                });
                if (st.desabilitado) boxRotasSt.appendChild(ide._pill('⛔ Desabilitada', '#334155', '#cbd5e1'));
                if (st.variavelRetornoTitulo) boxRotasSt.appendChild(ide._pill('↳ Retorno: ' + st.variavelRetornoTitulo, '#064e3b', '#6ee7b7'));

                const acoesCard = [
                    ide._microBtn('↳+', 'Adicionar subtela filha desta tela', false, (ev) => {
                        ev.stopPropagation();
                        ide.rascunhoNovaSubtela = { nome: ide._sugerirNomeComPai('Win_', '', st.nome || st.id, '') + '_', tipoContainer: 'janela', paiSubtelaId: st.id, rotas: '*' };
                        ide.renderizar();
                    }, '#38bdf8'),

                    ide._microBtn('+Estado', 'Adicionar estado declarativo (JSON)', false, (ev) => {
                        ev.stopPropagation();
                        ide.rascunhoNovoEstadoSub = { subtelaIdx: idxSt, id: 'estado_' + Date.now().toString(36).slice(-3), nome: '', variavel: '_EstadoNovo', fonte: 'objeto_dom', objeto: '', regex: '' };
                        ide.renderizar();
                    }, '#5eead4'),
                    ide._microBtn('+Região', 'Adicionar região DOM auxiliar', false, (ev) => {
                        ev.stopPropagation();
                        ide.rascunhoNovaRegiaoSub = { subtelaIdx: idxSt, id: 'reg_' + Date.now().toString(36).slice(-3), tipo: 'div', nome: '', seletor: '' };
                        ide.renderizar();
                    }, '#93c5fd'),
                    ide._microBtn('⧉', 'Duplicar / Criar nova janela com base nesta', false, (ev) => { ev.stopPropagation(); ide._duplicarSubtelaComoBase(ctx, st); }, '#cbd5e1'),
                    ide._criarGrupoAcoesEntidadePadrao({
                        desabilitado: Boolean(st.desabilitado),
                        tipEditar: 'Editar URLs, Título, Tipo e Pai desta subtela',
                        onEditar: () => {
                            const mesmo = ide.rascunhoEdicaoSubtela && ide.rascunhoEdicaoSubtela.idx === idxSt;
                            ide.rascunhoEdicaoSubtela = mesmo ? null : {
                                idx: idxSt,
                                nome: st.nome || st.id,
                                tipoContainer: st.tipoContainer || 'janela',
                                seletorFrame: st.seletorFrame || '',
                                paiSubtelaId: st.paiSubtelaId || '',
                                rotas: rotasSt.join(' | '),
                                titulos: titsSt.join(' | '),
                                variavelRetornoTitulo: st.variavelRetornoTitulo || ''
                            };
                            ide.renderizar();
                        },
                        tipDesabilitar: 'Desabilitar janela/subtela',
                        tipHabilitar: 'Habilitar janela/subtela',
                        onAlternar: async () => {
                            const novoDesabSt = !Boolean(st.desabilitado);
                            if (typeof ide._aplicarCascataDesabilitacaoStudio === 'function') {
                                await ide._aplicarCascataDesabilitacaoStudio(ctx, 'subtela', st.id, novoDesabSt, async () => {
                                    await salvarSubtelasCtx(ctx.subtelas, 'Subtela "' + (st.nome || st.id) + '" ' + (novoDesabSt ? 'desabilitada em cascata.' : 'habilitada em cascata.'));
                                });
                            } else {
                                const copiaSubs = clonar(subtelas);
                                if (copiaSubs[idxSt]) copiaSubs[idxSt].desabilitado = novoDesabSt;
                                await salvarSubtelasCtx(copiaSubs, 'Subtela "' + (st.nome || st.id) + '" ' + (novoDesabSt ? 'desabilitada.' : 'habilitada.'));
                            }
                        },
                        tipExcluir: 'Excluir subtela desabilitada',
                        onExcluir: async () => {
                            if (!st.desabilitado) return;
                            if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
                                if (!window.confirm('Excluir a janela/subtela "' + (st.nome || st.id) + '"?')) return;
                            }
                            const copiaSubs = clonar(subtelas);
                            const paiRemovido = copiaSubs[idxSt] ? (copiaSubs[idxSt].paiSubtelaId || '') : '';
                            copiaSubs.splice(idxSt, 1);
                            copiaSubs.forEach((s) => {
                                if (s && s.paiSubtelaId === st.id) {
                                    if (paiRemovido) s.paiSubtelaId = paiRemovido;
                                    else delete s.paiSubtelaId;
                                }
                            });
                            if (ide.rascunhoEdicaoSubtela && ide.rascunhoEdicaoSubtela.idx === idxSt) ide.rascunhoEdicaoSubtela = null;
                            await salvarSubtelasCtx(copiaSubs, 'Subtela "' + (st.nome || st.id) + '" excluída.');
                        }
                    })
                ];

                const corpoExtra = dom('div', { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' });
                let temExtra = false;

                if (ide.rascunhoEdicaoSubtela && ide.rascunhoEdicaoSubtela.idx === idxSt) {
                    temExtra = true;
                    const ed = ide.rascunhoEdicaoSubtela;
                    const boxEd = dom('div', { padding: '8px', background: '#020617', border: '1px solid #38bdf8', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' });
                    boxEd.addEventListener('click', (ev) => ev.stopPropagation());
                    const opPaisEd = [{ valor: '', rotulo: '-- Nenhuma (Raiz) --' }].concat(
                        subtelas.filter((s) => s.id !== st.id).map((s) => ({ valor: s.id, rotulo: s.nome || s.id }))
                    );
                    const ehFrmEd = (ed.tipoContainer || 'janela') === 'iframe';
                    const gEd = dom('div', { display: 'grid', gridTemplateColumns: ehFrmEd ? '1fr 0.85fr 1fr 1.2fr 1.6fr auto' : '1fr 0.85fr 1fr 1.8fr auto', gap: '6px', alignItems: 'end' });
                    const gTit = dom('div', { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px', alignItems: 'end' });
                    const iNmEd = ide._inputIde('UID / Descrição', ed.nome);
                    const sTpEd = ide._selectIde('Tipo', [{ valor: 'janela', rotulo: 'Janela / Guia' }, { valor: 'iframe', rotulo: 'Subframe (iframe)' }], ed.tipoContainer || 'janela');
                    const sPaiEd = ide._selectIde('Subtela Pai', opPaisEd, ed.paiSubtelaId || '');
                    const iFrmEd = ide._inputIde('Seletor do iframe (CSS, ex: iframe#meuFrame)', ed.seletorFrame || '');
                    const iRtEd = ide._inputIde('URLs / Rotas (* = URL Base, /rota/* ou https://externa/*, sep. por |)', ed.rotas);
                    const iTitEd = ide._inputIde('Título(s) da Janela (coringa * ou ?, ex: titulo*qualquer, ou RegExp, sep. por |)', ed.titulos || '');
                    const iVarTitEd = ide._inputIde('Variável Retorno Título/RegExp (opcional)', ed.variavelRetornoTitulo || '');
                    const prevBox = dom('div');
                    const atualizarPreview = () => {
                        prevBox.replaceChildren();
                        const rtsArr = String(ed.rotas || '').split('|').map((x) => x.trim()).filter(Boolean);
                        const titsArr = String(ed.titulos || '').split('|').map((x) => x.trim()).filter(Boolean);
                        const modoTxt = (rtsArr.length > 0 && titsArr.length > 0)
                            ? '⚡ Critério automático: URL + Título (Ambos)'
                            : (titsArr.length > 0 ? '⚡ Critério automático: Somente Título' : (rtsArr.length > 0 ? '⚡ Critério automático: Somente URL' : '⚠ Preencha URL e/ou Título'));
                        prevBox.appendChild(ide._pill(modoTxt, '#1e293b', (rtsArr.length === 0 && titsArr.length === 0) ? '#fca5a5' : '#c084fc'));
                        if (rtsArr.length > 0) prevBox.appendChild(montarPreviewRotas(ed.rotas));
                        if (titsArr.length > 0) {
                            const wt = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' });
                            titsArr.forEach((tt) => {
                                const ehRx = /^\/.+\/[a-z]*$/i.test(tt) || /^\^|\$$|\\[dwsbDWBS]|[\(\)\[\]\{\}+|]/.test(tt);
                                wt.appendChild(ide._pill((ehRx ? '🔎 Título RegExp: ' : '🏷️ Título Coringa: ') + tt, '#3b0764', '#e9d5ff'));
                            });
                            prevBox.appendChild(wt);
                        }
                    };
                    atualizarPreview();
                    iNmEd.input.addEventListener('input', () => { ed.nome = iNmEd.input.value; });
                    sTpEd.select.addEventListener('change', () => { ed.tipoContainer = sTpEd.select.value; ide.renderizar(); });
                    sPaiEd.select.addEventListener('change', () => { ed.paiSubtelaId = sPaiEd.select.value; });
                    iFrmEd.input.addEventListener('input', () => { ed.seletorFrame = iFrmEd.input.value; });
                    iRtEd.input.addEventListener('input', () => { ed.rotas = iRtEd.input.value; atualizarPreview(); });
                    iTitEd.input.addEventListener('input', () => { ed.titulos = iTitEd.input.value; atualizarPreview(); });
                    iVarTitEd.input.addEventListener('input', () => { ed.variavelRetornoTitulo = iVarTitEd.input.value; });
                    const bsEd = dom('div', { display: 'flex', gap: '4px' });
                    bsEd.appendChild(ide._btnIde('✦ *', '#334155', '#34d399', () => { iRtEd.input.value = '*'; ed.rotas = '*'; atualizarPreview(); }));
                    bsEd.appendChild(ide._btnIde('Salvar', '#059669', '#ffffff', async () => {
                        const rotasNovas = iRtEd.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                        const titulosNovos = iTitEd.input.value.split('|').map((x) => x.trim()).filter(Boolean);
                        if (rotasNovas.length === 0 && titulosNovos.length === 0) return;
                        const modoAuto = (rotasNovas.length > 0 && titulosNovos.length > 0) ? 'e' : (titulosNovos.length > 0 ? 'titulo' : 'url');
                        const copiaSubs = clonar(subtelas);
                        const idSubAntigo = copiaSubs[idxSt].id;
                        const uidNovoSub = ide._aplicarPrefixoUid(iNmEd.input.value, 'Win_') || idSubAntigo;
                        if (uidNovoSub !== idSubAntigo && copiaSubs.some((s, i) => i !== idxSt && s.id === uidNovoSub)) {
                            ide.avisoTexto = 'Já existe outra subtela com o UID "' + uidNovoSub + '".';
                            ide.avisoTipo = 'erro'; ide.renderizar(); return;
                        }
                        copiaSubs[idxSt].id = uidNovoSub;
                        copiaSubs[idxSt].nome = uidNovoSub;
                        if (uidNovoSub !== idSubAntigo) {
                            copiaSubs.forEach((s) => { if (s && s.paiSubtelaId === idSubAntigo) s.paiSubtelaId = uidNovoSub; });
                            Object.keys(ide.objetosUsuario).forEach((k) => {
                                const oU = ide.objetosUsuario[k];
                                if (oU && oU.contextoId === ctx.id && oU.subtelaId === idSubAntigo) oU.subtelaId = uidNovoSub;
                            });
                            ide._propagarRenomeacaoNoContexto(ctx, 'janela', idSubAntigo, uidNovoSub);
                        }
                        copiaSubs[idxSt].tipoContainer = sTpEd.select.value || 'janela';
                        const frmEdVal = iFrmEd.input.value.trim();
                        if (copiaSubs[idxSt].tipoContainer === 'iframe' && frmEdVal) copiaSubs[idxSt].seletorFrame = frmEdVal; else delete copiaSubs[idxSt].seletorFrame;
                        const paiEsc = sPaiEd.select.value || '';
                        if (paiEsc && paiEsc !== copiaSubs[idxSt].id) copiaSubs[idxSt].paiSubtelaId = paiEsc; else delete copiaSubs[idxSt].paiSubtelaId;
                        copiaSubs[idxSt].modoMatchTela = modoAuto;
                        copiaSubs[idxSt].rotas = rotasNovas;
                        if (titulosNovos.length > 0) copiaSubs[idxSt].titulos = titulosNovos; else delete copiaSubs[idxSt].titulos;
                        const vRet = iVarTitEd.input.value.trim();
                        if (vRet) copiaSubs[idxSt].variavelRetornoTitulo = vRet; else delete copiaSubs[idxSt].variavelRetornoTitulo;
                        ide.rascunhoEdicaoSubtela = null;
                        await salvarSubtelasCtx(copiaSubs, 'Critérios (URL/Título) da subtela "' + copiaSubs[idxSt].nome + '" atualizados.');
                    }));
                    bsEd.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoEdicaoSubtela = null; ide.renderizar(); }));
                    gEd.appendChild(iNmEd.wrap); gEd.appendChild(sTpEd.wrap); gEd.appendChild(sPaiEd.wrap);
                    if (ehFrmEd) gEd.appendChild(iFrmEd.wrap);
                    gEd.appendChild(iRtEd.wrap); gEd.appendChild(bsEd);
                    gTit.appendChild(iTitEd.wrap); gTit.appendChild(iVarTitEd.wrap);
                    boxEd.appendChild(gEd); boxEd.appendChild(gTit); boxEd.appendChild(prevBox);
                    corpoExtra.appendChild(boxEd);
                }

                if (regioesSt.length > 0) {
                    temExtra = true;
                    const bxReg = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    bxReg.appendChild(dom('span', { color: '#94a3b8', fontSize: '10.5px', fontWeight: '700' }, 'Subframes/Regiões:'));
                    regioesSt.forEach((rg, idxRg) => {
                        const chip = dom('span', { padding: '1px 6px', borderRadius: '4px', background: '#020617', border: '1px solid #334155', fontSize: '10.5px', color: '#93c5fd', fontFamily: 'Consolas, monospace' });
                        chip.textContent = (rg.tipo === 'iframe' ? '🪟 ' : (rg.tipo === 'modal' ? '💬 ' : '📦 ')) + rg.nome + ' [' + (rg.seletor || rg.id) + '] ';
                        const xBtn = dom('span', { color: '#fca5a5', cursor: 'pointer', marginLeft: '3px' }, '×');
                        xBtn.addEventListener('click', async (ev) => {
                            ev.stopPropagation();
                            const copiaSubs = clonar(subtelas);
                            copiaSubs[idxSt].subframesRegioes.splice(idxRg, 1);
                            await salvarSubtelasCtx(copiaSubs, 'Região removida da subtela.');
                        });
                        chip.appendChild(xBtn); bxReg.appendChild(chip);
                    });
                    corpoExtra.appendChild(bxReg);
                }

                if (estadosSt.length > 0) {
                    temExtra = true;
                    const bxEst = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                    bxEst.appendChild(dom('span', { color: '#5eead4', fontSize: '10.5px', fontWeight: '700' }, 'Estados (JSON):'));
                    estadosSt.forEach((est, idxEst) => {
                        const chip = dom('span', { padding: '1px 6px', borderRadius: '4px', background: '#042f2e', border: '1px solid #0f766e', fontSize: '10.5px', color: '#99f6e4', fontFamily: 'Consolas, monospace' });
                        chip.textContent = est.nome + ' → $_' + String(est.variavel || est.id || '').replace(/^\$_?/, '') + ' (' + (est.fonte || 'objeto_dom') + (est.objeto ? ':@_' + String(est.objeto).replace(/^@_?/, '') : '') + ') ';
                        const xBtn = dom('span', { color: '#fca5a5', cursor: 'pointer', marginLeft: '3px' }, '×');
                        xBtn.addEventListener('click', async (ev) => {
                            ev.stopPropagation();
                            const copiaSubs = clonar(subtelas);
                            copiaSubs[idxSt].estadosSubtela.splice(idxEst, 1);
                            await salvarSubtelasCtx(copiaSubs, 'Estado removido da subtela.');
                        });
                        chip.appendChild(xBtn); bxEst.appendChild(chip);
                    });
                    corpoExtra.appendChild(bxEst);
                }

                if (subsChamados.size > 0) {
                    temExtra = true;
                    corpoExtra.appendChild(dom('div', { color: '#fbbf24', fontSize: '10.5px', fontFamily: 'Consolas, monospace' }, '↳ Chama subfluxos: ' + Array.from(subsChamados).join(' → ')));
                }

                if (ide.rascunhoNovoEstadoSub && ide.rascunhoNovoEstadoSub.subtelaIdx === idxSt) {
                    temExtra = true;
                    const re = ide.rascunhoNovoEstadoSub;
                    const fe = dom('div', { display: 'grid', gridTemplateColumns: '1fr 1fr 0.9fr 1fr 1fr auto', gap: '5px', alignItems: 'end', padding: '6px', background: '#020617', borderRadius: '4px', border: '1px solid #14b8a6' });
                    fe.addEventListener('click', (ev) => ev.stopPropagation());
                    const iENm = ide._inputIde('UID', re.nome);
                    const iEVar = ide._inputIde('Variável Destino', re.variavel);
                    const sEFt = ide._selectIde('Fonte', [{ valor: 'objeto_dom', rotulo: 'Objeto DOM' }, { valor: 'titulo_documento', rotulo: 'Título Guia' }, { valor: 'url_atual', rotulo: 'URL Atual' }], re.fonte);
                    const iEObj = ide._inputIde('Objeto DOM (ID)', re.objeto);
                    const iERx = ide._inputIde('Regex (opc.)', re.regex);
                    const be = dom('div', { display: 'flex', gap: '3px' });
                    be.appendChild(ide._btnIde('Salvar', '#059669', '#fff', async () => {
                        const copiaSubs = clonar(subtelas);
                        if (!Array.isArray(copiaSubs[idxSt].estadosSubtela)) copiaSubs[idxSt].estadosSubtela = [];
                        copiaSubs[idxSt].estadosSubtela.push({ id: re.id, nome: iENm.input.value.trim() || re.id, variavel: iEVar.input.value.trim(), fonte: sEFt.select.value, objeto: iEObj.input.value.trim(), regex: iERx.input.value.trim() });
                        ide.rascunhoNovoEstadoSub = null;
                        await salvarSubtelasCtx(copiaSubs, 'Estado declarativo adicionado à subtela.');
                    }));
                    be.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoNovoEstadoSub = null; ide.renderizar(); }));
                    fe.appendChild(iENm.wrap); fe.appendChild(iEVar.wrap); fe.appendChild(sEFt.wrap); fe.appendChild(iEObj.wrap); fe.appendChild(iERx.wrap); fe.appendChild(be);
                    corpoExtra.appendChild(fe);
                }

                if (ide.rascunhoNovaRegiaoSub && ide.rascunhoNovaRegiaoSub.subtelaIdx === idxSt) {
                    temExtra = true;
                    const rr = ide.rascunhoNovaRegiaoSub;
                    const fr = dom('div', { display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1.4fr auto', gap: '5px', alignItems: 'end', padding: '6px', background: '#020617', borderRadius: '4px', border: '1px solid #3b82f6' });
                    fr.addEventListener('click', (ev) => ev.stopPropagation());
                    const sRTp = ide._selectIde('Tipo', [{ valor: 'iframe', rotulo: 'iframe (Subframe)' }, { valor: 'div', rotulo: 'div (Região)' }, { valor: 'modal', rotulo: 'Modal / Painel' }], rr.tipo);
                    const iRNm = ide._inputIde('UID', rr.nome);
                    const iRSel = ide._inputIde('Seletor CSS/XPath', rr.seletor);
                    const br = dom('div', { display: 'flex', gap: '3px' });
                    br.appendChild(ide._btnIde('Salvar', '#059669', '#fff', async () => {
                        const copiaSubs = clonar(subtelas);
                        if (!Array.isArray(copiaSubs[idxSt].subframesRegioes)) copiaSubs[idxSt].subframesRegioes = [];
                        copiaSubs[idxSt].subframesRegioes.push({ id: rr.id, tipo: sRTp.select.value, nome: iRNm.input.value.trim() || rr.id, seletor: iRSel.input.value.trim() });
                        ide.rascunhoNovaRegiaoSub = null;
            ide.rascunhoEvento = null;
                        await salvarSubtelasCtx(copiaSubs, 'Subframe/Região adicionado à subtela.');
                    }));
                    br.appendChild(ide._btnIde('×', '#334155', '#e2e8f0', () => { ide.rascunhoNovaRegiaoSub = null; ide.renderizar(); }));
                    fr.appendChild(sRTp.wrap); fr.appendChild(iRNm.wrap); fr.appendChild(iRSel.wrap); fr.appendChild(br);
                    corpoExtra.appendChild(fr);
                }

                const card = ide.motorVisual.criarCardSubtelaVisual({
                    ctx,
                    st,
                    nivel,
                    mapaNomes: mapaNomesSt,
                    cmds: todosCmds,
                    objs: objsCtx,
                    ampliado,
                    acoesExtra: acoesCard,
                    metaRotasExtra: boxRotasSt,
                    corpoExtra: temExtra ? corpoExtra : null,
                    clickNavega: false
                });
                if (st.desabilitado && card && card.style) { card.style.opacity = '0.52'; card.style.borderLeftColor = '#64748b'; }
                col.corpo.appendChild(card);
            });
            return area;
        }

        _wsEventos(area, ctx) {
            const ide = this.ide;
            const _catsEv = (typeof ide.obterCatalogosEventos === 'function') ? ide.obterCatalogosEventos() : { janela: [], objeto: [] };
            const CATALOGO_EVENTOS_JANELA = _catsEv.janela;
            const CATALOGO_EVENTOS_OBJETO = _catsEv.objeto;
            const evs = ide.obterEventosContexto(ctx);
            const subtelas = Array.isArray(ctx.subtelas) ? ctx.subtelas : [];
            const objsCtx = ide.obterObjetosContexto(ctx);
            const cmdsCtx = ide.obterComandosContexto(ctx);
            const mapaSubs = new Map(subtelas.map((s) => [s.id, s]));

            const topo = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' });
            topo.appendChild(dom('strong', { color: '#f8fafc', fontSize: '12.5px' }, '🔔 Eventos de Janelas & Objetos (' + evs.length + ')'));

            const dir = dom('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
            const inp = dom('input', { padding: '4px 8px', borderRadius: '4px', border: '1px solid #334155', background: '#020617', color: '#f8fafc', fontSize: '11.5px', minWidth: '200px' });
            inp.placeholder = 'Filtrar evento, janela, objeto...';
            inp.value = ide.buscaLista;
            inp.dataset.ideFocusId = 'busca-lista-eventos';
            inp.addEventListener('input', () => { ide.buscaLista = inp.value; ide.renderizar(); });
            if (evs.length >= 8 || String(ide.buscaLista || '').trim().length > 0) dir.appendChild(inp);
            dir.appendChild(ide._btnIde('+ Novo Evento', '#059669', '#ffffff', () => {
                const st0 = subtelas[0] ? subtelas[0].id : '';
                ide.rascunhoEvento = {
                    _origId: '',
                    id: (st0 ? ide._removerPrefixoPadrao(ide._obterNomeJanelaSubtela(ctx, st0) || st0) + '_' : '') + 'Abertura',
                    nome: '',
                    alvoTipo: st0 ? 'janela' : 'contexto',
                    subtelaId: st0,
                    objetoId: '',
                    tipoEvento: 'abertura',
                    eventoPaiId: '',
                    modoExecucao: 'sequencial',
                    comandos: [],
                    ativo: true
                };
                ide.renderizar();
            }));
            topo.appendChild(dir);
            area.appendChild(topo);

            area.appendChild(dom('div', { fontSize: '11px', color: '#94a3b8', marginBottom: '8px', padding: '6px 9px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px' },
                'Eventos são associados manualmente a Janelas (ex.: Abertura, Pré-fechamento, Fechamento, Refresh, Navegação, Mudança de Conteúdo) ou a Objetos (ex.: Criação, Clique, Remoção, Mudança) e disparam 1 ou mais Comandos (sequenciais por padrão ou paralelos). Podem também ser aninhados sob outro Evento ou chamados por código via CALL_EVENT NomeDoEvento.'
            ));

            if (ide.rascunhoEvento) {
                const r = ide.rascunhoEvento;
                const boxEd = dom('div', { padding: '10px', marginBottom: '10px', background: '#0f172a', border: '1px solid #10b981', borderRadius: '7px', display: 'flex', flexDirection: 'column', gap: '8px' });
                const cabEdEv = dom('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
                cabEdEv.appendChild(dom('strong', { color: '#6ee7b7', fontSize: '12px' }, r._origId ? ('✎ Editar Evento: %_' + r._origId) : '✨ Novo Evento %_'));
                if (r._origId) {
                    cabEdEv.appendChild(ide._btnIde('⧉ Duplicar', '#334155', '#e2e8f0', () => ide._duplicarEventoComoBase(ctx, r)));
                }
                boxEd.appendChild(cabEdEv);

                const g1 = dom('div', { display: 'grid', gridTemplateColumns: 'minmax(160px, 1.2fr) minmax(140px, 1fr) minmax(160px, 1.2fr) minmax(180px, 1.3fr)', gap: '6px', alignItems: 'end' });
                const iUid = ide._inputIde('UID do Evento (%_NomeEvento)', r.id || r.nome || '');
                iUid.input.addEventListener('input', () => { r.nome = iUid.input.value; r.id = iUid.input.value; });

                const sAlvoTipo = ide._selectIde('Categoria do Alvo', [
                    { valor: 'janela', rotulo: '📍 Janela / Tela (#_Tela)' },
                    { valor: 'objeto', rotulo: '🧩 Objeto (@_Objeto)' },
                    { valor: 'contexto', rotulo: '🏛️ Contexto (Principal)' }
                ], r.alvoTipo || 'janela');

                const sTipoEv = ide._selectIde('Tipo de Evento / Observer',
                    ((r.alvoTipo || 'janela') === 'objeto' ? CATALOGO_EVENTOS_OBJETO : CATALOGO_EVENTOS_JANELA).map((ce) => ({ valor: ce.id, rotulo: ce.rotulo })),
                    r.tipoEvento || ((r.alvoTipo || 'janela') === 'objeto' ? 'criacao' : 'abertura'));

                const opsAlvo = (r.alvoTipo === 'objeto')
                    ? Object.keys(objsCtx).sort().map((idO) => ({ valor: idO, rotulo: ide._obterCaminhoQualificadoObjeto(ctx, Object.assign({ id: idO }, objsCtx[idO])) }))
                    : (r.alvoTipo === 'janela'
                        ? subtelas.map((s) => ({ valor: s.id, rotulo: (s.tipoContainer === 'iframe' ? '🪟 ' : '📍 ') + (s.nome || s.id) }))
                        : [{ valor: '__contexto__', rotulo: '🏛️ Contexto (Janela Principal)' }]);
                const valAlvoAt = r.alvoTipo === 'objeto' ? (r.objetoId || '') : (r.alvoTipo === 'janela' ? (r.subtelaId || '') : '__contexto__');
                const sAlvo = ide._selectIde(r.alvoTipo === 'objeto' ? 'Objeto Alvo (Janela.Objeto)' : 'Janela / Tela Alvo',
                    opsAlvo.length > 0 ? opsAlvo : [{ valor: '', rotulo: '-- Nenhum cadastrado --' }],
                    valAlvoAt);

                sAlvoTipo.select.addEventListener('change', () => {
                    r.alvoTipo = sAlvoTipo.select.value;
                    if (r.alvoTipo === 'objeto') {
                        const firstO = Object.keys(objsCtx).sort()[0] || '';
                        r.objetoId = r.objetoId || firstO;
                        if (firstO && objsCtx[r.objetoId]) r.subtelaId = objsCtx[r.objetoId].subtelaId || '';
                        if (!CATALOGO_EVENTOS_OBJETO.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'criacao';
                    } else if (r.alvoTipo === 'janela') {
                        r.subtelaId = r.subtelaId || (subtelas[0] ? subtelas[0].id : '');
                        r.objetoId = '';
                        if (!CATALOGO_EVENTOS_JANELA.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'abertura';
                    } else {
                        r.subtelaId = '';
                        r.objetoId = '';
                        if (!CATALOGO_EVENTOS_JANELA.some((x) => x.id === r.tipoEvento)) r.tipoEvento = 'abertura';
                    }
                    ide.renderizar();
                });
                sAlvo.select.addEventListener('change', () => {
                    if (r.alvoTipo === 'objeto') {
                        r.objetoId = sAlvo.select.value;
                        if (objsCtx[r.objetoId]) r.subtelaId = objsCtx[r.objetoId].subtelaId || '';
                    } else if (r.alvoTipo === 'janela') {
                        r.subtelaId = sAlvo.select.value;
                    }
                });
                sTipoEv.select.addEventListener('change', () => { r.tipoEvento = sTipoEv.select.value; });

                g1.appendChild(iUid.wrap);
                g1.appendChild(sAlvoTipo.wrap);
                g1.appendChild(sAlvo.wrap);
                g1.appendChild(sTipoEv.wrap);
                boxEd.appendChild(g1);

                const g2 = dom('div', { display: 'grid', gridTemplateColumns: '1.1fr 0.9fr 0.9fr', gap: '6px', alignItems: 'end' });
                const opsPaisEv = [{ valor: '', rotulo: '-- Nenhum (Evento Raiz do Contexto) --' }].concat(
                    evs.filter((e) => e && e.id && e.id !== r._origId).map((e) => ({ valor: e.id, rotulo: (e.nome || e.id) + ' [' + (e.tipoEvento || '') + ']' }))
                );
                const sPaiEv = ide._selectIde('Evento Pai (opcional - ex.: Objeto dentro de Abertura da Janela)', opsPaisEv, r.eventoPaiId || '');
                sPaiEv.select.addEventListener('change', () => { r.eventoPaiId = sPaiEv.select.value; });

                const sModo = ide._selectIde('Modo de Execução dos Comandos', [
                    { valor: 'sequencial', rotulo: '➡ Sequencial (Padrão)' },
                    { valor: 'paralelo', rotulo: '⇉ Paralelo (Simultâneo)' }
                ], r.modoExecucao || 'sequencial');
                sModo.select.addEventListener('change', () => { r.modoExecucao = sModo.select.value; });

                const iDedupEv = ide._inputIde('🔁 Executar 1x por Chave (opcional)', r.executarUmaVezPor || '');
                iDedupEv.input.placeholder = 'Ex: $ChaveUnica';
                iDedupEv.input.addEventListener('input', () => { r.executarUmaVezPor = iDedupEv.input.value.trim(); });

                g2.appendChild(sPaiEv.wrap);
                g2.appendChild(sModo.wrap);
                g2.appendChild(iDedupEv.wrap);
                boxEd.appendChild(g2);

                // Comandos associados (1 ou mais)
                const boxCmdsAssoc = dom('div', { padding: '7px', background: '#020617', border: '1px solid #334155', borderRadius: '5px', display: 'flex', flexDirection: 'column', gap: '5px' });
                boxCmdsAssoc.appendChild(dom('span', { fontSize: '10.5px', fontWeight: '700', color: '#c084fc' }, '⚡ Comandos (Funções/Procedimentos) executados por este Evento:'));
                const listaCmdsEd = Array.isArray(r.comandos) ? r.comandos : [];
                const linhaChipsCmd = dom('div', { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' });
                if (listaCmdsEd.length === 0) {
                    linhaChipsCmd.appendChild(dom('span', { fontSize: '10.5px', color: '#64748b', fontStyle: 'italic' }, 'Nenhum comando associado ainda. Selecione abaixo para adicionar.'));
                } else {
                    listaCmdsEd.forEach((cid, idxC) => {
                        const chipC = dom('span', { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 6px', borderRadius: '4px', background: '#1e1b4b', border: '1px solid #6366f1', color: '#e0e7ff', fontFamily: 'Consolas, monospace', fontSize: '10.5px' });
                        chipC.appendChild(dom('span', null, (idxC + 1) + '. ' + cid));
                        if (idxC > 0) {
                            chipC.appendChild(ide._microBtn('↑', 'Mover comando para cima', false, () => {
                                const t = listaCmdsEd[idxC - 1]; listaCmdsEd[idxC - 1] = listaCmdsEd[idxC]; listaCmdsEd[idxC] = t;
                                r.comandos = listaCmdsEd; ide.renderizar();
                            }, '#93c5fd'));
                        }
                        chipC.appendChild(ide._microBtn('×', 'Remover comando deste evento', false, () => {
                            r.comandos = listaCmdsEd.filter((_, i) => i !== idxC);
                            ide.renderizar();
                        }, '#fca5a5'));
                        linhaChipsCmd.appendChild(chipC);
                    });
                }
                boxCmdsAssoc.appendChild(linhaChipsCmd);

                const linAddCmd = dom('div', { display: 'flex', gap: '6px', alignItems: 'center' });
                const opsCmd = [{ valor: '', rotulo: '+ Selecionar Comando (Função / Procedimento)...' }].concat(
                    cmdsCtx.map((c) => ({ valor: c.nomePad || c.nome || c.id, rotulo: (c.nomePad || c.nome || c.id) + ' (' + c.id + ')' }))
                );
                const sAddCmd = ide._selectIde('', opsCmd, '');
                sAddCmd.wrap.style.flex = '1';
                sAddCmd.select.addEventListener('change', () => {
                    const valC = sAddCmd.select.value;
                    if (!valC) return;
                    if (!Array.isArray(r.comandos)) r.comandos = [];
                    r.comandos.push(valC);
                    sAddCmd.select.value = '';
                    ide.renderizar();
                });
                linAddCmd.appendChild(sAddCmd.wrap);
                boxCmdsAssoc.appendChild(linAddCmd);
                boxEd.appendChild(boxCmdsAssoc);

                const acEd = dom('div', { display: 'flex', justifyContent: 'flex-end', gap: '6px' });
                acEd.appendChild(ide._btnIde('Salvar Evento', '#059669', '#ffffff', async () => {
                    const uidEv = ide._aplicarPrefixoUid(iUid.input.value || ('Evt_' + (r.tipoEvento || 'Evento')), 'Evt_');
                    if (!uidEv) {
                        ide.avisoTexto = 'Informe um UID válido para o Evento.'; ide.avisoTipo = 'erro'; ide.renderizar(); return;
                    }
                    const novoEv = {
                        id: uidEv,
                        nome: uidEv,
                        alvoTipo: sAlvoTipo.select.value || 'janela',
                        subtelaId: sAlvoTipo.select.value === 'janela' ? (sAlvo.select.value || '') : (r.alvoTipo === 'objeto' && objsCtx[sAlvo.select.value] ? (objsCtx[sAlvo.select.value].subtelaId || '') : ''),
                        objetoId: sAlvoTipo.select.value === 'objeto' ? (sAlvo.select.value || '') : '',
                        tipoEvento: sTipoEv.select.value,
                        eventoPaiId: sPaiEv.select.value || undefined,
                        modoExecucao: sModo.select.value || 'sequencial',
                        executarUmaVezPor: iDedupEv.input.value.trim() || undefined,
                        comandos: Array.isArray(r.comandos) ? r.comandos.slice() : [],
                        ativo: r.ativo !== false
                    };
                    if (!novoEv.eventoPaiId) delete novoEv.eventoPaiId;
                    if (!novoEv.executarUmaVezPor) delete novoEv.executarUmaVezPor;
                    if (!novoEv.subtelaId) delete novoEv.subtelaId;
                    if (!novoEv.objetoId) delete novoEv.objetoId;
                    const listaNov = clonar(evs);
                    const ixEx = r._origId ? listaNov.findIndex((e) => e && e.id === r._origId) : -1;
                    if (ixEx >= 0) {
                        listaNov[ixEx] = novoEv;
                        if (r._origId !== uidEv) {
                            listaNov.forEach((e) => { if (e && e.eventoPaiId === r._origId) e.eventoPaiId = uidEv; });
                        }
                    } else {
                        if (listaNov.some((e) => e && e.id === uidEv)) {
                            ide.avisoTexto = 'Evento "' + uidEv + '" já existe neste contexto!'; ide.avisoTipo = 'erro'; ide.renderizar(); return;
                        }
                        listaNov.push(novoEv);
                    }
                    ide.rascunhoEvento = null;
                    await ide._salvarEventosContexto(ctx, listaNov, 'Evento "' + uidEv + '" salvo!');
                }));
                acEd.appendChild(ide._btnIde('Cancelar', '#334155', '#e2e8f0', () => { ide.rascunhoEvento = null; ide.renderizar(); }));
                boxEd.appendChild(acEd);
                area.appendChild(boxEd);
            }

            const q = ide.buscaLista.trim().toLowerCase();
            const evsFiltrados = evs.filter((ev) => {
                if (!ev) return false;
                if (ide.visaoAtual.filtroSubtela && ide.visaoAtual.filtroSubtela !== 'TODAS') {
                    if (ide.visaoAtual.filtroSubtela === '__contexto__') {
                        if (ev.subtelaId) return false;
                    } else if (ev.subtelaId !== ide.visaoAtual.filtroSubtela) return false;
                }
                if (!q) return true;
                return String(ev.id || '').toLowerCase().includes(q)
                    || String(ev.tipoEvento || '').toLowerCase().includes(q)
                    || String(ev.objetoId || '').toLowerCase().includes(q)
                    || String(ev.subtelaId || '').toLowerCase().includes(q);
            });

            if (evsFiltrados.length === 0) {
                area.appendChild(dom('div', { padding: '14px', background: '#0f172a', border: '1px dashed #334155', borderRadius: '6px', color: '#94a3b8', textAlign: 'center', fontSize: '11.5px' },
                    'Nenhum Evento cadastrado para este filtro. Clique em "+ Novo Evento" para associar observers de Janela ou Objeto a Comandos.'
                ));
            } else {
                const idsSetEv = new Set(evsFiltrados.map((e) => e.id));
                const ordenadosEv = [];
                const visEv = new Set();
                const percorrerEv = (paiId, nivel) => {
                    evsFiltrados.forEach((ev) => {
                        const pEf = (ev.eventoPaiId && idsSetEv.has(ev.eventoPaiId) && ev.eventoPaiId !== ev.id) ? ev.eventoPaiId : '';
                        if (pEf === paiId && !visEv.has(ev.id)) {
                            visEv.add(ev.id);
                            ordenadosEv.push({ ev, nivel });
                            percorrerEv(ev.id, nivel + 1);
                        }
                    });
                };
                percorrerEv('', 0);
                evsFiltrados.forEach((ev) => { if (!visEv.has(ev.id)) ordenadosEv.push({ ev, nivel: 0 }); });

                /* ADR-107 / UX-91 / ROOT-30: Grade padronizada compartilhada para Eventos (%_UID) com Pai/Filho (⬆ Pai / ⬇ Sub-eventos+Comandos), ⛔/⚠, Status e Descrição */
                const audEvsCtx = (typeof ide.obterAuditoriaParserContexto === 'function') ? ide.obterAuditoriaParserContexto(ctx, false) : null;
                const linhasEv = ordenadosEv.map(({ ev, nivel }) => {
                    const metaCat = (ev.alvoTipo === 'objeto' ? CATALOGO_EVENTOS_OBJETO : CATALOGO_EVENTOS_JANELA).find((x) => x.id === ev.tipoEvento);
                    const uidEv = String(ev.id || ev.nome || 'Evento').replace(/^%_?/, '');
                    const descEv = (ev.descricao || (ev.nome && ev.nome !== uidEv ? ev.nome : '') || (metaCat ? metaCat.rotulo : '')).trim();
                    const diagEv = ide._obterDiagnosticoItemAuditoria(audEvsCtx, 'evento', ev.id, ev.nome);

                    const arrCmds = Array.isArray(ev.comandos) ? ev.comandos : [];
                    const subEvsFilhos = evs.filter((x) => x && x.eventoPaiId && x.eventoPaiId === ev.id);
                    const evPaiObj = ev.eventoPaiId ? evs.find((x) => x && x.id === ev.eventoPaiId) : null;
                    const qtdPaisEv = evPaiObj ? 1 : (ev.alvoTipo === 'objeto' && ev.objetoId ? 1 : (ev.alvoTipo === 'janela' && ev.subtelaId ? 1 : 0));
                    const qtdFilhosEv = subEvsFilhos.length + arrCmds.length;
                    const chHEv = 'evt:' + ev.id;
                    const grpHEv = ide._criarParHierarquiaGenerico(
                        chHEv, qtdPaisEv, qtdFilhosEv,
                        evPaiObj ? `Evento pai: %_${evPaiObj.id}` : `Alvo origem: ${ev.alvoTipo}`,
                        `${subEvsFilhos.length} sub-evento(s) e ${arrCmds.length} comando(s) disparado(s)`
                    );
                    const acimaEv = ide._hierarquiaExpandidaPadrao && ide._hierarquiaExpandidaPadrao[chHEv + ':p']
                        ? ide._criarPainelRefsHierarquia('pai', 'Origem / Pai', evPaiObj
                            ? [{ rotulo: '🔔 %_' + String(evPaiObj.id).replace(/^%_?/, ''), cor: '#6ee7b7', onClick: () => { ide.rascunhoEvento = Object.assign(clonar(evPaiObj), { _origId: evPaiObj.id }); ide.renderizar(); } }]
                            : (ev.alvoTipo === 'objeto' && ev.objetoId
                                ? [{ rotulo: '🧩 @_' + String(ev.objetoId).replace(/^@_?/, ''), cor: '#7dd3fc', onClick: () => ide.abrirItemEmAba('editor_objeto', ev.objetoId, '@_' + ev.objetoId) }]
                                : (ev.subtelaId ? [{ rotulo: '📍 #_' + String(ev.subtelaId).replace(/^#_?/, ''), cor: '#93c5fd', onClick: () => ide.navegarPara({ tipo: 'subtelas', filtroSubtela: ev.subtelaId }) }] : [])))
                        : null;
                    const abaixoEv = ide._hierarquiaExpandidaPadrao && ide._hierarquiaExpandidaPadrao[chHEv + ':f']
                        ? ide._criarPainelRefsHierarquia('filho', 'Dispara / Sub-eventos', [].concat(
                            arrCmds.map((cid) => {
                                const cObj = cmdsCtx.find((c) => c && (c.id === cid || c.nomePad === cid || c.nome === cid));
                                const uC = cObj ? cObj.id : String(cid || '').replace(/\(\)\s*$/, '');
                                return { rotulo: '⚡ ' + uC + '()', cor: '#c7d2fe', onClick: cObj ? (() => ide.abrirItemEmAba('editor_comando', cObj.id, uC + '()')) : null };
                            }),
                            subEvsFilhos.map((se) => ({ rotulo: '↳ %_' + String(se.id).replace(/^%_?/, ''), cor: '#6ee7b7', onClick: () => { ide.rascunhoEvento = Object.assign(clonar(se), { _origId: se.id }); ide.renderizar(); } }))
                        )) : null;

                    const alvoRot = ev.alvoTipo === 'objeto'
                        ? ('🧩 @_' + String(ev.objetoId || 'Objeto').replace(/^@_?/, ''))
                        : (ev.alvoTipo === 'janela'
                            ? ('📍 #_' + String((ev.subtelaId && mapaSubs.get(ev.subtelaId) ? (mapaSubs.get(ev.subtelaId).id || mapaSubs.get(ev.subtelaId).nome) : ev.subtelaId) || 'Janela').replace(/^#_?/, ''))
                            : '🏛️ #_Contexto');
                    const pillAlv = ide._pill(alvoRot, '#020617', '#7dd3fc');
                    const pillTp = ide._pill(metaCat ? metaCat.rotulo : (ev.tipoEvento || '-'), '#020617', '#fde68a');
                    if (metaCat && metaCat.observer) pillTp.title = 'Observer: ' + metaCat.observer;

                    const wrapModo = dom('div', { display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'nowrap' });
                    wrapModo.appendChild(ide._pill(ev.modoExecucao === 'paralelo' ? '⇉ paralelo' : '➡ seq', '#020617', ev.modoExecucao === 'paralelo' ? '#f59e0b' : '#34d399'));
                    if (ev.executarUmaVezPor) wrapModo.appendChild(ide._pill('🔁 1x', '#020617', '#38bdf8'));
                    if (ev.executarUmaVezPor) wrapModo.title = 'Executar 1x por: ' + ev.executarUmaVezPor;

                    const linCmds = dom('div', { display: 'flex', flexWrap: 'nowrap', gap: '3px', alignItems: 'center', overflow: 'hidden' });
                    if (arrCmds.length === 0) {
                        linCmds.appendChild(dom('span', { fontSize: '10px', color: '#64748b', fontStyle: 'italic' }, '(nenhum)'));
                    } else {
                        arrCmds.forEach((cid, iC) => {
                            const cObj = cmdsCtx.find((c) => c && (c.id === cid || c.nomePad === cid || c.nome === cid));
                            const uidCmdShow = cObj ? cObj.id : String(cid || '').replace(/\(\)\s*$/, '');
                            const descCmdShow = cObj ? (cObj.nome && cObj.nome !== cObj.id ? cObj.nome : (cObj.descricao || '')) : '';
                            const chip = dom('span', { padding: '1px 5px', borderRadius: '4px', background: '#1e1b4b', border: '1px solid #4338ca', color: '#c7d2fe', fontSize: '10px', fontFamily: 'Consolas, monospace', cursor: cObj ? 'pointer' : 'default', whiteSpace: 'nowrap' }, `${uidCmdShow}()`);
                            if (cObj) {
                                chip.title = `${uidCmdShow}()${descCmdShow ? ' - ' + descCmdShow : ''}\nClique para abrir no editor`;
                                chip.addEventListener('click', (eCk) => { eCk.stopPropagation(); ide.abrirItemEmAba('editor_comando', cObj.id, uidCmdShow + '()'); });
                            }
                            linCmds.appendChild(chip);
                        });
                    }

                    const btnDotEv = ide._microBtn(ev.ativo !== false ? '●' : '○', 'Ativar ou desativar evento', false, async (eT) => {
                        eT.stopPropagation();
                        const listaNov = clonar(evs);
                        const ix = listaNov.findIndex((x) => x && x.id === ev.id);
                        if (ix >= 0) {
                            listaNov[ix].ativo = ev.ativo === false;
                            await ide._salvarEventosContexto(ctx, listaNov, 'Evento "%_' + uidEv + '" ' + (listaNov[ix].ativo ? 'ativado' : 'desativado') + '.');
                        }
                    }, ev.ativo !== false ? '#34d399' : '#64748b');

                    const evDesab = ev.ativo === false;
                    const dirL = ide._criarGrupoAcoesEntidadePadrao({
                        desabilitado: evDesab,
                        extrasAntes: [
                            ide._microBtn('+Sub', 'Criar sub-evento de objeto disparado após este evento', false, (eS) => {
                                eS.stopPropagation();
                                const firstO = Object.keys(objsCtx).sort().find((k) => !ev.subtelaId || (objsCtx[k] && objsCtx[k].subtelaId === ev.subtelaId)) || Object.keys(objsCtx).sort()[0] || '';
                                ide.rascunhoEvento = { _origId: '', id: ide._removerPrefixoPadrao(firstO || 'Filho') + '_Criacao', nome: '', alvoTipo: 'objeto', subtelaId: ev.subtelaId || '', objetoId: firstO, tipoEvento: 'criacao', eventoPaiId: ev.id, modoExecucao: 'sequencial', comandos: [], ativo: true };
                                ide.renderizar();
                            }, '#6ee7b7'),
                            ide._microBtn('⧉', 'Duplicar evento', false, (eD) => { eD.stopPropagation(); ide._duplicarEventoComoBase(ctx, ev); }, '#cbd5e1')
                        ],
                        tipEditar: 'Editar evento',
                        onEditar: () => { ide.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id }); ide.renderizar(); },
                        tipDesabilitar: 'Desabilitar evento',
                        tipHabilitar: 'Habilitar evento',
                        onAlternar: async () => {
                            const listaNov = clonar(evs);
                            const ix = listaNov.findIndex((x) => x && x.id === ev.id);
                            if (ix >= 0) {
                                listaNov[ix].ativo = evDesab;
                                await ide._salvarEventosContexto(ctx, listaNov, 'Evento "%_' + uidEv + '" ' + (listaNov[ix].ativo ? 'habilitado.' : 'desabilitado.'));
                            }
                        },
                        tipExcluir: 'Excluir evento desabilitado',
                        onExcluir: async () => {
                            if (!evDesab) return;
                            const listaNov = clonar(evs).filter((x) => x && x.id !== ev.id);
                            await ide._salvarEventosContexto(ctx, listaNov, 'Evento "%_' + uidEv + '" excluído.');
                        }
                    });

                    const elUidEv = dom('strong', { color: '#f8fafc', fontFamily: 'Consolas, monospace', paddingLeft: (nivel * 12) + 'px' }, (nivel > 0 ? '↳ ' : '') + '%_' + uidEv);
                    elUidEv.title = `%_${uidEv}${descEv ? '\n' + descEv : ''}`;

                    return {
                        chave: ev.id,
                        bg: '#0f172a', borda: '#1e293b', bordaEsq: ev.ativo !== false ? '#10b981' : '#64748b',
                        opacidade: ev.ativo === false ? '0.62' : '1',
                        diag: diagEv,
                        acimaEl: acimaEv,
                        abaixoEl: abaixoEv,
                        onClick: () => { ide.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id }); ide.renderizar(); },
                        celulas: {
                            hier: grpHEv,
                            diag: ide._criarBotaoDiagnosticoSimbolo(diagEv, () => { ide.rascunhoEvento = Object.assign(clonar(ev), { _origId: ev.id }); ide.renderizar(); }),
                            status: btnDotEv,
                            uid: elUidEv,
                            alvo: pillAlv,
                            tipo: pillTp,
                            modo: wrapModo,
                            comandos: linCmds,
                            descricao: descEv,
                            acoes: dirL
                        }
                    };
                });
                area.appendChild(ide._renderizarGradeEntidadesPadronizada({
                    itens: linhasEv,
                    mostrarCabecalho: true,
                    colunas: [
                        { id: 'hier', titulo: 'Pai / Filho', largura: '96px', obrigatoria: true },
                        { id: 'diag', titulo: '', largura: '22px' },
                        { id: 'status', titulo: '', largura: '24px', obrigatoria: true },
                        { id: 'uid', titulo: 'UID %_', minCh: 16, maxCh: 30, obrigatoria: true },
                        { id: 'alvo', titulo: 'Alvo #_ / @_', minCh: 14, maxCh: 28, obrigatoria: true },
                        { id: 'tipo', titulo: 'Gatilho', minCh: 14, maxCh: 26, obrigatoria: true },
                        { id: 'modo', titulo: 'Modo', largura: '108px', obrigatoria: true },
                        { id: 'comandos', titulo: 'Comandos ()', minCh: 12, maxCh: 30, obrigatoria: true },
                        { id: 'descricao', titulo: 'Descrição', prioridadeBaixa: true, minPx: 75, peso: 1 },
                        { id: 'acoes', titulo: 'Ações', largura: 'auto', obrigatoria: true }
                    ]
                }));
            }
            return area;
        }

        destruir() {
            this.ide = null;
            return true;
        }
    }

    return JusGovStudioPaineis;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "automate_studio_paineis";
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
            origem: "src/mod-automate/automate-studio-paineis.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
