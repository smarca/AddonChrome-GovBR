<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/MODULO.md
- Hash: 470dd1348e5f9b08884182c0c46a5013
- Sign: 6dc3d7f68a1913fe8efa68f6f234081091ebb7da9b489bac06aac084483caf14
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-copia

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor de selecao e copia inteligente em 5 degraus, acumulador, filtros HTML/texto, marcadores visuais e conferencia documental.

## Inventario Real de Arquivos (41)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `ajuda.html` | 642 | Fragmento de Central de Ajuda do módulo Seleção e Cópia Inteligente (6 Estágios e Catálogo) |
| `copia-acumulador.js` | 545 | GerenciadorAcumulador (window.JusGovAcumulador) |
| `copia-acumulador-tabela.js` | 231 | CopiaAcumuladorTabela (self.JusGovCopiaAcumuladorTabela) extends BaseModulo |
| `copia-aviso-auditoria.js` | 372 | CopiaAvisoAuditoria (self.JusGovCopiaAvisoAuditoria) extends BaseModulo |
| `copia-aviso-flutuante.js` | 618 | MotorValidacao (window.JusGovAvisoFlutuante) |
| `copia-aviso-render.js` | 622 | CopiaAvisoRender (self.JusGovCopiaAvisoRender) extends BaseModulo |
| `copia-clipboard.js` | 531 | GerenciadorClipboardInterno (window.JusGovClipboardInterno) |
| `copia-comportamento-dom.js` | 636 | ClassificadorComportamentoDOM (window.JusGovComportamentoDOM) |
| `copia-comportamento-links.js` | 430 | CopiaComportamentoLinks (self.JusGovCopiaComportamentoLinks) extends BaseModulo |
| `copia-copiar.js` | 458 | GerenciadorCopia (window.JusGovGerenciadorCopia) |
| `copia-copiar-nativo.js` | 330 | CopiaCopiarNativo (self.JusGovCopiaCopiarNativo) extends BaseModulo |
| `copia-dom.js` | 183 | CopiaDomListeners (window.JusGovCopiaDomListeners) |
| `copia-estagio1.js` | 141 | EstagioUnidadeAtomica (window.JusGovEstagioUnidadeAtomica) |
| `copia-estagio2.js` | 577 | EstagioExpressoes (window.JusGovEstagioExpressoes) |
| `copia-estagio3.js` | 228 | EstagioSentencas (window.JusGovEstagioSentencas) |
| `copia-estagio4.js` | 198 | EstagioDelimitadores (window.JusGovEstagioDelimitadores) |
| `copia-estagio5.js` | 208 | EstagioParagrafos (window.JusGovEstagioParagrafos) |
| `copia-estagio6.js` | 146 | EstagioTabelas (window.JusGovEstagioTabelas) |
| `copia-filtros.js` | 142 | FiltrosHtml (window.JusGovFiltrosHtml) |
| `copia-filtros-html.js` | 612 | FiltrosHtmlProgressivos (window.JusGovFiltrosHtmlProgressivos) |
| `copia-filtros-html-basico.js` | 301 | CopiaFiltrosHtmlBasico (self.JusGovCopiaFiltrosHtmlBasico) extends BaseModulo |
| `copia-filtros-html-niveis.js` | 567 | CopiaFiltrosHtmlNiveis (self.JusGovCopiaFiltrosHtmlNiveis) extends BaseModulo |
| `copia-geometria.js` | 500 | GeometriaDOM (window.JusGovGeometriaDOM) |
| `copia-minutas.js` | 279 | PlaceholdersMinutas (window.JusGovPlaceholdersMinutas) |
| `copia-monitor-dom.js` | 441 | MonitoramentoDomCopia (window.JusGovMonitoramentoDomCopia) |
| `copia-politica-selecao.js` | 292 | CopiaPoliticaSelecao (window.JusGovCopiaPoliticaSelecao) |
| `copia-progressao.js` | 440 | ProgressaoAtalhosSelecao (window.JusGovProgressaoAtalhosSelecao) |
| `copia-protecao-main.js` | 353 | - |
| `copia-selecionar.js` | 3876 | - |
| `copia-synccfg.js` | 209 | CopiaSyncCfg (window.JusGovCopiaSyncCfg) |
| `copia-teclado.js` | 268 | CopiaControladorTeclado (window.JusGovCopiaTeclado) |
| `copia-validadores.js` | 295 | ValidadoresForenses (window.JusGovValidadoresForenses) |
| `copia-visual.js` | 415 | FeedbackVisual (window.JusGovFeedbackVisual) |
| `copia-visual-flash.js` | 456 | CopiaVisualFlash (self.JusGovCopiaVisualFlash) extends BaseModulo |
| `copia-visual-marcadores.js` | 601 | CopiaVisualMarcadores (self.JusGovCopiaVisualMarcadores) extends BaseModulo |
| `debug.html` | 607 | Fragmento de Debug e Laboratório Interativo do módulo Cópia Inteligente |
| `lib-copia-filtros-texto.js` | 184 | FiltrosTextoCopia (window.JusGovFiltrosTextoCopia) |
| `lib-copia-padroes.js` | 180 | PadroesReconhecidosCopia (window.JusGovPadroesCopia) |
| `mod-copia.js` | 318 | ModuloCopia (window.JusGovModuloCopia) |
| `opcoes.html` | 284 | Fragmento de Opções do módulo Seleção e Cópia Inteligente |
| `popup.html` | 45 | Fragmento do Minipopup do módulo Seleção e Cópia Inteligente |

## Regra Invariante de Ciclo Anti-Estagnação (`RN-SELECAO-CICLO` / `ADR-038`)
- Ao selecionar em seguida sobre o mesmo ponto ou seleção ativa, **nunca** permanecer com a mesma seleção: expandir por todos os degraus distintos (sub-segmento, palavra, bloco CPF/data, negrito/itálico/sublinhado, delimitadores, frase, sentença, parágrafo) e contrair ciclicamente (`copia-progressao.js#resolverProximoDegrauCiclico`).
