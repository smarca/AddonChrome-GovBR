<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Seletores DOM/XPath
- Origem: src/lib-seletor/MODULO.md
- Hash: 0c04ae58161a2f8c45f876e86093496f
- Sign: 9ed8eeab1b2157f4af0e8d188a4efa6185c98936c47c61d6027bf84cfdbd9fa3
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib-seletor

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor de seletores CSS/XPath/Texto/Composto, travessia cross-iframe (>>), XPath reverso e dialogo visual de mapeamento.

## Inventario Real de Arquivos (4)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-seletor.js` | 1396 | Resolver objetos de UI declarados em automate-dados.json (ou registrados |
| `lib-seletor-dialogo.js` | 1742 | DialogoMapeamentoRegra (window.JusGovDialogoMapeamentoRegra) |
| `lib-seletor-extratores.js` | 1365 | XPathExtratores (self.JusGovXPathExtratores) extends BaseModulo |
| `lib-seletor-composto.js` | 355 | AutomateSeletoresCompostos (self.JusGovAutomateSeletoresCompostos) extends BaseModulo |
