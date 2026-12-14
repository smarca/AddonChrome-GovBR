<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Configuração e Perfis
- Origem: src/lib-config/MODULO.md
- Hash: 1a5fab022e1e5a237db08bd68e0a5688
- Sign: f05cf3d50262dfec6e1bf5597f8f4f41c89a1fc0229307eee46f40206c0b9e87
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib-config

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Gerenciamento de configuracoes, perfis de uso, sincronizacao nuvem, exportacao/importacao com hash e icone/menus.

## Inventario Real de Arquivos (5)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-config.js` | 570 | JusGovConfiguracoes (self.JusGovConfiguracoes / window.JusGovConfiguracoes) |
| `lib-config-exportacao.js` | 564 | LibConfigExportacao (self.JusGovLibConfigExportacao) extends BaseModulo |
| `lib-config-helpers.js` | 240 | - |
| `lib-config-icone.js` | 460 | LibConfigIcone (self.JusGovLibConfigIcone) extends BaseModulo |
| `lib-config-perfis.js` | 604 | LibConfigPerfis (self.JusGovLibConfigPerfis) extends BaseModulo |
