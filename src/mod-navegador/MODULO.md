<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/MODULO.md
- Hash: 82ed6f72ad1cf734f57687fdfa7594f5
- Sign: de5ae1cc0a07395c4754460093f1d329536124865a67a35444d1d0d07c6ef2b1
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-navegador

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Gerenciamento de guias e janelas (anti-duplicacao, ordenacao, grupos, historico recente, janela unica e sub-origens da aba sob demanda).

## Inventario Real de Arquivos (12)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `mod-navegador.js` | 610 | ModuloNavegador (self.JusGovModuloNavegador) |
| `navegador-acoes-abas.js` | 154 | NavegadorAcoesAbas (self.JusGovNavegadorAcoesAbas) extends BaseModulo |
| `navegador-anti-duplicacao.js` | 741 | GerenciadorAntiDuplicacao (self.JusGovGerenciadorAntiDuplicacao) |
| `navegador-descarte.js` | 144 | GerenciadorDescarteGuias (self.JusGovGerenciadorDescarteGuias) |
| `navegador-historico-abas.js` | 189 | NavegadorHistoricoAbas (self.JusGovNavegadorHistoricoAbas) extends BaseModulo |
| `navegador-janela-unica.js` | 195 | GerenciadorJanelaUnica (self.JusGovGerenciadorJanelaUnica) |
| `navegador-ordenacao.js` | 632 | GerenciadorOrdenacaoGuias (self.JusGovGerenciadorOrdenacaoGuias) |
| `navegador-ordenacao-dominios.js` | 285 | NavegadorOrdenacaoDominios (self.JusGovNavegadorOrdenacaoDominios) extends BaseModulo |
| `navegador-ordenacao-grupos.js` | 620 | NavegadorOrdenacaoGrupos (self.JusGovNavegadorOrdenacaoGrupos) extends BaseModulo |
| `navegador-origens-aba.js` | 107 | JusGovNavegadorOrigensAba (self.JusGovNavegadorOrigensAba / window.JusGovNavegadorOrigensAba) |
| `navegador-urls-normalizacao.js` | 141 | NavegadorUrlsNormalizacao (self.JusGovNavegadorUrlsNormalizacao) extends BaseModulo |
| `opcoes.html` | 229 | Fragmento de Opções do módulo Gerenciamento de Guias e Janelas |
