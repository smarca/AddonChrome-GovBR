/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/options-mapeamento.js
- Hash: 35a2aab3d24b9a19066294890fc024b3
- Sign: 6986da4bfd350aaa132bc9c46ea5e70ea6473aaeddf621e8bb8c279544bdcf70
- ============================================================================ */

/*
 * MÓDULO: Configurações & Interface - Mapeamento Manual Avançado (XPath / CSS)
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/options-mapeamento.js
 * - Classe Exportada: OptionsMapeamento (window.JusGovOptionsMapeamento)
 * - Métodos Públicos: inicializar(deps), renderizarLista(regras, somenteLeitura),
 *   obterRegrasAtuais(), adicionarRegrasESalvar(novasRegras), salvarRegras(),
 *   normalizarExpressaoAtributo(expr, tipo), validarExpressaoSeletor(expr, tipo),
 *   normalizarTipoSeletorRotulo(regra), marcarAlteracoesPendentes(pendente)
 * - Elementos DOM: containerListaRegrasMapeamento, btnAdicionarRegraMapeamento,
 *   btnSalvarRegrasMapeamento, btnExportarMapeamentoJson, btnImportarMapeamentoJson,
 *   inputImportarMapeamentoArquivo, tabRegrasUsuario, tabRegrasInternas
 * - Regras / Seções: Seção 6.20, Seção 6.85 (padrão automático "Continuar"),
 *   Seção 6.121 (Abas Definições do Usuário / Internas via interface.json),
 *   Diretriz 16 (SRP + Injeção Opcional + Null Object), FEAT-35 (Escopo Global)
 *
 * DIRETIVAS DE RECONSTRUÇÃO CLEAN-ROOM:
 * 1) ESCOPO GLOBAL ENTRE PERFIS: Regras XPath/CSS residem diretamente na chave
 *    global 'regrasMapeamentoElementos' em chrome.storage.sync (nunca por perfil).
 * 2) REORDENAÇÃO E EDIÇÃO AO VIVO: Permite drag-and-drop, validação instantânea
 *    de CSS via createDocumentFragment().querySelector() e XPath via document.evaluate(),
 *    além de auto-toggle de 'continuarProxima' quando tipo muda para 'textual'.
 * 3) SOMENTE LEITURA NA ABA INTERNAS: Carrega src/cfg/interface.json via fetch
 *    e renderiza as regras internas desabilitando edição/exclusão.
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovOptionsMapeamento = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PADROES_FABRICA_REGRAS_MAPEAMENTO = Object.freeze([]);
    const TIPOS_SELETOR_SUPORTADOS = Object.freeze([
        'CSS',
        'XPATH'
    ]);

    /* Classe principal do módulo: OptionsMapeamento */
    class OptionsMapeamento {
        #regras = [];
        #inicializado = false;
        #deps = {
            adicionarOuvinteSeguro: (el, ev, fn) => { if (el) el.addEventListener(ev, fn); },
            exibirToast: () => { }
        };

        #btnAdicionar = null;
        #btnCapturarGuia = null;
        #btnTestarAdicaoManual = null;
        #btnSalvar = null;
        #btnRestaurarPadroes = null;
        #btnExportarJson = null;
        #btnImportarJson = null;
        #inputImportarArquivo = null;
        #containerLista = null;
        #tabUsuario = null;
        #tabInternas = null;
        #tabBloqueio = null;
        #ajudaRegrasInterface = null;
        #ajudaEstilosTemas = null;
        #painelEstilosTemas = null;

        /* Método: inicializar */
        inicializar(deps = {}) {
            if (deps && typeof deps.adicionarOuvinteSeguro === 'function') {
                this.#deps.adicionarOuvinteSeguro = deps.adicionarOuvinteSeguro;
            }
            if (deps && typeof deps.exibirToast === 'function') {
                this.#deps.exibirToast = deps.exibirToast;
            }

            this.#btnTestarAdicaoManual = document.getElementById('btnTestarAdicaoManualMapeamento');
            this.#btnAdicionar = document.getElementById('btnAdicionarRegraMapeamento');
            this.#btnSalvar = document.getElementById('btnSalvarRegrasMapeamento');
            this.#btnRestaurarPadroes = document.getElementById('btnRestaurarPadroesMapeamento');
            this.#btnExportarJson = document.getElementById('btnExportarMapeamentoJson');
            this.#btnImportarJson = document.getElementById('btnImportarMapeamentoJson');
            this.#inputImportarArquivo = document.getElementById('inputImportarMapeamentoArquivo');
            this.#containerLista = document.getElementById('containerListaRegrasMapeamento');
            this.#tabUsuario = document.getElementById('tabRegrasUsuario');
            this.#tabInternas = document.getElementById('tabRegrasInternas');
            this.#tabBloqueio = document.getElementById('tabRegrasBloqueio');
            this.#ajudaRegrasInterface = document.getElementById('ajudaAbaRegrasInterface');
            this.#ajudaEstilosTemas = document.getElementById('ajudaAbaEstilosTemas');

            if (this.#inicializado) return;
            this.#inicializado = true;
            this.#registrarEventos();
            this.#aplicarEstiloAbaAtiva('usuario');
        }

        /* Método: obter Regras Atuais */
        obterRegrasAtuais() {
            return Array.isArray(this.#regras) ? this.#regras : [...PADROES_FABRICA_REGRAS_MAPEAMENTO];
        }

        /* Método: adicionar Regras ESalvar */
        adicionarRegrasESalvar(regrasNovas) {
            if (!Array.isArray(regrasNovas) || regrasNovas.length === 0) return false;
            let adicionou = false;
            regrasNovas.forEach((rn) => {
                if (rn && rn.expressao && String(rn.expressao).trim()) {
                    this.#regras.push(rn);
                    adicionou = true;
                }
            });
            if (!adicionou) return false;
            this.renderizarLista(this.#regras);
            this.salvarRegras();
            return true;
        }

        /* Método: normalizar Expressao Atributo */
        normalizarExpressaoAtributo(expressao, tipoSeletor = '') {
            if (typeof expressao !== 'string') return '';
            let expr = expressao.trim();
            const ehXPath = (typeof tipoSeletor === 'string' && tipoSeletor.toLowerCase().includes('xpath')) || expr.startsWith('/') || expr.startsWith('(');
            if (!ehXPath && !expr.startsWith('[') && /^[a-zA-Z_][\w-]*(?:\^|\*|\$|~|\|)?=/.test(expr)) {
                if (/^[a-zA-Z_][\w-]*=$/.test(expr)) {
                    expr = `[${expr.slice(0, -1)}]`;
                } else {
                    const m = expr.match(/^([a-zA-Z_][\w-]*(?:\^|\*|\$|~|\|)?=)(.+)$/);
                    if (m) {
                        const val = m[2].trim();
                        const jaAspas = (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"));
                        expr = `[${m[1]}${jaAspas ? val : `"${val.replace(/"/g, '\\"')}"`}]`;
                    }
                }
            }
            return expr;
        }

        /* Método: validar Expressao Seletor */
        validarExpressaoSeletor(expressao, tipoSeletor = '') {
            if (typeof expressao !== 'string' || !expressao.trim()) return true;
            const expr = this.normalizarExpressaoAtributo(expressao, tipoSeletor);
            const tipoLow = typeof tipoSeletor === 'string' ? tipoSeletor.toLowerCase() : '';
            try {
                if (/^Array\.from\(document\.querySelectorAll\(/i.test(expr) || /^iframe\.contentDocument\.querySelector\(/i.test(expr)) {
                    return true;
                }
                const ehXPath = tipoLow.includes('xpath') || expr.startsWith('/') || expr.startsWith('(');
                if (ehXPath) {
                    const rxSeg = /(\/iframe(?:\[[^\]]*\])?)(?=\/html(?:\[\d+\])?(?:\/|\[|$))/gi;
                    let ult = 0;
                    let m;
                    const segs = [];
                    while ((m = rxSeg.exec(expr)) !== null) {
                        const fim = m.index + m[1].length;
                        segs.push(expr.slice(ult, fim));
                        ult = fim;
                    }
                    segs.push(expr.slice(ult));
                    segs.filter(Boolean).forEach((s) => {
                        document.evaluate(s, document, null, XPathResult.ANY_TYPE, null);
                    });
                    return true;
                }
                if (tipoLow.includes('text')) return true;
                const exprCss = expr.includes('<<') ? expr.split('<<')[0].trim() : expr;
                if (!exprCss) return false;
                document.createDocumentFragment().querySelector(exprCss);
                return true;
            } catch (_) {
                return false;
            }
        }

        /* Método: normalizar Tipo Seletor Rotulo */
        normalizarTipoSeletorRotulo(regra) {
            if (regra && regra.tipoSeletor && typeof regra.tipoSeletor === 'string') {
                const up = regra.tipoSeletor.toUpperCase();
                if (up.includes('XPATH')) return 'XPATH';
                if (up.includes('CSS')) return 'CSS';
            }
            const expr = (regra && regra.expressao) ? String(regra.expressao).trim() : '';
            if (expr.startsWith('/') || expr.startsWith('(')) return 'XPATH';
            return 'CSS';
        }

        /* Método: marcar Alteracoes Pendentes */
        marcarAlteracoesPendentes(pendente) {
            if (!this.#btnSalvar) return;
            const icone = document.createElement('span');
            icone.textContent = '💾';
            this.#btnSalvar.replaceChildren(icone, document.createTextNode(pendente ? ' Salvar *' : ' Salvar'));
            this.#btnSalvar.style.borderColor = pendente ? '#f59e0b' : '';
        }

        /* Método: renderizar Lista */
        renderizarLista(regras, somenteLeitura = false) {
            if (!this.#containerLista) return;
            const listaRenderizar = Array.isArray(regras) ? [...regras] : [...PADROES_FABRICA_REGRAS_MAPEAMENTO];
            if (!somenteLeitura) {
                this.#regras = listaRenderizar;
            }
            this.#containerLista.replaceChildren();

            if (listaRenderizar.length === 0) {
                const vazio = document.createElement('div');
                vazio.style.cssText = 'color: #94a3b8; font-size: 12px; font-style: italic; padding: 10px 0; line-height: 1.5;';
                vazio.textContent = somenteLeitura
                    ? 'Nenhuma regra interna encontrada.'
                    : 'Nenhuma regra customizada cadastrada. Utilize Ctrl + Alt + Shift + Clique sobre qualquer elemento em páginas web para abrir o assistente e cadastrar novas regras.';
                this.#containerLista.appendChild(vazio);
                return;
            }

            let idxArrastando = null;
            listaRenderizar.forEach((regra, idx) => {
                const item = this.#criarItemRegraDOM(regra, idx, somenteLeitura, {
                    obterIdxArrastando: () => idxArrastando,
                    definirIdxArrastando: (v) => { idxArrastando = v; }
                });
                this.#containerLista.appendChild(item);
            });
        }

        /* Método privado: criar Item Regra DOM */
        #criarItemRegraDOM(regra, idx, somenteLeitura, estadoDrag) {
            const item = document.createElement('div');
            item.className = 'item-regra-mapeamento';
            item.style.cssText = 'display: flex; gap: 8px; align-items: center; background: #1e293b; padding: 8px 10px; border-radius: 6px; border: 1px solid #334155; flex-wrap: wrap;';

            if (!somenteLeitura) {
                item.draggable = true;
                item.addEventListener('dragstart', (ev) => {
                    estadoDrag.definirIdxArrastando(idx);
                    item.style.opacity = '0.5';
                    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
                });
                item.addEventListener('dragend', () => {
                    item.style.opacity = '1';
                    estadoDrag.definirIdxArrastando(null);
                });
                item.addEventListener('dragover', (ev) => {
                    ev.preventDefault();
                    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
                });
                item.addEventListener('drop', (ev) => {
                    ev.preventDefault();
                    const idxOrig = estadoDrag.obterIdxArrastando();
                    if (idxOrig === null || idxOrig === idx) return;
                    const [movida] = this.#regras.splice(idxOrig, 1);
                    this.#regras.splice(idx, 0, movida);
                    this.renderizarLista(this.#regras);
                    this.marcarAlteracoesPendentes(true);
                });

                const alca = document.createElement('span');
                alca.textContent = '⋮⋮';
                alca.title = 'Arrastar para reordenar prioridade';
                alca.style.cssText = 'cursor: grab; color: #64748b; font-size: 14px; font-weight: 700; user-select: none; padding: 0 2px;';
                item.appendChild(alca);
            }

            const selectTipoSeletor = document.createElement('select');
            selectTipoSeletor.className = 'select-customizado';
            selectTipoSeletor.style.cssText = 'font-size: 10px; font-weight: 700; color: #38bdf8; background: #0f172a; border: 1px solid #0284c7; padding: 3px 6px; border-radius: 4px; cursor: pointer;';
            const tipoAtualRotulo = this.normalizarTipoSeletorRotulo(regra);
            TIPOS_SELETOR_SUPORTADOS.forEach((nomeTipo) => {
                const opt = document.createElement('option');
                opt.value = nomeTipo;
                opt.textContent = nomeTipo;
                if (tipoAtualRotulo === nomeTipo) opt.selected = true;
                selectTipoSeletor.appendChild(opt);
            });
            selectTipoSeletor.addEventListener('change', () => {
                this.#regras[idx].tipoSeletor = selectTipoSeletor.value;
                this.marcarAlteracoesPendentes(true);
            });

            const inputExpr = document.createElement('input');
            inputExpr.type = 'text';
            inputExpr.className = 'campo-input-escuro';
            inputExpr.style.cssText = 'flex: 2 1 200px; min-width: 160px; font-family: monospace; font-size: 11px; padding: 4px 8px; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 4px;';
            inputExpr.value = regra.expressao || '';
            inputExpr.placeholder = 'Expressão (XPath ou CSS)';
            inputExpr.addEventListener('input', () => {
                this.#regras[idx].expressao = inputExpr.value.trim();
                this.marcarAlteracoesPendentes(true);
            });
            inputExpr.addEventListener('change', () => {
                const tipoSel = selectTipoSeletor ? selectTipoSeletor.value : '';
                const valor = this.normalizarExpressaoAtributo(inputExpr.value, tipoSel);
                if (!this.validarExpressaoSeletor(valor, tipoSel)) {
                    inputExpr.style.borderColor = '#ef4444';
                    this.#deps.exibirToast(`⚠️ Expressão inválida para ${tipoSel || 'regra'}. Corrija antes de salvar.`);
                    return;
                }
                inputExpr.value = valor;
                inputExpr.style.borderColor = '#475569';
                this.#regras[idx].expressao = valor;
                this.marcarAlteracoesPendentes(true);
            });

            const selectTipo = document.createElement('select');
            selectTipo.className = 'select-customizado';
            selectTipo.style.cssText = 'padding: 4px 8px; font-size: 11px; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 4px; cursor: pointer; flex: 0 0 auto; width: auto;';
            [
                { val: 'interface', label: 'Interface', title: 'Desseleção / Alt' },
                { val: 'semiflexivel', label: 'SemiFlexível', title: 'Máscaras Forenses' },
                { val: 'textual', label: 'Textual', title: 'Leitura / Manter' },
                { val: 'editavel', label: 'Editável', title: 'Inputs, Textarea, Datas e Placeholders' }
            ].forEach((opCfg) => {
                const opt = document.createElement('option');
                opt.value = opCfg.val;
                opt.textContent = opCfg.label;
                opt.title = opCfg.title;
                if (regra.tipo === opCfg.val) opt.selected = true;
                selectTipo.appendChild(opt);
            });

            const inputObs = document.createElement('input');
            inputObs.type = 'text';
            inputObs.maxLength = 150;
            inputObs.className = 'campo-input-escuro';
            inputObs.style.cssText = 'flex: 1 1 140px; min-width: 120px; font-size: 11px; padding: 4px 8px; background: #0f172a; color: #cbd5e1; border: 1px solid #475569; border-radius: 4px;';
            inputObs.value = regra.observacao || '';
            inputObs.placeholder = 'Observação (até 150 carac.)';
            inputObs.title = regra.observacao || 'Observação identificadora da regra';
            inputObs.addEventListener('input', () => {
                this.#regras[idx].observacao = inputObs.value.trim().substring(0, 150);
                this.marcarAlteracoesPendentes(true);
            });

            const { label: labelHerdar, chk: chkHerdar } = this.#criarCheckboxRegra(
                'Filhos',
                regra.herdarFilhos !== false,
                (checked) => { this.#regras[idx].herdarFilhos = checked; }
            );
            const { label: labelAtivo, chk: chkAtivo } = this.#criarCheckboxRegra(
                'Ativo',
                regra.ativo !== false,
                (checked) => { this.#regras[idx].ativo = checked; }
            );
            const { label: labelContinuar, chk: chkContinuar } = this.#criarCheckboxRegra(
                'Continuar',
                regra.continuarProxima === true,
                (checked) => { this.#regras[idx].continuarProxima = checked; },
                'Permitir processar próxima regra após esta'
            );

            selectTipo.addEventListener('change', () => {
                this.#regras[idx].tipo = selectTipo.value;
                const continuarPadrao = (selectTipo.value === 'textual');
                this.#regras[idx].continuarProxima = continuarPadrao;
                chkContinuar.checked = continuarPadrao;
                this.marcarAlteracoesPendentes(true);
            });

            const btnExcluir = document.createElement('button');
            btnExcluir.type = 'button';
            btnExcluir.className = 'btn btn-secundario';
            btnExcluir.style.cssText = 'padding: 2px 6px; font-size: 12px; line-height: 1; border-color: #ef4444; color: #ef4444; cursor: pointer;';
            btnExcluir.title = 'Excluir regra';
            btnExcluir.textContent = '🗑️';
            btnExcluir.addEventListener('click', () => {
                this.#regras.splice(idx, 1);
                this.renderizarLista(this.#regras);
                this.marcarAlteracoesPendentes(true);
            });

            if (somenteLeitura) {
                selectTipoSeletor.disabled = true;
                inputExpr.readOnly = true;
                selectTipo.disabled = true;
                inputObs.readOnly = true;
                chkHerdar.disabled = true;
                chkAtivo.disabled = true;
                chkContinuar.disabled = true;
            }

            const inputUrlRegra = document.createElement('input');
            inputUrlRegra.type = 'text';
            inputUrlRegra.className = 'campo-input-escuro';
            inputUrlRegra.style.cssText = 'flex: 1 1 130px; min-width: 110px; font-family: monospace; font-size: 10.5px; padding: 4px 6px; background: #0f172a; color: #7dd3fc; border: 1px solid #334155; border-radius: 4px;';
            const urlsArr = Array.isArray(regra.urlsAplicaveis) ? regra.urlsAplicaveis : (regra.urlAplicavel ? [regra.urlAplicavel] : ['*']);
            inputUrlRegra.value = urlsArr.join(', ');
            inputUrlRegra.placeholder = 'URLs (* = global)';
            inputUrlRegra.title = `Sistema: ${regra.sistema || 'Global'} | URLs aplicáveis`;
            if (somenteLeitura) inputUrlRegra.readOnly = true;
            else {
                inputUrlRegra.addEventListener('input', () => {
                    const arr = inputUrlRegra.value.split(',').map((u) => u.trim()).filter(Boolean);
                    this.#regras[idx].urlsAplicaveis = arr.length > 0 ? arr : ['*'];
                    this.marcarAlteracoesPendentes(true);
                });
            }
            const selectEstiloRegra = document.createElement('select');
            selectEstiloRegra.className = 'select-customizado';
            selectEstiloRegra.style.cssText = 'padding: 4px 6px; font-size: 10.5px; background: #0f172a; color: #e9d5ff; border: 1px solid #6b21a8; border-radius: 4px; cursor: pointer; flex: 0 1 150px; max-width: 170px;';
            selectEstiloRegra.title = 'Estilo visual opcional aplicado ao elemento';
            const optSemEstilo = document.createElement('option');
            optSemEstilo.value = '';
            optSemEstilo.textContent = '🎨 Sem estilo';
            selectEstiloRegra.appendChild(optSemEstilo);
            const ClsModEstilos = (typeof window !== 'undefined' && window.JusGovModEstilosTemas) || null;
            const listaEstilosDisp = (ClsModEstilos && typeof ClsModEstilos.obterListaEstilosSincrono === 'function')
                ? ClsModEstilos.obterListaEstilosSincrono()
                : [];
            listaEstilosDisp.forEach((es) => {
                if (!es || !es.id) return;
                const opE = document.createElement('option');
                opE.value = es.id;
                opE.textContent = es.nome || es.id;
                if (regra.estiloId === es.id) opE.selected = true;
                selectEstiloRegra.appendChild(opE);
            });
            if (somenteLeitura) {
                selectEstiloRegra.disabled = true;
            } else {
                selectEstiloRegra.addEventListener('change', () => {
                    this.#regras[idx].estiloId = selectEstiloRegra.value || undefined;
                    this.marcarAlteracoesPendentes(true);
                });
            }
            item.append(selectTipoSeletor, inputExpr, selectTipo, selectEstiloRegra, inputUrlRegra, inputObs, labelHerdar, labelAtivo, labelContinuar);
            if (!somenteLeitura) {
                item.appendChild(btnExcluir);
            }
            return item;
        }

        /* Método privado: aplicar Estilo Aba Ativa */
        #aplicarEstiloAbaAtiva(aba) {
            const configs = [
                { id: 'usuario', el: this.#tabUsuario, corBorda: '#38bdf8', corTxt: '#38bdf8' },
                { id: 'internas', el: this.#tabInternas, corBorda: '#38bdf8', corTxt: '#38bdf8' },
                { id: 'estilos', el: this.#tabBloqueio, corBorda: '#c084fc', corTxt: '#d8b4fe' }
            ];
            configs.forEach((cfg) => {
                if (!cfg.el) return;
                const ativa = cfg.id === aba;
                cfg.el.setAttribute('aria-selected', ativa ? 'true' : 'false');
                cfg.el.style.borderColor = ativa ? cfg.corBorda : '#334155';
                cfg.el.style.borderBottomColor = ativa ? '#1e293b' : '#334155';
                cfg.el.style.marginBottom = ativa ? '-1px' : '0';
                cfg.el.style.background = ativa ? '#1e293b' : 'rgba(30, 41, 59, 0.45)';
                cfg.el.style.color = ativa ? cfg.corTxt : '#cbd5e1';
                cfg.el.style.opacity = ativa ? '1' : '0.92';
                cfg.el.style.fontWeight = ativa ? '700' : '500';
            });
            const ehEstilos = aba === 'estilos';
            const ehUsuario = aba === 'usuario';
            if (this.#ajudaRegrasInterface) this.#ajudaRegrasInterface.style.display = ehEstilos ? 'none' : '';
            if (this.#ajudaEstilosTemas) this.#ajudaEstilosTemas.style.display = ehEstilos ? '' : 'none';
            [
                this.#btnTestarAdicaoManual,
                this.#btnCapturarGuia,
                this.#btnAdicionar,
                this.#btnSalvar,
                this.#btnRestaurarPadroes,
                this.#btnExportarJson,
                this.#btnImportarJson
            ].forEach((b) => {
                if (b) b.style.display = ehUsuario ? 'inline-flex' : 'none';
            });
        }

        /* Método privado: renderizar Painel Estilos Temas */
        async #renderizarPainelEstilosTemas() {
            if (!this.#containerLista) return;
            if (!this.#painelEstilosTemas && typeof window !== 'undefined' && typeof window.JusGovOptionsEstilosTemas === 'function') {
                this.#painelEstilosTemas = new window.JusGovOptionsEstilosTemas();
                this.#painelEstilosTemas.inicializar({
                    exibirToast: this.#deps.exibirToast,
                    validarExpressaoSeletor: (e, t) => this.validarExpressaoSeletor(e, t),
                    normalizarExpressaoAtributo: (e, t) => this.normalizarExpressaoAtributo(e, t)
                });
            }
            if (this.#painelEstilosTemas) {
                await this.#painelEstilosTemas.renderizarPainel(this.#containerLista);
            }
        }

        #criarCheckboxRegra(rotulo, marcado, aoAlterar, titulo = '') {
            const label = document.createElement('label');
            label.style.cssText = 'display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #cbd5e1; cursor: pointer; user-select: none; margin: 0;';
            if (titulo) label.title = titulo;
            const chk = document.createElement('input');
            chk.type = 'checkbox';
            chk.checked = Boolean(marcado);
            chk.addEventListener('change', () => {
                aoAlterar(chk.checked);
                this.marcarAlteracoesPendentes(true);
            });
            label.appendChild(chk);
            label.appendChild(document.createTextNode(rotulo));
            return { label, chk };
        }

        salvarRegras() {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
                chrome.storage.sync.set({ regrasMapeamentoElementos: this.#regras }, () => {
                    if (typeof chrome.runtime !== 'undefined' && chrome.runtime.sendMessage) {
                        ((typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a))('xpath', {
                            acao: 'regrasMapeamentoAtualizadas',
                            regrasMapeamentoElementos: this.#regras
                        }).catch(() => { });
                    }
                });
            }
        }

        #registrarEventos() {
            const on = this.#deps.adicionarOuvinteSeguro;

            if (!this._ouvinteRegrasMapeamentoReg && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
                this._ouvinteRegrasMapeamentoReg = true;
                chrome.runtime.onMessage.addListener((msg) => {
                    if (msg && msg.acao === 'regrasMapeamentoAtualizadas' && Array.isArray(msg.regrasMapeamentoElementos)) {
                        this.renderizarLista(msg.regrasMapeamentoElementos);
                    }
                });
            }

            if (this.#tabUsuario && this.#tabInternas) {
                on(this.#tabUsuario, 'click', () => {
                    this.#aplicarEstiloAbaAtiva('usuario');
                    this.renderizarLista(this.#regras);
                });

                on(this.#tabInternas, 'click', async () => {
                    this.#aplicarEstiloAbaAtiva('internas');
                    try {
                        const url = chrome.runtime.getURL('src/cfg/interface.json');
                        const resp = await fetch(url);
                        const txt = await resp.text();
                        const internas = (window.JusGovCfgDefaults && typeof window.JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                            ? window.JusGovCfgDefaults.parsearJsonComComentarios(txt)
                            : JSON.parse(String(txt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim());
                        const apenasInternas = Array.isArray(internas) ? internas.filter(r => r && r.origem !== 'usuario') : [];
                        this.renderizarLista(apenasInternas, true);
                    } catch (_) {
                        if (this.#containerLista) {
                            const msgErroJson = document.createElement('div');
                            msgErroJson.style.cssText = 'color: #94a3b8; font-size: 12px;';
                            msgErroJson.textContent = 'Não foi possível carregar interface.json.';
                            this.#containerLista.replaceChildren(msgErroJson);
                        }
                    }
                });
            }

            if (this.#tabBloqueio) {
                on(this.#tabBloqueio, 'click', async () => {
                    this.#aplicarEstiloAbaAtiva('estilos');
                    await this.#renderizarPainelEstilosTemas();
                });
            }

            if (this.#btnRestaurarPadroes) {
                on(this.#btnRestaurarPadroes, 'click', async () => {
                    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
                        if (!window.confirm('Restaurar as Regras do Usuário de mapeamento XPath/CSS para os padrões iniciais?')) return;
                    }
                    let regrasPadrao = [];
                    try {
                        const url = chrome.runtime.getURL('src/cfg/interface.json');
                        const resp = await fetch(url);
                        const txt = await resp.text();
                        const dadosInt = (window.JusGovCfgDefaults && typeof window.JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                            ? window.JusGovCfgDefaults.parsearJsonComComentarios(txt)
                            : JSON.parse(String(txt || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim());
                        if (Array.isArray(dadosInt)) {
                            regrasPadrao = dadosInt.filter(r => r && r.origem === 'usuario').map(({ origem, ...resto }) => ({ ...resto }));
                        }
                    } catch (_) { }
                    this.#regras = regrasPadrao;
                    this.renderizarLista(this.#regras);
                    this.salvarRegras();
                    this.marcarAlteracoesPendentes(false);
                    this.#deps.exibirToast('Regras de mapeamento restauradas para os padrões iniciais!');
                });
            }

            if (this.#btnAdicionar) {
                const btnCapturarGuia = document.createElement('button');
                btnCapturarGuia.type = 'button';
                btnCapturarGuia.className = 'btn btn-secundario';
                btnCapturarGuia.textContent = '🎯 Capturar da Guia';
                btnCapturarGuia.title = 'Selecionar uma guia aberta e capturar um elemento via Seletor de Objetos da Página (CSS / XPATH)';
                btnCapturarGuia.style.marginRight = '6px';
                this.#btnCapturarGuia = btnCapturarGuia;
                if (this.#btnAdicionar.parentElement) {
                    this.#btnAdicionar.parentElement.insertBefore(btnCapturarGuia, this.#btnAdicionar);
                }
                on(btnCapturarGuia, 'click', async () => {
                    if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
                    const abas = (await chrome.tabs.query({})).filter(a => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                    if (abas.length === 0) {
                        this.#deps.exibirToast('Nenhuma guia HTTP/HTTPS aberta para captura.');
                        return;
                    }
                    const alvo = abas.find(a => !a.active) || abas[0];
                    const abaOrigMap = (chrome.tabs && typeof chrome.tabs.getCurrent === 'function') ? await new Promise((rC) => chrome.tabs.getCurrent((t) => rC(t || null))) : null;
                    /* Roteia pelo Service Worker para garantir injecao de captura em todos os frames da guia alvo */
                    const _sendRtMap = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                    _sendRtMap('xpath', {
                        acao: 'JUSGOV_TROCAR_GUIA_SELETOR',
                        tabId: alvo.id,
                        windowId: alvo.windowId || 0,
                        iniciarCapturaPayload: {
                            acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO',
                            modoDestino: 'mapeamento',
                            abaOrigemId: abaOrigMap ? abaOrigMap.id : 0,
                            janelaOrigemId: abaOrigMap ? abaOrigMap.windowId : 0
                        }
                    }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
                });

                on(this.#btnAdicionar, 'click', () => {
                    this.#regras.push({
                        id: 'regra_' + Date.now() + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36))),
                        tipoSeletor: 'CSS',
                        expressao: '',
                        tipo: 'interface',
                        observacao: '',
                        herdarFilhos: true,
                        ativo: true,
                        continuarProxima: false
                    });
                    this.renderizarLista(this.#regras);
                    this.marcarAlteracoesPendentes(true);
                });
            }

            if (this.#btnSalvar) {
                on(this.#btnSalvar, 'click', () => {
                    const invalida = this.#regras.find(r => r && r.expressao && !this.validarExpressaoSeletor(r.expressao, r.tipoSeletor));
                    if (invalida) {
                        this.#deps.exibirToast(`⚠️ Há regra com expressão inválida (${invalida.tipoSeletor || 'Seletor'}). Corrija antes de salvar.`);
                        return;
                    }
                    this.salvarRegras();
                    this.marcarAlteracoesPendentes(false);
                    this.#deps.exibirToast('Regras de mapeamento salvas!');
                });
            }

            if (this.#btnExportarJson) {
                on(this.#btnExportarJson, 'click', async () => {
                    const txtJson = JSON.stringify(this.#regras, null, 2);
                    const txtMd = `# JusGovBR - Regras de Mapeamento XPath/CSS\n\n\`\`\`json\n${txtJson}\n\`\`\`\n`;
                    let extSalva = 'json';
                    if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
                        try {
                            const handle = await window.showSaveFilePicker({
                                suggestedName: 'jusgovbr-regras-mapeamento.json',
                                types: [
                                    { description: 'Regras JSON (.json)', accept: { 'application/json': ['.json'] } },
                                    { description: 'Markdown com JSON (.md)', accept: { 'text/markdown': ['.md'] } }
                                ]
                            });
                            const usarMd = String((handle && handle.name) || '').toLowerCase().endsWith('.md');
                            extSalva = usarMd ? 'md' : 'json';
                            const writable = await handle.createWritable();
                            await writable.write(usarMd ? txtMd : txtJson);
                            await writable.close();
                        } catch (errSal) {
                            if (errSal && errSal.name === 'AbortError') return;
                            const blob = new Blob([txtJson], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url; a.download = 'jusgovbr-regras-mapeamento.json';
                            (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }
                    } else {
                        const blob = new Blob([txtJson], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url; a.download = 'jusgovbr-regras-mapeamento.json';
                        (document.documentElement || document.body).appendChild(a); a.click(); a.remove();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }
                    this.#deps.exibirToast(`Regras de mapeamento exportadas em .${extSalva}!`);
                });
            }

            if (this.#btnImportarJson && this.#inputImportarArquivo) {
                on(this.#btnImportarJson, 'click', () => {
                    this.#inputImportarArquivo.click();
                });

                on(this.#inputImportarArquivo, 'change', (e) => {
                    const arquivo = e.target.files && e.target.files[0];
                    if (!arquivo) return;

                    const leitor = new FileReader();
                    leitor.onload = (ev) => {
                        try {
                            let txtImp = String(ev.target.result || '');
                            const nomeArq = String(arquivo.name || '').toLowerCase();
                            if (nomeArq.endsWith('.md') || (!nomeArq.endsWith('.json') && txtImp.trim().startsWith('#'))) {
                                const mBloco = txtImp.match(/```json\s*([\s\S]*?)```/i);
                                if (mBloco && mBloco[1]) txtImp = mBloco[1].trim();
                            }
                            const json = (window.JusGovCfgDefaults && typeof window.JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                                ? window.JusGovCfgDefaults.parsearJsonComComentarios(txtImp)
                                : JSON.parse(txtImp);
                            if (Array.isArray(json)) {
                                this.#regras = json;
                                this.renderizarLista(this.#regras);
                                this.salvarRegras();
                                this.#deps.exibirToast('Regras de mapeamento importadas com sucesso!');
                            } else {
                                this.#deps.exibirToast('Erro: Arquivo JSON deve conter uma lista de regras.');
                            }
                        } catch (_) {
                            this.#deps.exibirToast('Erro: Arquivo JSON de mapeamento inválido.');
                        }
                    };
                    leitor.readAsText(arquivo);
                    this.#inputImportarArquivo.value = '';
                });
            }
        }
    }

    return Object.freeze(OptionsMapeamento);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "options_mapeamento";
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
            origem: "src/mod-XPath/options-mapeamento.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
